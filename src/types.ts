export type TabId = 'home' | 'log' | 'map' | 'store' | 'dogs';

export type DogSize = '소형견' | '중형견' | '대형견';

export type CoatLength = '단모' | '중모' | '장모' | '이중모' | '곱슬모';

export type DogCareTaskId = 'bath' | 'hygiene' | 'full_grooming';

export type DogEarStyle =
  | 'fluffy_round'
  | 'soft_floppy'
  | 'pointy_triangle'
  | 'long_droopy';

export type DogFurColor =
  | 'white'
  | 'cream'
  | 'apricot'
  | 'choco'
  | 'black_tan'
  | 'gray';

export type DogExpression =
  | 'bright'
  | 'blep'
  | 'happy_smile'
  | 'blush'
  | 'eye_patch';

export type DogAccessory =
  | 'none'
  | 'red_scarf'
  | 'chick_hat'
  | 'pink_ribbon'
  | 'sunglasses'
  | 'gold_crown';

export type DogBgTheme =
  | 'mint'
  | 'lemon'
  | 'peach'
  | 'lavender'
  | 'skyblue'
  | 'warmgray';

export interface DogCharacterConfig {
  earStyle: DogEarStyle;
  furColor: DogFurColor;
  expression: DogExpression;
  accessory: DogAccessory;
  bgTheme: DogBgTheme;
}

export type DogAvatarMode = 'character' | 'photo';

export interface DogProfile {
  id: string;
  name: string;
  size: DogSize;
  breed: string;
  coatLength?: CoatLength;
  weightKg: number;
  birthDate?: string; // YYYY-MM-DD
  ageYears?: number; // Computed from birthDate (kept for compatibility)
  isNeutered?: boolean; // Optional neutering status for DER calculation
  careRecords?: Partial<Record<DogCareTaskId, string>>; // Last completed YYYY-MM-DD per care item
  careCycleOverrides?: Partial<Record<DogCareTaskId, number>>; // Custom cycle days per care item
  character?: DogCharacterConfig;
  avatarMode?: DogAvatarMode;
  photoUrl?: string; // base64 data URL or asset path; undefined means vector character
  createdAt: string;
}

export interface RoutePoint {
  x: number; // 0..100 percentage on map canvas
  y: number; // 0..100 percentage on map canvas
}

export interface GpsCoord {
  lat: number;
  lng: number;
}

export interface WalkLog {
  id: string;
  date: string; // YYYY-MM-DD
  walkTime?: string; // HH:mm
  durationMinutes: number;
  dogIds: string[];
  routeName?: string;
  routeDistanceKm?: number;
  routePath?: RoutePoint[];
  pathCoords?: GpsCoord[];
  caloriesBurned?: number;
  photoUrl?: string;
  memo: string;
  createdAt: string;
  /** 'manual' = 산책일지에서 직접 입력한 기록 (없으면 GPS 기록 또는 예전 기록) */
  source?: 'manual';
}

export interface PushNotificationSettings {
  enabled: boolean;
  useAutoDetectedTime: boolean;
  customTime: string; // HH:mm
  lastNotifiedDate?: string;
}

export type MapCategory = 'trail' | 'place' | 'feed';

export interface MapSpot {
  id: string;
  category: 'trail' | 'place';
  name: string;
  detail: string; // e.g. "2.4km · 그늘 많음" or "애견 동반 카페 · 테라스 가능"
  memo: string;
  rating?: number; // 1 ~ 5
  locationLabel?: string;
  lat?: number;
  lng?: number;
  routePath?: RoutePoint[];
  /** 지도에서 직접 그린 산책로 (실제 위경도) */
  geoPath?: {lat: number; lng: number}[];
  isLoop?: boolean;
  distanceKm?: number;
  createdAt: string;
}

export interface WalkFeedPost {
  id: string;
  authorName: string;
  dogName: string;
  photoUrl: string;
  locationName: string;
  lat?: number;
  lng?: number;
  mapX: number;
  mapY: number;
  caption: string;
  likes: number;
  likedByMe?: boolean;
  isMine?: boolean;
  createdAt: string;
}

export interface WalkGoal {
  dailyMinutes: number;
  weeklyWalks: number;
}

export type DustLevel = '좋음' | '보통' | '나쁨' | '매우나쁨';

export type WeatherConditionKind = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'hot' | 'dusty';

export interface WeatherCondition {
  tempC: number;
  apparentTempC?: number;
  humidityPct?: number;
  minTempC: number;
  maxTempC: number;
  windSpeedMs: number;
  rainProb: number;
  dustLevel: DustLevel;
  conditionKind: WeatherConditionKind;
  conditionLabel: string;
  locationLabel: string;
  lat?: number;
  lng?: number;
  isLiveGps: boolean;
  isLiveWeather?: boolean;
  isDay?: boolean;
  sourceLabel?: string;
  updatedAt: string;
}

export interface WalkBuddyPlan {
  id: string;
  anonymousAlias: string;
  dogName: string;
  dogBreed: string;
  dogSize: DogSize;
  dogAgeYears?: number;
  dogPhotoUrl?: string;
  dateType: 'today' | 'tomorrow';
  plannedTime: string; // HH:mm
  spotArea: string; // rough park/neighborhood name (never exact address)
  distanceLabel?: string; // e.g. "약 350m"
  temperamentTags: string[];
  note: string;
  isMine: boolean;
  /** 실제 사용자가 아닌 예시 데이터 */
  isSample?: boolean;
  createdAt: string;
}

export interface WalkGreeting {
  planId: string;
  message: string;
  sentAt: string;
}

export interface IncomingWalkGreeting {
  id: string;
  planId: string;
  fromAlias: string;
  fromDogName: string;
  fromDogBreed: string;
  fromDogSize: DogSize;
  fromDogPhotoUrl?: string;
  message: string;
  receivedAt: string;
  read: boolean;
  accepted?: boolean;
  /** 실제 사용자가 아닌 예시 인사 (미지정 시 예시로 간주) */
  isSample?: boolean;
}
