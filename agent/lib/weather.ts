export interface Place {
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
}

/** Splits "Cairns, Queensland" into the name to search for and the region it must be in. */
export function splitPlace(place: string): { name: string; region: string[] } {
  const [name = "", ...region] = place.split(",").map((part) => part.trim());
  return { name, region: region.filter(Boolean) };
}

/** First match in the named region. Null rather than a same-named town somewhere else. */
export function pickPlace(places: Place[], region: string[]): Place | null {
  return (
    places.find(({ admin1, country, country_code }) =>
      region.every((part) =>
        [admin1, country, country_code].some((area) => area?.toLowerCase() === part.toLowerCase()),
      ),
    ) ?? null
  );
}

export function placeLabel({ name, admin1, country }: Place): string {
  return [name, admin1, country].filter(Boolean).join(", ");
}

/** Turns Open-Meteo's one-array-per-field block into one object per row. */
export function toRows(block: Record<string, unknown[]>): Record<string, unknown>[] {
  return (block.time ?? []).map((_, row) =>
    Object.fromEntries(Object.entries(block).map(([field, values]) => [field, values[row]])),
  );
}

const CONDITIONS: Record<number, string> = {
  0: "clear",
  1: "mostly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "fog",
  48: "freezing fog",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  56: "light freezing drizzle",
  57: "freezing drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  66: "light freezing rain",
  67: "freezing rain",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  77: "snow grains",
  80: "light showers",
  81: "showers",
  82: "violent showers",
  85: "light snow showers",
  86: "heavy snow showers",
  95: "thunderstorm",
  96: "thunderstorm with hail",
  99: "thunderstorm with heavy hail",
};

/** Replaces the numeric WMO weather code with words. */
export function withConditions({ weather_code, ...row }: Record<string, unknown>) {
  return { ...row, conditions: CONDITIONS[Number(weather_code)] ?? "unknown" };
}
