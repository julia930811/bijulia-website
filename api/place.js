const PLACE_ID = "ChIJxW3ORwCpQjQRrR16y2X02RE";
const FIELD_MASK = "id,displayName,formattedAddress,regularOpeningHours,businessStatus,googleMapsUri";

function languageCode(value) {
  return value === "en" ? "en" : "zh-TW";
}

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).json(body);
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    send(res, 405, { ok: false, error: "method" });
    return;
  }
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    send(res, 503, { ok: false, error: "unconfigured" });
    return;
  }
  const lang = languageCode(req.query && req.query.lang);
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(PLACE_ID)}?languageCode=${lang}`;
  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": FIELD_MASK,
      },
    });
  } catch {
    send(res, 502, { ok: false, error: "upstream" });
    return;
  }
  if (!response.ok) {
    send(res, 502, { ok: false, error: "upstream", status: response.status });
    return;
  }
  let place;
  try {
    place = await response.json();
  } catch {
    send(res, 502, { ok: false, error: "upstream" });
    return;
  }
  if (!place || place.id !== PLACE_ID) {
    send(res, 502, { ok: false, error: "mismatch" });
    return;
  }
  const hours = Array.isArray(place.regularOpeningHours && place.regularOpeningHours.weekdayDescriptions)
    ? place.regularOpeningHours.weekdayDescriptions.filter((line) => typeof line === "string" && line.trim())
    : [];
  send(res, 200, {
    ok: true,
    fetchedAt: new Date().toISOString(),
    place: {
      id: place.id,
      name: place.displayName && place.displayName.text ? String(place.displayName.text) : "",
      address: place.formattedAddress ? String(place.formattedAddress) : "",
      hours,
      businessStatus: place.businessStatus ? String(place.businessStatus) : "",
      mapsUrl: place.googleMapsUri ? String(place.googleMapsUri) : "",
    },
  });
};
