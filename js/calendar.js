const CACHE_KEY = "bijulia-calendar";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const listeners = new Set();

let state = {
  status: "idle",
  fetchedAt: "",
  source: "",
  sourceUrl: "",
  days: [],
};

let pending = null;

function emit() {
  listeners.forEach((fn) => fn(state));
}

export function calendarState() {
  return state;
}

export function onCalendar(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function taipeiDay(time = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(time));
}

export function addDays(iso, days) {
  const time = Date.parse(`${iso}T00:00:00+08:00`) + days * 86400000;
  return taipeiDay(time);
}

function namedHoliday(day) {
  return Boolean(day && day.isHoliday && day.name);
}

function holidayGroups(days) {
  const groups = [];
  let current = [];
  days.forEach((day) => {
    if (day.isHoliday) {
      current.push(day);
      return;
    }
    if (current.length) groups.push(current);
    current = [];
  });
  if (current.length) groups.push(current);
  return groups;
}

export function upcomingHoliday(days, today = taipeiDay()) {
  const list = Array.isArray(days) ? days : [];
  const windowEnd = addDays(today, 6);
  const inWindow = list.filter((day) => day.date >= today && day.date <= windowEnd);
  const named = inWindow.filter(namedHoliday);
  const consecutive = holidayGroups(list).filter((group) => (
    group.length >= 3 && group.some((day) => day.date >= today && day.date <= windowEnd)
  ));
  if (!named.length && !consecutive.length) return null;
  const marks = [];
  const seen = new Set();
  named.forEach((day) => {
    seen.add(day.date);
    marks.push(day);
  });
  consecutive.forEach((group) => {
    group.forEach((day) => {
      if (day.date < today || day.date > windowEnd || seen.has(day.date)) return;
      seen.add(day.date);
      marks.push(day);
    });
  });
  marks.sort((a, b) => a.date.localeCompare(b.date));
  const workdays = list.filter((day) => day.date > today && !day.isHoliday).map((day) => day.date);
  return {
    holidays: marks,
    shipFrom: workdays[0] || "",
    shipTo: workdays[2] || "",
  };
}

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (!raw || !raw.fetchedAt || !Array.isArray(raw.days) || !raw.days.length) return null;
    const fetched = Date.parse(raw.fetchedAt);
    if (!Number.isFinite(fetched)) return null;
    return {
      fetchedAt: raw.fetchedAt,
      source: raw.source || "",
      sourceUrl: raw.sourceUrl || "",
      days: raw.days,
      age: Date.now() - fetched,
    };
  } catch {
    return null;
  }
}

function saveCache(next) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      fetchedAt: next.fetchedAt,
      source: next.source,
      sourceUrl: next.sourceUrl,
      days: next.days,
    }));
  } catch {
    /* the holiday list still applies for this visit */
  }
}

function coversWindow(days, today = taipeiDay()) {
  const list = Array.isArray(days) ? days : [];
  const needed = [];
  for (let i = 0; i <= 6; i += 1) needed.push(addDays(today, i));
  const have = new Set(list.map((day) => day.date));
  if (!needed.every((date) => have.has(date))) return false;
  const workdays = list.filter((day) => day.date > today && !day.isHoliday);
  return workdays.length >= 3;
}

function cacheReady(cache) {
  return Boolean(cache && cache.age < MAX_AGE_MS && coversWindow(cache.days));
}

function applyCache(cache, status = "ready") {
  state = {
    status,
    fetchedAt: cache.fetchedAt,
    source: cache.source,
    sourceUrl: cache.sourceUrl,
    days: cache.days,
  };
  emit();
  return state;
}

export async function loadCalendar() {
  if (pending) return pending;
  const cached = readCache();
  if (cacheReady(cached)) return applyCache(cached);
  if (state.status === "ready" && cacheReady({ ...state, age: Date.now() - Date.parse(state.fetchedAt) })) {
    return state;
  }
  state = {
    status: "loading",
    fetchedAt: cached ? cached.fetchedAt : "",
    source: cached ? cached.source : "",
    sourceUrl: cached ? cached.sourceUrl : "",
    days: [],
  };
  emit();
  pending = (async () => {
    try {
      const response = await fetch("/api/calendar/", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body || !body.ok || !Array.isArray(body.days) || !body.days.length) {
        state = { status: "error", fetchedAt: "", source: "", sourceUrl: "", days: [] };
        emit();
        return state;
      }
      state = {
        status: "ready",
        fetchedAt: body.fetchedAt || new Date().toISOString(),
        source: body.source || "",
        sourceUrl: body.sourceUrl || "",
        days: body.days,
      };
      saveCache(state);
      emit();
      return state;
    } catch {
      state = { status: "error", fetchedAt: "", source: "", sourceUrl: "", days: [] };
      emit();
      return state;
    } finally {
      pending = null;
    }
  })();
  return pending;
}
