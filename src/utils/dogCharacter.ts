import {
  DogAccessory,
  DogBgTheme,
  DogCharacterConfig,
  DogEarStyle,
  DogExpression,
  DogFurColor,
  DogSize,
} from '../types';

export interface EarStyleOption {
  id: DogEarStyle;
  label: string;
  breedsHint: string;
}

export interface FurColorOption {
  id: DogFurColor;
  label: string;
  base: string;
  shade: string;
  earOuter: string;
  earInner: string;
  muzzle: string;
  outline: string;
  tanAccent?: string;
  eyeColor: string;
  noseColor: string;
}

export interface ExpressionOption {
  id: DogExpression;
  label: string;
  hint: string;
}

export interface AccessoryOption {
  id: DogAccessory;
  label: string;
  swatchColor: string;
}

export interface BgThemeOption {
  id: DogBgTheme;
  label: string;
  bgStart: string;
  bgEnd: string;
  halo: string;
  ring: string;
}

export const DOG_EAR_STYLE_OPTIONS: EarStyleOption[] = [
  {id: 'fluffy_round', label: '복슬 둥근컷', breedsHint: '비숑 · 푸들'},
  {id: 'soft_floppy', label: '부드러운 처진귀', breedsHint: '말티즈 · 리트리버'},
  {id: 'pointy_triangle', label: '쫑긋 삼각귀', breedsHint: '포메 · 시바 · 진돗개'},
  {id: 'long_droopy', label: '긴 늘어진귀', breedsHint: '닥스훈트 · 코카'},
];

export const DOG_FUR_COLOR_OPTIONS: FurColorOption[] = [
  {
    id: 'white',
    label: '화이트',
    base: '#FFFFFF',
    shade: '#EDE6DE',
    earOuter: '#F4EDE5',
    earInner: '#F9CFC6',
    muzzle: '#FFFFFF',
    outline: '#CBBBAE',
    eyeColor: '#2B221E',
    noseColor: '#3B2E29',
  },
  {
    id: 'cream',
    label: '크림',
    base: '#F5E6D3',
    shade: '#E3CBB0',
    earOuter: '#E7CFAF',
    earInner: '#F4B9AF',
    muzzle: '#FFF6EA',
    outline: '#B99978',
    eyeColor: '#2B211C',
    noseColor: '#3D2B22',
  },
  {
    id: 'apricot',
    label: '애프리콧',
    base: '#D98A4E',
    shade: '#BD6E34',
    earOuter: '#C47238',
    earInner: '#EFA990',
    muzzle: '#F6DFC4',
    outline: '#965122',
    eyeColor: '#241B17',
    noseColor: '#2F221C',
  },
  {
    id: 'choco',
    label: '초코',
    base: '#6B4423',
    shade: '#503015',
    earOuter: '#5A371A',
    earInner: '#B47E67',
    muzzle: '#8E613D',
    outline: '#3D230E',
    eyeColor: '#1E140E',
    noseColor: '#2A180D',
  },
  {
    id: 'black_tan',
    label: '블랙탄',
    base: '#2D2D2D',
    shade: '#1A1A1A',
    earOuter: '#242424',
    earInner: '#9D6D58',
    muzzle: '#C98349',
    outline: '#161616',
    tanAccent: '#D1894D',
    eyeColor: '#181412',
    noseColor: '#141110',
  },
  {
    id: 'gray',
    label: '그레이',
    base: '#9CA3AF',
    shade: '#7C8491',
    earOuter: '#848C99',
    earInner: '#E7B4B1',
    muzzle: '#E5E7EB',
    outline: '#5B6270',
    eyeColor: '#23262C',
    noseColor: '#2F333B',
  },
];

export const DOG_EXPRESSION_OPTIONS: ExpressionOption[] = [
  {id: 'bright', label: '초롱초롱 기본', hint: '반짝이는 큰 눈'},
  {id: 'blep', label: '혀 낼름 메롱', hint: '장난꾸러기 혀'},
  {id: 'happy_smile', label: '행복한 눈웃음', hint: '반달 눈 미소'},
  {id: 'blush', label: '발그레 볼터치', hint: '복숭아빛 볼'},
  {id: 'eye_patch', label: '귀여운 눈가 점박이', hint: '시그니처 반점'},
];

export const DOG_ACCESSORY_OPTIONS: AccessoryOption[] = [
  {id: 'none', label: '없음', swatchColor: '#E5DDD3'},
  {id: 'red_scarf', label: '빨간 체크 스카프', swatchColor: '#D94336'},
  {id: 'chick_hat', label: '노란 병아리 모자', swatchColor: '#FACC15'},
  {id: 'pink_ribbon', label: '핑크 리본핀', swatchColor: '#F472B6'},
  {id: 'sunglasses', label: '선글라스', swatchColor: '#334155'},
  {id: 'gold_crown', label: '작은 금왕관', swatchColor: '#F59E0B'},
];

export const DOG_BG_THEME_OPTIONS: BgThemeOption[] = [
  {
    id: 'mint',
    label: '파스텔 민트',
    bgStart: '#E2F7EC',
    bgEnd: '#BDEBD2',
    halo: '#FFFFFF',
    ring: '#8ED3AF',
  },
  {
    id: 'lemon',
    label: '레몬',
    bgStart: '#FEF7CE',
    bgEnd: '#FCE795',
    halo: '#FFFDF2',
    ring: '#ECC856',
  },
  {
    id: 'peach',
    label: '피치',
    bgStart: '#FFEBE0',
    bgEnd: '#FFCDB4',
    halo: '#FFF9F5',
    ring: '#F0A480',
  },
  {
    id: 'lavender',
    label: '라벤더',
    bgStart: '#EFE8FE',
    bgEnd: '#D9CAFB',
    halo: '#FAF7FF',
    ring: '#B59DF2',
  },
  {
    id: 'skyblue',
    label: '스카이블루',
    bgStart: '#E2F0FE',
    bgEnd: '#BBDDFD',
    halo: '#F6FAFF',
    ring: '#84BCEF',
  },
  {
    id: 'warmgray',
    label: '웜그레이',
    bgStart: '#F3EFEA',
    bgEnd: '#E2DBD2',
    halo: '#FBF9F6',
    ring: '#C2B7AA',
  },
];

export function getFurPalette(furColor: DogFurColor): FurColorOption {
  return (
    DOG_FUR_COLOR_OPTIONS.find((item) => item.id === furColor) ??
    DOG_FUR_COLOR_OPTIONS[0]
  );
}

export function getBgThemePalette(bgTheme: DogBgTheme): BgThemeOption {
  return (
    DOG_BG_THEME_OPTIONS.find((item) => item.id === bgTheme) ??
    DOG_BG_THEME_OPTIONS[2]
  );
}

export function getDefaultCharacterForBreed(
  breed: string,
  size: DogSize = '소형견',
): DogCharacterConfig {
  const normalized = breed.trim();

  if (normalized.includes('비숑') || normalized.includes('꼬똥')) {
    return {
      earStyle: 'fluffy_round',
      furColor: 'white',
      expression: 'blush',
      accessory: 'none',
      bgTheme: 'skyblue',
    };
  }
  if (normalized.includes('말티푸')) {
    return {
      earStyle: 'fluffy_round',
      furColor: 'cream',
      expression: 'blush',
      accessory: 'none',
      bgTheme: 'peach',
    };
  }
  if (normalized.includes('푸들')) {
    return {
      earStyle: 'fluffy_round',
      furColor: 'apricot',
      expression: 'bright',
      accessory: 'none',
      bgTheme: 'peach',
    };
  }
  if (normalized.includes('말티즈')) {
    return {
      earStyle: 'soft_floppy',
      furColor: 'white',
      expression: 'blush',
      accessory: 'none',
      bgTheme: 'peach',
    };
  }
  if (normalized.includes('시츄')) {
    return {
      earStyle: 'soft_floppy',
      furColor: 'cream',
      expression: 'blep',
      accessory: 'none',
      bgTheme: 'lavender',
    };
  }
  if (normalized.includes('골든')) {
    return {
      earStyle: 'soft_floppy',
      furColor: 'apricot',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'lemon',
    };
  }
  if (normalized.includes('래브라도') || normalized.includes('리트리버')) {
    return {
      earStyle: 'soft_floppy',
      furColor: 'cream',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (normalized.includes('포메라니안') || normalized.includes('포메')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'apricot',
      expression: 'blush',
      accessory: 'none',
      bgTheme: 'lemon',
    };
  }
  if (normalized.includes('스피츠') || normalized.includes('사모예드')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'white',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'skyblue',
    };
  }
  if (normalized.includes('웰시코기') || normalized.includes('코기') || normalized.includes('시바')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'apricot',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (normalized.includes('진돗개')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'cream',
      expression: 'bright',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (normalized.includes('치와와')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'cream',
      expression: 'bright',
      accessory: 'none',
      bgTheme: 'peach',
    };
  }
  if (normalized.includes('허스키')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'gray',
      expression: 'bright',
      accessory: 'none',
      bgTheme: 'skyblue',
    };
  }
  if (normalized.includes('보더콜리')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'black_tan',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (normalized.includes('프렌치불독') || normalized.includes('불독')) {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'cream',
      expression: 'blep',
      accessory: 'none',
      bgTheme: 'warmgray',
    };
  }
  if (normalized.includes('닥스훈트')) {
    return {
      earStyle: 'long_droopy',
      furColor: 'black_tan',
      expression: 'bright',
      accessory: 'none',
      bgTheme: 'peach',
    };
  }
  if (normalized.includes('코카')) {
    return {
      earStyle: 'long_droopy',
      furColor: 'apricot',
      expression: 'blush',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (normalized.includes('비글')) {
    return {
      earStyle: 'long_droopy',
      furColor: 'apricot',
      expression: 'eye_patch',
      accessory: 'none',
      bgTheme: 'lemon',
    };
  }

  if (size === '중형견') {
    return {
      earStyle: 'pointy_triangle',
      furColor: 'apricot',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'mint',
    };
  }
  if (size === '대형견') {
    return {
      earStyle: 'soft_floppy',
      furColor: 'cream',
      expression: 'happy_smile',
      accessory: 'none',
      bgTheme: 'skyblue',
    };
  }
  return {
    earStyle: 'soft_floppy',
    furColor: 'white',
    expression: 'bright',
    accessory: 'none',
    bgTheme: 'peach',
  };
}

export function createRandomDogCharacter(): DogCharacterConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    earStyle: pick(DOG_EAR_STYLE_OPTIONS).id,
    furColor: pick(DOG_FUR_COLOR_OPTIONS).id,
    expression: pick(DOG_EXPRESSION_OPTIONS).id,
    accessory: pick(DOG_ACCESSORY_OPTIONS).id,
    bgTheme: pick(DOG_BG_THEME_OPTIONS).id,
  };
}

/**
 * Pure SVG string builder (identical geometry to React DogCharacterSvg)
 * Used directly in Kakao Maps CustomOverlay GPS markers with zero external image URLs.
 */
export function buildDogCharacterSvgString(
  config: DogCharacterConfig,
  sizePx = 44,
  uid = 'pawwalk_dog_map',
): string {
  const fur = getFurPalette(config.furColor);
  const bg = getBgThemePalette(config.bgTheme);
  const bgGradId = `${uid}_bg`;
  const headGradId = `${uid}_head`;
  const bodyGradId = `${uid}_body`;
  const cheekColor = config.furColor === 'choco' || config.furColor === 'black_tan'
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

  const earLayer = (() => {
    switch (config.earStyle) {
      case 'fluffy_round':
        return `
          <g>
            <circle cx="28" cy="48" r="14" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2"/>
            <circle cx="22" cy="56" r="10.5" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2"/>
            <circle cx="28" cy="52" r="9" fill="${fur.shade}" opacity="0.5"/>
            <circle cx="92" cy="48" r="14" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2"/>
            <circle cx="98" cy="56" r="10.5" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2"/>
            <circle cx="92" cy="52" r="9" fill="${fur.shade}" opacity="0.5"/>
          </g>
        `;
      case 'pointy_triangle':
        return `
          <g>
            <path d="M30 46 L23 16 Q23 11 29 14 L49 32 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M32 41 L27 21 L44 33 Z" fill="${fur.earInner}" opacity="0.9"/>
            <path d="M90 46 L97 16 Q97 11 91 14 L71 32 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M88 41 L93 21 L76 33 Z" fill="${fur.earInner}" opacity="0.9"/>
          </g>
        `;
      case 'long_droopy':
        return `
          <g>
            <path d="M32 42 C20 44, 14 68, 19 88 C22 96, 33 95, 36 85 C38 75, 37 56, 36 44 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M29 53 C24 58, 22 76, 25 85" stroke="${fur.shade}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.55"/>
            <path d="M88 42 C100 44, 106 68, 101 88 C98 96, 87 95, 84 85 C82 75, 83 56, 84 44 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M91 53 C96 58, 98 76, 95 85" stroke="${fur.shade}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.55"/>
          </g>
        `;
      case 'soft_floppy':
      default:
        return `
          <g>
            <path d="M33 41 C22 41, 18 57, 22 69 C25 76, 34 75, 36 66 C38 57, 37 47, 33 41 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M28 50 C25 56, 25 63, 28 67" stroke="${fur.earInner}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.65"/>
            <path d="M87 41 C98 41, 102 57, 98 69 C95 76, 86 75, 84 66 C82 57, 83 47, 87 41 Z" fill="${fur.earOuter}" stroke="${fur.outline}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M92 50 C95 56, 95 63, 92 67" stroke="${fur.earInner}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.65"/>
          </g>
        `;
    }
  })();

  const headSilhouette =
    config.earStyle === 'fluffy_round'
      ? `
        <g>
          <circle cx="43" cy="39" r="13.5" fill="${fur.base}" stroke="${fur.outline}" stroke-width="1.8"/>
          <circle cx="60" cy="34" r="15" fill="${fur.base}" stroke="${fur.outline}" stroke-width="1.8"/>
          <circle cx="77" cy="39" r="13.5" fill="${fur.base}" stroke="${fur.outline}" stroke-width="1.8"/>
          <ellipse cx="60" cy="59" rx="33" ry="27" fill="url(#${headGradId})" stroke="${fur.outline}" stroke-width="2.2"/>
          <path d="M36 42 Q60 25 84 42 Q87 57 81 69 Q60 79 39 69 Q33 57 36 42 Z" fill="url(#${headGradId})"/>
        </g>
      `
      : `
        <ellipse cx="60" cy="57" rx="32" ry="29" fill="url(#${headGradId})" stroke="${fur.outline}" stroke-width="2.2"/>
      `;

  const blackTanMarkings =
    config.furColor === 'black_tan' && fur.tanAccent
      ? `
        <g>
          <ellipse cx="46" cy="46" rx="5.2" ry="2.8" transform="rotate(-12 46 46)" fill="${fur.tanAccent}"/>
          <ellipse cx="74" cy="46" rx="5.2" ry="2.8" transform="rotate(12 74 46)" fill="${fur.tanAccent}"/>
          <ellipse cx="38" cy="67" rx="6.5" ry="4.5" fill="${fur.tanAccent}" opacity="0.9"/>
          <ellipse cx="82" cy="67" rx="6.5" ry="4.5" fill="${fur.tanAccent}" opacity="0.9"/>
        </g>
      `
      : '';

  const eyePatchLayer =
    config.expression === 'eye_patch'
      ? `<ellipse cx="45" cy="55" rx="11.5" ry="9.5" transform="rotate(-12 45 55)" fill="${patchColor}" opacity="0.82"/>`
      : '';

  const eyesLayer =
    config.expression === 'happy_smile'
      ? `
        <g stroke="${fur.eyeColor}" stroke-width="3.2" stroke-linecap="round" fill="none">
          <path d="M40 56 Q46 49 52 56"/>
          <path d="M68 56 Q74 49 80 56"/>
        </g>
      `
      : `
        <g>
          <circle cx="46" cy="55" r="5.3" fill="${fur.eyeColor}"/>
          <circle cx="44.3" cy="53.1" r="1.9" fill="#FFFFFF"/>
          <circle cx="47.8" cy="56.8" r="0.9" fill="#FFFFFF" opacity="0.85"/>
          <circle cx="74" cy="55" r="5.3" fill="${fur.eyeColor}"/>
          <circle cx="72.3" cy="53.1" r="1.9" fill="#FFFFFF"/>
          <circle cx="75.8" cy="56.8" r="0.9" fill="#FFFFFF" opacity="0.85"/>
        </g>
      `;

  const blushLayer =
    config.expression === 'blush' || config.expression === 'happy_smile'
      ? `
        <g>
          <ellipse cx="36.5" cy="63.5" rx="6.5" ry="4" fill="${cheekColor}" opacity="${config.expression === 'blush' ? '0.68' : '0.45'}"/>
          <ellipse cx="83.5" cy="63.5" rx="6.5" ry="4" fill="${cheekColor}" opacity="${config.expression === 'blush' ? '0.68' : '0.45'}"/>
        </g>
      `
      : '';

  const tongueLayer =
    config.expression === 'blep'
      ? `
        <g>
          <path d="M56 71.5 Q60 72 64 71.5 L64 77.5 Q64 81.5 60 81.5 Q56 81.5 56 77.5 Z" fill="#FB7185" stroke="#E11D48" stroke-width="1.2"/>
          <line x1="60" y1="72.5" x2="60" y2="78" stroke="#FDA4AF" stroke-width="1.2" stroke-linecap="round"/>
        </g>
      `
      : '';

  const topHatOffsetY = config.earStyle === 'fluffy_round' ? -6 : 0;

  const accessoryLayer = (() => {
    switch (config.accessory) {
      case 'red_scarf':
        return `
          <g>
            <path d="M35 84 Q60 95 85 84 L81 95 Q60 105 39 95 Z" fill="#DC2626" stroke="#991B1B" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M48 88 L46 98 M60 91 L60 101 M72 88 L74 98" stroke="#FCA5A5" stroke-width="1.8" opacity="0.7"/>
            <path d="M40 90 Q60 99 80 90" stroke="#FEF2F2" stroke-width="1.4" stroke-dasharray="3 3" fill="none" opacity="0.8"/>
            <path d="M55 92 L65 92 L62 108 L57 104 Z" fill="#B91C1C" stroke="#7F1D1D" stroke-width="1.3" stroke-linejoin="round"/>
          </g>
        `;
      case 'chick_hat':
        return `
          <g transform="translate(0, ${topHatOffsetY})">
            <path d="M42 33 Q60 12 78 33 Q74 39 60 39 Q46 39 42 33 Z" fill="#FACC15" stroke="#CA8A04" stroke-width="1.8"/>
            <path d="M58 18 Q60 11 64 16 Q66 12 67 18" fill="#FDE047" stroke="#CA8A04" stroke-width="1.4" stroke-linecap="round"/>
            <circle cx="53" cy="26" r="1.8" fill="#1E293B"/>
            <circle cx="67" cy="26" r="1.8" fill="#1E293B"/>
            <polygon points="57,28 63,28 60,33" fill="#F97316" stroke="#C2410C" stroke-width="1"/>
          </g>
        `;
      case 'pink_ribbon':
        return `
          <g transform="translate(78, ${30 + topHatOffsetY * 0.5}) rotate(18)">
            <path d="M0 0 L-10 -6 Q-12 0 -10 6 Z" fill="#F472B6" stroke="#DB2777" stroke-width="1.4" stroke-linejoin="round"/>
            <path d="M0 0 L10 -6 Q12 0 10 6 Z" fill="#F472B6" stroke="#DB2777" stroke-width="1.4" stroke-linejoin="round"/>
            <circle cx="0" cy="0" r="3.4" fill="#FBCFE8" stroke="#DB2777" stroke-width="1.3"/>
          </g>
        `;
      case 'sunglasses':
        return `
          <g>
            <rect x="33" y="48" width="22" height="14" rx="5.5" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
            <rect x="65" y="48" width="22" height="14" rx="5.5" fill="#1E293B" stroke="#0F172A" stroke-width="2"/>
            <path d="M55 54 Q60 51 65 54" stroke="#0F172A" stroke-width="2.5" fill="none"/>
            <line x1="38" y1="51" x2="43" y2="57" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
            <line x1="70" y1="51" x2="75" y2="57" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
          </g>
        `;
      case 'gold_crown':
        return `
          <g transform="translate(0, ${topHatOffsetY})">
            <path d="M44 31 L46 15 L54 23 L60 12 L66 23 L74 15 L76 31 Z" fill="#FBBF24" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="60" cy="24" r="2.2" fill="#EF4444"/>
            <circle cx="51" cy="25.5" r="1.5" fill="#3B82F6"/>
            <circle cx="69" cy="25.5" r="1.5" fill="#3B82F6"/>
          </g>
        `;
      case 'none':
      default:
        return '';
    }
  })();

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="${bgGradId}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg.bgStart}"/>
          <stop offset="100%" stop-color="${bg.bgEnd}"/>
        </linearGradient>
        <linearGradient id="${headGradId}" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="${fur.base}"/>
          <stop offset="100%" stop-color="${fur.shade}"/>
        </linearGradient>
        <linearGradient id="${bodyGradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${fur.base}"/>
          <stop offset="100%" stop-color="${fur.shade}"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#${bgGradId})"/>
      <circle cx="60" cy="60" r="46" fill="${bg.halo}" opacity="0.48"/>
      <path d="M35 120 C36 93, 44 85, 60 85 C76 85, 84 93, 85 120 Z" fill="url(#${bodyGradId})" stroke="${fur.outline}" stroke-width="2.2"/>
      ${earLayer}
      ${headSilhouette}
      ${blackTanMarkings}
      ${eyePatchLayer}
      <ellipse cx="60" cy="68" rx="14.5" ry="10.5" fill="${fur.muzzle}"/>
      ${blushLayer}
      ${eyesLayer}
      ${tongueLayer}
      <ellipse cx="60" cy="64" rx="5.2" ry="3.7" fill="${fur.noseColor}"/>
      <ellipse cx="58.6" cy="62.8" rx="1.6" ry="0.9" fill="#FFFFFF" opacity="0.45"/>
      <path d="M53.5 70.5 Q56.8 73.8 60 70.5 Q63.2 73.8 66.5 70.5" stroke="${fur.noseColor}" stroke-width="2" stroke-linecap="round" fill="none"/>
      <line x1="60" y1="67.5" x2="60" y2="70.8" stroke="${fur.noseColor}" stroke-width="2" stroke-linecap="round"/>
      ${accessoryLayer}
    </svg>
  `.trim();
}
