export type TabId = 'home' | 'log' | 'league' | 'map' | 'dogs';

export type DogSize = '소형견' | '중형견' | '대형견';

export type CoatLength = '단모' | '중모' | '장모';

export interface DogProfile {
  id: string;
  name: string;
  size: DogSize;
  breed: string;
  coatLength?: CoatLength;
  weightKg: number;
  ageYears?: number;
  photoUrl?: string; // base64 data URL or asset path; undefined means default dog icon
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
}
