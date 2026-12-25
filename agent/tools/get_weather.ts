import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  pickPlace,
  placeLabel,
  splitPlace,
  toRows,
  withConditions,
  type Place,
} from "#lib/weather.js";

interface Forecast {
  timezone: string;
  current: Record<string, unknown>;
  daily: Record<string, unknown[]>;
  hourly?: Record<string, unknown[]>;
}

const HOURLY =
  "weather_code,temperature_2m,apparent_temperature,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m";

export default defineTool({
  description:
    "Weather now and the daily forecast for a place, up to 14 days ahead. Set `hourlyDate` to add an hour-by-hour forecast for one day. Times are local to the place. Units: °C, km/h, mm. Data from Open-Meteo.",
  inputSchema: z.object({
    place: z
      .string()
      .min(2)
      .max(80)
      .default("Brisbane, Queensland")
      .describe("Town or city, with its state or country if it could be ambiguous, such as 'Cairns, Queensland'."),
    days: z.number().int().min(1).max(14).default(3).describe("Days to cover, counting today as 1."),
    hourlyDate: z.iso.date().optional().describe("One date within those days, as YYYY-MM-DD."),
  }),
  async execute({ place, days, hourlyDate }, ctx) {
    const { name, region } = splitPlace(place);
    const { results = [] } = await getJson<{ results?: Place[] }>(
      "https://geocoding-api.open-meteo.com/v1/search",
      { name, count: "20", language: "en" },
      ctx.abortSignal,
    );
    const match = pickPlace(results, region);
    if (!match) {
      const others = results.slice(0, 5).map(placeLabel).join("; ");
      throw new Error(`No place found for "${place}".${others ? ` Similar: ${others}.` : ""}`);
    }

    const forecast = await getJson<Forecast>(
      "https://api.open-meteo.com/v1/forecast",
      {
        latitude: String(match.latitude),
        longitude: String(match.longitude),
        timezone: "auto",
        forecast_days: String(days),
        current:
          "weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m",
        daily:
          "weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset",
        ...(hourlyDate && { hourly: HOURLY }),
      },
      ctx.abortSignal,
    );
    const hourly = toRows(forecast.hourly ?? {}).filter(({ time }) =>
      String(time).startsWith(hourlyDate ?? ""),
    );
    if (hourlyDate && hourly.length === 0) {
      throw new Error(`${hourlyDate} is not within the next ${days} days. Raise \`days\` (max 14).`);
    }
    return {
      place: placeLabel(match),
      timezone: forecast.timezone,
      now: withConditions(forecast.current),
      daily: toRows(forecast.daily).map(withConditions),
      ...(hourlyDate && { hourly: hourly.map(withConditions) }),
    };
  },
});

async function getJson<T>(
  base: string,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(`${base}?${new URLSearchParams(params)}`, { signal });
  if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}.`);
  return (await response.json()) as T;
}
