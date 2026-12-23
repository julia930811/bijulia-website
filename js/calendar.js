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

export async function loadCalendar() {
  if (pending) return pending;
  if (state.status === "ready" && state.days.length) return state;
  state = { status: "loading", fetchedAt: "", source: "", sourceUrl: "", days: [] };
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
