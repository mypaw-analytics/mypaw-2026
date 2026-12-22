/**
 * 개발자 기기 표시
 * - 내 폰·PC를 "개발자 기기"로 표시하면 익명 통계(pet_profiles, walk_logs)를 보내지 않아요.
 *   테스트하느라 만든 기록이 실제 사용자 통계에 섞이지 않게 하려는 거예요.
 * - 켜는 방법 1: 주소 뒤에 ?dev=on 을 붙여 한 번 열기 (끄기: ?dev=off)
 * - 켜는 방법 2: 내강아지 탭 맨 아래 버전 글자를 7번 연속 누르기 (앱에서도 가능)
 */
const KEY = 'mypaw_dev_device_v1';

export function isDevDevice(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setDevDevice(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // 저장이 막힌 환경
  }
}

/** 주소에 ?dev=on / ?dev=off 가 있으면 반영하고 주소에서는 지워요 */
export function applyDevDeviceFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    const value = url.searchParams.get('dev');
    if (value !== 'on' && value !== 'off') return;
    setDevDevice(value === 'on');
    url.searchParams.delete('dev');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // 무시
  }
}
