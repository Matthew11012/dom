import assert from "node:assert/strict";
import { test } from "node:test";
import { pickPlace, splitPlace, toRows, withConditions } from "../agent/lib/weather.ts";

const places = [
  { name: "Brisbane", admin1: "California", country: "United States", country_code: "US", latitude: 37, longitude: -122 },
  { name: "Brisbane", admin1: "Queensland", country: "Australia", country_code: "AU", latitude: -27, longitude: 153 },
];

test("picks the place in the named region, never a namesake", () => {
  assert.deepEqual(splitPlace("Brisbane, Queensland, AU"), { name: "Brisbane", region: ["Queensland", "AU"] });
  assert.equal(pickPlace(places, ["queensland", "AU"])?.latitude, -27);
  assert.equal(pickPlace(places, [])?.latitude, 37);
  assert.equal(pickPlace(places, ["France"]), null);
});

test("turns Open-Meteo columns into readable rows", () => {
  const rows = toRows({ time: ["06:00", "07:00"], weather_code: [0, 61] }).map(withConditions);
  assert.deepEqual(rows, [
    { time: "06:00", conditions: "clear" },
    { time: "07:00", conditions: "light rain" },
  ]);
  assert.deepEqual(toRows({}), []);
});
