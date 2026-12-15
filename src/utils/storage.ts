import {INITIAL_DOGS, getDefaultCoatLengthForBreed} from '../data/breeds';
import {
  DogProfile,
  IncomingWalkGreeting,
  MapSpot,
  PushNotificationSettings,
  WalkBuddyPlan,
  WalkFeedPost,
  WalkGoal,
  WalkGreeting,
  WalkLog,
} from '../types';
import {calculateDogAgeInfo, estimateBirthDateFromAge} from './dogCare';
import {getDefaultCharacterForBreed} from './dogCharacter';
import {PRESET_ROUTE_PATHS} from './routePath';
import {scheduleCloudBackup} from './cloudBackup';

const KEYS = {
  INITIALIZED: 'pawwalk_initialized_v1',
  DOGS: 'pawwalk_dogs_v1',
  LOGS: 'pawwalk_logs_v1',
  MAP_SPOTS: 'pawwalk_map_spots_v1',
  SELECTED_DOG_ID: 'pawwalk_selected_dog_id_v1',
  DEBUG_STREAK_OFFSET: 'pawwalk_debug_streak_offset_v1',
  WALK_GOAL: 'pawwalk_walk_goal_v1',
  PUSH_SETTINGS: 'pawwalk_push_settings_v1',
  FEED_POSTS: 'pawwalk_feed_posts_v1',
  NICKNAME: 'pawwalk_nickname_v1',
  MY_WALK_PLANS: 'pawwalk_my_walk_plans_v1',
  SENT_GREETINGS: 'pawwalk_sent_greetings_v1',
  INCOMING_GREETINGS: 'pawwalk_incoming_greetings_v1',
  CARE_NOTIFIED_ALERTS: 'pawwalk_care_notified_alerts_v1',
  CARE_POPUP_DISMISSED_SIG: 'pawwalk_care_popup_dismissed_sig_v1',
  STORE_FAVORITES: 'pawwalk_store_favorites_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    scheduleCloudBackup();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(): string {
  return formatLocalDate(new Date());
}

function daysAgoDateString(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatLocalDate(d);
}

function getInitialDogs(): DogProfile[] {
  return INITIAL_DOGS.map((dog, index) => {
    const birthDate = dog.birthDate ?? estimateBirthDateFromAge(dog.ageYears ?? 3);
    const computedAge = calculateDogAgeInfo(birthDate, dog.ageYears ?? 3).exactAgeYears;
    const defaultCare =
      index === 0
        ? {
            bath: daysAgoDateString(14),
            hygiene: daysAgoDateString(10),
            full_grooming: daysAgoDateString(44),
          }
        : {
            bath: daysAgoDateString(14),
            hygiene: daysAgoDateString(15),
            full_grooming: daysAgoDateString(18),
          };
    return {
      ...dog,
      birthDate,
      ageYears: computedAge,
      careRecords: dog.careRecords ?? defaultCare,
    };
  });
}

function getInitialLogs(): WalkLog[] {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const twoDaysAgo = new Date(today);
  twoDaysAgo.setDate(today.getDate() - 2);

  return [
    {
      id: 'log-sample-1',
      date: formatLocalDate(today),
      walkTime: '08:20',
      durationMinutes: 35,
      dogIds: ['dog-sample-1', 'dog-sample-2'],
      routeName: '햇살 공원 둘레길',
      routeDistanceKm: 2.1,
      routePath: PRESET_ROUTE_PATHS['햇살 공원 둘레길'],
      memo: '아침 햇살 받으며 공원 한 바퀴, 냄새 맡기 실컷 했어요.',
      createdAt: today.toISOString(),
    },
    {
      id: 'log-sample-2',
      date: formatLocalDate(yesterday),
      walkTime: '08:35',
      durationMinutes: 40,
      dogIds: ['dog-sample-2'],
      routeName: '천변 나무데크 산책로',
      routeDistanceKm: 2.6,
      routePath: PRESET_ROUTE_PATHS['천변 나무데크 산책로'],
      memo: '보리랑 빠른 걸음으로 산책로 완주!',
      createdAt: yesterday.toISOString(),
    },
    {
      id: 'log-sample-3',
      date: formatLocalDate(twoDaysAgo),
      walkTime: '18:50',
      durationMinutes: 25,
      dogIds: ['dog-sample-1'],
      routeName: '동네 작은 숲길 코스',
      routeDistanceKm: 1.4,
      routePath: PRESET_ROUTE_PATHS['동네 작은 숲길 코스'],
      memo: '몽이 컨디션이 좋아서 가볍게 동네 한 바퀴 돌았어요.',
      createdAt: twoDaysAgo.toISOString(),
    },
  ];
}

export function ensureInitialized(): void {
  const initialized = localStorage.getItem(KEYS.INITIALIZED);
  if (!initialized) {
    const initialDogs = getInitialDogs();
    safeWrite(KEYS.DOGS, initialDogs);
    safeWrite(KEYS.LOGS, getInitialLogs());
    safeWrite(KEYS.MAP_SPOTS, []);
    safeWrite(KEYS.SELECTED_DOG_ID, initialDogs[0]?.id ?? null);
    safeWrite(KEYS.DEBUG_STREAK_OFFSET, 0);
    safeWrite(KEYS.WALK_GOAL, {dailyMinutes: 30, weeklyWalks: 5});
    safeWrite(KEYS.PUSH_SETTINGS, {
      enabled: false,
      useAutoDetectedTime: true,
      customTime: '08:30',
    });
    localStorage.setItem(KEYS.INITIALIZED, 'true');
  }
}

export function loadDogs(): DogProfile[] {
  ensureInitialized();
  const stored = safeRead<DogProfile[]>(KEYS.DOGS, getInitialDogs());
  return stored.map((dog) => {
    const resolvedBirthDate =
      dog.birthDate && dog.birthDate.trim().length > 0
        ? dog.birthDate
        : estimateBirthDateFromAge(dog.ageYears ?? 3);
    const ageInfo = calculateDogAgeInfo(resolvedBirthDate, dog.ageYears ?? 3);
    const resolvedCharacter =
      dog.character ?? getDefaultCharacterForBreed(dog.breed, dog.size);
    const resolvedAvatarMode =
      dog.avatarMode ?? (dog.photoUrl && !dog.photoUrl.startsWith('/src/assets/images/dog_') ? 'photo' : 'character');
    return {
      ...dog,
      birthDate: resolvedBirthDate,
      ageYears: ageInfo.exactAgeYears,
      coatLength: dog.coatLength ?? getDefaultCoatLengthForBreed(dog.breed),
      careRecords: dog.careRecords ?? {},
      careCycleOverrides: dog.careCycleOverrides ?? {},
      character: resolvedCharacter,
      avatarMode: resolvedAvatarMode,
    };
  });
}

export function saveDogs(dogs: DogProfile[]): void {
  safeWrite(KEYS.DOGS, dogs);
}

export function loadLogs(): WalkLog[] {
  ensureInitialized();
  return safeRead<WalkLog[]>(KEYS.LOGS, []);
}

export function saveLogs(logs: WalkLog[]): void {
  safeWrite(KEYS.LOGS, logs);
}

export function loadMapSpots(): MapSpot[] {
  ensureInitialized();
  return safeRead<MapSpot[]>(KEYS.MAP_SPOTS, []);
}

export function saveMapSpots(spots: MapSpot[]): void {
  safeWrite(KEYS.MAP_SPOTS, spots);
}

export function loadSelectedDogId(): string | null {
  ensureInitialized();
  return safeRead<string | null>(KEYS.SELECTED_DOG_ID, null);
}

export function saveSelectedDogId(id: string | null): void {
  safeWrite(KEYS.SELECTED_DOG_ID, id);
}

export function loadDebugStreakOffset(): number {
  ensureInitialized();
  return safeRead<number>(KEYS.DEBUG_STREAK_OFFSET, 0);
}

export function saveDebugStreakOffset(offset: number): void {
  safeWrite(KEYS.DEBUG_STREAK_OFFSET, offset);
}

export function loadWalkGoal(): WalkGoal {
  ensureInitialized();
  return safeRead<WalkGoal>(KEYS.WALK_GOAL, {dailyMinutes: 30, weeklyWalks: 5});
}

export function saveWalkGoal(goal: WalkGoal): void {
  safeWrite(KEYS.WALK_GOAL, goal);
}

export function loadPushSettings(): PushNotificationSettings {
  ensureInitialized();
  return safeRead<PushNotificationSettings>(KEYS.PUSH_SETTINGS, {
    enabled: false,
    useAutoDetectedTime: true,
    customTime: '08:30',
  });
}

export function savePushSettings(settings: PushNotificationSettings): void {
  safeWrite(KEYS.PUSH_SETTINGS, settings);
}

function getInitialFeedPosts(): WalkFeedPost[] {
  const now = Date.now();
  return [
    {
      id: 'feed-sample-1',
      authorName: '두부언니',
      dogName: '두부 (말티즈)',
      photoUrl: '/src/assets/images/feed_walk_maltese_1795806702417.jpg',
      locationName: '나무데크 산책길 입구',
      mapX: 25,
      mapY: 36,
      caption: '아침 햇살이 따뜻해서 데크길 따라 기분 좋게 걷고 있어요!',
      likes: 12,
      likedByMe: false,
      isMine: false,
      createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
    },
    {
      id: 'feed-sample-2',
      authorName: '코기아빠',
      dogName: '밤비 (웰시코기)',
      photoUrl: '/src/assets/images/feed_walk_corgi_1795806701726.jpg',
      locationName: '작은 숲길 낙엽 쉼터',
      mapX: 57,
      mapY: 31,
      caption: '낙엽 밟는 소리가 좋은지 쉼터에서 한참을 웃고 있네요.',
      likes: 19,
      likedByMe: false,
      isMine: false,
      createdAt: new Date(now - 68 * 60 * 1000).toISOString(),
    },
    {
      id: 'feed-sample-3',
      authorName: '시바친구',
      dogName: '하루 (시바견)',
      photoUrl: '/src/assets/images/feed_walk_shiba_1795806702256.jpg',
      locationName: '개울가 잔디 산책로',
      mapX: 73,
      mapY: 64,
      caption: '바람이 선선해서 강아지들이 냄새 맡기 딱 좋은 시간이에요.',
      likes: 8,
      likedByMe: false,
      isMine: false,
      createdAt: new Date(now - 140 * 60 * 1000).toISOString(),
    },
  ];
}

export function loadFeedPosts(): WalkFeedPost[] {
  ensureInitialized();
  try {
    const raw = localStorage.getItem(KEYS.FEED_POSTS);
    if (!raw) {
      const initial = getInitialFeedPosts();
      safeWrite(KEYS.FEED_POSTS, initial);
      return initial;
    }
    return JSON.parse(raw) as WalkFeedPost[];
  } catch {
    return getInitialFeedPosts();
  }
}

export function saveFeedPosts(posts: WalkFeedPost[]): void {
  safeWrite(KEYS.FEED_POSTS, posts);
}

export function loadNickname(): string {
  ensureInitialized();
  return safeRead<string>(KEYS.NICKNAME, '몽이보리네');
}

export function saveNickname(nickname: string): void {
  safeWrite(KEYS.NICKNAME, nickname);
}

export function loadMyWalkPlans(): WalkBuddyPlan[] {
  ensureInitialized();
  return safeRead<WalkBuddyPlan[]>(KEYS.MY_WALK_PLANS, []);
}

export function saveMyWalkPlans(plans: WalkBuddyPlan[]): void {
  safeWrite(KEYS.MY_WALK_PLANS, plans);
}

export function loadSentGreetings(): WalkGreeting[] {
  ensureInitialized();
  return safeRead<WalkGreeting[]>(KEYS.SENT_GREETINGS, []);
}

export function saveSentGreetings(greetings: WalkGreeting[]): void {
  safeWrite(KEYS.SENT_GREETINGS, greetings);
}

export function loadIncomingGreetings(): IncomingWalkGreeting[] {
  ensureInitialized();
  return safeRead<IncomingWalkGreeting[]>(KEYS.INCOMING_GREETINGS, []);
}

export function saveIncomingGreetings(greetings: IncomingWalkGreeting[]): void {
  safeWrite(KEYS.INCOMING_GREETINGS, greetings);
}

export function loadNotifiedCareAlertKeys(): string[] {
  return safeRead<string[]>(KEYS.CARE_NOTIFIED_ALERTS, []);
}

export function saveNotifiedCareAlertKeys(keys: string[]): void {
  safeWrite(KEYS.CARE_NOTIFIED_ALERTS, keys.slice(-60));
}

export function loadCarePopupDismissedSignature(): string {
  return safeRead<string>(KEYS.CARE_POPUP_DISMISSED_SIG, '');
}

export function saveCarePopupDismissedSignature(sig: string): void {
  safeWrite(KEYS.CARE_POPUP_DISMISSED_SIG, sig);
}

export function loadStoreFavorites(): string[] {
  return safeRead<string[]>(KEYS.STORE_FAVORITES, []);
}

export function saveStoreFavorites(ids: string[]): void {
  safeWrite(KEYS.STORE_FAVORITES, ids);
}

export function compressImageFile(file: File, maxSize = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}
