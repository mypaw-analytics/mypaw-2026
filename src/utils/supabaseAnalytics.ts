import {isDevDevice} from './devDevice';
import {CoatLength} from '../types';
import {SpotCategory} from './petPlacesService';

const DEFAULT_SUPABASE_URL = 'https://supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRibnZhd29kaGN5aGdkbnVqc2thIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNTAyMTcsImV4cCI6MjExMTcyNjIxN30.ZU7iWIIMpF4gXOUG7H2yURiZsWtTZ6UTpfKAI6cMVzg';

const DEVICE_ID_STORAGE_KEY = 'mypaw_anonymous_device_id_v1';
const DEVICE_ID_PATTERN = /^user_[a-z0-9]{8,32}$/;

const CATEGORY_STATS_LABELS: Record<SpotCategory, string> = {
  park: '공원',
  cafe: '카페',
  restaurant: '식당',
  vet: '병원',
};

function resolveProjectRefFromAnonJwt(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    const payload = JSON.parse(json) as {ref?: unknown};
    if (typeof payload.ref === 'string' && /^[a-z0-9]{10,32}$/.test(payload.ref)) {
      return payload.ref;
    }
    return null;
  } catch {
    return null;
  }
}

export function getSupabaseConfig(): {url: string; anonKey: string} | null {
  try {
    const rawUrl =
      (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
      DEFAULT_SUPABASE_URL;
    const rawKey =
      (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
      DEFAULT_SUPABASE_ANON_KEY;

    if (!rawUrl || !rawKey) return null;

    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;

    let origin = parsed.origin;
    if (parsed.hostname === 'supabase.co') {
      const ref = resolveProjectRefFromAnonJwt(rawKey);
      if (ref) {
        origin = `https://${ref}.supabase.co`;
      }
    }

    return {
      url: origin,
      anonKey: rawKey,
    };
  } catch {
    return null;
  }
}

function generateRandomToken(length = 12): string {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function getOrCreateAnonymousDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && DEVICE_ID_PATTERN.test(existing)) {
      return existing;
    }
    const created = `user_${generateRandomToken(12)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `user_${generateRandomToken(12)}`;
  }
}

async function postToSupabaseRest(
  table: 'pet_profiles' | 'walk_logs',
  payload: Record<string, string | number | null>,
): Promise<void> {
  // 개발자 기기(내 테스트 폰·PC)는 통계에 넣지 않아요
  if (isDevDevice()) return;
  const config = getSupabaseConfig();
  if (!config) return;

  const controller = new AbortController();
  const timeoutId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), 5000)
      : undefined;

  try {
    await fetch(`${config.url}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch {
    // Fail silently in the background without interrupting app usage
  } finally {
    if (timeoutId !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
  }
}

export interface AnonymousPetProfilePayload {
  breed: string;
  age?: number;
  furLength?: CoatLength;
}

export async function reportAnonymousPetProfile(
  input: AnonymousPetProfilePayload,
): Promise<void> {
  try {
    const breed = String(input.breed ?? '').trim().slice(0, 60);
    if (!breed) return;

    const age =
      typeof input.age === 'number' && Number.isFinite(input.age) && input.age >= 0
        ? Math.round(input.age * 10) / 10
        : null;

    const furLength =
      input.furLength === '단모' ||
      input.furLength === '중모' ||
      input.furLength === '장모'
        ? input.furLength
        : null;

    await postToSupabaseRest('pet_profiles', {
      device_id: getOrCreateAnonymousDeviceId(),
      breed,
      age,
      fur_length: furLength,
    });
  } catch {
    // Fail silently in the background
  }
}

export interface AnonymousWalkLogPayload {
  temperature?: number;
  duration?: number | null;
  selectedCategory?: SpotCategory | null;
}

export async function reportAnonymousWalkLog(
  input: AnonymousWalkLogPayload,
): Promise<void> {
  try {
    const temperature =
      typeof input.temperature === 'number' && Number.isFinite(input.temperature)
        ? Math.round(input.temperature * 10) / 10
        : null;

    const duration =
      typeof input.duration === 'number' &&
      Number.isFinite(input.duration) &&
      input.duration > 0
        ? Math.round(input.duration)
        : null;

    const selectedCategory = input.selectedCategory
      ? CATEGORY_STATS_LABELS[input.selectedCategory] ?? null
      : null;

    await postToSupabaseRest('walk_logs', {
      device_id: getOrCreateAnonymousDeviceId(),
      temperature,
      duration,
      selected_category: selectedCategory,
    });
  } catch {
    // Fail silently in the background
  }
}
