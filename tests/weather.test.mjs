import test from "node:test";
import assert from "node:assert/strict";
import {
  wmoInfo, parseWeather, isFresh, formatTemp, timeAgo, pickLocation,
  geocodeUrl, parseGeocoding, applyLocation, parseForecast, nextHours, forecastDays,
} from "../js/lib/weather.js";

test("parseWeather valida y normaliza la respuesta", () => {
  const ok = parseWeather({
    current: {
      time: "2026-12-19T15:00", temperature_2m: 23.4, apparent_temperature: 22,
      weather_code: 1, is_day: 1, relative_humidity_2m: 55, wind_speed_10m: 12,
    },
  });
  assert.deepEqual(ok, {
    temp: 23.4, feels: 22, code: 1, isDay: true, humidity: 55, wind: 12, time: "2026-12-19T15:00",
  });

  assert.equal(parseWeather(null), null);
  assert.equal(parseWeather({}), null);
  assert.equal(parseWeather({ current: {} }), null);

  const min = parseWeather({ current: { temperature_2m: 0, is_day: 0 } });
  assert.equal(min.code, 3);
  assert.equal(min.isDay, false);
  assert.equal(min.feels, null);
  assert.equal(min.time, null);
});

test("wmoInfo traduce códigos, día/noche y desconocidos", () => {
  assert.deepEqual(wmoInfo(0, true), { label: "Despejado", icon: "lucide:sun" });
  assert.deepEqual(wmoInfo(0, false), { label: "Despejado", icon: "lucide:moon" });
  assert.equal(wmoInfo(95).icon, "lucide:cloud-lightning");
  assert.deepEqual(wmoInfo(1234), { label: "Nublado", icon: "lucide:cloud" });
});

test("isFresh respeta el TTL y relojes raros", () => {
  const now = 1_000_000;
  assert.equal(isFresh(now - 1000, now, 5000), true);
  assert.equal(isFresh(now - 5000, now, 5000), false);
  assert.equal(isFresh(now + 1000, now, 5000), false);
  assert.equal(isFresh(null, now, 5000), false);
});

test("formatTemp redondea, convierte a °F y tolera basura", () => {
  assert.equal(formatTemp(23.6), "24°");
  assert.equal(formatTemp(-3.4), "-3°");
  assert.equal(formatTemp(0, "f"), "32°");
  assert.equal(formatTemp(23.6, "f"), "74°");
  assert.equal(formatTemp(NaN), "—");
  assert.equal(formatTemp(undefined), "—");
});

test("timeAgo usa buckets de fiabilidad", () => {
  const now = 10 * 24 * 60 * 60 * 1000;
  assert.equal(timeAgo(now - 60 * 1000, now), "hace instantes");
  assert.equal(timeAgo(now - 15 * 60 * 1000, now), "hace 15 min");
  assert.equal(timeAgo(now - 59 * 60 * 1000, now), "hace 59 min");
  assert.equal(timeAgo(now - 60 * 60 * 1000, now), "hace 1 h");
  assert.equal(timeAgo(now - 23 * 60 * 60 * 1000, now), "hace 23 h");
  assert.equal(timeAgo(now - 24 * 60 * 60 * 1000, now), "hace 1 d");
  assert.equal(timeAgo(now + 5000, now), "hace instantes");
});

test("pickLocation prefiere IP válida y cae a config", () => {
  const fallback = { city: "Buenos Aires", lat: -34.6, lon: -58.4 };
  assert.deepEqual(
    pickLocation({ latitude: 40.4, longitude: -3.7, cityName: "Madrid" }, fallback),
    { lat: 40.4, lon: -3.7, city: "Madrid" },
  );
  assert.deepEqual(
    pickLocation({ latitude: 40.4, longitude: -3.7 }, fallback),
    { lat: 40.4, lon: -3.7, city: "Buenos Aires" },
  );
  assert.deepEqual(pickLocation({}, fallback), fallback);
  assert.deepEqual(pickLocation(null, fallback), fallback);
});

test("geocodeUrl escapa la query y rechaza vacíos", () => {
  assert.equal(
    geocodeUrl("Buenos Aires"),
    "https://geocoding-api.open-meteo.com/v1/search?name=Buenos%20Aires&count=5&language=es&format=json",
  );
  assert.equal(geocodeUrl("  "), null);
  assert.equal(geocodeUrl(null), null);
});

test("parseGeocoding filtra resultados inválidos", () => {
  assert.deepEqual(parseGeocoding(null), []);
  assert.deepEqual(parseGeocoding({ results: [] }), []);
  assert.deepEqual(
    parseGeocoding({
      results: [
        { name: "Madrid", admin1: "Madrid", country: "España", latitude: 40.4, longitude: -3.7 },
        { name: "Sin coords", latitude: "x", longitude: -3.7 },
        null,
        { name: "Córdoba", latitude: -31.4, longitude: -64.2 },
      ],
    }),
    [
      { city: "Madrid", admin1: "Madrid", country: "España", lat: 40.4, lon: -3.7 },
      { city: "Córdoba", admin1: "", country: "", lat: -31.4, lon: -64.2 },
    ],
  );
});

test("applyLocation fija la ciudad y apaga useIp", () => {
  const location = { city: "Buenos Aires", lat: -34.6, lon: -58.4, useIp: true };
  assert.deepEqual(
    applyLocation(location, { city: "Madrid", lat: 40.4, lon: -3.7 }),
    { city: "Madrid", lat: 40.4, lon: -3.7, useIp: false },
  );
  assert.equal(applyLocation(location, null), location);
  assert.equal(applyLocation(location, { city: "X", lat: NaN, lon: 0 }), location);
});

test("parseForecast normaliza hourly/daily y filtra filas sin temp", () => {
  const { hourly, daily } = parseForecast({
    hourly: {
      time: ["2026-12-19T10:00", "2026-12-19T11:00", "2026-12-19T12:00"],
      temperature_2m: [21, null, 23],
      weather_code: [1, 2, 3],
      precipitation_probability: [0, 10, 20],
    },
    daily: {
      time: ["2026-12-19", "2026-12-20"],
      weather_code: [3, 61],
      temperature_2m_max: [25, 22],
      temperature_2m_min: [15, 14],
      precipitation_probability_max: [10, 80],
    },
  });
  assert.deepEqual(hourly, [
    { time: "2026-12-19T10:00", temp: 21, code: 1, pop: 0 },
    { time: "2026-12-19T12:00", temp: 23, code: 3, pop: 20 },
  ]);
  assert.deepEqual(daily, [
    { date: "2026-12-19", code: 3, max: 25, min: 15, pop: 10 },
    { date: "2026-12-20", code: 61, max: 22, min: 14, pop: 80 },
  ]);
  assert.deepEqual(parseForecast(null), { hourly: [], daily: [] });
});

test("nextHours arranca en la hora actual y recorta", () => {
  const hourly = [
    { time: "2026-12-19T09:00", temp: 1 },
    { time: "2026-12-19T10:00", temp: 2 },
    { time: "2026-12-19T11:00", temp: 3 },
    { time: "2026-12-19T12:00", temp: 4 },
  ];
  assert.deepEqual(nextHours(hourly, "2026-12-19T10:30", 2).map((h) => h.temp), [2, 3]);
  assert.deepEqual(nextHours(hourly, "2026-12-19T10:30", 99).length, 3);
  assert.deepEqual(nextHours(hourly, "2020-01-01T00:00", 2).map((h) => h.temp), [1, 2]);
  assert.deepEqual(nextHours(hourly, null, 2).map((h) => h.temp), [1, 2]);
});

test("forecastDays recorta sin romper", () => {
  assert.deepEqual(forecastDays([1, 2, 3], 2), [1, 2]);
  assert.deepEqual(forecastDays([], 5), []);
});
