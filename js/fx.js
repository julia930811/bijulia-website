const RATES_KEY = "bijulia-fx-er";
const CODE_KEY = "bijulia-currency";
const REFRESH_MS = 24 * 60 * 60 * 1000;
const CODES = ["USD", "EUR", "JPY", "HKD", "CNY", "GBP", "SGD", "AUD", "KRW"];
const SOURCE = "https://open.er-api.com/v6/latest/TWD";

export const currencies = ["TWD", ...CODES];

let state = {
  status: "loading",
  fetchedAt: 0,
  updatedAt: 0,
  rates: { TWD: 1 },
  code: "TWD",
};
const listeners = new Set();
let started = false;
let pending = null;

function emit() {
  listeners.forEach((fn) => fn(state));
}

export function onFx(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function fxState() {
  return state;
}

export function currencyCode() {
  return state.code;
}

export function setCurrency(code) {
  const next = currencies.includes(code) ? code : "TWD";
  if (next === state.code) return;
  state = { ...state, code: next };
  try {
    localStorage.setItem(CODE_KEY, next);
  } catch (error) {
    /* keep the choice for this visit */
  }
  emit();
}

export function convertTwd(amount) {
  if (state.code === "TWD") return null;
  const rate = state.rates[state.code];
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const zero = state.code === "JPY" || state.code === "KRW";
  const value = zero ? Math.round(amount * rate) : Math.round(amount * rate * 100) / 100;
  return { amount: value, code: state.code };
}

function restore() {
  try {
    const saved = localStorage.getItem(CODE_KEY);
    if (currencies.includes(saved)) state = { ...state, code: saved };
    const raw = JSON.parse(localStorage.getItem(RATES_KEY) || "null");
    if (!raw || typeof raw.fetchedAt !== "number" || typeof raw.updatedAt !== "number" || !raw.rates) return;
    const rates = { TWD: 1 };
    CODES.forEach((code) => {
      const value = Number(raw.rates[code]);
      if (Number.isFinite(value) && value > 0) rates[code] = value;
    });
    if (!rates.USD) return;
    state = {
      ...state,
      status: "ready",
      fetchedAt: raw.fetchedAt,
      updatedAt: raw.updatedAt,
      rates,
    };
  } catch (error) {
    /* start from TWD until the next fetch */
  }
}

function save() {
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify({
      fetchedAt: state.fetchedAt,
      updatedAt: state.updatedAt,
      rates: state.rates,
    }));
  } catch (error) {
    /* the rate still applies for this visit */
  }
}

function pick(data) {
  const rates = { TWD: 1 };
  const table = data && data.rates;
  if (!table || data.result !== "success" || data.base_code !== "TWD") return rates;
  CODES.forEach((code) => {
    const value = Number(table[code]);
    if (Number.isFinite(value) && value > 0) rates[code] = value;
  });
  return rates;
}

async function fetchRates() {
  const response = await fetch(SOURCE, { cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

function hasRates() {
  return Boolean(state.rates && state.rates.USD);
}

function cacheAge() {
  return state.fetchedAt ? Date.now() - state.fetchedAt : Infinity;
}

async function run() {
  state = { ...state, status: "loading" };
  emit();
  try {
    const data = await fetchRates();
    const rates = pick(data);
    const updatedAt = Number(data.time_last_update_unix) * 1000;
    if (!rates.USD || !Number.isFinite(updatedAt) || updatedAt <= 0) throw new Error("missing");
    state = {
      ...state,
      status: "ready",
      fetchedAt: Date.now(),
      updatedAt,
      rates,
    };
    save();
  } catch (error) {
    state = { ...state, status: hasRates() ? "stale" : "error" };
  }
  emit();
}

export function refreshRates() {
  if (pending) return pending;
  pending = run().finally(() => {
    pending = null;
  });
  return pending;
}

export function startFx(page) {
  if (started) return;
  started = true;
  restore();
  emit();
  if (page !== "shop") {
    if (!hasRates()) state = { ...state, status: "idle" };
    emit();
    return;
  }
  if (!hasRates() || cacheAge() >= REFRESH_MS) refreshRates();
}
