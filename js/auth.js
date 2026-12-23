import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase.env.js?v=2";
import { t } from "./lang.js?v=20";

const FULL_COLUMNS = "id, email, role, created_at, name, phone, address, tier, purchase_history";
const CORE_COLUMNS = "id, email, role, created_at";

let clientPromise = null;
let session = null;
let profile = null;
let recovering = false;
let watching = false;
const listeners = new Set();

function clean(value) {
  return String(value || "").trim();
}

function isSuperAdmin() {
  return profile?.role === "super_admin";
}

function isStaff() {
  return profile?.role === "administrator" || isSuperAdmin();
}

function isOutfitEditor() {
  return profile?.role === "content_editor" || isStaff();
}

function canPlaceOrder() {
  return true;
}

export function isConfigured() {
  const url = clean(SUPABASE_URL);
  const key = clean(SUPABASE_ANON_KEY);
  if (!url || !key) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function getSession() {
  return session;
}

export function isRecovering() {
  return recovering;
}

function recoveryFromUrl() {
  try {
    const hash = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
    const query = new URLSearchParams(location.search);
    return hash.get("type") === "recovery" || query.get("type") === "recovery";
  } catch {
    return false;
  }
}

function watchAuth(supabase) {
  if (watching || !supabase) return;
  watching = true;
  if (recoveryFromUrl()) recovering = true;
  supabase.auth.onAuthStateChange((event, nextSession) => {
    if (event === "PASSWORD_RECOVERY" || recoveryFromUrl()) recovering = true;
    if (event === "SIGNED_OUT") recovering = false;
    session = nextSession || null;
    if (!session) {
      profile = null;
      emit();
      return;
    }
    setTimeout(() => {
      loadProfile().then(() => emit()).catch(() => emit());
    }, 0);
  });
}

export function getProfile() {
  if (!profile) return null;
  return {
    ...profile,
    purchase_history: asHistory(profile.purchase_history),
  };
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => fn());
}

function asHistory(value) {
  if (Array.isArray(value)) return value.slice();
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function orderError(error) {
  const raw = `${error?.message || ""} ${error?.details || ""}`;
  if (/insufficient stock/i.test(raw)) return t("存貨不夠，訂單沒有送出。");
  if (/invalid phone/i.test(raw)) return t("電話要是 09 開頭的十個數字。");
  if (/invalid gmail/i.test(raw)) return t("請留下 Gmail。");
  if (/invalid recipient/i.test(raw)) return t("姓名和 7-11 店名都要填。");
  if (/invalid color|unavailable|invalid item|order needs items/i.test(raw)) return t("有一件不能下單。請回購物袋再確認。");
  if (/role cannot order/i.test(raw)) return t("這個帳號不能下單。");
  return chineseAuthError(error);
}

function chineseAuthError(error) {
  const message = String(error?.message || "");
  const code = String(error?.code || "");
  if (/invalid login credentials/i.test(message) || code === "invalid_credentials") {
    return t("電子郵件或密碼不對。");
  }
  if (/email not confirmed/i.test(message) || code === "email_not_confirmed") {
    return t("請先到信箱完成驗證，再登入。");
  }
  if (/already registered|already been registered|user already exists/i.test(message) || code === "user_already_exists") {
    return t("這個電子郵件已經有密碼。請用原來的密碼登入。");
  }
  if (/password/i.test(message) && /short|at least|least|weak|6/i.test(message)) {
    return t("密碼至少要六個字。");
  }
  if (/rate limit|over_email_send_rate_limit/i.test(message) || code === "over_email_send_rate_limit") {
    return t("寄信太頻繁，請稍後再試。");
  }
  if (/failed to fetch|network|load failed/i.test(message)) {
    return t("連不上 Supabase。");
  }
  if (/schema cache|could not find the table|relation .* does not exist/i.test(message)) {
    return t("讀不到訂單或帳戶資料表。請先在 BiJulia 的 Supabase 執行資料表設定。");
  }
  return t("沒有完成。請再試一次。");
}

async function sdk() {
  if (!isConfigured()) return null;
  if (!clientPromise) {
    clientPromise = import("https://esm.sh/@supabase/supabase-js@2.49.4")
      .then(({ createClient }) => createClient(clean(SUPABASE_URL), clean(SUPABASE_ANON_KEY), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }))
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }
  const client = await clientPromise;
  watchAuth(client);
  return client;
}

async function selectOwn(supabase, columns) {
  return supabase.from("profiles").select(columns).eq("id", session.user.id).maybeSingle();
}

async function loadProfile() {
  profile = null;
  if (!session?.user?.id) return;
  const supabase = await sdk();
  if (!supabase) return;
  let result = await selectOwn(supabase, FULL_COLUMNS);
  if (result.error) result = await selectOwn(supabase, CORE_COLUMNS);
  if (result.error || !result.data) return;
  profile = result.data;
}

export async function init() {
  session = null;
  profile = null;
  if (!isConfigured()) {
    emit();
    return;
  }
  try {
    const supabase = await sdk();
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session = data.session || null;
    if (recoveryFromUrl()) recovering = true;
    if (session) await loadProfile();
  } catch {
    session = null;
    profile = null;
  }
  emit();
}

export async function registerAccount({ name, phone, email, address, password }) {
  if (!isConfigured()) return { ok: false, code: "unconfigured" };
  try {
    const supabase = await sdk();
    const { data, error } = await supabase.auth.signUp({
      email: clean(email),
      password,
      options: {
        emailRedirectTo: `${location.origin}/account/`,
        data: {
          name: clean(name),
          phone: clean(phone),
          address: clean(address),
        },
      },
    });
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    const identities = data.user?.identities;
    if (data.user && Array.isArray(identities) && identities.length === 0) {
      return { ok: false, code: "exists", message: t("這個電子郵件已經有密碼。請用原來的密碼登入。") };
    }
    session = data.session || null;
    profile = null;
    if (session) await loadProfile();
    if (session) emit();
    return { ok: true, needsVerification: !data.session };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，帳號沒有建立。") };
  }
}

export async function loginAccount(email, password) {
  if (!isConfigured()) return { ok: false, code: "unconfigured" };
  try {
    const supabase = await sdk();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: clean(email),
      password,
    });
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    session = data.session || null;
    profile = null;
    emit();
    if (session) {
      try { await loadProfile(); } catch { /* 登入已完成，帳戶資料稍後再讀。 */ }
      emit();
    }
    return { ok: true, profile: getProfile() };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，沒有登入。") };
  }
}

export async function requestPasswordReset(email) {
  if (!isConfigured()) return { ok: false, code: "unconfigured", message: t("沒有接上 Supabase，重設信沒有寄出。") };
  try {
    const supabase = await sdk();
    const { error } = await supabase.auth.resetPasswordForEmail(clean(email), {
      redirectTo: `${location.origin}/account/?view=reset`,
    });
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    return { ok: true };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，重設信沒有寄出。") };
  }
}

export async function updatePassword(password) {
  if (!isConfigured()) return { ok: false, code: "unconfigured", message: t("沒有接上 Supabase，密碼沒有改成。") };
  if (!session) return { ok: false, message: t("重設連結已失效。請再寄一次。") };
  try {
    const supabase = await sdk();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    recovering = false;
    emit();
    return { ok: true };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，密碼沒有改成。") };
  }
}

export async function logoutAccount() {
  try {
    if (isConfigured()) {
      const supabase = await sdk();
      if (supabase) await supabase.auth.signOut();
    }
  } catch {
    /* 登出仍清掉這個頁面上的登入狀態。 */
  }
  session = null;
  profile = null;
  recovering = false;
  emit();
}

export async function listProfiles() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  if (!isStaff()) {
    return { ok: false, code: "forbidden", message: t("這個帳號不能讀取其他人的資料。"), rows: [] };
  }
  try {
    const supabase = await sdk();
    let result = await supabase.from("profiles").select(FULL_COLUMNS).order("created_at", { ascending: true });
    if (result.error) {
      result = await supabase.from("profiles").select(CORE_COLUMNS).order("created_at", { ascending: true });
    }
    if (result.error) return { ok: false, code: "auth", message: chineseAuthError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，沒有讀取名單。"), rows: [] };
  }
}

export async function placeOrder(order) {
  if (!isConfigured()) return { ok: false, code: "unconfigured" };
  if (!canPlaceOrder()) return { ok: false, message: t("這個帳號不能下單。") };
  try {
    const supabase = await sdk();
    const row = {
      name: clean(order.name),
      phone: clean(order.phone),
      gmail: clean(order.gmail),
      store: clean(order.store),
      items: Array.isArray(order.items) ? order.items : [],
      shipping: Number(order.shipping) || 0,
      total: Number(order.total) || 0,
      status: "pending",
    };
    if (order.clientToken) row.client_token = order.clientToken;
    let { error } = await supabase.from("orders").insert(row);
    if (error && order.clientToken && /client_token|schema cache|column/i.test(`${error.message || ""} ${error.details || ""}`)) {
      delete row.client_token;
      ({ error } = await supabase.from("orders").insert(row));
    }
    if (error && /duplicate key|unique constraint|orders_client_token/i.test(`${error.message || ""} ${error.details || ""}`)) {
      return { ok: true };
    }
    if (error) return { ok: false, code: "auth", message: orderError(error) };
    return { ok: true };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，訂單沒有送出。") };
  }
}

export async function listOrders() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  if (!isStaff()) {
    return { ok: false, code: "forbidden", message: t("只有管理者可以讀取訂單。"), rows: [] };
  }
  try {
    const supabase = await sdk();
    const full = "id, created_at, approved_at, name, phone, gmail, store, items, shipping, total, status, payment_status";
    const mid = "id, created_at, approved_at, name, phone, gmail, store, items, shipping, total, status";
    const base = "id, created_at, name, phone, gmail, store, items, shipping, total, status";
    let result = await supabase.from("orders").select(full).order("created_at", { ascending: false });
    const first = `${result.error?.message || ""} ${result.error?.details || ""}`;
    if (result.error && /payment_status|schema cache|column/i.test(first)) {
      result = await supabase.from("orders").select(mid).order("created_at", { ascending: false });
    }
    const second = `${result.error?.message || ""} ${result.error?.details || ""}`;
    if (result.error && /approved_at|schema cache|column/i.test(second)) {
      result = await supabase.from("orders").select(base).order("created_at", { ascending: false });
    }
    if (result.error) return { ok: false, code: "auth", message: chineseAuthError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，沒有讀取訂單。"), rows: [] };
  }
}

export async function listDashboardOrders() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  if (!isStaff()) return { ok: false, code: "forbidden", rows: [] };
  try {
    const supabase = await sdk();
    const columns = "id, customer_id, created_at, approved_at, status, payment_status, items, shipping, total";
    let result = await supabase.from("orders").select(columns).order("created_at", { ascending: false });
    if (result.error && /payment_status|approved_at|customer_id|schema cache|column/i.test(`${result.error.message || ""} ${result.error.details || ""}`)) {
      result = await supabase.from("orders").select("id, customer_id, created_at, approved_at, status, items, shipping, total").order("created_at", { ascending: false });
    }
    if (result.error) return { ok: false, code: "auth", message: chineseAuthError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, code: "auth", rows: [] };
  }
}

export async function listDashboardProfiles() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  if (!isStaff()) return { ok: false, code: "forbidden", rows: [] };
  try {
    const supabase = await sdk();
    const result = await supabase.from("profiles").select("id, role, tier");
    if (result.error) return { ok: false, code: "auth", message: chineseAuthError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, code: "auth", rows: [] };
  }
}

export async function listMyOrders() {
  if (!isConfigured() || !session) return { ok: false, rows: [] };
  try {
    const supabase = await sdk();
    const own = profile?.id || session.user?.id;
    if (!own) return { ok: false, rows: [] };
    let result = await supabase.from("orders").select("id, created_at, items, shipping, total, status, payment_status").eq("customer_id", own).order("created_at", { ascending: false });
    if (result.error && /payment_status|schema cache|column/i.test(`${result.error.message || ""} ${result.error.details || ""}`)) {
      result = await supabase.from("orders").select("id, created_at, items, shipping, total, status").eq("customer_id", own).order("created_at", { ascending: false });
    }
    if (result.error) return { ok: false, rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, rows: [] };
  }
}

export async function listActivity() {
  if (!isConfigured()) return { ok: false, rows: [] };
  if (!isStaff()) return { ok: false, rows: [] };
  try {
    const supabase = await sdk();
    const result = await supabase.from("activity_log").select("id, created_at, actor_role, action, target_table, target_id, detail").order("created_at", { ascending: false }).limit(40);
    if (result.error) return { ok: false, rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, rows: [] };
  }
}

export async function loadCart() {
  if (!isConfigured() || !profile?.id) return { ok: false, items: [] };
  try {
    const supabase = await sdk();
    const result = await supabase.from("carts").select("items").eq("customer_id", profile.id).maybeSingle();
    if (result.error) return { ok: false, items: [] };
    const items = Array.isArray(result.data?.items) ? result.data.items : [];
    return { ok: true, items };
  } catch {
    return { ok: false, items: [] };
  }
}

export async function saveCart(items) {
  if (!isConfigured() || !profile?.id) return { ok: false };
  try {
    const supabase = await sdk();
    const result = await supabase.from("carts").upsert({
      customer_id: profile.id,
      items,
      updated_at: new Date().toISOString(),
    });
    return { ok: !result.error };
  } catch {
    return { ok: false };
  }
}

export async function approveOrder(id) {
  if (!isConfigured()) return { ok: false, code: "unconfigured" };
  if (!isStaff()) {
    return { ok: false, code: "forbidden", message: t("只有管理者可以核准訂單。") };
  }
  try {
    const supabase = await sdk();
    const approvedAt = new Date().toISOString();
    const columns = "id, status, customer_id, name, phone, gmail, store, items, shipping, total, created_at, approved_at, payment_status";
    let updated = await supabase
      .from("orders")
      .update({ status: "approved", approved_at: approvedAt })
      .eq("id", id)
      .eq("status", "pending")
      .select(columns)
      .maybeSingle();
    if (updated.error && /approved_at|schema cache|column/i.test(`${updated.error.message || ""} ${updated.error.details || ""}`)) {
      updated = await supabase
        .from("orders")
        .update({ status: "approved" })
        .eq("id", id)
        .eq("status", "pending")
        .select("id, status, customer_id, name, phone, gmail, store, items, shipping, total, created_at")
        .maybeSingle();
    }
    const { data, error } = updated;
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    if (!data || data.status !== "approved") {
      return { ok: false, code: "missing", message: t("沒有核准。這筆訂單可能已經不是待核准。") };
    }
    return { ok: true, order: data };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，訂單沒有核准。") };
  }
}

export async function markConfirmationSent(id) {
  if (!isConfigured()) return { ok: false, code: "unconfigured", message: t("沒有接上 Supabase。") };
  if (!isStaff()) {
    return { ok: false, code: "forbidden", message: t("只有管理者可以把訂單放進訂單紀錄。") };
  }
  try {
    const supabase = await sdk();
    const result = await supabase.rpc("mark_confirmation_sent", { order_id: id });
    if (result.error) {
      const raw = `${result.error.message || ""} ${result.error.details || ""}`;
      if (/not signed in|only staff/i.test(raw)) {
        return { ok: false, code: "forbidden", message: t("只有管理者可以把訂單放進訂單紀錄。") };
      }
      if (/order is not approved|order not found/i.test(raw)) {
        return { ok: false, code: "missing", message: t("沒有改成訂單紀錄。這筆訂單可能還沒核准。") };
      }
      if (/function|schema cache|could not find/i.test(raw)) {
        return { ok: false, code: "sql", message: t("訂單紀錄還沒建立。請先在 Supabase 執行 profiles.sql。") };
      }
      return { ok: false, code: "auth", message: chineseAuthError(result.error) };
    }
    if (!result.data || result.data.status !== "recorded") {
      return { ok: false, code: "sql", message: t("沒有改成訂單紀錄。這筆訂單可能還沒核准。") };
    }
    return { ok: true, order: result.data };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，沒有改成訂單紀錄。") };
  }
}

export async function setMemberTier(id, tier) {
  if (!isConfigured()) return { ok: false, code: "unconfigured", message: t("沒有接上 Supabase，會員等級沒有改成。") };
  if (!isStaff()) {
    return { ok: false, code: "forbidden", message: t("只有管理者可以調整會員等級。") };
  }
  const next = tier === "高級" || tier === "一般會員" || tier === "一般顧客" ? tier : "一般顧客";
  try {
    const supabase = await sdk();
    const { data, error } = await supabase
      .from("profiles")
      .update({ tier: next })
      .eq("id", id)
      .select("id, tier")
      .maybeSingle();
    if (error) {
      const raw = String(error.message || "");
      const message = /tier|column|schema cache/i.test(raw)
        ? t("會員等級還沒寫進資料庫。請先在 Supabase 執行 profiles.sql。")
        : chineseAuthError(error);
      return { ok: false, code: "auth", message };
    }
    if (!data || data.tier !== next) {
      return { ok: false, code: "missing", message: t("會員等級沒有改成。") };
    }
    return { ok: true, tier: next };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，會員等級沒有改成。") };
  }
}

export async function setAccountRole(id, role) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isSuperAdmin()) return { ok: false, message: t("只有最高管理者可以改角色。") };
  const next = role === "administrator" || role === "content_editor" ? role : "customer";
  try {
    const supabase = await sdk();
    const { data, error } = await supabase
      .from("profiles")
      .update({ role: next })
      .eq("id", id)
      .neq("role", "super_admin")
      .select("id, role")
      .maybeSingle();
    if (error) {
      const raw = `${error.message || ""} ${error.details || ""}`;
      const message = /role|check constraint|only super_admin|only the owner|owner stays/i.test(raw)
        ? t("角色沒有改成。請先在 Supabase 執行 profiles.sql。")
        : chineseAuthError(error);
      return { ok: false, message };
    }
    if (!data || data.role !== next) {
      return { ok: false, message: t("角色沒有改成。") };
    }
    return { ok: true, role: next };
  } catch {
    return { ok: false, message: t("連不上 Supabase，角色沒有變更。") };
  }
}

export async function approveCustomer(id) {
  if (!isConfigured()) return { ok: false, code: "unconfigured" };
  if (!isSuperAdmin()) {
    return { ok: false, code: "forbidden", message: t("只有最高管理者可以改角色。") };
  }
  try {
    const supabase = await sdk();
    const { data, error } = await supabase
      .from("profiles")
      .update({ role: "customer" })
      .eq("id", id)
      .eq("role", "pending")
      .select("id, role")
      .maybeSingle();
    if (error) return { ok: false, code: "auth", message: chineseAuthError(error) };
    if (!data || data.role !== "customer") {
      return { ok: false, code: "missing", message: t("沒有核准。這筆帳號可能已經不是待核准。") };
    }
    return { ok: true };
  } catch {
    return { ok: false, code: "auth", message: t("連不上 Supabase，角色沒有變更。") };
  }
}

export async function appendPurchase(order) {
  try {
    if (!isConfigured() || !session || !profile?.id) return { ok: false, code: "skip" };
    const next = asHistory(profile.purchase_history).concat(order);
    const supabase = await sdk();
    const { error } = await supabase.from("profiles").update({ purchase_history: next }).eq("id", profile.id);
    if (error) return { ok: false, code: "auth" };
    profile = { ...profile, purchase_history: next };
    return { ok: true };
  } catch {
    return { ok: false, code: "auth" };
  }
}

function catalogError(error) {
  const raw = `${error?.message || ""} ${error?.details || ""}`;
  if (/listed/i.test(raw)) return t("下架欄位還沒建立。請先在 Supabase 執行 profiles.sql。");
  if (/schema cache|relation .*catalog|Bucket not found|bucket/i.test(raw)) {
    return t("存貨資料表還沒建立。請先在 Supabase 執行 profiles.sql。");
  }
  if (/row-level security|permission|not allowed/i.test(raw)) return t("只有管理者可以改存貨。");
  return t("存貨沒有存起來。");
}

async function upsertCatalog(row, { listedRequired = false } = {}) {
  const supabase = await sdk();
  let result = await supabase.from("catalog").upsert(row, { onConflict: "slug" });
  const raw = `${result.error?.message || ""} ${result.error?.details || ""}`;
  if (result.error && /listed/i.test(raw)) {
    if (listedRequired || row.listed === false) {
      return { ok: false, message: t("下架欄位還沒建立。請先在 Supabase 執行 profiles.sql。") };
    }
    const copy = { ...row };
    delete copy.listed;
    result = await supabase.from("catalog").upsert(copy, { onConflict: "slug" });
  }
  const bilingual = `${result.error?.message || ""} ${result.error?.details || ""}`;
  if (result.error && /name_zh|name_en|description_zh|description_en/i.test(bilingual)) {
    const copy = { ...row };
    delete copy.name_zh;
    delete copy.name_en;
    delete copy.description_zh;
    delete copy.description_en;
    result = await supabase.from("catalog").upsert(copy, { onConflict: "slug" });
  }
  const again = `${result.error?.message || ""} ${result.error?.details || ""}`;
  if (result.error && row.stock === null && /null value|stock/i.test(again)) {
    return { ok: false, message: t("下架欄位還沒建立。請先在 Supabase 執行 profiles.sql。") };
  }
  if (result.error) return { ok: false, message: catalogError(result.error) };
  return { ok: true };
}

function catalogRow(product, extra = {}) {
  const row = {
    slug: product.slug,
    name: extra.name != null ? extra.name : product.name,
    price: extra.price != null ? extra.price : Math.max(0, Math.round(Number(product.price) || 0)),
    currency: product.currency || "TWD",
    category: extra.category || (product.category === "sticker" ? "sticker" : "necklace"),
    image: extra.image != null ? extra.image : (product.image || ""),
    description: extra.description != null ? extra.description : (product.description || ""),
    listed: extra.listed != null ? Boolean(extra.listed) : !product.unlisted,
  };
  const nameZh = extra.nameZh != null ? extra.nameZh : product.nameZh;
  const nameEn = extra.nameEn != null ? extra.nameEn : product.nameEn;
  const descriptionZh = extra.descriptionZh != null ? extra.descriptionZh : product.descriptionZh;
  const descriptionEn = extra.descriptionEn != null ? extra.descriptionEn : product.descriptionEn;
  if (nameZh != null) row.name_zh = String(nameZh || "");
  if (nameEn != null) row.name_en = String(nameEn || "");
  if (descriptionZh != null) row.description_zh = String(descriptionZh || "");
  if (descriptionEn != null) row.description_en = String(descriptionEn || "");
  if (extra.colorStock) row.color_stock = extra.colorStock;
  else if (extra.stock == null && product.colorStock && typeof product.colorStock === "object") row.color_stock = product.colorStock;
  if (extra.stock != null) row.stock = extra.stock;
  else if (row.color_stock) row.stock = Object.values(row.color_stock).reduce((sum, count) => sum + Number(count || 0), 0);
  else if (Number.isInteger(product.stock)) row.stock = product.stock;
  else if (product.soldOut) row.stock = 0;
  else row.stock = null;
  return row;
}

export async function listCatalog() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  try {
    const supabase = await sdk();
    const columns = "slug, name, name_zh, name_en, price, currency, category, stock, color_stock, image, description, description_zh, description_en, listed";
    let result = await supabase.from("catalog").select(columns).order("created_at", { ascending: true });
    const bilingual = `${result.error?.message || ""} ${result.error?.details || ""}`;
    if (result.error && /name_zh|name_en|description_zh|description_en/i.test(bilingual)) {
      result = await supabase.from("catalog").select("slug, name, price, currency, category, stock, color_stock, image, description, listed").order("created_at", { ascending: true });
    }
    const first = `${result.error?.message || ""} ${result.error?.details || ""}`;
    if (result.error && /listed/i.test(first)) {
      result = await supabase.from("catalog").select("slug, name, price, currency, category, stock, color_stock, image, description").order("created_at", { ascending: true });
    }
    const second = `${result.error?.message || ""} ${result.error?.details || ""}`;
    if (result.error && /color_stock/i.test(second)) {
      result = await supabase.from("catalog").select("slug, name, price, currency, category, stock, image, description").order("created_at", { ascending: true });
    }
    if (result.error) return { ok: false, code: "auth", message: catalogError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, code: "auth", rows: [] };
  }
}

function wholeCount(value) {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export async function saveStock(product, stock) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isStaff()) return { ok: false, message: t("只有管理者可以改存貨。") };
  const perColor = Boolean(product.colors && product.colors.length && stock && typeof stock === "object");
  let next = null;
  let colorStock = null;
  if (perColor) {
    colorStock = {};
    for (const color of product.colors) {
      const count = wholeCount(stock[color.id]);
      if (count === null) return { ok: false, message: t("存貨要是 0 或更大的整數。") };
      colorStock[color.id] = count;
    }
    next = product.colors.reduce((sum, color) => sum + colorStock[color.id], 0);
  } else {
    next = wholeCount(stock);
    if (next === null) return { ok: false, message: t("存貨要是 0 或更大的整數。") };
  }
  const row = {
    slug: product.slug,
    name: product.name,
    price: Number(product.price) || 0,
    currency: product.currency || "TWD",
    category: product.category === "sticker" ? "sticker" : "necklace",
    stock: next,
    image: product.image || "",
    description: product.description || "",
    listed: !product.unlisted,
  };
  if (colorStock) row.color_stock = colorStock;
  try {
    const saved = await upsertCatalog(row);
    if (!saved.ok) return saved;
    return { ok: true };
  } catch {
    return { ok: false, message: t("存貨沒有存起來。") };
  }
}

function productSlug(name, taken) {
  const base = String(name || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  let slug = base || `piece-${Date.now().toString(36)}`;
  let n = 2;
  const used = Array.isArray(taken) ? taken : [];
  while (used.includes(slug)) {
    slug = `${base || "piece"}-${n}`;
    n += 1;
  }
  return slug;
}

export async function createProduct({ name, nameZh, nameEn, price, stock, category, description, descriptionZh, descriptionEn, file, taken }) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isStaff()) return { ok: false, message: t("只有管理者可以上傳商品。") };
  const slug = productSlug(nameEn || name || nameZh, taken);
  const ext = String(file?.name || "photo.jpg").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${slug}-${Date.now()}.${ext}`;
  try {
    const supabase = await sdk();
    const uploaded = await supabase.storage.from("catalog").upload(path, file, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
    if (uploaded.error) return { ok: false, message: catalogError(uploaded.error) };
    const image = supabase.storage.from("catalog").getPublicUrl(path).data.publicUrl;
    const row = {
      slug,
      name: String(name || "").trim(),
      price: Math.max(0, Math.round(Number(price) || 0)),
      currency: "TWD",
      category: category === "sticker" ? "sticker" : "necklace",
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      image,
      description: String(description || "").trim(),
      name_zh: String(nameZh || "").trim(),
      name_en: String(nameEn || "").trim(),
      description_zh: String(descriptionZh || "").trim(),
      description_en: String(descriptionEn || "").trim(),
    };
    let inserted = await supabase.from("catalog").insert(row).select("slug, name, name_zh, name_en, price, currency, category, stock, image, description, description_zh, description_en").maybeSingle();
    const missingCopy = `${inserted.error?.message || ""} ${inserted.error?.details || ""}`;
    if (inserted.error && /name_zh|name_en|description_zh|description_en/i.test(missingCopy)) {
      const plain = { ...row };
      delete plain.name_zh;
      delete plain.name_en;
      delete plain.description_zh;
      delete plain.description_en;
      inserted = await supabase.from("catalog").insert(plain).select("slug, name, price, currency, category, stock, image, description").maybeSingle();
    }
    if (inserted.error) return { ok: false, message: catalogError(inserted.error) };
    return { ok: true, row: inserted.data || row };
  } catch {
    return { ok: false, message: t("商品沒有上傳。") };
  }
}

export async function updateProduct({ product, name, nameZh, nameEn, price, stock, category, description, descriptionZh, descriptionEn, file }) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isStaff()) return { ok: false, message: t("只有管理者可以改商品。") };
  let image = product.image || "";
  try {
    const supabase = await sdk();
    if (file && file.size) {
      const ext = String(file.name || "photo.jpg").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${product.slug}-${Date.now()}.${ext}`;
      const uploaded = await supabase.storage.from("catalog").upload(path, file, {
        contentType: file.type || "image/jpeg",
        upsert: false,
      });
      if (uploaded.error) return { ok: false, message: catalogError(uploaded.error) };
      image = supabase.storage.from("catalog").getPublicUrl(path).data.publicUrl;
    }
    const keepColors = Boolean(product.colors && product.colors.some((color) => Number.isInteger(color.stock)));
    const extra = {
      name: String(name || "").trim(),
      price: Math.max(0, Math.round(Number(price) || 0)),
      category: category === "sticker" ? "sticker" : "necklace",
      description: String(description || "").trim(),
      nameZh: String(nameZh || "").trim(),
      nameEn: String(nameEn || "").trim(),
      descriptionZh: String(descriptionZh || "").trim(),
      descriptionEn: String(descriptionEn || "").trim(),
      image,
      listed: !product.unlisted,
    };
    if (keepColors) extra.colorStock = product.colorStock || Object.fromEntries(product.colors.map((color) => [color.id, color.stock]));
    else extra.stock = Math.max(0, Math.round(Number(stock) || 0));
    const row = catalogRow(product, extra);
    const saved = await upsertCatalog(row);
    if (!saved.ok) return saved;
    return { ok: true, row };
  } catch {
    return { ok: false, message: t("商品沒有存起來。") };
  }
}

export async function setProductListed(product, listed) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isStaff()) return { ok: false, message: t("只有管理者可以改商品。") };
  const row = catalogRow(product, { listed: Boolean(listed) });
  try {
    const saved = await upsertCatalog(row, { listedRequired: true });
    if (!saved.ok) return saved;
    return { ok: true, row };
  } catch {
    return { ok: false, message: t("沒有改成。") };
  }
}

function outfitError(error) {
  const raw = `${error?.message || ""} ${error?.details || ""}`;
  if (/schema cache|relation .*outfits|Bucket not found|bucket/i.test(raw)) {
    return t("穿搭資料表還沒建立。請先在 Supabase 執行 profiles.sql。");
  }
  if (/row-level security|permission|not allowed/i.test(raw)) return t("只有內容編輯或管理者可以上架穿搭。");
  return t("穿搭沒有上架。");
}

export async function listOutfits() {
  if (!isConfigured()) return { ok: false, code: "unconfigured", rows: [] };
  try {
    const supabase = await sdk();
    const result = await supabase.from("outfits").select("id, name, slug, image, listed, created_at").order("created_at", { ascending: true });
    if (result.error) return { ok: false, message: outfitError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, rows: [] };
  }
}

export async function createOutfit({ name, slug, file }) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isOutfitEditor()) return { ok: false, message: t("只有內容編輯或管理者可以上架穿搭。") };
  const ext = String(file?.name || "photo.jpg").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `outfits/${Date.now()}.${ext}`;
  try {
    const supabase = await sdk();
    const uploaded = await supabase.storage.from("catalog").upload(path, file, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
    if (uploaded.error) return { ok: false, message: outfitError(uploaded.error) };
    const image = supabase.storage.from("catalog").getPublicUrl(path).data.publicUrl;
    const row = {
      name: String(name || "").trim(),
      slug: String(slug || "").trim(),
      image,
      listed: true,
    };
    const inserted = await supabase.from("outfits").insert(row).select("id, name, slug, image, listed, created_at").maybeSingle();
    if (inserted.error) return { ok: false, message: outfitError(inserted.error) };
    return { ok: true, row: inserted.data || row };
  } catch {
    return { ok: false, message: t("穿搭沒有上架。") };
  }
}

function applicationError(error) {
  const raw = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`;
  if (/schema cache|relation .*admin_applications|function .*admin_application/i.test(raw)) {
    return t("申請資料表還沒建立。請先在 Supabase 執行 profiles.sql。");
  }
  if (/only customers can apply/i.test(raw)) return t("只有顧客可以申請角色。");
  if (/invalid requested role/i.test(raw)) return t("申請的角色不對。");
  if (/application already pending/i.test(raw)) return t("已經有一筆待審核的申請。");
  if (/only super_admin can review/i.test(raw)) return t("只有最高管理者可以審核申請。");
  if (/application is not pending/i.test(raw)) return t("這筆申請已經不是待審核。");
  if (/applicant is no longer a customer/i.test(raw)) return t("申請人已經不是顧客。");
  if (/not signed in/i.test(raw)) return t("請先登入。");
  if (/row-level security|permission|not allowed/i.test(raw)) return t("這個帳號不能做這件事。");
  return t("申請沒有送出。");
}

export async function listMyAdminApplication() {
  if (!isConfigured() || !session) return { ok: false, row: null };
  try {
    const supabase = await sdk();
    const own = profile?.id || session.user?.id;
    if (!own) return { ok: false, row: null };
    const result = await supabase
      .from("admin_applications")
      .select("id, applicant_id, status, created_at, reviewed_at, result, requested_role")
      .eq("applicant_id", own)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (result.error) return { ok: false, message: applicationError(result.error), row: null };
    return { ok: true, row: result.data || null };
  } catch {
    return { ok: false, row: null };
  }
}

export async function applyAdminApplication(requestedRole) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!session) return { ok: false, message: t("請先登入。") };
  if (profile?.role !== "customer") return { ok: false, message: t("只有顧客可以申請角色。") };
  const wanted = requestedRole === "content_editor" ? "content_editor" : requestedRole === "administrator" ? "administrator" : "";
  if (!wanted) return { ok: false, message: t("申請的角色不對。") };
  try {
    const supabase = await sdk();
    const result = await supabase.rpc("apply_admin_application", { requested_role: wanted });
    if (result.error) return { ok: false, message: applicationError(result.error) };
    return { ok: true, row: result.data };
  } catch {
    return { ok: false, message: t("申請沒有送出。") };
  }
}

export async function listAdminApplications() {
  if (!isConfigured()) return { ok: false, rows: [] };
  if (!isSuperAdmin()) return { ok: false, code: "forbidden", rows: [] };
  try {
    const supabase = await sdk();
    const result = await supabase
      .from("admin_applications")
      .select("id, applicant_id, status, created_at, reviewed_at, reviewer_id, result, requested_role")
      .order("created_at", { ascending: false });
    if (result.error) return { ok: false, message: applicationError(result.error), rows: [] };
    return { ok: true, rows: result.data || [] };
  } catch {
    return { ok: false, rows: [] };
  }
}

export async function reviewAdminApplication(id, decision) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isSuperAdmin()) return { ok: false, message: t("只有最高管理者可以審核申請。") };
  if (decision !== "approved" && decision !== "rejected") {
    return { ok: false, message: t("審核結果不對。") };
  }
  try {
    const supabase = await sdk();
    const result = await supabase.rpc("review_admin_application", {
      application_id: id,
      decision,
    });
    if (result.error) return { ok: false, message: applicationError(result.error) };
    return { ok: true, row: result.data };
  } catch {
    return { ok: false, message: t("沒有審核成。") };
  }
}

export async function setOutfitListed(id, listed) {
  if (!isConfigured()) return { ok: false, message: t("沒有接上 Supabase。") };
  if (!isOutfitEditor()) return { ok: false, message: t("只有內容編輯或管理者可以上架穿搭。") };
  try {
    const supabase = await sdk();
    const result = await supabase.from("outfits").update({ listed: Boolean(listed) }).eq("id", id).select("id, name, slug, image, listed, created_at").maybeSingle();
    if (result.error) return { ok: false, message: outfitError(result.error) };
    if (!result.data) return { ok: false, message: t("沒有改成。") };
    return { ok: true, row: result.data };
  } catch {
    return { ok: false, message: t("沒有改成。") };
  }
}
