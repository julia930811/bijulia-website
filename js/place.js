const listeners = new Set();

let state = {
  status: "idle",
  lang: "",
  fetchedAt: "",
  place: null,
};

let pending = "";

function emit() {
  listeners.forEach((fn) => fn(state));
}

export function placeState() {
  return state;
}

export function onPlace(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function loadPlace(lang) {
  const code = lang === "en" ? "en" : "zh-TW";
  if (pending === code && (state.status === "loading" || state.status === "ready")) return state;
  pending = code;
  state = { status: "loading", lang: code, fetchedAt: "", place: null };
  emit();
  try {
    const response = await fetch(`/api/place/?lang=${encodeURIComponent(code)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body || !body.ok || !body.place) {
      state = { status: "error", lang: code, fetchedAt: "", place: null };
      emit();
      return state;
    }
    state = {
      status: "ready",
      lang: code,
      fetchedAt: body.fetchedAt || new Date().toISOString(),
      place: body.place,
    };
    emit();
    return state;
  } catch {
    state = { status: "error", lang: code, fetchedAt: "", place: null };
    emit();
    return state;
  }
}
