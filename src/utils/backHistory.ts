import {useEffect, useRef} from 'react';
import {TabId} from '../types';

interface ModalBackLayer {
  id: string;
  onBack: () => void;
}

export interface BackHistoryGuardConfig {
  getActiveTab: () => TabId;
  onReturnToHome: () => void;
  onFirstHomeBack: () => void;
  onSecondHomeBack?: () => void;
}

const modalStack: ModalBackLayer[] = [];
let initialized = false;
let ignoreNextPopCount = 0;
let pendingGoBackCount = 0;
let microtaskScheduled = false;
let lastHomeBackTimestamp = 0;
let layerSeq = 0;
let guardConfig: BackHistoryGuardConfig | null = null;

function scheduleProgrammaticGoBack(): void {
  if (typeof window === 'undefined' || microtaskScheduled) return;
  microtaskScheduled = true;

  queueMicrotask(() => {
    microtaskScheduled = false;
    const delta = pendingGoBackCount;
    pendingGoBackCount = 0;
    if (delta > 0) {
      ignoreNextPopCount += 1;
      window.history.go(-delta);
    }
  });
}

function handleGlobalPopState(): void {
  if (ignoreNextPopCount > 0) {
    ignoreNextPopCount -= 1;
    return;
  }

  // 1순위 (열린 화면 닫기): 모달·바텀시트·오버레이가 하나라도 열려 있으면 최상위 창만 즉시 닫고 현재 탭 유지
  const topModal = modalStack.pop();
  if (topModal) {
    lastHomeBackTimestamp = 0;
    try {
      topModal.onBack();
    } catch {
      // Ignore handler errors so history remains consistent
    }
    return;
  }

  // 2순위 (홈 탭으로 복귀): 열린 창이 없고 현재 탭이 'home'이 아니면 무조건 'home' 탭으로 이동
  const currentTab = guardConfig?.getActiveTab() ?? 'home';
  if (currentTab !== 'home') {
    lastHomeBackTimestamp = 0;
    try {
      guardConfig?.onReturnToHome();
    } catch {
      // Ignore handler errors
    }
    window.history.pushState({__mypaw: 'guard'}, '', window.location.href);
    return;
  }

  // 3순위 (앱 종료 안내): 이미 'home' 탭이고 열린 창도 없을 때 종료 안내 토스트 표시
  const now = Date.now();
  if (now - lastHomeBackTimestamp < 2000) {
    lastHomeBackTimestamp = 0;
    guardConfig?.onSecondHomeBack?.();
    window.history.back();
    return;
  }

  lastHomeBackTimestamp = now;
  guardConfig?.onFirstHomeBack();
  window.history.pushState({__mypaw: 'guard'}, '', window.location.href);
}

export function initBackHistoryGuard(config: BackHistoryGuardConfig): () => void {
  guardConfig = config;

  if (typeof window === 'undefined') {
    return () => {};
  }

  if (!initialized) {
    initialized = true;
    const currentState = window.history.state as {__mypaw?: string} | null;
    if (!currentState || currentState.__mypaw !== 'guard') {
      window.history.replaceState({__mypaw: 'root'}, '', window.location.href);
      window.history.pushState({__mypaw: 'guard'}, '', window.location.href);
    }
    window.onpopstate = () => {
      handleGlobalPopState();
    };
  }

  return () => {
    if (guardConfig === config) {
      guardConfig = null;
    }
  };
}

export function resetHomeBackTimer(): void {
  lastHomeBackTimestamp = 0;
}

function pushModalLayer(id: string, onBack: () => void): void {
  if (typeof window === 'undefined') return;
  lastHomeBackTimestamp = 0;

  const existingIdx = modalStack.findIndex((item) => item.id === id);
  if (existingIdx !== -1) {
    modalStack[existingIdx].onBack = onBack;
    return;
  }

  modalStack.push({id, onBack});

  if (pendingGoBackCount > 0) {
    pendingGoBackCount -= 1;
    window.history.replaceState({__mypaw: 'modal', id}, '', window.location.href);
    return;
  }

  window.history.pushState({__mypaw: 'modal', id}, '', window.location.href);
}

function removeModalLayer(id: string): void {
  if (typeof window === 'undefined') return;
  const idx = modalStack.findIndex((item) => item.id === id);
  if (idx === -1) {
    // Already popped via hardware Back (popstate)
    return;
  }
  modalStack.splice(idx, 1);
  pendingGoBackCount += 1;
  scheduleProgrammaticGoBack();
}

function nextModalLayerId(prefix: string): string {
  layerSeq += 1;
  return `${prefix}-${layerSeq}`;
}

/**
 * Registers a single virtual browser history entry ONLY while a modal, bottom sheet,
 * or full-screen overlay is open (`isOpen === true`).
 * Pressing Android hardware Back closes this overlay cleanly (Priority 1) without
 * leaving the active tab.
 */
export function useBackHandler(
  isOpen: boolean,
  onClose: () => void,
  prefix = 'modal',
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const idRef = useRef<string | null>(null);
  if (!idRef.current) {
    idRef.current = nextModalLayerId(prefix);
  }

  useEffect(() => {
    if (!isOpen) return;
    const layerId = idRef.current!;

    pushModalLayer(layerId, () => {
      onCloseRef.current();
    });

    return () => {
      removeModalLayer(layerId);
    };
  }, [isOpen]);
}
