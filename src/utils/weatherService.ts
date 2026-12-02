import {DustLevel, WeatherCondition, WeatherConditionKind} from '../types';

export const SEOUL_CITY_HALL_COORDS = {
  lat: 37.5665,
  lng: 126.978,
  label: '서울 중구 태평로1가 (기본 위치)',
};

export type GpsStatus = 'live' | 'denied' | 'unavailable';

export interface BrowserGpsResult {
  lat: number;
  lng: number;
  isLiveGps: boolean;
  status: GpsStatus;
  label: string;
}

export interface ReverseGeocodeResult {
  fullLabel: string;
  shortArea: string;
}

export function getBrowserGpsCoords(
  timeoutMs = 6000,
  forceFresh = false,
): Promise<BrowserGpsResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        lat: SEOUL_CITY_HALL_COORDS.lat,
        lng: SEOUL_CITY_HALL_COORDS.lng,
        isLiveGps: false,
        status: 'unavailable',
        label: SEOUL_CITY_HALL_COORDS.label,
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        resolve({
          lat,
          lng,
          isLiveGps: true,
          status: 'live',
          label: '현재 내 동네',
        });
      },
      (err) => {
        resolve({
          lat: SEOUL_CITY_HALL_COORDS.lat,
          lng: SEOUL_CITY_HALL_COORDS.lng,
          isLiveGps: false,
          status: err.code === 1 ? 'denied' : 'unavailable',
          label: SEOUL_CITY_HALL_COORDS.label,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: forceFresh ? 0 : 60000,
      },
    );
  });
}

const geocodeCache = new Map<string, ReverseGeocodeResult>();

function pickDongName(candidates: (string | undefined)[]): string {
  const cleaned = candidates
    .map((v) => (v ?? '').trim())
    .filter(Boolean);
  const exactDong = cleaned.find((name) => /[동읍면리가]$/.test(name));
  return exactDong || cleaned[0] || '';
}

export async function reverseGeocodeArea(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeResult | null> {
  const cacheKey = `${lat.toFixed(3)}:${lng.toFixed(3)}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);

  try {
    const nominatimRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&accept-language=ko`,
      {signal: controller.signal},
    ).catch(() => null);

    if (nominatimRes && nominatimRes.ok) {
      const data = (await nominatimRes.json()) as {
        address?: {
          city?: string;
          borough?: string;
          city_district?: string;
          suburb?: string;
          quarter?: string;
          neighbourhood?: string;
          town?: string;
          village?: string;
          hamlet?: string;
          county?: string;
        };
      };
      const addr = data.address;
      if (addr) {
        const dong = pickDongName([
          addr.quarter,
          addr.neighbourhood,
          addr.suburb,
          addr.village,
          addr.town,
          addr.hamlet,
        ]);
        const gu = (addr.borough || addr.city_district || addr.county || '').trim();
        const city = (addr.city || '').trim();
        const parts = [city, gu, dong].filter(
          (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx,
        );
        const shortArea = dong || gu || city;
        if (shortArea) {
          const result = {
            fullLabel: parts.join(' '),
            shortArea,
          };
          geocodeCache.set(cacheKey, result);
          return result;
        }
      }
    }

    const bdcRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=ko`,
      {signal: controller.signal},
    ).catch(() => null);

    if (bdcRes && bdcRes.ok) {
      const data = (await bdcRes.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        localityInfo?: {
          administrative?: Array<{name?: string; order?: number}>;
        };
      };
      const adminNames = (data.localityInfo?.administrative ?? [])
        .slice()
        .sort((a, b) => (b.order ?? 0) - (a.order ?? 0))
        .map((item) => item.name);

      const dong = pickDongName([...adminNames, data.locality, data.city]);
      const shortArea = dong || data.locality || data.city || '';
      const fullLabel = [data.principalSubdivision, data.city, data.locality, dong]
        .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
        .join(' ');
      if (shortArea) {
        const result = {
          fullLabel: fullLabel || shortArea,
          shortArea,
        };
        geocodeCache.set(cacheKey, result);
        return result;
      }
    }

    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function mapDustLevel(pm10: number | undefined): DustLevel {
  if (pm10 === undefined || !Number.isFinite(pm10)) return '보통';
  if (pm10 <= 30) return '좋음';
  if (pm10 <= 80) return '보통';
  if (pm10 <= 150) return '나쁨';
  return '매우나쁨';
}

function mapWeatherCode(
  code: number | undefined,
  tempC: number,
  rainProb: number,
  dustLevel: DustLevel,
): {kind: WeatherConditionKind; label: string} {
  const c = code ?? 0;
  // Snow codes in WMO
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
    return {kind: 'snowy', label: '눈'};
  }
  // Rain / Drizzle / Thunderstorm codes in WMO
  if (
    (c >= 51 && c <= 67) ||
    (c >= 80 && c <= 82) ||
    c >= 95 ||
    rainProb >= 60
  ) {
    return {kind: 'rainy', label: rainProb >= 60 ? '비 가능성 높음' : '비'};
  }
  if (dustLevel === '나쁨' || dustLevel === '매우나쁨') {
    return {kind: 'dusty', label: `미세먼지 ${dustLevel}`};
  }
  if (tempC >= 28) {
    return {kind: 'hot', label: '맑고 더움'};
  }
  if (c === 0 || c === 1) {
    return {kind: 'sunny', label: '맑음'};
  }
  return {kind: 'cloudy', label: c === 2 ? '구름 조금' : '흐림'};
}

export function getFallbackWeather(
  locationLabel = SEOUL_CITY_HALL_COORDS.label,
  isLiveGps = false,
  lat = SEOUL_CITY_HALL_COORDS.lat,
  lng = SEOUL_CITY_HALL_COORDS.lng,
): WeatherCondition {
  const hour = new Date().getHours();
  const isWarmAfternoon = hour >= 11 && hour <= 16;
  const tempC = isWarmAfternoon ? 16 : 11;
  return {
    tempC,
    apparentTempC: tempC,
    humidityPct: 50,
    minTempC: 6,
    maxTempC: 18,
    windSpeedMs: 2.5,
    rainProb: 10,
    dustLevel: '보통',
    conditionKind: 'sunny',
    conditionLabel: '맑음',
    locationLabel,
    lat,
    lng,
    isLiveGps,
    isLiveWeather: false,
    isDay: hour >= 6 && hour < 19,
    sourceLabel: '기본 추정치',
    updatedAt: new Date().toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export async function fetchOpenMeteoWeatherForCoords(
  lat: number,
  lng: number,
  locationLabel: string,
  isLiveGps: boolean,
): Promise<WeatherCondition> {
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&wind_speed_unit=ms&timezone=auto&forecast_days=1`;
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=pm10&timezone=auto`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 7000);

  try {
    const [forecastRes, airRes] = await Promise.all([
      fetch(forecastUrl, {cache: 'no-store', signal: controller.signal}),
      fetch(airUrl, {cache: 'no-store', signal: controller.signal}).catch(() => null),
    ]);

    if (!forecastRes.ok) {
      throw new Error(`Open-Meteo HTTP ${forecastRes.status}`);
    }

    const forecastData = (await forecastRes.json()) as {
      current?: {
        temperature_2m?: number;
        apparent_temperature?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        weather_code?: number;
        is_day?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
      };
    };

    let pm10: number | undefined;
    if (airRes && airRes.ok) {
      const airData = (await airRes.json()) as {current?: {pm10?: number}};
      pm10 = airData.current?.pm10;
    }

    const tempC = Math.round((forecastData.current?.temperature_2m ?? 14) * 10) / 10;
    const apparentTempC =
      forecastData.current?.apparent_temperature !== undefined
        ? Math.round(forecastData.current.apparent_temperature * 10) / 10
        : undefined;
    const humidityPct =
      forecastData.current?.relative_humidity_2m !== undefined
        ? Math.round(forecastData.current.relative_humidity_2m)
        : undefined;
    const windSpeedMs =
      Math.round((forecastData.current?.wind_speed_10m ?? 2) * 10) / 10;
    const minTempC = Math.round(
      forecastData.daily?.temperature_2m_min?.[0] ?? tempC - 5,
    );
    const maxTempC = Math.round(
      forecastData.daily?.temperature_2m_max?.[0] ?? tempC + 5,
    );
    const rainProb = Math.round(
      forecastData.daily?.precipitation_probability_max?.[0] ?? 10,
    );
    const dustLevel = mapDustLevel(pm10);
    const {kind, label} = mapWeatherCode(
      forecastData.current?.weather_code,
      tempC,
      rainProb,
      dustLevel,
    );

    return {
      tempC,
      apparentTempC,
      humidityPct,
      minTempC,
      maxTempC,
      windSpeedMs,
      rainProb,
      dustLevel,
      conditionKind: kind,
      conditionLabel: label,
      locationLabel,
      lat,
      lng,
      isLiveGps,
      isLiveWeather: true,
      isDay:
        forecastData.current?.is_day !== undefined
          ? forecastData.current.is_day === 1
          : undefined,
      sourceLabel: 'Open-Meteo 실시간',
      updatedAt: new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function fetchLocationWeather(
  forceFreshGps = false,
): Promise<WeatherCondition> {
  const gps = await getBrowserGpsCoords(6000, forceFreshGps);
  let resolvedLabel = gps.label;

  if (gps.isLiveGps) {
    const area = await reverseGeocodeArea(gps.lat, gps.lng);
    if (area) {
      resolvedLabel = `현위치 · ${area.fullLabel || area.shortArea}`;
    } else {
      resolvedLabel = '현위치';
    }
  }

  try {
    return await fetchOpenMeteoWeatherForCoords(
      gps.lat,
      gps.lng,
      resolvedLabel,
      gps.isLiveGps,
    );
  } catch {
    return getFallbackWeather(resolvedLabel, gps.isLiveGps, gps.lat, gps.lng);
  }
}
