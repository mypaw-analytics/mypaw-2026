import {useId, useState} from 'react';
import {DogAvatarMode, DogCharacterConfig, DogSize} from '../types';
import {
  getBgThemePalette,
  getDefaultCharacterForBreed,
  getFurPalette,
} from '../utils/dogCharacter';

export type DogAvatarDimension = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface DogAvatarProps {
  name: string;
  size?: DogSize;
  breed?: string;
  character?: DogCharacterConfig;
  avatarMode?: DogAvatarMode;
  photoUrl?: string;
  dimension?: DogAvatarDimension;
  shape?: 'rounded' | 'circle';
  active?: boolean;
}

const DIM_CLASSES: Record<DogAvatarDimension, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
  '2xl': 'w-28 h-28',
};

export function DogCharacterSvg({
  config,
  className = 'w-full h-full',
  rounded = true,
}: {
  config: DogCharacterConfig;
  className?: string;
  rounded?: boolean;
}) {
  const rawUid = useId();
  const uid = rawUid.replace(/:/g, '_');
  const bgGradId = `${uid}_bg`;
  const headGradId = `${uid}_head`;
  const bodyGradId = `${uid}_body`;

  const fur = getFurPalette(config.furColor);
  const bg = getBgThemePalette(config.bgTheme);
  const cheekColor =
    config.furColor === 'choco' || config.furColor === 'black_tan'
      ? '#F28B82'
      : '#FCA5A5';
  const patchColor =
    config.furColor === 'white' || config.furColor === 'cream'
      ? '#C98A5B'
      : config.furColor === 'apricot'
        ? '#7C4521'
        : config.furColor === 'choco'
          ? '#3F2411'
          : config.furColor === 'black_tan'
            ? '#B97843'
            : '#525866';
  const topHatOffsetY = config.earStyle === 'fluffy_round' ? -6 : 0;

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={bgGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bg.bgStart} />
          <stop offset="100%" stopColor={bg.bgEnd} />
        </linearGradient>
        <linearGradient id={headGradId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={fur.base} />
          <stop offset="100%" stopColor={fur.shade} />
        </linearGradient>
        <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fur.base} />
          <stop offset="100%" stopColor={fur.shade} />
        </linearGradient>
      </defs>

      {/* Layer 1: Background Theme + Soft Halo */}
      <rect
        width="120"
        height="120"
        rx={rounded ? 28 : 0}
        fill={`url(#${bgGradId})`}
      />
      <circle cx="60" cy="60" r="46" fill={bg.halo} opacity="0.48" />

      {/* Layer 2: Shoulders / Chest */}
      <path
        d="M35 120 C36 93, 44 85, 60 85 C76 85, 84 93, 85 120 Z"
        fill={`url(#${bodyGradId})`}
        stroke={fur.outline}
        strokeWidth="2.2"
      />

      {/* Layer 3: Ears / Haircut Silhouette */}
      {config.earStyle === 'fluffy_round' && (
        <g>
          <circle
            cx="28"
            cy="48"
            r="14"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2"
          />
          <circle
            cx="22"
            cy="56"
            r="10.5"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2"
          />
          <circle cx="28" cy="52" r="9" fill={fur.shade} opacity="0.5" />
          <circle
            cx="92"
            cy="48"
            r="14"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2"
          />
          <circle
            cx="98"
            cy="56"
            r="10.5"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2"
          />
          <circle cx="92" cy="52" r="9" fill={fur.shade} opacity="0.5" />
        </g>
      )}

      {config.earStyle === 'pointy_triangle' && (
        <g>
          <path
            d="M30 46 L23 16 Q23 11 29 14 L49 32 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 41 L27 21 L44 33 Z"
            fill={fur.earInner}
            opacity="0.9"
          />
          <path
            d="M90 46 L97 16 Q97 11 91 14 L71 32 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M88 41 L93 21 L76 33 Z"
            fill={fur.earInner}
            opacity="0.9"
          />
        </g>
      )}

      {config.earStyle === 'long_droopy' && (
        <g>
          <path
            d="M32 42 C20 44, 14 68, 19 88 C22 96, 33 95, 36 85 C38 75, 37 56, 36 44 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M29 53 C24 58, 22 76, 25 85"
            stroke={fur.shade}
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
          <path
            d="M88 42 C100 44, 106 68, 101 88 C98 96, 87 95, 84 85 C82 75, 83 56, 84 44 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M91 53 C96 58, 98 76, 95 85"
            stroke={fur.shade}
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
        </g>
      )}

      {config.earStyle === 'soft_floppy' && (
        <g>
          <path
            d="M33 41 C22 41, 18 57, 22 69 C25 76, 34 75, 36 66 C38 57, 37 47, 33 41 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M28 50 C25 56, 25 63, 28 67"
            stroke={fur.earInner}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
          <path
            d="M87 41 C98 41, 102 57, 98 69 C95 76, 86 75, 84 66 C82 57, 83 47, 87 41 Z"
            fill={fur.earOuter}
            stroke={fur.outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M92 50 C95 56, 95 63, 92 67"
            stroke={fur.earInner}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
        </g>
      )}

      {/* Layer 4: Head Base */}
      {config.earStyle === 'fluffy_round' ? (
        <g>
          <circle
            cx="43"
            cy="39"
            r="13.5"
            fill={fur.base}
            stroke={fur.outline}
            strokeWidth="1.8"
          />
          <circle
            cx="60"
            cy="34"
            r="15"
            fill={fur.base}
            stroke={fur.outline}
            strokeWidth="1.8"
          />
          <circle
            cx="77"
            cy="39"
            r="13.5"
            fill={fur.base}
            stroke={fur.outline}
            strokeWidth="1.8"
          />
          <ellipse
            cx="60"
            cy="59"
            rx="33"
            ry="27"
            fill={`url(#${headGradId})`}
            stroke={fur.outline}
            strokeWidth="2.2"
          />
          <path
            d="M36 42 Q60 25 84 42 Q87 57 81 69 Q60 79 39 69 Q33 57 36 42 Z"
            fill={`url(#${headGradId})`}
          />
        </g>
      ) : (
        <ellipse
          cx="60"
          cy="57"
          rx="32"
          ry="29"
          fill={`url(#${headGradId})`}
          stroke={fur.outline}
          strokeWidth="2.2"
        />
      )}

      {/* Layer 5: Black-Tan Eyebrow & Cheek Points */}
      {config.furColor === 'black_tan' && fur.tanAccent && (
        <g>
          <ellipse
            cx="46"
            cy="46"
            rx="5.2"
            ry="2.8"
            transform="rotate(-12 46 46)"
            fill={fur.tanAccent}
          />
          <ellipse
            cx="74"
            cy="46"
            rx="5.2"
            ry="2.8"
            transform="rotate(12 74 46)"
            fill={fur.tanAccent}
          />
          <ellipse
            cx="38"
            cy="67"
            rx="6.5"
            ry="4.5"
            fill={fur.tanAccent}
            opacity="0.9"
          />
          <ellipse
            cx="82"
            cy="67"
            rx="6.5"
            ry="4.5"
            fill={fur.tanAccent}
            opacity="0.9"
          />
        </g>
      )}

      {/* Layer 6: Eye Patch Marking */}
      {config.expression === 'eye_patch' && (
        <ellipse
          cx="45"
          cy="55"
          rx="11.5"
          ry="9.5"
          transform="rotate(-12 45 55)"
          fill={patchColor}
          opacity="0.82"
        />
      )}

      {/* Layer 7: Muzzle */}
      <ellipse cx="60" cy="68" rx="14.5" ry="10.5" fill={fur.muzzle} />

      {/* Layer 8: Blush Cheeks */}
      {(config.expression === 'blush' || config.expression === 'happy_smile') && (
        <g>
          <ellipse
            cx="36.5"
            cy="63.5"
            rx="6.5"
            ry="4"
            fill={cheekColor}
            opacity={config.expression === 'blush' ? 0.68 : 0.45}
          />
          <ellipse
            cx="83.5"
            cy="63.5"
            rx="6.5"
            ry="4"
            fill={cheekColor}
            opacity={config.expression === 'blush' ? 0.68 : 0.45}
          />
        </g>
      )}

      {/* Layer 9: Eyes */}
      {config.expression === 'happy_smile' ? (
        <g
          stroke={fur.eyeColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        >
          <path d="M40 56 Q46 49 52 56" />
          <path d="M68 56 Q74 49 80 56" />
        </g>
      ) : (
        <g>
          <circle cx="46" cy="55" r="5.3" fill={fur.eyeColor} />
          <circle cx="44.3" cy="53.1" r="1.9" fill="#FFFFFF" />
          <circle cx="47.8" cy="56.8" r="0.9" fill="#FFFFFF" opacity="0.85" />
          <circle cx="74" cy="55" r="5.3" fill={fur.eyeColor} />
          <circle cx="72.3" cy="53.1" r="1.9" fill="#FFFFFF" />
          <circle cx="75.8" cy="56.8" r="0.9" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}

      {/* Layer 10: Tongue (Blep) + Nose + Smile */}
      {config.expression === 'blep' && (
        <g>
          <path
            d="M56 71.5 Q60 72 64 71.5 L64 77.5 Q64 81.5 60 81.5 Q56 81.5 56 77.5 Z"
            fill="#FB7185"
            stroke="#E11D48"
            strokeWidth="1.2"
          />
          <line
            x1="60"
            y1="72.5"
            x2="60"
            y2="78"
            stroke="#FDA4AF"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      )}

      <ellipse cx="60" cy="64" rx="5.2" ry="3.7" fill={fur.noseColor} />
      <ellipse
        cx="58.6"
        cy="62.8"
        rx="1.6"
        ry="0.9"
        fill="#FFFFFF"
        opacity="0.45"
      />
      <path
        d="M53.5 70.5 Q56.8 73.8 60 70.5 Q63.2 73.8 66.5 70.5"
        stroke={fur.noseColor}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <line
        x1="60"
        y1="67.5"
        x2="60"
        y2="70.8"
        stroke={fur.noseColor}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Layer 11: Accessories */}
      {config.accessory === 'red_scarf' && (
        <g>
          <path
            d="M35 84 Q60 95 85 84 L81 95 Q60 105 39 95 Z"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M48 88 L46 98 M60 91 L60 101 M72 88 L74 98"
            stroke="#FCA5A5"
            strokeWidth="1.8"
            opacity="0.7"
          />
          <path
            d="M40 90 Q60 99 80 90"
            stroke="#FEF2F2"
            strokeWidth="1.4"
            strokeDasharray="3 3"
            fill="none"
            opacity="0.8"
          />
          <path
            d="M55 92 L65 92 L62 108 L57 104 Z"
            fill="#B91C1C"
            stroke="#7F1D1D"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {config.accessory === 'chick_hat' && (
        <g transform={`translate(0, ${topHatOffsetY})`}>
          <path
            d="M42 33 Q60 12 78 33 Q74 39 60 39 Q46 39 42 33 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="1.8"
          />
          <path
            d="M58 18 Q60 11 64 16 Q66 12 67 18"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="53" cy="26" r="1.8" fill="#1E293B" />
          <circle cx="67" cy="26" r="1.8" fill="#1E293B" />
          <polygon
            points="57,28 63,28 60,33"
            fill="#F97316"
            stroke="#C2410C"
            strokeWidth="1"
          />
        </g>
      )}

      {config.accessory === 'pink_ribbon' && (
        <g transform={`translate(78, ${30 + topHatOffsetY * 0.5}) rotate(18)`}>
          <path
            d="M0 0 L-10 -6 Q-12 0 -10 6 Z"
            fill="#F472B6"
            stroke="#DB2777"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M0 0 L10 -6 Q12 0 10 6 Z"
            fill="#F472B6"
            stroke="#DB2777"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle
            cx="0"
            cy="0"
            r="3.4"
            fill="#FBCFE8"
            stroke="#DB2777"
            strokeWidth="1.3"
          />
        </g>
      )}

      {config.accessory === 'sunglasses' && (
        <g>
          <rect
            x="33"
            y="48"
            width="22"
            height="14"
            rx="5.5"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="2"
          />
          <rect
            x="65"
            y="48"
            width="22"
            height="14"
            rx="5.5"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="2"
          />
          <path
            d="M55 54 Q60 51 65 54"
            stroke="#0F172A"
            strokeWidth="2.5"
            fill="none"
          />
          <line
            x1="38"
            y1="51"
            x2="43"
            y2="57"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <line
            x1="70"
            y1="51"
            x2="75"
            y2="57"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      )}

      {config.accessory === 'gold_crown' && (
        <g transform={`translate(0, ${topHatOffsetY})`}>
          <path
            d="M44 31 L46 15 L54 23 L60 12 L66 23 L74 15 L76 31 Z"
            fill="#FBBF24"
            stroke="#B45309"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="24" r="2.2" fill="#EF4444" />
          <circle cx="51" cy="25.5" r="1.5" fill="#3B82F6" />
          <circle cx="69" cy="25.5" r="1.5" fill="#3B82F6" />
        </g>
      )}
    </svg>
  );
}

export function DogAvatar({
  name,
  size = '소형견',
  breed = '',
  character,
  avatarMode,
  photoUrl,
  dimension = 'md',
  shape = 'rounded',
  active = false,
}: DogAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const shouldRenderPhoto =
    !imgError &&
    Boolean(photoUrl) &&
    (avatarMode === 'photo' || (avatarMode === undefined && !character));

  const resolvedConfig =
    character ?? getDefaultCharacterForBreed(breed, size);
  const bgPalette = getBgThemePalette(resolvedConfig.bgTheme);
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

  return (
    <div
      data-sound="bark"
      style={
        !shouldRenderPhoto
          ? {background: `linear-gradient(135deg, ${bgPalette.bgStart}, ${bgPalette.bgEnd})`}
          : undefined
      }
      className={`relative shrink-0 ${shapeClass} overflow-hidden flex items-center justify-center transition-transform duration-150 active:scale-95 ${DIM_CLASSES[dimension]} ${
        shouldRenderPhoto ? 'bg-[#F5EFE8]' : ''
      } ${
        active
          ? 'ring-2 ring-[#E87A54] ring-offset-2 ring-offset-[#FBF8F4]'
          : 'border border-[#EFE7DD]'
      }`}
    >
      {shouldRenderPhoto ? (
        <img
          src={photoUrl}
          alt={`${name} 프로필 사진`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <DogCharacterSvg
          config={resolvedConfig}
          rounded={shape !== 'circle'}
          className="w-full h-full"
        />
      )}
    </div>
  );
}
