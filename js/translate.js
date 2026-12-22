const cache = new Map();

function decode(text) {
  return String(text || "")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function fromMemory(text, from, to) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("memory");
  const data = await response.json();
  const translated = decode(data?.responseData?.translatedText || "").trim();
  if (!translated || Number(data?.responseStatus) !== 200) throw new Error("memory");
  if (translated.toLowerCase() === text.toLowerCase() && from !== to) return translated;
  return translated;
}

async function fromGoogle(text, from, to) {
  const sl = from === "zh-TW" ? "zh-TW" : "en";
  const tl = to === "zh-TW" ? "zh-TW" : "en";
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("google");
  const data = await response.json();
  const translated = Array.isArray(data?.[0])
    ? data[0].map((part) => (Array.isArray(part) ? part[0] : "")).join("").trim()
    : "";
  if (!translated) throw new Error("google");
  return translated;
}

export async function translateText(text, from, to) {
  const source = String(text || "").trim();
  if (!source) return "";
  const key = `${from}|${to}|${source}`;
  if (cache.has(key)) return cache.get(key);
  let translated = "";
  try {
    translated = await fromMemory(source, from, to);
  } catch {
    translated = await fromGoogle(source, from, to);
  }
  cache.set(key, translated);
  return translated;
}
