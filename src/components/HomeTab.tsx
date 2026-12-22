import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Droplets,
  Flame,
  Footprints,
  Loader2,
  LocateFixed,
  MapPin,
  Moon,
  Navigation,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Umbrella,
  Wind,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {PARK_BANNER_IMAGE} from '../data/breeds';
import {
  DogProfile,
  MapSpot,
  WalkGoal,
  WalkLog,
  WeatherCondition,
  WeatherConditionKind,
} from '../types';
import {
  DiscoveredPlace,
  NearbyWalkSpotsResult,
  buildFallbackWalkSpots,
  searchNearbyWalkSpots,
} from '../utils/petPlacesService';
import {calculateDogAgeInfo} from '../utils/dogCare';
import {
  CautionSeverity,
  DynamicWalkCourse,
  buildDynamicWalkCourses,
  getWalkRecommendation,
} from '../utils/recommendations';
import {useBackHandler} from '../utils/backHistory';
import {getStreakInfo} from '../utils/streak';
import {StoreFilterCategory} from '../utils/storeProducts';
import {SEOUL_CITY_HALL_COORDS} from '../utils/weatherService';
import {DogAvatar} from './DogAvatar';
import {DogOutfitDetailModal} from './DogOutfitDetailModal';
import {HomeStreakStrip} from './HomeStreakStrip';
import {
  LiveWalkSavePayload,
  LiveWalkTrackerModal,
  hasLiveWalkDraft,
} from './LiveWalkTrackerModal';
import {WalkCalendarModal} from './WalkCalendarModal';
import {
  WalkCelebrationEffect,
  WalkCelebrationPayload,
} from './WalkCelebrationEffect';
import {WalkGoalCard} from './WalkGoalCard';
import {InstallAppCard} from './InstallAppCard';
import {buildWalkShareData} from '../utils/walkShareCard';
import {CountUp} from './CountUp';

interface HomeTabProps {
  dogs: DogProfile[];
  selectedDogId?: string | null;
  logs: WalkLog[];
  mapSpots: MapSpot[];
  totalStreak: number;
  debugStreakOffset: number;
  walkGoal: WalkGoal;
  onUpdateWalkGoal: (goal: WalkGoal) => void;
  weather: WeatherCondition;
  weatherLoading: boolean;
  onRefreshWeather: () => void;
  onNavigateToDogs: () => void;
  onOpenStoreCategory?: (category: StoreFilterCategory, dogId?: string) => void;
  onAddLog: (log: Omit<WalkLog, 'id' | 'createdAt'>) => void;
  onAddSpot: (spot: Omit<MapSpot, 'id' | 'createdAt'>) => void;
}

const WEATHER_ILLUSTRATION_STYLE: Record<
  WeatherConditionKind,
  {
    imgFilter: string;
    scrimGradient: string;
    cardBorder: string;
    iconBg: string;
    iconColor: string;
  }
> = {
  sunny: {
    imgFilter: 'brightness-105 saturate-110',
    scrimGradient: 'bg-gradient-to-b from-[#FFF6E0]/70 via-[#FFF8EC]/74 to-[#FFFDF9]/92',
    cardBorder: 'border-[#F0DEC4]',
    iconBg: 'bg-white/90',
    iconColor: 'text-[#E58A3C]',
  },
  cloudy: {
    imgFilter: 'saturate-70 brightness-95',
    scrimGradient: 'bg-gradient-to-b from-[#E7ECF1]/80 via-[#F1F3F5]/82 to-[#F8F9FA]/94',
    cardBorder: 'border-[#DCE0E5]',
    iconBg: 'bg-white/90',
    iconColor: 'text-[#6D7885]',
  },
  rainy: {
    imgFilter: 'saturate-75 brightness-90 contrast-95',
    scrimGradient: 'bg-gradient-to-b from-[#D7E8F7]/80 via-[#E7F1FA]/84 to-[#F2F7FB]/94',
    cardBorder: 'border-[#C8DDF0]',
    iconBg: 'bg-white/90',
    iconColor: 'text-[#3B76A8]',
  },
  snowy: {
    imgFilter: 'saturate-45 brightness-110 contrast-90',
    scrimGradient: 'bg-gradient-to-b from-[#E5F1FC]/80 via-[#F1F7FD]/84 to-[#F8FBFE]/95',
    cardBorder: 'border-[#CDE0F2]',
    iconBg: 'bg-white/92',
    iconColor: 'text-[#4D86BA]',
  },
  hot: {
    imgFilter: 'saturate-125 brightness-105',
    scrimGradient: 'bg-gradient-to-b from-[#FFE6D4]/72 via-[#FFF1E6]/78 to-[#FFF9F4]/92',
    cardBorder: 'border-[#F3CBB6]',
    iconBg: 'bg-white/90',
    iconColor: 'text-[#D9603B]',
  },
  dusty: {
    imgFilter: 'sepia-[0.28] saturate-75 brightness-95',
    scrimGradient: 'bg-gradient-to-b from-[#EFE5D8]/82 via-[#F4EDE4]/86 to-[#FAF7F2]/94',
    cardBorder: 'border-[#DFD4C8]',
    iconBg: 'bg-white/90',
    iconColor: 'text-[#9A6E4A]',
  },
};

function WeatherBackdropOverlay({
  kind,
  isDay,
}: {
  kind: WeatherConditionKind;
  isDay?: boolean;
}) {
  if (kind === 'rainy') {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g stroke="#5D96C9" strokeWidth="1.8" strokeLinecap="round">
          <line x1="35" y1="15" x2="25" y2="42" />
          <line x1="88" y1="28" x2="78" y2="58" />
          <line x1="142" y1="12" x2="132" y2="40" />
          <line x1="205" y1="22" x2="195" y2="52" />
          <line x1="268" y1="14" x2="258" y2="44" />
          <line x1="325" y1="30" x2="315" y2="60" />
          <line x1="372" y1="18" x2="362" y2="46" />
          <line x1="62" y1="88" x2="52" y2="118" />
          <line x1="120" y1="95" x2="110" y2="125" />
          <line x1="182" y1="82" x2="172" y2="112" />
          <line x1="242" y1="98" x2="232" y2="128" />
          <line x1="302" y1="84" x2="292" y2="114" />
          <line x1="355" y1="96" x2="345" y2="126" />
        </g>
      </svg>
    );
  }
  if (kind === 'snowy') {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-85"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g fill="#FFFFFF">
          <circle cx="42" cy="24" r="3" />
          <circle cx="96" cy="48" r="2.2" />
          <circle cx="152" cy="18" r="3.4" />
          <circle cx="212" cy="42" r="2.5" />
          <circle cx="275" cy="22" r="3" />
          <circle cx="338" cy="46" r="2.6" />
          <circle cx="378" cy="28" r="2" />
          <circle cx="68" cy="102" r="2.6" />
          <circle cx="134" cy="88" r="3.2" />
          <circle cx="195" cy="112" r="2.4" />
          <circle cx="256" cy="92" r="3" />
          <circle cx="318" cy="108" r="2.2" />
          <circle cx="364" cy="84" r="3.2" />
        </g>
      </svg>
    );
  }
  if (kind === 'cloudy') {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g fill="#FFFFFF">
          <ellipse cx="90" cy="36" rx="48" ry="18" />
          <ellipse cx="115" cy="30" rx="34" ry="16" />
          <ellipse cx="305" cy="44" rx="56" ry="20" />
          <ellipse cx="332" cy="38" rx="36" ry="16" />
        </g>
      </svg>
    );
  }
  if (kind === 'dusty') {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-55"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g fill="#B39B82">
          <circle cx="52" cy="38" r="2" />
          <circle cx="122" cy="54" r="1.8" />
          <circle cx="192" cy="32" r="2.2" />
          <circle cx="268" cy="50" r="1.8" />
          <circle cx="342" cy="36" r="2" />
          <circle cx="94" cy="96" r="1.6" />
          <circle cx="232" cy="90" r="2" />
          <circle cx="315" cy="102" r="1.8" />
        </g>
      </svg>
    );
  }
  if (kind === 'hot') {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="344" cy="36" r="56" fill="#FFBE7B" opacity="0.4" />
        <circle cx="344" cy="36" r="32" fill="#FF9E5E" opacity="0.65" />
        <path
          d="M275,38 Q305,65 344,78 M315,12 Q335,45 372,62"
          stroke="#FFD79E"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
      </svg>
    );
  }
  const hour = new Date().getHours();
  const isNight = isDay !== undefined ? !isDay : hour >= 19 || hour < 6;
  if (isNight) {
    return (
      <svg
        viewBox="0 0 400 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="345" cy="38" r="24" fill="#FDE6A8" opacity="0.75" />
        <circle cx="354" cy="32" r="20" fill="#F8EBD4" opacity="0.85" />
        <circle cx="286" cy="28" r="2.2" fill="#FFFDF5" />
        <circle cx="315" cy="64" r="1.8" fill="#FFFDF5" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 400 240"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <circle cx="348" cy="34" r="46" fill="#FFE6A3" opacity="0.55" />
      <circle cx="348" cy="34" r="26" fill="#FFD372" opacity="0.7" />
    </svg>
  );
}

function getDynamicCurrentWeatherVisual(weather: WeatherCondition): {
  badgeClass: string;
  icon: ReturnType<typeof Sun>;
  accentDotClass: string;
} {
  const hour = new Date().getHours();
  const isNight = weather.isDay !== undefined ? !weather.isDay : hour >= 19 || hour < 6;

  switch (weather.conditionKind) {
    case 'rainy':
      return {
        badgeClass:
          'bg-gradient-to-br from-[#DCEEFF] to-[#BFDDF8] text-[#286396] border-[#A7CEEE]',
        icon: <CloudRain size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#3B82C4]',
      };
    case 'snowy':
      return {
        badgeClass:
          'bg-gradient-to-br from-[#EAF4FE] to-[#D4E8FB] text-[#356FA8] border-[#BCD8F4]',
        icon: <CloudSnow size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#63A1DC]',
      };
    case 'dusty':
      return {
        badgeClass:
          'bg-gradient-to-br from-[#F4EAE0] to-[#E5D5C4] text-[#8E5B34] border-[#D8C1AA]',
        icon: <Wind size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#B97845]',
      };
    case 'hot':
      return {
        badgeClass:
          'bg-gradient-to-br from-[#FFE4D1] to-[#FFC8A6] text-[#C84326] border-[#F5B08B]',
        icon: <Flame size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#E25533]',
      };
    case 'cloudy':
      if (weather.conditionLabel.includes('조금')) {
        return {
          badgeClass: isNight
            ? 'bg-gradient-to-br from-[#E7ECF7] to-[#D5DEF0] text-[#495B82] border-[#C4D0E8]'
            : 'bg-gradient-to-br from-[#FFF4DD] to-[#E4ECF4] text-[#637282] border-[#D5DFE9]',
          icon: isNight ? (
            <CloudMoon size={21} aria-hidden="true" />
          ) : (
            <CloudSun size={21} aria-hidden="true" />
          ),
          accentDotClass: isNight ? 'bg-[#5B6E99]' : 'bg-[#E59D3C]',
        };
      }
      return {
        badgeClass:
          'bg-gradient-to-br from-[#E9EEF3] to-[#D6DFE8] text-[#556475] border-[#C5D1DD]',
        icon: <Cloud size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#748395]',
      };
    case 'sunny':
    default:
      if (isNight) {
        return {
          badgeClass:
            'bg-gradient-to-br from-[#EAE8FA] to-[#D8D7F4] text-[#4E4C8A] border-[#C6C4EB]',
          icon: <Moon size={20} aria-hidden="true" />,
          accentDotClass: 'bg-[#6966AE]',
        };
      }
      return {
        badgeClass:
          'bg-gradient-to-br from-[#FFF4CE] to-[#FFE29C] text-[#D87719] border-[#F5CC77]',
        icon: <Sun size={21} aria-hidden="true" />,
        accentDotClass: 'bg-[#E8912D]',
      };
  }
}

function getDynamicApparentTempVisual(
  apparentTempC: number,
  weather: WeatherCondition,
): {
  label: string;
  boxClass: string;
  iconClass: string;
  icon: ReturnType<typeof Thermometer>;
} {
  if (apparentTempC <= -2) {
    return {
      label: '한파 체감',
      boxClass: 'bg-[#E6F1FB]/90 border-[#BDD9F2]',
      iconClass: 'bg-[#CFE5FA] text-[#285B8A]',
      icon: <ThermometerSnowflake size={15} aria-hidden="true" />,
    };
  }
  if (weather.rainProb >= 60) {
    return {
      label: '습기 체감',
      boxClass: 'bg-[#E8F2FA]/90 border-[#C2DCF2]',
      iconClass: 'bg-[#D1E6F8] text-[#2B5D88]',
      icon: <Umbrella size={15} aria-hidden="true" />,
    };
  }
  if (apparentTempC <= 9) {
    return {
      label: weather.windSpeedMs >= 3.5 ? '바람 쌀쌀' : '선선 체감',
      boxClass: 'bg-[#EAF3FA]/90 border-[#C6DDF0]',
      iconClass: 'bg-[#D5E7F7] text-[#2E5F8A]',
      icon: weather.windSpeedMs >= 3.5 ? (
        <Wind size={15} aria-hidden="true" />
      ) : (
        <Snowflake size={15} aria-hidden="true" />
      ),
    };
  }
  if (apparentTempC >= 28) {
    return {
      label: '무더위 체감',
      boxClass: 'bg-[#FFEBE4]/90 border-[#F3C1B0]',
      iconClass: 'bg-[#FAD5C8] text-[#B54120]',
      icon: <Flame size={15} aria-hidden="true" />,
    };
  }
  if (apparentTempC >= 22) {
    return {
      label: '포근 체감',
      boxClass: 'bg-[#FFF3DF]/90 border-[#F1D5A7]',
      iconClass: 'bg-[#FBE2B8] text-[#9A5D12]',
      icon: <ThermometerSun size={15} aria-hidden="true" />,
    };
  }
  return {
    label: '쾌적 체감',
    boxClass: 'bg-[#EAF6EE]/90 border-[#C4E2CE]',
    iconClass: 'bg-[#D1EBDA] text-[#265F3D]',
    icon: <Sparkles size={15} aria-hidden="true" />,
  };
}

function MaskIcon({size = 16}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 9.5C5 8.1 7.8 7 12 7s7 1.1 7 2.5v3.2c0 3.2-3 5.8-7 5.8s-7-2.6-7-5.8V9.5z" />
      <path d="M5 10.5H3.5a1.5 1.5 0 0 0-1.5 1.5v1a2 2 0 0 0 2 2h1.3" />
      <path d="M19 10.5h1.5a1.5 1.5 0 0 1 1.5 1.5v1a2 2 0 0 1-2 2h-1.3" />
      <path d="M9 11.5h6" />
      <path d="M9.5 14.5h5" />
    </svg>
  );
}

const CAUTION_BADGE_STYLE: Record<
  CautionSeverity,
  {
    container: string;
    iconWrap: string;
    barActive: string;
    barMuted: string;
    label: string;
    level: number;
  }
> = {
  danger: {
    container:
      'bg-gradient-to-r from-[#FDE7E0]/88 via-[#FFF1EC]/82 to-white/75 backdrop-blur-md border-[#F1B4A2]/80 text-[#9B2913] shadow-[0_2px_10px_-4px_rgba(181,65,32,0.22)]',
    iconWrap: 'bg-[#F8CFC2]/80 text-[#9B2913]',
    barActive: 'bg-[#C84326]',
    barMuted: 'bg-[#EED0C7]',
    label: '위험 주의',
    level: 3,
  },
  warning: {
    container:
      'bg-gradient-to-r from-[#FFF1D6]/88 via-[#FFF7E6]/82 to-white/75 backdrop-blur-md border-[#ECC684]/80 text-[#7F4707] shadow-[0_2px_10px_-4px_rgba(176,112,24,0.18)]',
    iconWrap: 'bg-[#FBE2B4]/80 text-[#7F4707]',
    barActive: 'bg-[#C87D16]',
    barMuted: 'bg-[#EFE0C4]',
    label: '핵심 주의',
    level: 2,
  },
  caution: {
    container:
      'bg-gradient-to-r from-[#FFF4E4]/88 via-[#FFF9F0]/82 to-white/75 backdrop-blur-md border-[#ECCA9E]/80 text-[#864516] shadow-[0_2px_10px_-4px_rgba(164,91,55,0.14)]',
    iconWrap: 'bg-[#FCE5C8]/80 text-[#864516]',
    barActive: 'bg-[#D6783E]',
    barMuted: 'bg-[#EFE0CE]',
    label: '산책 팁',
    level: 2,
  },
  normal: {
    container:
      'bg-gradient-to-r from-[#E6F4EB]/88 via-[#F2FAF5]/82 to-white/75 backdrop-blur-md border-[#B9DBC4]/80 text-[#225536] shadow-[0_2px_10px_-4px_rgba(53,111,75,0.14)]',
    iconWrap: 'bg-[#CBE7D4]/80 text-[#225536]',
    barActive: 'bg-[#356F4B]',
    barMuted: 'bg-[#D3E7D9]',
    label: '안심 포인트',
    level: 1,
  },
};

function KeyCautionBadge({
  text,
  severity,
}: {
  text: string;
  severity: CautionSeverity;
}) {
  const style = CAUTION_BADGE_STYLE[severity];
  return (
    <div
      role="note"
      title={text}
      className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-[11px] sm:text-xs leading-none ${style.container}`}
    >
      <span
        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${style.iconWrap}`}
      >
        {severity === 'danger' ? (
          <ShieldAlert size={14} aria-hidden="true" />
        ) : severity === 'normal' ? (
          <ShieldCheck size={14} aria-hidden="true" />
        ) : (
          <AlertTriangle size={14} aria-hidden="true" />
        )}
      </span>
      <span className="font-bold shrink-0 whitespace-nowrap">{style.label}</span>
      <span aria-hidden="true" className="opacity-35 shrink-0">
        |
      </span>
      <span className="font-semibold truncate flex-1">{text}</span>
      <span
        aria-label={`주의 강도 ${style.level}단계`}
        className="hidden sm:flex items-center gap-0.5 shrink-0"
      >
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={`w-1.5 h-2.5 rounded-sm ${
              step <= style.level ? style.barActive : style.barMuted
            }`}
          />
        ))}
      </span>
    </div>
  );
}

function OutfitItemIcon({item}: {item: string}) {
  if (item.includes('우비') || item.includes('우산') || item.includes('방수')) {
    return <Umbrella size={12} className="text-[#3B76A8] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('물') || item.includes('식수')) {
    return <Droplets size={12} className="text-[#3B76A8] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('쿨') || item.includes('아이스')) {
    return <Snowflake size={12} className="text-[#2E7D96] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('발') || item.includes('운동화') || item.includes('러닝화') || item.includes('스니커즈')) {
    return <Footprints size={12} className="text-[#A45B37] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('패딩') || item.includes('기모') || item.includes('플리스') || item.includes('후리스') || item.includes('목도리') || item.includes('워머') || item.includes('장갑')) {
    return <Flame size={12} className="text-[#D96943] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('티셔츠') || item.includes('조끼') || item.includes('바람막이') || item.includes('겉옷') || item.includes('가디건') || item.includes('자켓') || item.includes('반팔') || item.includes('맨투맨') || item.includes('팬츠') || item.includes('반바지')) {
    return <Shirt size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('LED') || item.includes('모자') || item.includes('자외선')) {
    return <Sun size={12} className="text-[#D9822B] shrink-0" aria-hidden="true" />;
  }
  if (item.includes('하네스') || item.includes('리드줄') || item.includes('클립')) {
    return <Sparkles size={12} className="text-[#356F4B] shrink-0" aria-hidden="true" />;
  }
  return <Check size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />;
}

function getThermalMeter(apparentTempC: number): {
  level: number;
  label: string;
  activeColor: string;
  badgeClass: string;
} {
  if (apparentTempC <= -2) {
    return {
      level: 1,
      label: '극보온',
      activeColor: 'bg-[#4E84B4]',
      badgeClass: 'text-[#2D5E88]',
    };
  }
  if (apparentTempC <= 9) {
    return {
      level: 2,
      label: '보온',
      activeColor: 'bg-[#689EC4]',
      badgeClass: 'text-[#31638C]',
    };
  }
  if (apparentTempC <= 21) {
    return {
      level: 3,
      label: '쾌적',
      activeColor: 'bg-[#4E9A68]',
      badgeClass: 'text-[#2E6A47]',
    };
  }
  if (apparentTempC <= 27) {
    return {
      level: 4,
      label: '통풍',
      activeColor: 'bg-[#E59B43]',
      badgeClass: 'text-[#8C5B12]',
    };
  }
  return {
    level: 5,
    label: '쿨링',
    activeColor: 'bg-[#D95B3C]',
    badgeClass: 'text-[#A83219]',
  };
}

export function HomeTab({
  dogs,
  selectedDogId = null,
  logs,
  totalStreak,
  debugStreakOffset,
  walkGoal,
  onUpdateWalkGoal,
  weather,
  weatherLoading,
  onRefreshWeather,
  onNavigateToDogs,
  onOpenStoreCategory,
  onAddLog,
}: HomeTabProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [liveTrackerOpen, setLiveTrackerOpen] = useState(false);
  // 앱이 꺼지기 전에 진행 중이던 산책이 있으면, 다시 켰을 때 산책 화면을 열어 이어서 기록할지 물어봐요
  useEffect(() => {
    if (hasLiveWalkDraft()) setLiveTrackerOpen(true);
  }, []);
  const [launchDestinationPlace, setLaunchDestinationPlace] =
    useState<DiscoveredPlace | null>(null);
  const [launchCourseDogId, setLaunchCourseDogId] = useState<string | null>(null);
  const [courseDogId, setCourseDogId] = useState<string | null>(
    selectedDogId ?? dogs[0]?.id ?? null,
  );
  const [activeCourseIdx, setActiveCourseIdx] = useState<number>(0);
  const [walkCelebration, setWalkCelebration] = useState<WalkCelebrationPayload | null>(null);
  const [outfitDetailDogId, setOutfitDetailDogId] = useState<string | null>(null);

  const outfitDetailDog = outfitDetailDogId
    ? dogs.find((d) => d.id === outfitDetailDogId) ?? null
    : null;

  const courseLat = weather.lat ?? SEOUL_CITY_HALL_COORDS.lat;
  const courseLng = weather.lng ?? SEOUL_CITY_HALL_COORDS.lng;
  const [nearbyWalkSpots, setNearbyWalkSpots] = useState<NearbyWalkSpotsResult>(() => ({
    liveSpots: [],
    fallbackSpots: buildFallbackWalkSpots(courseLat, courseLng),
  }));
  const [coursesLoading, setCoursesLoading] = useState<boolean>(true);
  const spotsCacheRef = useRef<{key: string; result: NearbyWalkSpotsResult} | null>(
    null,
  );
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const courseCardRefs = useRef<Array<HTMLElement | null>>([]);

  useBackHandler(calendarOpen, () => setCalendarOpen(false), 'home-calendar');

  useEffect(() => {
    if (weatherLoading) {
      setCoursesLoading(true);
      return;
    }

    const coordKey = `${courseLat.toFixed(3)}:${courseLng.toFixed(3)}`;
    if (spotsCacheRef.current?.key === coordKey) {
      setNearbyWalkSpots(spotsCacheRef.current.result);
      setCoursesLoading(false);
      return;
    }

    let cancelled = false;
    setCoursesLoading(true);

    void searchNearbyWalkSpots(courseLat, courseLng).then((result) => {
      if (cancelled) return;
      spotsCacheRef.current = {key: coordKey, result};
      setNearbyWalkSpots(result);
      setCoursesLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [weatherLoading, courseLat, courseLng]);

  const activeHomeDog =
    dogs.find((d) => d.id === selectedDogId) ?? dogs[0] ?? null;
  const selectedCourseDog =
    dogs.find((d) => d.id === courseDogId) ?? activeHomeDog ?? null;
  const dynamicCourses: DynamicWalkCourse[] = buildDynamicWalkCourses(
    selectedCourseDog,
    weather,
    nearbyWalkSpots.liveSpots,
    nearbyWalkSpots.fallbackSpots,
  );
  const baseRec = getWalkRecommendation(weather, activeHomeDog);
  const theme = WEATHER_ILLUSTRATION_STYLE[weather.conditionKind];
  const currentWeatherVisual = getDynamicCurrentWeatherVisual(weather);
  const apparentVisual = getDynamicApparentTempVisual(baseRec.apparentTempC, weather);
  const apparentDiff = Math.round((baseRec.apparentTempC - weather.tempC) * 10) / 10;

  const handleSelectCourseTab = (idx: number) => {
    setActiveCourseIdx(idx);
    const targetCard = courseCardRefs.current[idx];
    if (targetCard) {
      targetCard.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container) return;
    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let minDiff = Infinity;
    courseCardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const diff = Math.abs(cardCenter - containerCenter);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });
    setActiveCourseIdx(closestIdx);
  };

  const handleLaunchCourseWalk = (course: DynamicWalkCourse) => {
    setLaunchDestinationPlace(course.place);
    setLaunchCourseDogId(selectedCourseDog?.id ?? null);
    setLiveTrackerOpen(true);
  };

  const handleSaveLiveWalk = (payload: LiveWalkSavePayload) => {
    const previewLogs: WalkLog[] = [
      {...payload, id: 'preview-live', createdAt: new Date().toISOString()},
      ...logs,
    ];
    const nextStreak = getStreakInfo(previewLogs, debugStreakOffset);

    onAddLog(payload);
    setLiveTrackerOpen(false);
    setLaunchDestinationPlace(null);
    setLaunchCourseDogId(null);
    setWalkCelebration({
      id: Date.now(),
      durationMinutes: payload.durationMinutes,
      routeName: payload.routeName,
      streakDays: nextStreak.totalStreak,
      share: buildWalkShareData(payload, dogs, nextStreak.totalStreak),
    });
  };

  return (
    <div className="relative space-y-3.5 sm:space-y-4">
      {/* Ambient Pastel Backdrop Orbs for Luminous Glassmorphism */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-14 -z-10 overflow-hidden h-[560px]"
      >
        <div className="mx-auto max-w-6xl relative h-full">
          <div className="absolute -top-8 left-4 w-72 h-72 rounded-full bg-[#FFD9C4]/45 blur-3xl" />
          <div className="absolute top-12 right-6 w-80 h-80 rounded-full bg-[#CBE7D5]/45 blur-3xl" />
          <div className="absolute top-52 left-1/3 w-72 h-72 rounded-full bg-[#FCE8C8]/45 blur-3xl" />
        </div>
      </div>

      {/* 첫 방문 환영 카드: 등록된 반려견이 없을 때 맨 위에 보여줘요 */}
      {dogs.length === 0 && (
        <section className="rounded-3xl bg-gradient-to-br from-[#FFF3EA] to-[#FDF8F2] border border-[#F2DFCD] p-5 sm:p-6 text-center space-y-3 shadow-sm">
          <div className="text-3xl" aria-hidden="true">🐾</div>
          <div className="space-y-1">
            <p className="text-base font-bold text-[#2D2622]">마이포우에 오신 걸 환영해요!</p>
            <p className="text-sm text-[#6B6058] leading-relaxed">
              우리 아이를 먼저 등록해 주세요.
              <br />
              체구와 털 길이에 맞춰 오늘 날씨에 맞는 산책 옷을 추천해 드릴게요.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToDogs}
            className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-bold transition-colors"
          >
            우리 아이 등록하기
          </button>
          <p className="text-[11px] text-[#9A8E85]">가입 없이 바로 시작할 수 있어요</p>
        </section>
      )}

      {/* 1. Compact Top 7-Day Streak Strip with Active Dog Character Greeting */}
      <HomeStreakStrip
        logs={logs}
        totalStreak={totalStreak}
        activeDog={activeHomeDog}
        onOpenCalendar={() => setCalendarOpen(true)}
      />

      {/* 2. Main 2-Column Content: Compact Meadow Weather Card (Left) + Dog & Owner Outfits (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Left Column: Compact Park Meadow Illustration Weather Card + Walk Record CTA */}
        <div className="lg:col-span-5">
          <section
            aria-label="현위치 실시간 날씨 및 산책 기록"
            className={`relative overflow-hidden rounded-3xl border ${theme.cardBorder} bg-[#F5EFE8] shadow-[0_10px_30px_-14px_rgba(45,38,34,0.16)]`}
          >
            <img
              src={PARK_BANNER_IMAGE}
              alt="날씨에 따라 분위기가 변하는 공원 산책길 일러스트 배경"
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${theme.imgFilter}`}
            />
            <div className={`absolute inset-0 transition-colors duration-500 ${theme.scrimGradient}`} />
            <WeatherBackdropOverlay kind={weather.conditionKind} isDay={weather.isDay} />

            {/* Compact Foreground Glass Content */}
            <div className="relative z-10 p-3.5 sm:p-4 space-y-2.5">
              {/* Row 1: Location + Refresh */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4A4039] bg-white/70 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/85 min-w-0">
                  <LocateFixed
                    size={12}
                    className={
                      weather.isLiveGps ? 'text-[#356F4B] shrink-0' : 'text-[#E87A54] shrink-0'
                    }
                    aria-hidden="true"
                  />
                  <span className="truncate">{weather.locationLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={onRefreshWeather}
                  disabled={weatherLoading}
                  aria-label="현위치 Open-Meteo 실시간 날씨 새로고침"
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/75 backdrop-blur-md border border-white/85 text-[11px] font-semibold text-[#4A4039] hover:bg-white/95 transition-colors flex items-center gap-1 shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    size={12}
                    className={weatherLoading ? 'animate-spin' : ''}
                    aria-hidden="true"
                  />
                  <span>{weatherLoading ? '갱신' : '현위치'}</span>
                </button>
              </div>

              {/* Row 2: Main Current Temp + Apparent Temp Side Box with Dynamic Weather Icons */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-3">
                  <div
                    className={`relative w-11 h-11 rounded-2xl border shadow-sm flex items-center justify-center shrink-0 transition-all duration-300 ${currentWeatherVisual.badgeClass}`}
                  >
                    {currentWeatherVisual.icon}
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${currentWeatherVisual.accentDotClass}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#574D46] truncate tabular-nums">
                      {weatherLoading
                        ? 'Open-Meteo 실시간 기온 불러오는 중...'
                        : `현재 기온 · ${weather.conditionLabel} · ${weather.sourceLabel ?? 'Open-Meteo 실시간'}`}
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2D2622] tabular-nums leading-none mt-0.5">
                      <CountUp value={weather.tempC} />°C
                    </p>
                  </div>
                </div>

                <div
                  className={`shrink-0 rounded-2xl backdrop-blur-md border px-3 py-2 shadow-sm flex items-center gap-2.5 transition-all duration-300 ${apparentVisual.boxClass}`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${apparentVisual.iconClass}`}
                  >
                    {apparentVisual.icon}
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] font-semibold text-[#6B5A4D] whitespace-nowrap">
                      체감 · {apparentVisual.label}
                    </span>
                    <div className="flex items-baseline justify-end gap-1">
                      <span className="text-base sm:text-lg font-bold text-[#2D2622] tabular-nums leading-tight whitespace-nowrap">
                        <CountUp value={baseRec.apparentTempC} />°C
                      </span>
                      {Math.abs(apparentDiff) >= 0.5 && (
                        <span className="text-[10px] font-semibold text-[#8E6548] tabular-nums">
                          ({apparentDiff > 0 ? `+${apparentDiff}°` : `${apparentDiff}°`})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: Compact Weather Stats + Walk Record Button in Frosted Glass Bar */}
              <div className="bg-white/74 backdrop-blur-md rounded-2xl px-3.5 py-2.5 border border-white/90 flex items-center justify-between gap-3 shadow-sm">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-medium text-[#4A4039] tabular-nums truncate">
                    최저 {weather.minTempC}°/최고 {weather.maxTempC}°
                    {weather.humidityPct !== undefined ? ` · 습도 ${weather.humidityPct}%` : ''} · 바람{' '}
                    {weather.windSpeedMs}m/s · 비 {weather.rainProb}% · 먼지 {weather.dustLevel}
                  </p>
                  <p className="text-xs font-semibold text-[#2D2622] flex items-center gap-1 tabular-nums">
                    <Clock size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      적정 {baseRec.recommendedDuration}
                      {baseRec.hasLargeTempSwing ? ` · 일교차 ${baseRec.maxTempGap}°C` : ''}
                      {` · ${weather.updatedAt} 기준`}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLaunchDestinationPlace(null);
                    setLaunchCourseDogId(null);
                    setLiveTrackerOpen(true);
                  }}
                  data-haptic="15"
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2D2622] text-white text-xs font-semibold hover:bg-[#433933] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <Footprints size={14} aria-hidden="true" />
                  <span>산책 기록하기</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column (Main Feature Immediately Visible): All Dogs' Outfit Recommendations + Owner Outfit */}
        <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
          {/* MAIN FEATURE: Dog Outfit & Care Recommendations for All Registered Dogs */}
          <section aria-label="모든 반려견 산책 복장 추천" className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#2D2622]">
                  우리 아이별 맞춤 산책 복장
                </h2>
                <p className="text-[11px] sm:text-xs text-[#7A6F67] tabular-nums">
                  {weatherLoading
                    ? 'GPS 위치의 Open-Meteo 실시간 기온을 반영하고 있어요'
                    : `Open-Meteo 실시간 기온 ${weather.tempC}°C(체감 ${baseRec.apparentTempC}°C) · 크기·몸무게 기준 추천`}
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToDogs}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#EFE7DD] text-xs font-semibold text-[#C85A32] hover:bg-[#FFF3EB] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
              >
                <Plus size={14} aria-hidden="true" />
                <span>반려견 관리</span>
              </button>
            </div>

            {dogs.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-[#E2D6C8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#2D2622]">등록된 반려견이 아직 없어요</p>
                  <p className="text-xs text-[#7A6F67] mt-0.5">
                    반려견을 등록하면 체구·몸무게별 맞춤 산책 복장을 바로 보여드려요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToDogs}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-xs font-semibold hover:bg-[#D96943] transition-colors whitespace-nowrap shrink-0"
                >
                  반려견 등록하기
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5">
                {dogs.map((dog) => {
                  const dogRec = getWalkRecommendation(weather, dog);
                  const thermal = getThermalMeter(dogRec.apparentTempC);
                  return (
                    <article
                      key={dog.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setOutfitDetailDogId(dog.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setOutfitDetailDogId(dog.id);
                        }
                      }}
                      aria-label={`${dog.name} 오늘의 맞춤 산책 복장 및 케어 가이드 상세보기`}
                      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF9F2]/76 via-white/62 to-[#FFEFE2]/70 backdrop-blur-xl border border-white/85 ring-1 ring-[#F2DFCD]/70 hover:ring-[#E87A54]/70 hover:shadow-[0_14px_32px_-12px_rgba(232,122,84,0.28)] shadow-[0_10px_28px_-12px_rgba(164,91,55,0.16)] p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all group text-left"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <DogAvatar
                              name={dog.name}
                              size={dog.size}
                              breed={dog.breed}
                              character={dog.character}
                              avatarMode={dog.avatarMode}
                              photoUrl={dog.photoUrl}
                              dimension="md"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <h3 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
                                  {dog.name}
                                </h3>
                                <span className="text-[11px] text-[#8C5B3F] tabular-nums">
                                  {dog.size} · {dog.breed} · {dog.coatLength ?? '중모'} · {dog.weightKg.toFixed(1)}kg
                                </span>
                              </div>
                              <p className="text-sm sm:text-base font-bold text-[#2D2622] mt-0.5 text-balance leading-snug">
                                {dogRec.dogOutfit.headline}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {dogRec.needsUmbrella && (
                              <span
                                title="강수확률 60% 이상 · 우산/우비 필요"
                                className="w-7 h-7 rounded-lg bg-[#EBF3FA]/85 backdrop-blur-sm border border-[#C7DDF0] text-[#2B5D88] flex items-center justify-center"
                              >
                                <Umbrella size={14} aria-label="우산 아이콘" />
                              </span>
                            )}
                            {dogRec.needsMask && (
                              <span
                                title="미세먼지 나쁨 이상 · 마스크 필요"
                                className="w-7 h-7 rounded-lg bg-[#FFF0EB]/85 backdrop-blur-sm border border-[#F0C8B8] text-[#B54120] flex items-center justify-center"
                              >
                                <MaskIcon size={14} />
                              </span>
                            )}
                            <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/85 border border-[#F0D9C5] text-[11px] font-bold text-[#C85A32] group-hover:bg-[#FFF3EB] transition-colors whitespace-nowrap">
                              <span>상세보기</span>
                              <ChevronRight
                                size={13}
                                className="group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>

                        {/* Visual Thermal Comfort Gauge */}
                        <div className="flex items-center justify-between gap-2.5 bg-white/55 backdrop-blur-sm rounded-xl px-2.5 py-1.5 border border-white/80">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#574D46] whitespace-nowrap">
                            <Thermometer size={12} className="text-[#E87A54]" aria-hidden="true" />
                            <span>복장 지수</span>
                          </span>
                          <div
                            aria-label={`체감온도 단계: ${thermal.label}`}
                            className="flex items-center gap-1 flex-1 max-w-[140px]"
                          >
                            {[1, 2, 3, 4, 5].map((step) => (
                              <span
                                key={step}
                                className={`h-1.5 flex-1 rounded-full transition-colors ${
                                  step === thermal.level
                                    ? `${thermal.activeColor} h-2`
                                    : step < thermal.level
                                      ? `${thermal.activeColor} opacity-40`
                                      : 'bg-[#E8DDD1]/80'
                                }`}
                              />
                            ))}
                          </div>
                          <span className={`text-[11px] font-bold whitespace-nowrap tabular-nums ${thermal.badgeClass}`}>
                            {thermal.label} · {dogRec.recommendedDuration}
                          </span>
                        </div>

                        <KeyCautionBadge
                          text={dogRec.dogOutfit.keyCaution}
                          severity={dogRec.dogOutfit.cautionSeverity}
                        />

                        <div className="grid grid-cols-2 gap-1.5">
                          {dogRec.dogOutfit.items.map((item) => (
                            <div
                              key={item}
                              className="bg-white/70 backdrop-blur-sm rounded-xl px-2 py-1.5 border border-white/85 text-[11px] sm:text-xs font-medium text-[#2D2622] flex items-center gap-1.5 min-w-0 shadow-[0_1px_4px_rgba(45,38,34,0.03)]"
                            >
                              <span className="w-5 h-5 rounded-md bg-[#FFF5EB]/90 flex items-center justify-center shrink-0">
                                <OutfitItemIcon item={item} />
                              </span>
                              <span className="truncate">{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-white/62 backdrop-blur-sm rounded-xl px-3 py-2 border border-white/80 flex items-start gap-2">
                        <AlertTriangle
                          size={14}
                          className="text-[#D96943] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p className="text-[11px] sm:text-xs text-[#4A4039] leading-snug">
                          {dogRec.dogOutfit.caution}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Owner Outfit Recommendation Card (Pastel Sage Glassmorphism) */}
          <article className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F2FAF5]/78 via-white/62 to-[#E5F3EA]/70 backdrop-blur-xl border border-white/85 ring-1 ring-[#D6E8DC]/70 shadow-[0_10px_28px_-12px_rgba(53,111,75,0.14)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#356F4B] border border-white/90 shrink-0 shadow-sm">
                  <Shirt size={19} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#356F4B] tabular-nums">
                    견주 활동복 추천 · 체감온도 {baseRec.apparentTempC}°C 기준
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-[#2D2622] text-balance leading-snug">
                    {baseRec.ownerOutfit.headline}
                  </h3>
                </div>
              </div>

              {(baseRec.needsUmbrella || baseRec.needsMask) && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {baseRec.needsUmbrella && (
                    <div
                      title={`강수확률 ${weather.rainProb}% - 우산 필요`}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EBF3FA]/85 backdrop-blur-sm border border-[#C7DDF0] text-[#2B5D88] text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Umbrella size={14} aria-hidden="true" />
                      <span>우산 챙기기</span>
                    </div>
                  )}
                  {baseRec.needsMask && (
                    <div
                      title={`미세먼지 ${weather.dustLevel} - 마스크 착용 권장`}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFF0EB]/85 backdrop-blur-sm border border-[#F0C8B8] text-[#B54120] text-[11px] font-semibold whitespace-nowrap"
                    >
                      <MaskIcon size={14} />
                      <span>마스크 착용</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <KeyCautionBadge
              text={baseRec.ownerOutfit.keyCaution}
              severity={baseRec.ownerOutfit.cautionSeverity}
            />

            <div className="grid grid-cols-2 gap-2">
              {baseRec.ownerOutfit.items.map((item) => {
                const isAutoLayer = item === baseRec.ownerOutfit.autoLayerTag;
                return (
                  <div
                    key={item}
                    className={`rounded-xl px-2.5 py-2 border text-xs font-medium flex items-center gap-2 backdrop-blur-sm ${
                      isAutoLayer
                        ? 'bg-[#FFF5E8]/82 border-[#F0CFAF]/90 text-[#9A4B26] col-span-2'
                        : 'bg-white/70 border-white/85 text-[#2F3B33]'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-md bg-[#EEF6F0]/90 flex items-center justify-center shrink-0">
                      <OutfitItemIcon item={item} />
                    </span>
                    <span className="truncate">{item}</span>
                    {isAutoLayer && (
                      <span className="ml-auto text-[10px] font-semibold text-[#C85A32] whitespace-nowrap">
                        일교차 {baseRec.maxTempGap}°C 자동 추가
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-[#3F4E44] bg-white/62 backdrop-blur-sm rounded-xl px-3 py-2 border border-white/80 leading-relaxed">
              {baseRec.ownerOutfit.tip}
            </p>
          </article>
        </div>
      </div>

      {/* 3. Today's Dynamic GPS + Weather + Dog Tailored Walk Courses (3 Options) */}
      <section
        aria-label="오늘의 맞춤 산책 코스"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F4F9F5]/86 via-white/74 to-[#FFF5EC]/82 backdrop-blur-xl border border-white/85 ring-1 ring-[#DCEAD9]/80 shadow-[0_10px_28px_-12px_rgba(53,111,75,0.14)] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedCourseDog ? (
              <DogAvatar
                name={selectedCourseDog.name}
                size={selectedCourseDog.size}
                breed={selectedCourseDog.breed}
                character={selectedCourseDog.character}
                avatarMode={selectedCourseDog.avatarMode}
                photoUrl={selectedCourseDog.photoUrl}
                dimension="md"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#D8E9DC] flex items-center justify-center text-[#356F4B] shrink-0 shadow-sm">
                <Compass size={19} aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#356F4B] tabular-nums truncate">
                {weather.isLiveGps ? '현위치 GPS' : '기본 위치'} · {weather.tempC}°C ·{' '}
                {selectedCourseDog
                  ? `${selectedCourseDog.name}(${selectedCourseDog.breed} · ${calculateDogAgeInfo(selectedCourseDog.birthDate, selectedCourseDog.ageYears).ageLabel} · ${selectedCourseDog.coatLength ?? '장모'})`
                  : '날씨·주변 공원 AI 분석'}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#2D2622] leading-snug">
                오늘의 맞춤 산책 코스
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {coursesLoading ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/85 border border-[#D8E9DC] text-[11px] font-semibold text-[#356F4B]">
                <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                <span>주변 공원·산책로 탐색 중...</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/85 border border-[#D8E9DC] text-[11px] font-semibold text-[#356F4B] tabular-nums">
                <MapPin size={11} aria-hidden="true" />
                <span>
                  {nearbyWalkSpots.liveSpots.length > 0
                    ? `반경 3km 실제 스팟 ${nearbyWalkSpots.liveSpots.length}곳 분석`
                    : '기본 추천 코스 3선'}
                </span>
              </span>
            )}

            {dogs.length > 1 &&
              dogs.map((dog) => {
                const active = selectedCourseDog?.id === dog.id;
                return (
                  <button
                    key={dog.id}
                    type="button"
                    onClick={() => setCourseDogId(dog.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-[#356F4B] border-[#356F4B] text-white'
                        : 'bg-white/85 border-[#E5D9CB] text-[#574D46] hover:bg-white'
                    }`}
                  >
                    <DogAvatar
                      name={dog.name}
                      size={dog.size}
                      breed={dog.breed}
                      character={dog.character}
                      avatarMode={dog.avatarMode}
                      photoUrl={dog.photoUrl}
                      dimension="sm"
                    />
                    <span>{dog.name}</span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Mobile / Tablet Quick Tab Switcher (Synced with Horizontal Swipe) */}
        <div
          role="tablist"
          aria-label="추천 코스 선택 탭"
          className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {dynamicCourses.map((course, idx) => {
            const isActive = activeCourseIdx === idx;
            return (
              <button
                key={course.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectCourseTab(idx)}
                className={`min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1 transition-all ${
                  isActive
                    ? 'bg-[#2D2622] border-[#2D2622] text-white shadow-xs'
                    : 'bg-white/80 border-[#E5D9CB] text-[#574D46]'
                }`}
              >
                <span>{course.shortTabLabel}</span>
                {course.isBestMatch && (
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[9px] font-extrabold ${
                      isActive
                        ? 'bg-[#E87A54] text-white'
                        : 'bg-[#EEF6F0] text-[#225536]'
                    }`}
                  >
                    추천
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 3 Dynamic Course Cards (Horizontal Swipe on Mobile/Tablet, 3-Column Grid on Desktop) */}
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="flex lg:grid lg:grid-cols-3 gap-3 sm:gap-3.5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-1 -mx-1 px-1 lg:mx-0 lg:px-0"
        >
          {dynamicCourses.map((course, idx) => {
            const kindBadgeClass =
              course.kind === 'light'
                ? 'bg-[#EEF5FD] border-[#C9DDF8] text-[#1D4ED8]'
                : course.kind === 'energetic'
                  ? 'bg-[#FFF3EB] border-[#F6D3BE] text-[#C85A32]'
                  : 'bg-[#ECF7EE] border-[#C1E2C9] text-[#225536]';

            return (
              <article
                key={course.id}
                ref={(el) => {
                  courseCardRefs.current[idx] = el;
                }}
                className={`w-[87%] sm:w-[68%] lg:w-auto shrink-0 snap-center rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all ${
                  course.isBestMatch
                    ? 'bg-white/95 border-[#356F4B]/45 ring-1 ring-[#356F4B]/15 shadow-md'
                    : 'bg-white/84 border-white/95 shadow-[0_6px_18px_-10px_rgba(45,38,34,0.14)]'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Card Top Badges */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap ${kindBadgeClass}`}
                    >
                      {course.badgeLabel}
                    </span>
                    {course.isBestMatch && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#356F4B] text-white text-[10px] font-bold whitespace-nowrap">
                        <Sparkles size={10} aria-hidden="true" />
                        <span>오늘 최적 추천</span>
                      </span>
                    )}
                  </div>

                  {/* Destination / Course Name & Distance/Duration */}
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-[#2D2622] leading-snug">
                      {course.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-[#574D46] tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#2563EB]">
                        <MapPin size={11} aria-hidden="true" />
                        <span>내 위치에서 {course.distanceFromUserLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#356F4B]">
                        <Clock size={11} aria-hidden="true" />
                        <span>
                          약 {course.courseDistanceKm.toFixed(1)}km · {course.estimatedMinutes}분
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Course Feature Hashtags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {course.featureTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-lg bg-[#F7F3ED] border border-[#EBE2D6] text-[10.5px] font-semibold text-[#5A4E46] whitespace-nowrap"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Today's AI Tailored Recommendation Reason */}
                  <div className="rounded-xl bg-[#F4F9F5] border border-[#DCEAD9] px-3 py-2.5 space-y-1">
                    <p className="text-[10.5px] font-bold text-[#225536] flex items-center gap-1">
                      <Sparkles size={11} className="text-[#356F4B] shrink-0" aria-hidden="true" />
                      <span>오늘의 AI 맞춤 추천 이유</span>
                    </p>
                    <p className="text-[11.5px] sm:text-xs text-[#2D2622] leading-relaxed font-medium">
                      {course.aiReason}
                    </p>
                  </div>
                </div>

                {/* One-click Start CTA -> Opens LiveWalkTrackerModal with Destination Pin & Route */}
                <button
                  type="button"
                  onClick={() => handleLaunchCourseWalk(course)}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs ${
                    course.isBestMatch
                      ? 'bg-[#356F4B] hover:bg-[#2B5C3E]'
                      : 'bg-[#E87A54] hover:bg-[#D96943]'
                  }`}
                >
                  <Navigation size={14} aria-hidden="true" />
                  <span>이 코스로 산책 시작하기</span>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Walk Goal Card at the very bottom of Home */}
      {/* 홈 화면 추가 안내 (직접 기록한 첫 산책 이후, 모바일에서만) */}
      <InstallAppCard hasWalkLogs={logs.some((log) => !log.id.startsWith('log-sample-'))} />

      <WalkGoalCard goal={walkGoal} logs={logs} onUpdateGoal={onUpdateWalkGoal} />

      {/* Monthly Walk Calendar Modal (Heart checkmarks only) */}
      <WalkCalendarModal
        isOpen={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        logs={logs}
        dogs={dogs}
        totalStreak={totalStreak}
      />

      {/* Full-Screen Live GPS Walk Tracker & Nearby Spot / Recommended Course Map */}
      <LiveWalkTrackerModal
        isOpen={liveTrackerOpen}
        dogs={dogs}
        initialDestinationPlace={launchDestinationPlace}
        initialStartCoord={
          weather.lat !== undefined && weather.lng !== undefined
            ? {lat: weather.lat, lng: weather.lng, isLiveGps: weather.isLiveGps}
            : null
        }
        initialSelectedDogId={launchCourseDogId}
        onClose={() => {
          setLiveTrackerOpen(false);
          setLaunchDestinationPlace(null);
          setLaunchCourseDogId(null);
        }}
        onSaveWalk={handleSaveLiveWalk}
      />

      {/* Today's Tailored Dog Outfit & Care Detail Modal */}
      <DogOutfitDetailModal
        dog={outfitDetailDog}
        logs={logs}
        weather={weather}
        onClose={() => setOutfitDetailDogId(null)}
        onOpenStoreCategory={onOpenStoreCategory}
      />

      {/* Warm Pastel Celebration & Heart-Burst Effect on Walk Completion */}
      <WalkCelebrationEffect
        celebration={walkCelebration}
        onDismiss={() => setWalkCelebration(null)}
      />
    </div>
  );
}
