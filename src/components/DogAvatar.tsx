import {Dog} from 'lucide-react';
import {useState} from 'react';
import {DogSize} from '../types';

interface DogAvatarProps {
  name: string;
  size?: DogSize;
  photoUrl?: string;
  dimension?: 'sm' | 'md' | 'lg' | 'xl';
  active?: boolean;
}

const SIZE_TINT: Record<DogSize, string> = {
  소형견: 'bg-[#FFF0E5] text-[#C85A32]',
  중형견: 'bg-[#EAF4EE] text-[#356F4B]',
  대형견: 'bg-[#FEF6DE] text-[#8E6215]',
};

const DIM_CLASSES = {
  sm: 'w-9 h-9 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
};

const ICON_SIZES = {
  sm: 18,
  md: 22,
  lg: 28,
  xl: 34,
};

export function DogAvatar({
  name,
  size = '소형견',
  photoUrl,
  dimension = 'md',
  active = false,
}: DogAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(photoUrl && !imgError);

  return (
    <div
      data-sound="bark"
      className={`relative shrink-0 rounded-2xl overflow-hidden flex items-center justify-center transition-transform duration-150 active:scale-95 ${DIM_CLASSES[dimension]} ${
        showImage ? 'bg-[#F5EFE8]' : SIZE_TINT[size]
      } ${active ? 'ring-2 ring-[#E87A54] ring-offset-2 ring-offset-[#FBF8F4]' : 'border border-[#EFE7DD]'}`}
    >
      {showImage ? (
        <img
          src={photoUrl}
          alt={`${name} 프로필 사진`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Dog size={ICON_SIZES[dimension]} strokeWidth={1.9} aria-hidden="true" />
      )}
    </div>
  );
}
