/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BellRing,
  Calendar,
  Dog,
  Home,
  Map,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  initBackHistoryGuard,
  resetHomeBackTimer,
} from './utils/backHistory';
import {CareDdayPopupModal} from './components/CareDdayPopupModal';
import {DogAvatar} from './components/DogAvatar';
import {DogsTab} from './components/DogsTab';
import {HomeTab} from './components/HomeTab';
import {LogSubTab, LogTab} from './components/LogTab';
import {MapSubTab, MapTab} from './components/MapTab';
import {SplashScreen} from './components/SplashScreen';
import {StoreTab} from './components/StoreTab';
import {FocusGreetingSignal} from './components/WalkFriendsSection';
import {TesterRecruitPopup, shouldOfferTesterRecruit} from './components/TesterRecruitPopup';
import {UpdateAvailableBanner} from './components/UpdateAvailableBanner';
import {saveLastLocation} from './utils/trailGuide';
import {
  DogCareTaskId,
  DogProfile,
  IncomingWalkGreeting,
  MapSpot,
  PushNotificationSettings,
  TabId,
  WalkBuddyPlan,
  WalkFeedPost,
  WalkGoal,
  WalkGreeting,
  WalkLog,
  WeatherCondition,
  WeatherConditionKind,
} from './types';
import {calculateDogAgeInfo, getDogCareMilestoneAlerts} from './utils/dogCare';
import {
  getTodayDateString,
  loadCarePopupDismissedSignature,
  loadDebugStreakOffset,
  loadDogs,
  loadFeedPosts,
  loadIncomingGreetings,
  loadLogs,
  loadMapSpots,
  loadMyWalkPlans,
  loadNickname,
  loadNotifiedCareAlertKeys,
  loadPushSettings,
  loadSelectedDogId,
  loadSentGreetings,
  loadStoreFavorites,
  loadWalkGoal,
  saveCarePopupDismissedSignature,
  saveDebugStreakOffset,
  saveDogs,
  saveFeedPosts,
  saveIncomingGreetings,
  saveLogs,
  saveMapSpots,
  saveMyWalkPlans,
  saveNickname,
  saveNotifiedCareAlertKeys,
  savePushSettings,
  saveSelectedDogId,
  saveSentGreetings,
  saveStoreFavorites,
  saveWalkGoal,
} from './utils/storage';
import {StoreFilterCategory} from './utils/storeProducts';
import {getStreakInfo} from './utils/streak';
import {detectPreferredWalkTime} from './utils/walkAnalytics';
import {
  buildNeighborWalkPlans,
  getMinutesDiff,
  SAFE_PRESET_GREETINGS,
} from './utils/walkBuddies';
import {getDefaultCoatLengthForBreed} from './data/breeds';
import {
  loadSoundMuted,
  playBarkSound,
  playPopSound,
  playRewardFanfare,
  saveSoundMuted,
} from './utils/soundEffects';
import {
  getOrCreateAnonymousDeviceId,
  reportAnonymousPetProfile,
  reportAnonymousWalkLog,
} from './utils/supabaseAnalytics';
import {DogOnboarding} from './components/DogOnboarding';
import {fetchLocationWeather, getFallbackWeather} from './utils/weatherService';

const PAGE_BG_BY_WEATHER: Record<WeatherConditionKind, string> = {
  sunny: 'bg-gradient-to-b from-[#FFF8EA] via-[#FBF8F4] to-[#FBF8F4]',
  cloudy: 'bg-gradient-to-b from-[#EFF2F5] via-[#F8F7F5] to-[#FBF8F4]',
  rainy: 'bg-gradient-to-b from-[#E8F2FA] via-[#F4F8FB] to-[#FBF8F4]',
  snowy: 'bg-gradient-to-b from-[#ECF5FD] via-[#F5F9FD] to-[#FBF8F4]',
  hot: 'bg-gradient-to-b from-[#FFEEE3] via-[#FBF7F3] to-[#FBF8F4]',
  dusty: 'bg-gradient-to-b from-[#F2EAE1] via-[#F8F5F1] to-[#FBF8F4]',
};

const TABS: {id: TabId; label: string; shortLabel: string; icon: typeof Home}[] = [
  {id: 'home', label: '홈', shortLabel: '홈', icon: Home},
  {id: 'log', label: '산책일지', shortLabel: '산책일지', icon: Calendar},
  {id: 'map', label: '산책지도', shortLabel: '산책지도', icon: Map},
  {id: 'store', label: '마포스토어', shortLabel: '마포스토어', icon: ShoppingBag},
  {id: 'dogs', label: '내 강아지', shortLabel: '내강아지', icon: Dog},
];

interface PushBannerMessage {
  title: string;
  body: string;
  actionLabel: string;
  targetTab: TabId;
  targetMapSubTab?: MapSubTab;
  focusGreetingId?: string;
  tone?: 'orange' | 'green';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [dogs, setDogs] = useState<DogProfile[]>(() => loadDogs());
  const [logs, setLogs] = useState<WalkLog[]>(() => loadLogs());
  const [mapSpots, setMapSpots] = useState<MapSpot[]>(() => loadMapSpots());
  const [feedPosts, setFeedPosts] = useState<WalkFeedPost[]>(() => loadFeedPosts());
  const [selectedDogId, setSelectedDogId] = useState<string | null>(() => loadSelectedDogId());
  // 반려견이 없을 때 '등록하기'로 반려견 탭에 들어오면 등록 창을 바로 열기 위한 플래그
  const [dogFormRequested, setDogFormRequested] = useState(false);
  const [debugStreakOffset, setDebugStreakOffset] = useState<number>(() =>
    loadDebugStreakOffset(),
  );
  const [walkGoal, setWalkGoal] = useState<WalkGoal>(() => loadWalkGoal());
  const [pushSettings, setPushSettings] = useState<PushNotificationSettings>(() =>
    loadPushSettings(),
  );
  const [nickname, setNickname] = useState<string>(() => loadNickname());
  const [pushBanner, setPushBanner] = useState<PushBannerMessage | null>(null);
  const [weather, setWeather] = useState<WeatherCondition>(() => getFallbackWeather());
  // 실제 GPS로 날씨를 받았으면 그 위치를 기억해 둬요 (지도 화면이 바로 내 동네에서 열리게)
  useEffect(() => {
    if (weather.isLiveGps && weather.lat !== undefined && weather.lng !== undefined) {
      saveLastLocation({lat: weather.lat, lng: weather.lng});
    }
  }, [weather.isLiveGps, weather.lat, weather.lng]);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => loadSoundMuted());
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [logSubTab, setLogSubTab] = useState<LogSubTab>('records');
  const [mapSubTab, setMapSubTab] = useState<MapSubTab>('map');
  const [storeCategory, setStoreCategory] = useState<StoreFilterCategory>('all');
  const [storeFavorites, setStoreFavorites] = useState<string[]>(() => loadStoreFavorites());
  const [myWalkPlans, setMyWalkPlans] = useState<WalkBuddyPlan[]>(() => loadMyWalkPlans());
  const [sentGreetings, setSentGreetings] = useState<WalkGreeting[]>(() =>
    loadSentGreetings(),
  );
  const [incomingGreetings, setIncomingGreetings] = useState<IncomingWalkGreeting[]>(() =>
    loadIncomingGreetings(),
  );
  const [focusGreetingSignal, setFocusGreetingSignal] =
    useState<FocusGreetingSignal | null>(null);
  const [exitGuardVisible, setExitGuardVisible] = useState<boolean>(false);
  const [carePopupDismissedSig, setCarePopupDismissedSig] = useState<string>(() =>
    loadCarePopupDismissedSignature(),
  );
  const [carePopupOpen, setCarePopupOpen] = useState<boolean>(false);
  // 안드로이드 브라우저 사용자에게 한 번만 보여주는 테스터 모집 팝업
  const [testerPopupOpen, setTesterPopupOpen] = useState<boolean>(false);
  const testerPopupShownRef = useRef(false);
  const greetingTimersRef = useRef<number[]>([]);
  const neighborPickIndexRef = useRef<number>(0);
  const exitToastTimerRef = useRef<number | null>(null);
  const activeTabRef = useRef<TabId>(activeTab);
  activeTabRef.current = activeTab;

  const navigateToTab = useCallback((nextTab: TabId) => {
    resetHomeBackTimer();
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
      exitToastTimerRef.current = null;
    }
    setExitGuardVisible(false);
    setActiveTab(nextTab);
  }, []);

  const handleOpenStoreCategory = useCallback(
    (category: StoreFilterCategory, dogId?: string) => {
      if (dogId) {
        setSelectedDogId(dogId);
      }
      setStoreCategory(category);
      navigateToTab('store');
    },
    [navigateToTab],
  );

  const handleToggleStoreFavorite = useCallback((productId: string) => {
    setStoreFavorites((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      saveStoreFavorites(next);
      return next;
    });
  }, []);

  useEffect(() => {
    getOrCreateAnonymousDeviceId();
    const timer = window.setTimeout(() => {
      setShowSplash(false);
    }, 1650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const cleanupGuard = initBackHistoryGuard({
      getActiveTab: () => activeTabRef.current,
      onReturnToHome: () => {
        setExitGuardVisible(false);
        setActiveTab('home');
      },
      onFirstHomeBack: () => {
        setExitGuardVisible(true);
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
        }
        exitToastTimerRef.current = window.setTimeout(() => {
          setExitGuardVisible(false);
          exitToastTimerRef.current = null;
        }, 2000);
      },
      onSecondHomeBack: () => {
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
          exitToastTimerRef.current = null;
        }
        setExitGuardVisible(false);
      },
    });

    return () => {
      cleanupGuard();
      if (exitToastTimerRef.current !== null) {
        window.clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      greetingTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      greetingTimersRef.current = [];
    };
  }, []);

  // Prevent scroll position from carrying over when switching tabs
  useEffect(() => {
    window.scrollTo({top: 0, left: 0, behavior: 'auto'});
  }, [activeTab]);

  const handleToggleSoundMuted = () => {
    setSoundMuted((prev) => {
      const next = !prev;
      saveSoundMuted(next);
      if (!next) {
        playPopSound();
      }
      return next;
    });
  };

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const soundTagged = target.closest('[data-sound]') as HTMLElement | null;
      if (soundTagged) {
        const mode = soundTagged.dataset.sound;
        if (mode === 'none') return;
        if (mode === 'bark') {
          playBarkSound();
          return;
        }
      }

      const interactive = target.closest('button, [role="tab"]') as HTMLElement | null;
      if (interactive && !interactive.hasAttribute('disabled')) {
        playPopSound();
      }
    };

    document.addEventListener('click', handleGlobalClick);
    return () => document.removeEventListener('click', handleGlobalClick);
  }, []);

  const refreshLiveWeather = useCallback(async (forceFresh = false) => {
    setWeatherLoading(true);
    try {
      const next = await fetchLocationWeather(forceFresh);
      setWeather(next);
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshLiveWeather(false);
    const intervalId = window.setInterval(() => {
      void refreshLiveWeather(false);
    }, 10 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [refreshLiveWeather]);

  useEffect(() => {
    saveDogs(dogs);
  }, [dogs]);

  useEffect(() => {
    saveLogs(logs);
  }, [logs]);

  useEffect(() => {
    saveMapSpots(mapSpots);
  }, [mapSpots]);

  useEffect(() => {
    saveFeedPosts(feedPosts);
  }, [feedPosts]);

  useEffect(() => {
    saveSelectedDogId(selectedDogId);
  }, [selectedDogId]);

  useEffect(() => {
    saveDebugStreakOffset(debugStreakOffset);
  }, [debugStreakOffset]);

  useEffect(() => {
    saveWalkGoal(walkGoal);
  }, [walkGoal]);

  useEffect(() => {
    savePushSettings(pushSettings);
  }, [pushSettings]);

  useEffect(() => {
    saveNickname(nickname);
  }, [nickname]);

  const fireWalkNotification = useCallback(
    (targetTime: string, timeWindowLabel: string, isPreview = false) => {
      const dogNames =
        dogs.length > 0 ? dogs.map((d) => d.name).join(', ') : '반려견';
      const title = isPreview
        ? `마이포우 산책 알림 (미리보기 · ${targetTime})`
        : `${dogNames} 산책할 시간이에요!`;
      const body = `주로 산책하시는 ${timeWindowLabel}(${targetTime})이에요. 오늘의 체감온도와 맞춤 복장을 확인해 보세요.`;

      setPushBanner({
        title,
        body,
        actionLabel: '오늘 복장 추천 보기',
        targetTab: 'home',
        tone: 'orange',
      });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, {body});
        } catch {
          // Fallback to in-app banner already set above
        }
      }
    },
    [dogs],
  );

  const triggerIncomingGreeting = useCallback(
    (targetPlan?: WalkBuddyPlan) => {
      const neighbors = buildNeighborWalkPlans();
      if (neighbors.length === 0) return;

      const sortedNeighbors = targetPlan
        ? [...neighbors].sort((a, b) => {
            const aSameDay = a.dateType === targetPlan.dateType ? 0 : 1;
            const bSameDay = b.dateType === targetPlan.dateType ? 0 : 1;
            if (aSameDay !== bSameDay) return aSameDay - bSameDay;
            return (
              getMinutesDiff(a.plannedTime, targetPlan.plannedTime) -
              getMinutesDiff(b.plannedTime, targetPlan.plannedTime)
            );
          })
        : neighbors;

      const pickIdx = neighborPickIndexRef.current % sortedNeighbors.length;
      neighborPickIndexRef.current += 1;
      const neighbor = sortedNeighbors[pickIdx];
      const presetMessage =
        SAFE_PRESET_GREETINGS[pickIdx % SAFE_PRESET_GREETINGS.length];

      const newGreeting: IncomingWalkGreeting = {
        id: `incoming-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        planId: targetPlan?.id ?? myWalkPlans[0]?.id ?? 'my-walk-plan-default',
        fromAlias: neighbor.anonymousAlias,
        fromDogName: neighbor.dogName,
        fromDogBreed: neighbor.dogBreed,
        fromDogSize: neighbor.dogSize,
        fromDogPhotoUrl: neighbor.dogPhotoUrl,
        message: presetMessage,
        receivedAt: new Date().toISOString(),
        read: false,
        accepted: false,
        isSample: true,
      };

      setIncomingGreetings((prev) => {
        const next = [newGreeting, ...prev].slice(0, 12);
        saveIncomingGreetings(next);
        return next;
      });

      const title = `[예시] ${neighbor.anonymousAlias}님이 산책 인사를 보냈어요!`;
      const body = `${neighbor.dogName}(${neighbor.dogBreed}) · “${presetMessage}”`;

      setPushBanner({
        title,
        body,
        actionLabel: '산책 친구 확인하기',
        targetTab: 'map',
        targetMapSubTab: 'greetings',
        focusGreetingId: newGreeting.id,
        tone: 'green',
      });
      playPopSound();

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, {body});
        } catch {
          // Fallback to in-app banner already set above
        }
      }
    },
    [myWalkPlans],
  );

  // Check every 20 seconds whether scheduled walk push reminder matches current HH:mm
  useEffect(() => {
    if (!pushSettings.enabled) return;

    const checkSchedule = () => {
      const analysis = detectPreferredWalkTime(logs);
      const targetTime = pushSettings.useAutoDetectedTime
        ? analysis.recommendedTime
        : pushSettings.customTime;

      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const todayStr = getTodayDateString();

      if (currentHHMM === targetTime && pushSettings.lastNotifiedDate !== todayStr) {
        fireWalkNotification(targetTime, analysis.timeWindowLabel, false);
        setPushSettings((prev) => ({
          ...prev,
          lastNotifiedDate: todayStr,
        }));
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 20000);
    return () => window.clearInterval(timer);
  }, [pushSettings, logs, fireWalkNotification]);

  const todayStrForCare = getTodayDateString();
  const careAlerts = useMemo(
    () => getDogCareMilestoneAlerts(dogs, todayStrForCare),
    [dogs, todayStrForCare],
  );
  const careAlertsSignature =
    careAlerts.length > 0
      ? `${todayStrForCare}|${careAlerts.map((a) => a.alertKey).join(',')}`
      : '';

  const dispatchCarePushNotification = useCallback((title: string, body: string) => {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, {body});
      } catch {
        // Fallback to in-app banner/popup
      }
    }
    try {
      const win = window as unknown as {
        AndroidBridge?: {showNotification?: (t: string, b: string) => void};
        webkit?: {messageHandlers?: {notification?: {postMessage?: (p: unknown) => void}}};
      };
      win.AndroidBridge?.showNotification?.(title, body);
      win.webkit?.messageHandlers?.notification?.postMessage?.({title, body});
    } catch {
      // Optional native bridge not present in standard browser
    }
  }, []);

  // 테스터 모집 팝업: 스플래시·반려견 등록이 끝나고 홈에서 다른 팝업이 없을 때 1.5초 뒤 한 번
  useEffect(() => {
    if (testerPopupShownRef.current) return;
    if (showSplash || dogs.length === 0 || activeTab !== 'home' || carePopupOpen) return;
    if (!shouldOfferTesterRecruit()) return;
    const t = window.setTimeout(() => {
      testerPopupShownRef.current = true;
      setTesterPopupOpen(true);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [showSplash, dogs.length, activeTab, carePopupOpen]);

  // Fire D-7 / D-3 / D-1 / D-day push notification & open Home launch popup
  useEffect(() => {
    if (showSplash) return;

    if (careAlerts.length === 0) {
      setCarePopupOpen(false);
      return;
    }

    const notifiedKeys = loadNotifiedCareAlertKeys();
    const newAlerts = careAlerts.filter((a) => !notifiedKeys.includes(a.alertKey));
    if (newAlerts.length > 0) {
      saveNotifiedCareAlertKeys([...notifiedKeys, ...newAlerts.map((a) => a.alertKey)]);
      const primary = newAlerts[0];
      const pushTitle =
        newAlerts.length > 1
          ? `${primary.title} 외 ${newAlerts.length - 1}건`
          : primary.title;
      dispatchCarePushNotification(pushTitle, primary.message);

      if (activeTab !== 'home') {
        setPushBanner({
          title: pushTitle,
          body: primary.message,
          actionLabel: '케어 D-Day 확인',
          targetTab: 'dogs',
          tone: 'orange',
        });
      }
    }

    if (
      activeTab === 'home' &&
      careAlertsSignature &&
      carePopupDismissedSig !== careAlertsSignature
    ) {
      setCarePopupOpen(true);
    }
  }, [
    showSplash,
    activeTab,
    careAlerts,
    careAlertsSignature,
    carePopupDismissedSig,
    dispatchCarePushNotification,
  ]);

  const handleDismissCarePopup = () => {
    setCarePopupOpen(false);
    if (careAlertsSignature) {
      setCarePopupDismissedSig(careAlertsSignature);
      saveCarePopupDismissedSignature(careAlertsSignature);
    }
  };

  const activeDog = dogs.find((d) => d.id === selectedDogId) ?? dogs[0] ?? null;

  // 탭 이동 방향: 오른쪽 탭(다음 단계)은 오른쪽에서, 왼쪽 탭(이전 단계)은 왼쪽에서 들어와요.
  // 탭 바·뒤로가기·다른 화면의 바로가기 등 어떤 방식으로 바뀌어도 같은 규칙을 따라요.
  const prevTabRef = useRef<TabId>(activeTab);
  const tabDirectionRef = useRef<'forward' | 'back' | null>(null);
  if (prevTabRef.current !== activeTab) {
    const from = TABS.findIndex((t) => t.id === prevTabRef.current);
    const to = TABS.findIndex((t) => t.id === activeTab);
    tabDirectionRef.current = to > from ? 'forward' : 'back';
    prevTabRef.current = activeTab;
  }
  const tabDirection = tabDirectionRef.current;
  const streak = getStreakInfo(logs, debugStreakOffset);

  const handleAddDog = (dogData: Omit<DogProfile, 'id' | 'createdAt'>) => {
    const newDog: DogProfile = {
      ...dogData,
      id: `dog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setDogs((prev) => {
      const next = [...prev, newDog];
      saveDogs(next);
      return next;
    });
    setSelectedDogId(newDog.id);
    saveSelectedDogId(newDog.id);
    playBarkSound();
    const resolvedAge = calculateDogAgeInfo(newDog.birthDate, newDog.ageYears ?? 3).exactAgeYears;
    void reportAnonymousPetProfile({
      breed: newDog.breed,
      age: resolvedAge,
      furLength: newDog.coatLength ?? getDefaultCoatLengthForBreed(newDog.breed),
    });
  };

  const handleUpdateDog = (id: string, updates: Omit<DogProfile, 'id' | 'createdAt'>) => {
    setDogs((prev) => {
      const next = prev.map((d) =>
        d.id === id
          ? {
              ...d,
              ...updates,
              careRecords: updates.careRecords ?? d.careRecords,
              careCycleOverrides: updates.careCycleOverrides ?? d.careCycleOverrides,
            }
          : d,
      );
      saveDogs(next);
      return next;
    });
    const resolvedAge = calculateDogAgeInfo(updates.birthDate, updates.ageYears ?? 3).exactAgeYears;
    void reportAnonymousPetProfile({
      breed: updates.breed,
      age: resolvedAge,
      furLength: updates.coatLength ?? getDefaultCoatLengthForBreed(updates.breed),
    });
  };

  const handleCompleteDogCare = (
    dogId: string,
    taskId: DogCareTaskId,
    completedDate: string = getTodayDateString(),
  ) => {
    setDogs((prev) => {
      const next = prev.map((d) =>
        d.id === dogId
          ? {
              ...d,
              careRecords: {
                ...(d.careRecords ?? {}),
                [taskId]: completedDate,
              },
            }
          : d,
      );
      saveDogs(next);
      return next;
    });
    playPopSound();
  };

  const handleUpdateDogCareCycle = (
    dogId: string,
    taskId: DogCareTaskId,
    cycleDays: number | null,
  ) => {
    setDogs((prev) => {
      const next = prev.map((d) => {
        if (d.id !== dogId) return d;
        const nextOverrides = {...(d.careCycleOverrides ?? {})};
        if (cycleDays === null || !Number.isFinite(cycleDays)) {
          delete nextOverrides[taskId];
        } else {
          nextOverrides[taskId] = Math.min(180, Math.max(1, Math.round(cycleDays)));
        }
        return {
          ...d,
          careCycleOverrides: nextOverrides,
        };
      });
      saveDogs(next);
      return next;
    });
    playPopSound();
  };

  const handleDeleteDog = (id: string) => {
    setDogs((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveDogs(next);
      if (selectedDogId === id) {
        const nextSelected = next[0]?.id ?? null;
        setSelectedDogId(nextSelected);
        saveSelectedDogId(nextSelected);
      }
      return next;
    });
  };

  const handleAddLog = (logData: Omit<WalkLog, 'id' | 'createdAt'>) => {
    const newLog: WalkLog = {
      ...logData,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setLogs((prev) => [newLog, ...prev]);
    playRewardFanfare();
    void reportAnonymousWalkLog({
      temperature: weather.tempC,
      duration: newLog.durationMinutes,
      selectedCategory: null,
    });
  };

  const handleUpdateLog = (id: string, updates: Partial<WalkLog>) => {
    setLogs((prev) => prev.map((l) => (l.id === id ? {...l, ...updates} : l)));
  };

  const handleDeleteLog = (id: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== id));
  };

  const handleAddSpot = (spotData: Omit<MapSpot, 'id' | 'createdAt'>) => {
    const newSpot: MapSpot = {
      ...spotData,
      id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setMapSpots((prev) => {
      const next = [newSpot, ...prev];
      saveMapSpots(next);
      return next;
    });
    if (spotData.category === 'trail') {
      playRewardFanfare();
    }
  };

  const handleDeleteSpot = (id: string) => {
    setMapSpots((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveMapSpots(next);
      return next;
    });
  };

  const handleAddFeedPost = (
    postData: Omit<WalkFeedPost, 'id' | 'createdAt' | 'likes' | 'likedByMe'>,
  ) => {
    const newPost: WalkFeedPost = {
      ...postData,
      id: `feed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      likes: 0,
      likedByMe: false,
      createdAt: new Date().toISOString(),
    };
    setFeedPosts((prev) => [newPost, ...prev]);
  };

  const handleToggleLikeFeedPost = (id: string) => {
    setFeedPosts((prev) =>
      prev.map((post) => {
        if (post.id !== id) return post;
        const nextLiked = !post.likedByMe;
        return {
          ...post,
          likedByMe: nextLiked,
          likes: Math.max(0, post.likes + (nextLiked ? 1 : -1)),
        };
      }),
    );
  };

  const handleDeleteFeedPost = (id: string) => {
    setFeedPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddWalkPlan = (
    planData: Omit<WalkBuddyPlan, 'id' | 'isMine' | 'createdAt'>,
  ) => {
    const newPlan: WalkBuddyPlan = {
      ...planData,
      id: `my-walk-plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isMine: true,
      createdAt: new Date().toISOString(),
    };
    setMyWalkPlans((prev) => {
      const next = [newPlan, ...prev];
      saveMyWalkPlans(next);
      return next;
    });

    const timerId = window.setTimeout(() => {
      triggerIncomingGreeting(newPlan);
      greetingTimersRef.current = greetingTimersRef.current.filter((id) => id !== timerId);
    }, 4500);
    greetingTimersRef.current.push(timerId);
  };

  const handleDeleteWalkPlan = (id: string) => {
    setMyWalkPlans((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveMyWalkPlans(next);
      return next;
    });
  };

  const handleSendGreeting = (planId: string, message: string) => {
    setSentGreetings((prev) => {
      const filtered = prev.filter((g) => g.planId !== planId);
      const next = [...filtered, {planId, message, sentAt: new Date().toISOString()}];
      saveSentGreetings(next);
      return next;
    });
  };

  const handleCancelGreeting = (planId: string) => {
    setSentGreetings((prev) => {
      const next = prev.filter((g) => g.planId !== planId);
      saveSentGreetings(next);
      return next;
    });
  };

  const handleAcceptIncomingGreeting = (id: string) => {
    setIncomingGreetings((prev) => {
      const next = prev.map((item) =>
        item.id === id ? {...item, accepted: true, read: true} : item,
      );
      saveIncomingGreetings(next);
      return next;
    });
    playRewardFanfare();
  };

  const handleDismissIncomingGreeting = (id: string) => {
    setIncomingGreetings((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveIncomingGreetings(next);
      return next;
    });
  };

  const unreadIncomingCount = incomingGreetings.filter(
    (item) => !item.read && !item.accepted,
  ).length;

  const currentTabTitle = TABS.find((t) => t.id === activeTab)?.label ?? '마이포우';

  const pageBgClass =
    activeTab === 'home' ? PAGE_BG_BY_WEATHER[weather.conditionKind] : 'bg-[#FBF8F4]';

  return (
    <div className={`min-h-screen text-[#2D2622] flex flex-col transition-colors duration-500 ${pageBgClass}`}>
      <SplashScreen visible={showSplash} onDismiss={() => setShowSplash(false)} />
      {/* 첫 방문: 반려견이 없으면 등록 화면을 먼저 보여줘요 */}
      {dogs.length === 0 && <DogOnboarding onComplete={handleAddDog} />}
      {/* Desktop Top Navigation Bar (3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FBF8F4]/90 backdrop-blur-md border-b border-[#EFE7DD]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              playPopSound();
              navigateToTab('home');
            }}
            className="text-lg font-bold tracking-tight text-[#2D2622] whitespace-nowrap shrink-0"
          >
            마이포우
          </a>

          <nav aria-label="주 메뉴" className="flex items-center gap-6">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const showBadge = tab.id === 'map' && unreadIncomingCount > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateToTab(tab.id)}
                  className={`py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#E87A54] border-[#E87A54]'
                      : 'text-[#6B6058] border-transparent hover:text-[#2D2622]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {showBadge && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#356F4B] text-white text-[10px] font-bold leading-none tabular-nums">
                      {unreadIncomingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              data-sound="none"
              onClick={handleToggleSoundMuted}
              aria-label={soundMuted ? '효과음 켜기' : '효과음 끄기 (무음)'}
              aria-pressed={soundMuted}
              title={soundMuted ? '효과음 켜기' : '효과음 끄기 (무음)'}
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border transition-colors flex items-center justify-center ${
                soundMuted
                  ? 'bg-[#F5EFE8] border-[#E5D9CB] text-[#8E8279] hover:text-[#2D2622]'
                  : 'bg-white border-[#EFE7DD] text-[#E87A54] hover:bg-[#FFF5EE]'
              }`}
            >
              {soundMuted ? (
                <VolumeX size={18} aria-hidden="true" />
              ) : (
                <Volume2 size={18} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setLogSubTab('records');
                navigateToTab('log');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-xs font-semibold hover:bg-[#D96943] transition-colors whitespace-nowrap shrink-0"
            >
              산책 기록
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky App Bar (48px) */}
      <header className="md:hidden sticky top-0 z-30 h-[48px] bg-[#FBF8F4]/92 backdrop-blur-md border-b border-[#EFE7DD] px-4 flex items-center justify-between gap-2">
        <span className="text-base font-bold tracking-tight text-[#2D2622] whitespace-nowrap shrink-0">
          마이포우
        </span>
        <h1 className="text-sm font-semibold text-[#6B6058] truncate">{currentTabTitle}</h1>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-sound="none"
            onClick={handleToggleSoundMuted}
            aria-label={soundMuted ? '효과음 켜기' : '효과음 끄기 (무음)'}
            aria-pressed={soundMuted}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
              soundMuted
                ? 'text-[#8E8279] hover:bg-[#EFE7DD]/60'
                : 'text-[#E87A54] hover:bg-[#FFF3EB]'
            }`}
          >
            {soundMuted ? (
              <VolumeX size={18} aria-hidden="true" />
            ) : (
              <Volume2 size={18} aria-hidden="true" />
            )}
          </button>
          {activeDog ? (
            <button
              type="button"
              onClick={() => navigateToTab('dogs')}
              aria-label={`${activeDog.name} 프로필 보기`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-end shrink-0"
            >
              <DogAvatar
                name={activeDog.name}
                size={activeDog.size}
                breed={activeDog.breed}
                character={activeDog.character}
                avatarMode={activeDog.avatarMode}
                photoUrl={activeDog.photoUrl}
                dimension="sm"
              />
            </button>
          ) : (
            <button
              type="button"
              data-sound="bark"
              onClick={() => navigateToTab('dogs')}
              aria-label="반려견 등록하기"
              className="min-h-[44px] min-w-[44px] flex items-center justify-end text-[#E87A54] shrink-0"
            >
              <Dog size={20} />
            </button>
          )}
        </div>
      </header>

      {/* Scheduled / Neighbor Greeting Push Notification Banner */}
      <AnimatePresence>
        {pushBanner && (
          <motion.div
            key={`${pushBanner.title}-${pushBanner.body}`}
            initial={{opacity: 0, y: -16, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: -12, scale: 0.96}}
            transition={{duration: 0.22, ease: 'easeOut'}}
            role="status"
            aria-live="polite"
            className={`fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-white rounded-2xl border shadow-lg p-4 flex items-start gap-3 ${
              pushBanner.tone === 'green'
                ? 'border-[#BBDAC5]'
                : 'border-[#F0BEA2]'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                pushBanner.tone === 'green'
                  ? 'bg-[#EEF6F0] text-[#356F4B]'
                  : 'bg-[#FFF3EB] text-[#E87A54]'
              }`}
            >
              <BellRing size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#2D2622]">{pushBanner.title}</p>
              <p className="text-xs text-[#574D46] mt-1 leading-relaxed">{pushBanner.body}</p>
              <button
                type="button"
                onClick={() => {
                  navigateToTab(pushBanner.targetTab);
                  if (pushBanner.targetMapSubTab) {
                    setMapSubTab(pushBanner.targetMapSubTab);
                  }
                  if (
                    pushBanner.targetMapSubTab === 'greetings' ||
                    pushBanner.targetMapSubTab === 'friends'
                  ) {
                    setFocusGreetingSignal({
                      id: pushBanner.focusGreetingId,
                      nonce: Date.now(),
                    });
                  }
                  setPushBanner(null);
                }}
                className={`mt-2.5 inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  pushBanner.tone === 'green'
                    ? 'bg-[#EEF6F0] text-[#225536] hover:bg-[#DFEFE4]'
                    : 'bg-[#FFF3EB] text-[#C85A32] hover:bg-[#FFE6D6]'
                }`}
              >
                {pushBanner.actionLabel}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPushBanner(null)}
              aria-label="알림 닫기"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8E8279] hover:bg-[#FBF8F4] shrink-0"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3.5 md:pt-5 pb-24">
        <div
          key={activeTab}
          className={
            tabDirection === 'forward'
              ? 'mypaw-slide-from-right'
              : tabDirection === 'back'
                ? 'mypaw-slide-from-left'
                : undefined
          }
        >
          {activeTab === 'home' && (
            <HomeTab
              dogs={dogs}
              selectedDogId={activeDog?.id ?? null}
              logs={logs}
              mapSpots={mapSpots}
              totalStreak={streak.totalStreak}
              debugStreakOffset={debugStreakOffset}
              walkGoal={walkGoal}
              onUpdateWalkGoal={setWalkGoal}
              weather={weather}
              weatherLoading={weatherLoading}
              onRefreshWeather={() => void refreshLiveWeather(true)}
              onNavigateToDogs={() => {
                if (dogs.length === 0) setDogFormRequested(true);
                navigateToTab('dogs');
              }}
              onOpenStoreCategory={handleOpenStoreCategory}
              onAddLog={handleAddLog}
              onAddSpot={handleAddSpot}
            />
          )}

          {activeTab === 'log' && (
            <LogTab
              dogs={dogs}
              logs={logs}
              mapSpots={mapSpots}
              walkGoal={walkGoal}
              onUpdateWalkGoal={setWalkGoal}
              pushSettings={pushSettings}
              onUpdatePushSettings={setPushSettings}
              onTriggerTestNotification={(time, label) =>
                fireWalkNotification(time, label, true)
              }
              debugStreakOffset={debugStreakOffset}
              nickname={nickname}
              onUpdateNickname={setNickname}
              subTab={logSubTab}
              onChangeSubTab={setLogSubTab}
              onAddLog={handleAddLog}
              onUpdateLog={handleUpdateLog}
              onDeleteLog={handleDeleteLog}
              onAddFeedPost={handleAddFeedPost}
              onNavigateToFeed={() => navigateToTab('map')}
              onIncrementDebugStreak={() => setDebugStreakOffset((prev) => prev + 1)}
              onResetDebugStreak={() => setDebugStreakOffset(0)}
            />
          )}

          {activeTab === 'map' && (
            <MapTab
              dogs={dogs}
              selectedDogId={activeDog?.id ?? null}
              spots={mapSpots}
              feedPosts={feedPosts}
              currentTempC={weather.tempC}
              subTab={mapSubTab}
              onChangeSubTab={setMapSubTab}
              myWalkPlans={myWalkPlans}
              sentGreetings={sentGreetings}
              incomingGreetings={incomingGreetings}
              focusGreetingSignal={focusGreetingSignal}
              onAddWalkPlan={handleAddWalkPlan}
              onDeleteWalkPlan={handleDeleteWalkPlan}
              onSendGreeting={handleSendGreeting}
              onCancelGreeting={handleCancelGreeting}
              onAcceptIncomingGreeting={handleAcceptIncomingGreeting}
              onDismissIncomingGreeting={handleDismissIncomingGreeting}
              onSimulateIncomingGreeting={triggerIncomingGreeting}
              onAddSpot={handleAddSpot}
              onAddLog={handleAddLog}
              onDeleteSpot={handleDeleteSpot}
              onAddFeedPost={handleAddFeedPost}
              onToggleLikeFeedPost={handleToggleLikeFeedPost}
              onDeleteFeedPost={handleDeleteFeedPost}
            />
          )}

          {activeTab === 'store' && (
            <StoreTab
              dogs={dogs}
              selectedDogId={activeDog?.id ?? null}
              onSelectDog={setSelectedDogId}
              weather={weather}
              activeCategory={storeCategory}
              onChangeCategory={setStoreCategory}
              favoriteIds={storeFavorites}
              onToggleFavorite={handleToggleStoreFavorite}
            />
          )}

          {activeTab === 'dogs' && (
            <DogsTab
              dogs={dogs}
              selectedDogId={activeDog?.id ?? null}
              logs={logs}
              weather={weather}
              onSelectDog={setSelectedDogId}
              onAddDog={handleAddDog}
              onUpdateDog={handleUpdateDog}
              onDeleteDog={handleDeleteDog}
              onCompleteDogCare={handleCompleteDogCare}
              onUpdateDogCareCycle={handleUpdateDogCareCycle}
              onOpenStoreCategory={handleOpenStoreCategory}
              autoOpenAddForm={dogFormRequested}
              onAutoOpenAddFormHandled={() => setDogFormRequested(false)}
            />
          )}
        </div>
      </main>

      {/* App-style Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="하단 탭 내비게이션"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFE7DD] shadow-[0_-6px_24px_-10px_rgba(45,38,34,0.12)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-3xl mx-auto h-16 grid grid-cols-5 items-center px-1 sm:px-4">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const showBadge = tab.id === 'map' && unreadIncomingCount > 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateToTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                data-haptic="8"
                className={`relative min-h-[48px] px-0.5 flex flex-col items-center justify-center rounded-xl transition-colors ${
                  isActive
                    ? 'text-[#E87A54] bg-[#FFF5EE]/80'
                    : 'text-[#8E8279] hover:text-[#2D2622]'
                }`}
              >
                <div className={`relative ${isActive ? 'mypaw-tab-pop' : ''}`}>
                  <Icon size={20} strokeWidth={isActive ? 2.3 : 1.8} aria-hidden="true" />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#356F4B] text-white text-[9px] font-bold flex items-center justify-center leading-none tabular-nums">
                      {unreadIncomingCount}
                    </span>
                  )}
                </div>
                <span className="text-[9.5px] min-[410px]:text-[10.5px] sm:text-xs font-semibold tracking-tighter sm:tracking-tight mt-1 whitespace-nowrap truncate max-w-full">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <TesterRecruitPopup open={testerPopupOpen} onClose={() => setTesterPopupOpen(false)} />
      <UpdateAvailableBanner />

      {/* Home Screen Launch D-7 / D-3 / D-1 / D-day Care Reminder Popup */}
      <CareDdayPopupModal
        isOpen={!showSplash && activeTab === 'home' && carePopupOpen}
        alerts={careAlerts}
        onClose={handleDismissCarePopup}
        onCompleteCare={(dogId, taskId) => handleCompleteDogCare(dogId, taskId)}
        onGoToCareTab={() => {
          handleDismissCarePopup();
          navigateToTab('dogs');
        }}
      />

      {/* Android Double-Back Exit Confirmation Toast (2s) */}
      <AnimatePresence>
        {exitGuardVisible && (
          <motion.div
            initial={{opacity: 0, y: 12, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 8, scale: 0.96}}
            transition={{duration: 0.18}}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-2xl bg-[#2D2622]/95 text-[#FFFDF9] text-xs sm:text-sm font-semibold shadow-lg border border-[#4A4039] whitespace-nowrap pointer-events-none"
          >
            뒤로 버튼을 한 번 더 누르시면 종료됩니다
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
