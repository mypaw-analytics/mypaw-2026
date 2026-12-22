/**
 * 익명 자동 저장 (클라우드 백업)
 *
 * - 사용자는 가입이나 로그인을 하지 않아요. 앱을 처음 열면 Supabase 익명 계정이
 *   조용히 만들어지고, 기록(pawwalk_* 데이터)이 바뀔 때마다 서버의
 *   user_backups 테이블에 자동으로 백업돼요.
 * - 나중에 로그인(이메일/카카오 등)을 붙이면 이 익명 계정을 정식 계정으로
 *   전환할 수 있어서, 그동안 쌓인 기록을 그대로 이어갈 수 있어요.
 *
 * 주의: 익명 계정 정보도 이 브라우저에 저장되므로, 브라우저 데이터가 지워지면
 * 이 기기에서 백업에 다시 접근할 방법은 없어요. 기기 변경·데이터 삭제에 대비한
 * 복구는 나중에 계정 연결 기능을 붙여야 가능해요.
 *
 * Supabase 쪽에서 미리 해야 할 것: 익명 로그인 허용 + user_backups 테이블 생성
 * (SQL은 README의 안내 참고). 설정이 안 돼 있으면 조용히 아무것도 하지 않고,
 * 앱 사용에는 영향이 없어요.
 */
import {getSupabaseConfig} from './supabaseAnalytics';

const SESSION_KEY = 'mypaw_cloud_session_v1';
const BACKUP_KEY_PREFIX = 'pawwalk_';
const EXCLUDED_KEYS = new Set(['pawwalk_debug_streak_offset_v1']);
const BACKUP_DEBOUNCE_MS = 5000;
const MAX_BACKUP_BYTES = 4 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 10000;

interface CloudSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // unix seconds
  userId: string;
}

let disabledForThisVisit = false;
let backupTimer: number | undefined;
let backupInFlight = false;
let backupQueued = false;
let lastUploadedSnapshot = '';

function readSession(): CloudSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudSession;
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(session: CloudSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore quota errors
  }
}

function toSession(data: unknown): CloudSession | null {
  const d = data as {
    access_token?: string;
    refresh_token?: string;
    expires_at?: number;
    expires_in?: number;
    user?: {id?: string};
  };
  if (!d?.access_token || !d.refresh_token || !d.user?.id) return null;
  const expiresAt =
    typeof d.expires_at === 'number'
      ? d.expires_at
      : Math.floor(Date.now() / 1000) + (d.expires_in ?? 3600);
  return {
    accessToken: d.access_token,
    refreshToken: d.refresh_token,
    expiresAt,
    userId: d.user.id,
  };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {...init, signal: controller.signal});
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function getValidSession(): Promise<CloudSession | null> {
  if (disabledForThisVisit) return null;
  const config = getSupabaseConfig();
  if (!config) return null;

  const existing = readSession();
  const nowSec = Math.floor(Date.now() / 1000);

  // 아직 유효한 세션
  if (existing && existing.expiresAt - 60 > nowSec) return existing;

  // 만료된 세션 → 갱신
  if (existing) {
    const res = await fetchWithTimeout(
      `${config.url}/auth/v1/token?grant_type=refresh_token`,
      {
        method: 'POST',
        headers: {apikey: config.anonKey, 'Content-Type': 'application/json'},
        body: JSON.stringify({refresh_token: existing.refreshToken}),
      },
    );
    if (res.ok) {
      const refreshed = toSession(await res.json());
      if (refreshed) {
        writeSession(refreshed);
        return refreshed;
      }
    }
    // 네트워크 문제일 수 있으니 기존 세션을 지우지 않고 이번 방문만 건너뜀
    if (res.status >= 500 || res.status === 0) return null;
    // 갱신 토큰이 무효하면 새 익명 계정을 만들지 않고 멈춤 (백업이 둘로 갈라지는 것 방지)
    disabledForThisVisit = true;
    return null;
  }

  // 처음 방문 → 익명 계정 생성 (가입 화면 없음)
  const res = await fetchWithTimeout(`${config.url}/auth/v1/signup`, {
    method: 'POST',
    headers: {apikey: config.anonKey, 'Content-Type': 'application/json'},
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    // 익명 로그인이 꺼져 있거나 요청 한도 초과 등 → 이번 방문 동안은 시도하지 않음
    disabledForThisVisit = true;
    return null;
  }
  const created = toSession(await res.json());
  if (!created) {
    disabledForThisVisit = true;
    return null;
  }
  writeSession(created);
  return created;
}

function collectLocalData(): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(BACKUP_KEY_PREFIX) || EXCLUDED_KEYS.has(key)) continue;
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }
  return data;
}

async function uploadBackup(): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;

  const data = collectLocalData();
  const snapshot = JSON.stringify(data);
  if (snapshot === lastUploadedSnapshot) return;
  if (new Blob([snapshot]).size > MAX_BACKUP_BYTES) return;

  const session = await getValidSession();
  if (!session) return;

  const res = await fetchWithTimeout(
    `${config.url}/rest/v1/user_backups?on_conflict=user_id`,
    {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        user_id: session.userId,
        data,
        updated_at: new Date().toISOString(),
      }),
    },
  );

  if (res.ok) {
    lastUploadedSnapshot = snapshot;
  } else if (res.status === 404 || res.status === 401 || res.status === 403) {
    // 테이블이 없거나 권한 설정이 안 된 상태 → 이번 방문 동안은 멈춤
    disabledForThisVisit = true;
  }
}

async function runBackup(): Promise<void> {
  if (backupInFlight) {
    backupQueued = true;
    return;
  }
  backupInFlight = true;
  try {
    await uploadBackup();
  } catch {
    // 오프라인 등 → 다음 변경 때 다시 시도
  } finally {
    backupInFlight = false;
    if (backupQueued) {
      backupQueued = false;
      scheduleCloudBackup();
    }
  }
}

/** 기록이 바뀔 때 호출. 여러 번 바뀌어도 5초 동안 모아서 한 번만 올려요. */
export function scheduleCloudBackup(): void {
  if (typeof window === 'undefined' || disabledForThisVisit) return;
  if (backupTimer !== undefined) window.clearTimeout(backupTimer);
  backupTimer = window.setTimeout(() => {
    backupTimer = undefined;
    void runBackup();
  }, BACKUP_DEBOUNCE_MS);
}

/** 앱 시작 시 한 번 호출. 첫 백업을 올리고, 앱을 닫거나 내릴 때도 백업해요. */
export function initCloudBackup(): void {
  if (typeof window === 'undefined') return;
  scheduleCloudBackup();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && backupTimer !== undefined) {
      window.clearTimeout(backupTimer);
      backupTimer = undefined;
      void runBackup();
    }
  });
}

/**
 * 내 데이터 모두 삭제
 * 1) 서버에 있는 내 익명 백업을 지우고 (세션이 있을 때만)
 * 2) 이 폰에 저장된 마이포우 데이터를 모두 지워요.
 * 서버 삭제에 실패하면 폰 데이터는 지우지 않고 false를 돌려줘요 (다시 시도할 수 있게).
 */
export async function deleteAllMyData(): Promise<boolean> {
  const config = getSupabaseConfig();
  const session = readSession();

  if (config && session) {
    try {
      let active: CloudSession | null = session;
      if (session.expiresAt - 60 <= Math.floor(Date.now() / 1000)) {
        active = await getValidSession();
      }
      if (active) {
        const res = await fetchWithTimeout(
          `${config.url}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(active.userId)}`,
          {
            method: 'DELETE',
            headers: {
              apikey: config.anonKey,
              Authorization: `Bearer ${active.accessToken}`,
              Prefer: 'return=minimal',
            },
          },
        );
        if (!res.ok && res.status !== 404) return false;
      }
    } catch {
      return false;
    }
  }

  // 백업이 다시 올라가지 않게 막고, 폰 데이터 삭제
  disabledForThisVisit = true;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('pawwalk_') || key.startsWith('mypaw_'))) keys.push(key);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // 저장소 접근이 막힌 환경
  }
  return true;
}
