import test from "node:test";
import assert from "node:assert/strict";
import {
  wmoInfo, parseWeather, isFresh, formatTemp, timeAgo, pickLocation,
} from "../js/lib/weather.js";

test("parseWeather valida y normaliza la respuesta", () => {
  const ok = parseWeather({
    current: {
      temperature_2m: 23.4, apparent_temperature: 22, weather_code: 1,
      is_day: 1, relative_humidity_2m: 55, wind_speed_10m: 12,
    },
  });
  assert.deepEqual(ok, {
    temp: 23.4, feels: 22, code: 1, isDay: true, humidity: 55, wind: 12,
  });

  assert.equal(parseWeather(null), null);
  assert.equal(parseWeather({}), null);
  assert.equal(parseWeather({ current: {} }), null);

  const min = parseWeather({ current: { temperature_2m: 0, is_day: 0 } });
  assert.equal(min.code, 3);
  assert.equal(min.isDay, false);
  assert.equal(min.feels, null);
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

test("formatTemp redondea y tolera basura", () => {
  assert.equal(formatTemp(23.6), "24°");
  assert.equal(formatTemp(-3.4), "-3°");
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
