import type { ListItem, PluginContext, ViewResult } from "@gbook-launcher/api";

interface GeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

interface GeocodingResponse {
  results?: GeoResult[];
}

interface ForecastResponse {
  timezone?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    is_day?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
}

const HOME_CITY_KEY = "wx_home_city_v1";
const USER_AGENT = "gbook-launcher-weather-glance/1.0";

const SAMPLE_CITIES = [
  "San Francisco",
  "New York",
  "London",
  "Tokyo",
  "Paris",
  "Sydney",
];

function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

function kmhToMph(kmh: number): number {
  return kmh * 0.621371;
}

function compassDirection(deg?: number): string {
  if (typeof deg !== "number" || Number.isNaN(deg)) return "";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx] || "N";
}

function describeWeatherCode(code?: number, isDay = 1): { emoji: string; label: string } {
  switch (code) {
    case 0:
      return { emoji: isDay ? "☀️" : "🌙", label: "Clear sky" };
    case 1:
      return { emoji: isDay ? "🌤️" : "🌙", label: "Mainly clear" };
    case 2:
      return { emoji: "⛅", label: "Partly cloudy" };
    case 3:
      return { emoji: "☁️", label: "Overcast" };
    case 45:
    case 48:
      return { emoji: "🌫️", label: "Fog" };
    case 51:
    case 53:
    case 55:
      return { emoji: "🌦️", label: "Drizzle" };
    case 56:
    case 57:
      return { emoji: "🌧️", label: "Freezing drizzle" };
    case 61:
      return { emoji: "🌦️", label: "Light rain" };
    case 63:
      return { emoji: "🌧️", label: "Moderate rain" };
    case 65:
      return { emoji: "🌧️", label: "Heavy rain" };
    case 66:
    case 67:
      return { emoji: "🌧️", label: "Freezing rain" };
    case 71:
    case 73:
    case 75:
    case 77:
      return { emoji: "❄️", label: "Snow" };
    case 80:
    case 81:
    case 82:
      return { emoji: "🌦️", label: "Rain showers" };
    case 85:
    case 86:
      return { emoji: "🌨️", label: "Snow showers" };
    case 95:
      return { emoji: "⛈️", label: "Thunderstorm" };
    case 96:
    case 99:
      return { emoji: "⛈️", label: "Thunderstorm with hail" };
    default:
      return { emoji: "🌡️", label: "Unknown" };
  }
}

function formatLocationLabel(geo: GeoResult): string {
  const parts = [geo.name];
  if (geo.admin1 && geo.admin1 !== geo.name) parts.push(geo.admin1);
  if (geo.country) parts.push(geo.country);
  return parts.join(", ");
}

function formatDayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

async function getHomeCity(): Promise<string | null> {
  try {
    const val = await host.storage.get(HOME_CITY_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

async function setHomeCity(city: string): Promise<void> {
  await host.storage.set(HOME_CITY_KEY, city);
}

async function geocodeCity(name: string): Promise<GeoResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    name
  )}&count=5&language=en&format=json`;
  const res = await host.fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Geocoding API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as GeocodingResponse;
  return data.results ?? [];
}

async function fetchForecast(lat: number, lon: number): Promise<ForecastResponse> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}` +
    `&longitude=${encodeURIComponent(String(lon))}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=5`;

  const res = await host.fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Forecast API returned HTTP ${res.status}`);
  }
  return (await res.json()) as ForecastResponse;
}

async function renderWeatherForQuery(queryInput: string): Promise<ViewResult> {
  const trimmed = queryInput.trim();
  const savedHome = await getHomeCity();
  const cityToLookup = trimmed || savedHome || "";

  if (!cityToLookup) {
    const items: ListItem[] = SAMPLE_CITIES.map((city) => ({
      id: `sample:${city}`,
      title: `Pin & View Weather for ${city}`,
      subtitle: "Press Enter to set as default home city and fetch live forecast",
      accessories: ["Pin Home"],
      detailMarkdown: [
        "# Weather Glance",
        "",
        "Type any city after `wx ` (e.g. `wx Seattle`, `wx London`, `wx Tokyo`).",
        "",
        "Or press **Enter** on a city below to pin it as your default home city so `wx` opens your local forecast immediately.",
      ].join("\n"),
      actions: [
        {
          title: `Pin ${city} as Home City`,
          shortcut: "↵",
          onAction: { type: "callback", handlerId: `pin:${city}` },
        },
      ],
    }));

    return {
      type: "list",
      placeholder: "Enter a city name (e.g. Tokyo, London, San Francisco)...",
      items,
    };
  }

  try {
    const locations = await geocodeCity(cityToLookup);
    if (locations.length === 0) {
      return {
        type: "list",
        placeholder: "Enter a city name...",
        items: [
          {
            id: "wx-not-found",
            title: `City not found: "${cityToLookup}"`,
            subtitle: "Check spelling or try adding country (e.g. Paris France)",
            accessories: ["Not Found"],
            actions: [
              {
                title: "Search Weather in Browser",
                shortcut: "↵",
                onAction: {
                  type: "openUrl",
                  url: `https://www.google.com/search?q=${encodeURIComponent(
                    `weather ${cityToLookup}`
                  )}`,
                },
              },
            ],
          },
        ],
      };
    }

    const primary = locations[0];
    const forecast = await fetchForecast(primary.latitude, primary.longitude);
    const current = forecast.current;
    const daily = forecast.daily;

    const tempC = current?.temperature_2m ?? 0;
    const tempF = cToF(tempC);
    const feelsC = current?.apparent_temperature ?? tempC;
    const feelsF = cToF(feelsC);
    const humidity = current?.relative_humidity_2m ?? 0;
    const windKmh = current?.wind_speed_10m ?? 0;
    const windMph = kmhToMph(windKmh);
    const windDir = compassDirection(current?.wind_direction_10m);
    const cond = describeWeatherCode(current?.weather_code, current?.is_day ?? 1);
    const locLabel = formatLocationLabel(primary);
    const isPinnedHome =
      savedHome !== null &&
      savedHome.toLowerCase() === primary.name.toLowerCase();

    const summaryText = `${locLabel}: ${cond.label}, ${Math.round(tempF)}°F (${Math.round(
      tempC
    )}°C), feels like ${Math.round(feelsF)}°F (${Math.round(
      feelsC
    )}°C), Humidity ${humidity}%, Wind ${Math.round(windMph)} mph (${Math.round(
      windKmh
    )} km/h) ${windDir}`.trim();

    const mdLines: string[] = [
      `# ${cond.emoji} ${locLabel}`,
      "",
      `## ${Math.round(tempF)}°F / ${Math.round(tempC)}°C — ${cond.label}`,
      "",
      `- **Feels Like:** ${Math.round(feelsF)}°F / ${Math.round(feelsC)}°C`,
      `- **Humidity:** ${humidity}%`,
      `- **Wind:** ${Math.round(windMph)} mph (${Math.round(windKmh)} km/h)${
        windDir ? ` ${windDir}` : ""
      }`,
    ];
    if (forecast.timezone) {
      mdLines.push(`- **Timezone:** \`${forecast.timezone}\``);
    }

    const dates = daily?.time ?? [];
    const maxTemps = daily?.temperature_2m_max ?? [];
    const minTemps = daily?.temperature_2m_min ?? [];
    const codes = daily?.weather_code ?? [];
    const rainProbs = daily?.precipitation_probability_max ?? [];

    if (dates.length > 0) {
      mdLines.push(
        "",
        "## 5-Day Forecast",
        "",
        "| Day | Condition | High | Low | Rain |",
        "| --- | --- | ---: | ---: | ---: |"
      );
      for (let i = 0; i < Math.min(5, dates.length); i++) {
        const dayCond = describeWeatherCode(codes[i], 1);
        const hiC = maxTemps[i];
        const loC = minTemps[i];
        const hiStr =
          typeof hiC === "number"
            ? `${Math.round(cToF(hiC))}°F / ${Math.round(hiC)}°C`
            : "—";
        const loStr =
          typeof loC === "number"
            ? `${Math.round(cToF(loC))}°F / ${Math.round(loC)}°C`
            : "—";
        const rainStr =
          typeof rainProbs[i] === "number" ? `${rainProbs[i]}%` : "—";
        mdLines.push(
          `| ${formatDayLabel(dates[i])} | ${dayCond.emoji} ${dayCond.label} | ${hiStr} | ${loStr} | ${rainStr} |`
        );
      }
    }

    const detailMarkdown = mdLines.join("\n");
    const accessories: string[] = [
      `${Math.round(tempF)}°F / ${Math.round(tempC)}°C`,
      cond.label,
    ];
    if (isPinnedHome) {
      accessories.push("Home");
    }

    const items: ListItem[] = [
      {
        id: `wx:${primary.id}`,
        title: `${cond.emoji} ${locLabel}`,
        subtitle: `${Math.round(tempF)}°F (${Math.round(tempC)}°C) · ${cond.label} · Humidity ${humidity}% · Wind ${Math.round(
          windMph
        )} mph`,
        accessories,
        detailMarkdown,
        actions: [
          {
            title: "Copy Weather Summary",
            shortcut: "↵",
            onAction: { type: "copy", text: summaryText },
          },
          isPinnedHome
            ? {
                title: "Unpin Home City",
                shortcut: "Ctrl+P",
                onAction: { type: "callback", handlerId: "unpin" },
              }
            : {
                title: `Pin "${primary.name}" as Home City`,
                shortcut: "Ctrl+P",
                onAction: { type: "callback", handlerId: `pin:${primary.name}` },
              },
          {
            title: "Copy 5-Day Forecast Markdown",
            shortcut: "Ctrl+M",
            onAction: { type: "copy", text: detailMarkdown },
          },
          {
            title: "Open Forecast in Browser",
            shortcut: "Ctrl+O",
            onAction: {
              type: "openUrl",
              url: `https://www.google.com/search?q=${encodeURIComponent(
                `weather ${locLabel}`
              )}`,
            },
          },
        ],
      },
    ];

    // Add daily breakdown rows for quick scanning
    for (let i = 0; i < Math.min(5, dates.length); i++) {
      const dayCond = describeWeatherCode(codes[i], 1);
      const hiC = maxTemps[i];
      const loC = minTemps[i];
      const hiLo =
        typeof hiC === "number" && typeof loC === "number"
          ? `H ${Math.round(cToF(hiC))}°F (${Math.round(hiC)}°C) / L ${Math.round(
              cToF(loC)
            )}°F (${Math.round(loC)}°C)`
          : "";
      const rain =
        typeof rainProbs[i] === "number" ? ` · Rain ${rainProbs[i]}%` : "";

      items.push({
        id: `wx-day:${primary.id}:${i}`,
        title: `${dayCond.emoji} ${formatDayLabel(dates[i])} — ${dayCond.label}`,
        subtitle: `${hiLo}${rain}`,
        accessories: [
          typeof rainProbs[i] === "number" ? `💧 ${rainProbs[i]}%` : dayCond.label,
        ],
        detailMarkdown,
        actions: [
          {
            title: "Copy Day Forecast",
            shortcut: "↵",
            onAction: {
              type: "copy",
              text: `${locLabel} (${formatDayLabel(dates[i])}): ${dayCond.label}, ${hiLo}${rain}`,
            },
          },
        ],
      });
    }

    // Offer alternate matched cities if user typed a city name
    if (trimmed.length > 0 && locations.length > 1) {
      for (const alt of locations.slice(1, 4)) {
        const altLabel = formatLocationLabel(alt);
        items.push({
          id: `wx-alt:${alt.id}`,
          title: `Pin Alternate: ${altLabel}`,
          subtitle: `Lat ${alt.latitude.toFixed(2)}, Lon ${alt.longitude.toFixed(2)}`,
          accessories: ["Switch City"],
          actions: [
            {
              title: `Pin & View ${alt.name}`,
              shortcut: "↵",
              onAction: { type: "callback", handlerId: `pin:${altLabel}` },
            },
          ],
        });
      }
    }

    return {
      type: "list",
      placeholder: savedHome
        ? `Weather (Home: ${savedHome}) — or type any city...`
        : "Enter a city name (e.g. Tokyo, London, San Francisco)...",
      items,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      type: "list",
      placeholder: "Enter a city name...",
      items: [
        {
          id: "wx-error",
          title: `Unable to fetch weather for "${cityToLookup}"`,
          subtitle: msg,
          accessories: ["Offline"],
          detailMarkdown: [
            "# Weather Lookup Failed",
            "",
            `Could not reach Open-Meteo for \`${cityToLookup}\`.`,
            "",
            "```",
            msg,
            "```",
          ].join("\n"),
          actions: [
            {
              title: "Search Weather in Browser",
              shortcut: "↵",
              onAction: {
                type: "openUrl",
                url: `https://www.google.com/search?q=${encodeURIComponent(
                  `weather ${cityToLookup}`
                )}`,
              },
            },
          ],
        },
      ],
    };
  }
}

export async function search(context: PluginContext): Promise<ViewResult> {
  return renderWeatherForQuery(context.query);
}

export async function onAction(
  handlerId: string,
  context: PluginContext
): Promise<ViewResult> {
  if (handlerId.startsWith("pin:")) {
    const city = handlerId.slice(4).trim();
    if (city) {
      await setHomeCity(city);
      host.toast(`Pinned home city: ${city}`, "success");
      return renderWeatherForQuery(city);
    }
  }

  if (handlerId === "unpin") {
    await host.storage.set(HOME_CITY_KEY, "");
    host.toast("Cleared pinned home city", "success");
    return renderWeatherForQuery(context.query);
  }

  return renderWeatherForQuery(context.query);
}
