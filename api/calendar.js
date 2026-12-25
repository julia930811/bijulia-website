const DATASET = "https://data.gov.tw/api/v2/rest/dataset/14718";
const SOURCE = "行政院人事行政總處 中華民國政府行政機關辦公日曆表";
const SOURCE_URL = "https://data.gov.tw/dataset/14718";

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).json(body);
}

function taipeiDay(time = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(time));
}

function addDays(iso, days) {
  const time = Date.parse(`${iso}T00:00:00+08:00`) + days * 86400000;
  return taipeiDay(time);
}

function rocYear(western) {
  return western - 1911;
}

function pickCsv(distributions, roc) {
  const label = `${roc}年`;
  const matches = (Array.isArray(distributions) ? distributions : []).filter((row) => {
    const desc = String(row && row.resourceDescription || "");
    return desc.includes(label) && !/Google/i.test(desc) && row.resourceDownloadUrl;
  });
  if (!matches.length) return null;
  matches.sort((a, b) => String(a.resourceQualityCheckTime || "").localeCompare(String(b.resourceQualityCheckTime || "")));
  return matches[matches.length - 1];
}

function decodeCsv(buffer, encoding) {
  const enc = String(encoding || "UTF-8").toUpperCase();
  if (enc.includes("BIG5") || enc.includes("BIG-5")) return new TextDecoder("big5").decode(buffer);
  return new TextDecoder("utf-8").decode(buffer);
}

function parseCsv(text) {
  const lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  const rows = [];
  lines.forEach((line, index) => {
    if (index === 0 && /西元日期|date/i.test(line)) return;
    const parts = line.split(",");
    if (parts.length < 3) return;
    const raw = parts[0].trim();
    const iso = /^\d{8}$/.test(raw)
      ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
      : raw.replace(/\//g, "-");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    rows.push({
      date: iso,
      week: parts[1].trim(),
      isHoliday: parts[2].trim() === "2",
      name: (parts[3] || "").trim(),
    });
  });
  return rows;
}

async function readJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("dataset");
  return response.json();
}

async function readCsv(url, encoding) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("csv");
  const buffer = await response.arrayBuffer();
  return parseCsv(decodeCsv(buffer, encoding));
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    send(res, 405, { ok: false, error: "method" });
    return;
  }
  const today = taipeiDay();
  const start = today;
  const end = addDays(today, 21);
  const years = [...new Set([start.slice(0, 4), end.slice(0, 4)].map(Number))];
  try {
    const dataset = await readJson(DATASET);
    const distributions = dataset && dataset.result && dataset.result.distribution;
    if (!dataset || dataset.success !== true || !Array.isArray(distributions)) {
      send(res, 502, { ok: false, error: "upstream" });
      return;
    }
    const days = [];
    const sourceTimes = [];
    for (const year of years) {
      const file = pickCsv(distributions, rocYear(year));
      if (!file) {
        send(res, 502, { ok: false, error: "missing-year", year });
        return;
      }
      if (file.resourceQualityCheckTime) sourceTimes.push(String(file.resourceQualityCheckTime));
      const rows = await readCsv(file.resourceDownloadUrl, file.resourceCharacterEncoding);
      if (rows.length < 360) {
        send(res, 502, { ok: false, error: "incomplete", year });
        return;
      }
      rows.forEach((row) => {
        if (row.date >= start && row.date <= end) days.push(row);
      });
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
    if (!days.length) {
      send(res, 502, { ok: false, error: "empty" });
      return;
    }
    sourceTimes.sort();
    send(res, 200, {
      ok: true,
      fetchedAt: new Date().toISOString(),
      sourceUpdatedAt: sourceTimes[sourceTimes.length - 1] || dataset.result.modifiedDate || "",
      source: SOURCE,
      sourceUrl: SOURCE_URL,
      start,
      end,
      days,
    });
  } catch {
    send(res, 502, { ok: false, error: "upstream" });
  }
};
