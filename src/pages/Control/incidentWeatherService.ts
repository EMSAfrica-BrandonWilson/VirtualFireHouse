export interface WeatherLocation {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface CurrentConditions {
  time: string;
  intervalSeconds: number | null;
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  precipitation: number | null;
}

export interface AirQuality {
  time: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
}

async function getJson(url: string, signal: AbortSignal): Promise<any> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}`);
  return response.json();
}

const numberOrNull = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;

export async function findWeatherLocations(suburb: string, signal: AbortSignal): Promise<WeatherLocation[]> {
  const params = new URLSearchParams({ name: suburb, count: '5', language: 'en', format: 'json' });
  const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${params}`, signal);
  if (!Array.isArray(data.results)) return [];
  return data.results.filter((item: any) => typeof item.id === 'number' && typeof item.name === 'string' && numberOrNull(item.latitude) !== null && numberOrNull(item.longitude) !== null);
}

export async function getCurrentConditions(location: WeatherLocation, signal: AbortSignal): Promise<CurrentConditions> {
  const params = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation', timezone: 'GMT' });
  const data = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`, signal);
  const current = data.current;
  if (!current || typeof current.time !== 'string' || numberOrNull(current.temperature_2m) === null) throw new Error('Current weather data is unavailable');
  return { time: `${current.time}Z`, intervalSeconds: numberOrNull(current.interval), temperature: numberOrNull(current.temperature_2m), humidity: numberOrNull(current.relative_humidity_2m), windSpeed: numberOrNull(current.wind_speed_10m), windDirection: numberOrNull(current.wind_direction_10m), windGusts: numberOrNull(current.wind_gusts_10m), precipitation: numberOrNull(current.precipitation) };
}

export async function getAirQuality(location: WeatherLocation, signal: AbortSignal): Promise<AirQuality> {
  const params = new URLSearchParams({ latitude: String(location.latitude), longitude: String(location.longitude), current: 'us_aqi,pm2_5,pm10,ozone', timezone: 'GMT' });
  const data = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, signal);
  const current = data.current;
  if (!current || typeof current.time !== 'string' || [current.us_aqi, current.pm2_5, current.pm10, current.ozone].every(value => numberOrNull(value) === null)) throw new Error('Current air quality data is unavailable');
  return { time: `${current.time}Z`, aqi: numberOrNull(current.us_aqi), pm25: numberOrNull(current.pm2_5), pm10: numberOrNull(current.pm10), ozone: numberOrNull(current.ozone) };
}

export function weatherLocationLabel(location: WeatherLocation): string {
  return [location.name, location.admin1, location.country].filter(Boolean).join(', ');
}
