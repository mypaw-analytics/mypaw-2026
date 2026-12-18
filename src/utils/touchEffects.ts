/**
 * 앱 전체 터치 효과
 * - 물결(ripple): 버튼·탭 가능한 카드를 누른 자리에서 퍼지는 물결
 * - 팝(pop): data-pop이 붙은 요소를 누르면 통 튀는 애니메이션 (찜 하트 등)
 * - 진동(haptic): data-haptic이 붙은 요소를 누르면 짧은 진동 (지원하는 안드로이드 기기만)
 * - 누르는 느낌(살짝 작아짐)은 index.css의 :active 규칙이 담당해요.
 *
 * 개별 요소에서 물결을 끄려면 data-no-ripple을 붙이면 돼요.
 * '동작 줄이기' 설정을 켠 사용자에게는 물결·팝을 보여주지 않아요.
 */

const RIPPLE_TARGET =
  'button:not(:disabled), [role="button"], a[data-store-product], [data-ripple]';

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** 배경색 밝기에 맞춰 물결 색을 골라요 (어두운/진한 버튼은 흰 물결, 밝은 곳은 주황 물결) */
function pickRippleColor(el: Element, isCard: boolean): string {
  const bg = getComputedStyle(el).backgroundColor;
  const m = bg.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b, a = '1'] = m[1].split(',').map((v) => v.trim());
    const alpha = parseFloat(a);
    if (alpha > 0.4) {
      const lum = (0.299 * +r + 0.587 * +g + 0.114 * +b) / 255;
      if (lum < 0.62) return 'rgba(255, 255, 255, 0.38)';
    }
  }
  return isCard ? 'rgba(232, 122, 84, 0.10)' : 'rgba(232, 122, 84, 0.18)';
}

function spawnRipple(el: HTMLElement, clientX: number, clientY: number) {
  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  const isCard = el.getAttribute('role') === 'button' || rect.width * rect.height > 90000;
  const style = getComputedStyle(el);

  // 요소 자체는 건드리지 않고, 같은 위치에 겹친 투명 판 위에서 물결을 그려요
  const layer = document.createElement('span');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    borderRadius: style.borderRadius,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '2147483000',
  } as CSSStyleDeclaration);

  const size = Math.max(rect.width, rect.height) * 2.2;
  const dot = document.createElement('span');
  Object.assign(dot.style, {
    position: 'absolute',
    left: `${clientX - rect.left - size / 2}px`,
    top: `${clientY - rect.top - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    background: pickRippleColor(el, isCard),
    transform: 'scale(0)',
  } as CSSStyleDeclaration);

  layer.appendChild(dot);
  document.body.appendChild(layer);

  const duration = isCard ? 650 : 520;
  const anim = dot.animate(
    [
      {transform: 'scale(0)', opacity: 1},
      {transform: 'scale(0.8)', opacity: 0.9, offset: 0.55},
      {transform: 'scale(1)', opacity: 0},
    ],
    {duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'},
  );
  const cleanup = () => layer.remove();
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  window.setTimeout(cleanup, duration + 200);
}

function popElement(el: HTMLElement) {
  el.classList.remove('mypaw-pop');
  // 같은 요소를 연속으로 눌러도 다시 재생되도록 강제로 다시 계산
  void el.offsetWidth;
  el.classList.add('mypaw-pop');
  el.addEventListener('animationend', () => el.classList.remove('mypaw-pop'), {once: true});
}

function haptic(el: HTMLElement) {
  const ms = parseInt(el.dataset.haptic || '10', 10);
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(Number.isFinite(ms) ? ms : 10);
  } catch {
    // 진동을 지원하지 않는 기기 (아이폰 등)
  }
}

// ---- 카드 펼치기용: 마지막으로 누른 카드의 위치를 기억해요 ----
const EXPAND_ORIGIN = '[data-expand-origin], [role="button"], article, button';
let lastTap: {rect: DOMRect; radius: string; time: number} | null = null;

/** 방금(0.8초 안에) 누른 카드의 화면 위치. 상세 화면을 그 자리에서 펼칠 때 써요 */
export function getRecentTapOrigin(): {rect: DOMRect; radius: string} | null {
  if (!lastTap || Date.now() - lastTap.time > 800) return null;
  return {rect: lastTap.rect, radius: lastTap.radius};
}

let initialized = false;

export function initTouchEffects(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      const target = event.target as Element | null;
      if (!target) return;

      // 명시적으로 지정한 카드(data-expand-origin)가 있으면 그 카드 전체에서 펼쳐져요
      const originEl =
        target.closest<HTMLElement>('[data-expand-origin]') ??
        target.closest<HTMLElement>(EXPAND_ORIGIN);
      if (originEl) {
        lastTap = {
          rect: originEl.getBoundingClientRect(),
          radius: getComputedStyle(originEl).borderRadius || '24px',
          time: Date.now(),
        };
      }

      const hapticEl = target.closest<HTMLElement>('[data-haptic]');
      if (hapticEl) haptic(hapticEl);

      if (prefersReducedMotion()) return;
      const el = target.closest<HTMLElement>(RIPPLE_TARGET);
      if (!el || el.closest('[data-no-ripple]')) return;
      spawnRipple(el, event.clientX, event.clientY);
    },
    {passive: true, capture: true},
  );

  document.addEventListener(
    'click',
    (event) => {
      if (prefersReducedMotion()) return;
      const popEl = (event.target as Element | null)?.closest<HTMLElement>('[data-pop]');
      if (popEl) popElement(popEl);
    },
    {capture: true},
  );
}
