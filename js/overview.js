const TAIPEI = "Asia/Taipei";

export function taipeiDay(time) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TAIPEI,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function shiftDay(iso, days) {
  const time = Date.parse(`${iso}T00:00:00+08:00`);
  if (Number.isNaN(time)) return "";
  return taipeiDay(time + days * 86400000);
}

export function monthRange(now = new Date()) {
  const today = taipeiDay(now.getTime());
  const [year, month] = today.split("-").map(Number);
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const next = month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const end = taipeiDay(Date.parse(`${next}T00:00:00+08:00`) - 86400000);
  return { start, end };
}

export function presetRange(preset, now = new Date()) {
  const today = taipeiDay(now.getTime());
  if (preset === "today") return { start: today, end: today };
  if (preset === "7") return { start: shiftDay(today, -6), end: today };
  if (preset === "30") return { start: shiftDay(today, -29), end: today };
  if (preset === "all") return { start: "", end: "" };
  return monthRange(now);
}

function within(iso, start, end) {
  const day = taipeiDay(iso);
  if (!day) return false;
  if (start && day < start) return false;
  if (end && day > end) return false;
  return true;
}

function eachDay(start, end) {
  const days = [];
  if (!start || !end || start > end) return days;
  let cursor = Date.parse(`${start}T00:00:00+08:00`);
  const last = Date.parse(`${end}T00:00:00+08:00`);
  while (cursor <= last && days.length < 800) {
    days.push(taipeiDay(cursor));
    cursor += 86400000;
  }
  return days;
}

function weekStart(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function groupTrend(days, mode) {
  if (mode === "day") return days;
  const totals = new Map();
  days.forEach((point) => {
    const key = mode === "month" ? point.day.slice(0, 7) : weekStart(point.day);
    totals.set(key, (totals.get(key) || 0) + point.amount);
  });
  return [...totals.entries()].map(([day, amount]) => ({ day, amount }));
}

function lineAmount(item) {
  const amount = Number(item && item.price);
  return Number.isFinite(amount) ? amount : 0;
}

function pieceKey(item) {
  const slug = item && item.slug ? String(item.slug).trim() : "";
  if (slug) return slug;
  const name = item && item.name ? String(item.name).trim() : "";
  return name || "uncategorized";
}

function pieceName(item, products) {
  const slug = item && item.slug ? String(item.slug).trim() : "";
  const product = slug ? products.find((row) => row.slug === slug) : null;
  if (product && product.name) return String(product.name);
  if (item && item.name) return String(item.name);
  return slug || "uncategorized";
}

function approved(order) {
  return order.status === "approved" || order.status === "recorded";
}

function paid(order) {
  if (order.payment_status === "confirmed") return true;
  return !order.payment_status && approved(order);
}

function paidAt(order) {
  return order.approved_at || order.created_at;
}

const MEMBERSHIP_TIERS = [
  { key: "customer", tier: "一般顧客" },
  { key: "member", tier: "一般會員" },
  { key: "premium", tier: "高級" },
];

function membershipSlices(orders, profiles, start, end) {
  const people = new Map();
  (Array.isArray(profiles) ? profiles : []).forEach((profile) => {
    if (profile && profile.id) people.set(profile.id, profile);
  });
  const seen = new Set();
  const counts = { 一般顧客: 0, 一般會員: 0, 高級: 0 };
  orders.forEach((order) => {
    if (!paid(order) || !order.customer_id || seen.has(order.customer_id)) return;
    if (!within(paidAt(order), start, end)) return;
    const profile = people.get(order.customer_id);
    if (!profile || profile.role !== "customer") return;
    if (!Object.prototype.hasOwnProperty.call(counts, profile.tier)) return;
    seen.add(order.customer_id);
    counts[profile.tier] += 1;
  });
  return MEMBERSHIP_TIERS.map((row) => ({
    key: row.key,
    tier: row.tier,
    count: counts[row.tier],
  }));
}

export function analyze(orders, range, products, profiles) {
  const rows = Array.isArray(orders) ? orders : [];
  const list = Array.isArray(products) ? products : [];
  const start = range.start || "";
  const end = range.end || "";
  const salesOrders = [];
  let skipped = 0;
  rows.forEach((order) => {
    if (!approved(order)) return;
    if (!order.approved_at) {
      skipped += 1;
      return;
    }
    if (within(order.approved_at, start, end)) salesOrders.push(order);
  });
  let sales = 0;
  let units = 0;
  const byPiece = new Map();
  list.forEach((product) => {
    if (!product || !product.slug) return;
    byPiece.set(String(product.slug), {
      slug: String(product.slug),
      name: String(product.name || product.slug),
      amount: 0,
    });
  });
  const byDay = new Map();
  salesOrders.forEach((order) => {
    const day = taipeiDay(order.approved_at);
    const items = Array.isArray(order.items) ? order.items : [];
    items.forEach((item) => {
      const amount = lineAmount(item);
      const qty = Number(item && item.qty);
      sales += amount;
      if (Number.isFinite(qty) && qty > 0) units += qty;
      const key = pieceKey(item);
      const row = byPiece.get(key) || {
        slug: item && item.slug ? String(item.slug) : "",
        name: pieceName(item, list),
        amount: 0,
      };
      row.amount += amount;
      if (!row.name) row.name = pieceName(item, list);
      byPiece.set(key, row);
      byDay.set(day, (byDay.get(day) || 0) + amount);
    });
  });
  const approvedCount = salesOrders.length;
  const average = approvedCount ? Math.round(sales / approvedCount) : 0;
  const pendingCount = rows.filter((order) => order.status === "pending" && within(order.created_at, start, end)).length;
  const categories = [...byPiece.values()]
    .filter((row) => row.slug || row.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const membership = membershipSlices(rows, profiles, start, end);
  let trendStart = start;
  let trendEnd = end;
  if (!trendStart || !trendEnd) {
    const days = salesOrders.map((order) => taipeiDay(order.approved_at)).filter(Boolean).sort();
    trendStart = days[0] || "";
    trendEnd = days[days.length - 1] || "";
  }
  const daily = eachDay(trendStart, trendEnd).map((day) => ({ day, amount: byDay.get(day) || 0 }));
  const trendMode = daily.length > 90 ? "month" : daily.length > 31 ? "week" : "day";
  const trend = groupTrend(daily, trendMode);
  const waiting = rows.filter((order) => order.status === "pending").length;
  return {
    sales,
    units,
    approvedCount,
    average,
    pendingCount,
    skipped,
    categories,
    membership,
    trend,
    trendMode,
    waiting,
  };
}
