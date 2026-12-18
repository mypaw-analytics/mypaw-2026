import {useCallback, useLayoutEffect, useRef} from 'react';
import {getRecentTapOrigin} from './touchEffects';

/**
 * 상세 화면 열고 닫기 애니메이션
 * - 카드를 눌러서 열면: 누른 카드 자리에서 화면 전체로 펼쳐지고, 닫으면 그 카드 자리로 다시 접혀요.
 * - 카드 없이 열리면(다른 화면에서 이동 등): 다음 단계처럼 오른쪽에서 들어오고, 닫으면 오른쪽으로 나가요.
 * - '동작 줄이기' 설정이면 애니메이션 없이 바로 열고 닫아요.
 *
 * 사용법: 화면 맨 바깥 요소에 rootRef를 달고, 닫기 버튼·뒤로가기에는 onClose 대신 requestClose를 써요.
 */
export function useCardExpand(isOpen: boolean, onClose: () => void) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<{rect: DOMRect; radius: string} | null>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const reduceMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const insetFor = (root: HTMLElement, rect: DOMRect, radius: string) => {
    const r = root.getBoundingClientRect();
    const top = Math.max(0, rect.top - r.top);
    const left = Math.max(0, rect.left - r.left);
    const right = Math.max(0, r.right - rect.right);
    const bottom = Math.max(0, r.bottom - rect.bottom);
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius})`;
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    closingRef.current = false;
    const root = rootRef.current;
    originRef.current = getRecentTapOrigin();
    if (!root || reduceMotion()) return;

    const origin = originRef.current;
    if (origin) {
      root.animate(
        [
          {clipPath: insetFor(root, origin.rect, origin.radius), opacity: 0.6},
          {clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1},
        ],
        {duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)'},
      );
    } else {
      root.animate(
        [
          {transform: 'translateX(100%)', opacity: 0.4},
          {transform: 'translateX(0)', opacity: 1},
        ],
        {duration: 300, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)'},
      );
    }
  }, [isOpen]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    const root = rootRef.current;
    if (!root || reduceMotion()) {
      onCloseRef.current();
      return;
    }
    closingRef.current = true;
    const origin = originRef.current;
    const anim = origin
      ? root.animate(
          [
            {clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1},
            {clipPath: insetFor(root, origin.rect, origin.radius), opacity: 0.4},
          ],
          {duration: 300, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards'},
        )
      : root.animate(
          [
            {transform: 'translateX(0)', opacity: 1},
            {transform: 'translateX(100%)', opacity: 0.4},
          ],
          {duration: 260, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards'},
        );
    let called = false;
    const done = () => {
      if (called) return;
      called = true;
      onCloseRef.current();
    };
    anim.onfinish = done;
    anim.oncancel = done;
  }, []);

  return {rootRef, requestClose};
}
