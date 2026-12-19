const WMO = {
  0: { label: "Despejado", day: "lucide:sun", night: "lucide:moon" },
  1: { label: "Mayormente despejado", day: "lucide:cloud-sun", night: "lucide:cloud-moon" },
  2: { label: "Parcialmente nublado", day: "lucide:cloud-sun", night: "lucide:cloud-moon" },
  3: { label: "Nublado", day: "lucide:cloud", night: "lucide:cloud" },
  45: { label: "Niebla", day: "lucide:cloud-fog", night: "lucide:cloud-fog" },
  48: { label: "Niebla con escarcha", day: "lucide:cloud-fog", night: "lucide:cloud-fog" },
  51: { label: "Llovizna débil", day: "lucide:cloud-drizzle", night: "lucide:cloud-drizzle" },
  53: { label: "Llovizna", day: "lucide:cloud-drizzle", night: "lucide:cloud-drizzle" },
  55: { label: "Llovizna fuerte", day: "lucide:cloud-drizzle", night: "lucide:cloud-drizzle" },
  56: { label: "Llovizna helada", day: "lucide:cloud-drizzle", night: "lucide:cloud-drizzle" },
  57: { label: "Llovizna helada fuerte", day: "lucide:cloud-drizzle", night: "lucide:cloud-drizzle" },
  61: { label: "Lluvia débil", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  63: { label: "Lluvia", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  65: { label: "Lluvia fuerte", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  66: { label: "Lluvia helada", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  67: { label: "Lluvia helada fuerte", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  71: { label: "Nieve débil", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  73: { label: "Nieve", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  75: { label: "Nieve fuerte", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  77: { label: "Granos de nieve", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  80: { label: "Chubascos débiles", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  81: { label: "Chubascos", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  82: { label: "Chubascos fuertes", day: "lucide:cloud-rain", night: "lucide:cloud-rain" },
  85: { label: "Chubascos de nieve", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  86: { label: "Chubascos de nieve fuertes", day: "lucide:cloud-snow", night: "lucide:cloud-snow" },
  95: { label: "Tormenta", day: "lucide:cloud-lightning", night: "lucide:cloud-lightning" },
  96: { label: "Tormenta con granizo", day: "lucide:cloud-lightning", night: "lucide:cloud-lightning" },
  99: { label: "Tormenta con granizo fuerte", day: "lucide:cloud-lightning", night: "lucide:cloud-lightning" },
};

export function wmoInfo(code, isDay = true) {
  const entry = WMO[code] ?? WMO[3];
  return { label: entry.label, icon: isDay ? entry.day : entry.night };
}

export function parseWeather(json) {
  const c = json?.current;
  if (!c || typeof c.temperature_2m !== "number") return null;
  return {
    temp: c.temperature_2m,
    feels: typeof c.apparent_temperature === "number" ? c.apparent_temperature : null,
    code: typeof c.weather_code === "number" ? c.weather_code : 3,
    isDay: c.is_day !== 0,
    humidity: typeof c.relative_humidity_2m === "number" ? c.relative_humidity_2m : null,
    wind: typeof c.wind_speed_10m === "number" ? c.wind_speed_10m : null,
  };
}

export function isFresh(at, now, ttlMs) {
  return typeof at === "number" && now >= at && now - at < ttlMs;
}

export function formatTemp(temp, unit = "c") {
  if (!Number.isFinite(temp)) return "—";
  const value = unit === "f" ? (temp * 9) / 5 + 32 : temp;
  return `${Math.round(value)}°`;
}

export function geocodeUrl(query) {
  const q = String(query ?? "").trim();
  if (!q) return null;
  return "https://geocoding-api.open-meteo.com/v1/search"
    + `?name=${encodeURIComponent(q)}&count=5&language=es&format=json`;
}

export function parseGeocoding(json) {
  const results = Array.isArray(json?.results) ? json.results : [];
  return results
    .filter((r) => r && r.name && typeof r.latitude === "number" && typeof r.longitude === "number")
    .map((r) => ({
      city: String(r.name),
      admin1: r.admin1 ? String(r.admin1) : "",
      country: r.country ? String(r.country) : "",
      lat: r.latitude,
      lon: r.longitude,
    }));
}

export function applyLocation(location, place) {
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)) return location;
  return { ...location, city: place.city, lat: place.lat, lon: place.lon, useIp: false };
}

export function parseForecast(json) {
  const h = json?.hourly ?? {};
  const d = json?.daily ?? {};

  const hourly = (Array.isArray(h.time) ? h.time : [])
    .map((time, i) => ({
      time,
      temp: typeof h.temperature_2m?.[i] === "number" ? h.temperature_2m[i] : null,
      code: typeof h.weather_code?.[i] === "number" ? h.weather_code[i] : null,
      pop: typeof h.precipitation_probability?.[i] === "number" ? h.precipitation_probability[i] : null,
    }))
    .filter((it) => it.temp != null);

  const daily = (Array.isArray(d.time) ? d.time : []).map((date, i) => ({
    date,
    code: typeof d.weather_code?.[i] === "number" ? d.weather_code[i] : null,
    max: typeof d.temperature_2m_max?.[i] === "number" ? d.temperature_2m_max[i] : null,
    min: typeof d.temperature_2m_min?.[i] === "number" ? d.temperature_2m_min[i] : null,
    pop: typeof d.precipitation_probability_max?.[i] === "number" ? d.precipitation_probability_max[i] : null,
  }));

  return { hourly, daily };
}

export function nextHours(hourly, now, count) {
  const pad = (v) => String(v).padStart(2, "0");
  const prefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}`;
  const i = hourly.findIndex((it) => String(it.time ?? "").startsWith(prefix));
  const start = i === -1 ? 0 : i;
  return hourly.slice(start, start + count);
}

export function forecastDays(daily, count) {
  return daily.slice(0, count);
}

export function timeAgo(at, now) {
  const diff = Math.max(0, now - at);
  const min = Math.floor(diff / 60000);
  if (min < 15) return "hace instantes";
  if (min < 60) return `hace ${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

export function pickLocation(ipData, fallback) {
  const lat = ipData?.latitude;
  const lon = ipData?.longitude;
  if (typeof lat === "number" && typeof lon === "number") {
    return {
      lat,
      lon,
      city: String(ipData.cityName ?? ipData.city ?? "").trim() || fallback.city,
    };
  }
  return { lat: fallback.lat, lon: fallback.lon, city: fallback.city };
}
