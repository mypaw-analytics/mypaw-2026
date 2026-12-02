import {ImagePlus, Palette, RotateCcw, Shuffle, Sparkles} from 'lucide-react';
import {ChangeEvent, useRef, useState} from 'react';
import {DogAvatarMode, DogCharacterConfig, DogSize} from '../types';
import {
  DOG_ACCESSORY_OPTIONS,
  DOG_BG_THEME_OPTIONS,
  DOG_EAR_STYLE_OPTIONS,
  DOG_EXPRESSION_OPTIONS,
  DOG_FUR_COLOR_OPTIONS,
  createRandomDogCharacter,
  getDefaultCharacterForBreed,
} from '../utils/dogCharacter';
import {DogAvatar, DogCharacterSvg} from './DogAvatar';

interface DogCharacterBuilderProps {
  value: DogCharacterConfig;
  breed: string;
  size: DogSize;
  dogName: string;
  avatarMode: DogAvatarMode;
  photoUrl?: string;
  uploadingPhoto?: boolean;
  onChange: (next: DogCharacterConfig) => void;
  onChangeAvatarMode: (mode: DogAvatarMode) => void;
  onSelectPhotoFile: (e: ChangeEvent<HTMLInputElement>) => void;
}

type BuilderTabId = 'ear' | 'fur' | 'expression' | 'accessory' | 'bg';

const BUILDER_TABS: {id: BuilderTabId; label: string}[] = [
  {id: 'ear', label: '귀/스타일'},
  {id: 'fur', label: '털 색상'},
  {id: 'expression', label: '표정/특징'},
  {id: 'accessory', label: '액세서리'},
  {id: 'bg', label: '배경 테마'},
];

export function DogCharacterBuilder({
  value,
  breed,
  size,
  dogName,
  avatarMode,
  photoUrl,
  uploadingPhoto = false,
  onChange,
  onChangeAvatarMode,
  onSelectPhotoFile,
}: DogCharacterBuilderProps) {
  const [activeTab, setActiveTab] = useState<BuilderTabId>('ear');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentEarLabel =
    DOG_EAR_STYLE_OPTIONS.find((o) => o.id === value.earStyle)?.label ?? '';
  const currentFurLabel =
    DOG_FUR_COLOR_OPTIONS.find((o) => o.id === value.furColor)?.label ?? '';
  const currentExprLabel =
    DOG_EXPRESSION_OPTIONS.find((o) => o.id === value.expression)?.label ?? '';
  const currentAccLabel =
    DOG_ACCESSORY_OPTIONS.find((o) => o.id === value.accessory)?.label ?? '';

  const handleApplyBreedPreset = () => {
    const preset = getDefaultCharacterForBreed(breed, size);
    onChange({
      ...preset,
      accessory: value.accessory,
    });
    onChangeAvatarMode('character');
  };

  const handleRandomize = () => {
    onChange(createRandomDogCharacter());
    onChangeAvatarMode('character');
  };

  return (
    <section
      aria-label="나만의 반려견 캐릭터 커스터마이징 빌더"
      className="bg-[#FBF8F4] rounded-2xl border border-[#EFE7DD] p-4 space-y-4"
    >
      {/* Top Mode Switcher: Custom Vector Character vs Gallery Photo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles size={15} className="text-[#E87A54]" aria-hidden="true" />
          <h4 className="text-xs sm:text-sm font-bold text-[#2D2622]">
            나만의 반려견 캐릭터 빌더
          </h4>
        </div>

        <div
          role="tablist"
          aria-label="프로필 표시 방식"
          className="inline-flex p-1 rounded-xl bg-[#EFE7DD]/75 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={avatarMode === 'character'}
            onClick={() => onChangeAvatarMode('character')}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 whitespace-nowrap ${
              avatarMode === 'character'
                ? 'bg-white text-[#2D2622] shadow-xs'
                : 'text-[#6B6058] hover:text-[#2D2622]'
            }`}
          >
            <Palette size={12} className="text-[#E87A54]" aria-hidden="true" />
            <span>캐릭터 꾸미기</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={avatarMode === 'photo'}
            onClick={() => onChangeAvatarMode('photo')}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 whitespace-nowrap ${
              avatarMode === 'photo'
                ? 'bg-white text-[#2D2622] shadow-xs'
                : 'text-[#6B6058] hover:text-[#2D2622]'
            }`}
          >
            <ImagePlus size={12} className="text-[#356F4B]" aria-hidden="true" />
            <span>사진 업로드</span>
          </button>
        </div>
      </div>

      {/* Live Preview Stage */}
      <div className="bg-white rounded-2xl border border-[#EFE7DD] p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4">
        <div className="shrink-0">
          <DogAvatar
            name={dogName || '우리 강아지'}
            size={size}
            breed={breed}
            character={value}
            avatarMode={avatarMode}
            photoUrl={photoUrl}
            dimension="2xl"
            active
          />
        </div>

        <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
          <div>
            <p className="text-sm font-bold text-[#2D2622] truncate">
              {dogName.trim() || '새 반려견'} · {breed || size}
            </p>
            <p className="text-[11px] text-[#7A6F67] mt-0.5 leading-relaxed">
              {avatarMode === 'photo' && photoUrl
                ? '업로드한 갤러리 사진으로 프로필과 산책 지도에 표시돼요.'
                : `${currentEarLabel} · ${currentFurLabel} · ${currentExprLabel}${
                    value.accessory !== 'none' ? ` · ${currentAccLabel}` : ''
                  }`}
            </p>
          </div>

          {avatarMode === 'character' ? (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleApplyBreedPreset}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFF3EB] border border-[#F2CEB8] text-[11px] font-bold text-[#B9522F] hover:bg-[#FFE6D6] transition-colors inline-flex items-center gap-1"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>견종 기본 추천</span>
              </button>
              <button
                type="button"
                onClick={handleRandomize}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EEF6F0] border border-[#C1E2C9] text-[11px] font-bold text-[#225536] hover:bg-[#E0F0E4] transition-colors inline-flex items-center gap-1"
              >
                <Shuffle size={12} aria-hidden="true" />
                <span>랜덤 조합</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onSelectPhotoFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E87A54] text-white text-xs font-bold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1.5"
              >
                <ImagePlus size={14} aria-hidden="true" />
                <span>
                  {uploadingPhoto
                    ? '불러오는 중...'
                    : photoUrl
                      ? '다른 사진 고르기'
                      : '갤러리 사진 선택'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onChangeAvatarMode('character')}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs font-semibold text-[#574D46] hover:bg-[#FFF3EB]"
              >
                캐릭터로 돌아가기
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5-Tab Customization Controls (visible in character mode) */}
      {avatarMode === 'character' && (
        <div className="space-y-3">
          {/* 5 Category Tabs */}
          <div
            role="tablist"
            aria-label="캐릭터 커스터마이징 카테고리"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {BUILDER_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? 'bg-[#2D2622] border-[#2D2622] text-white shadow-xs'
                      : 'bg-white border-[#E5D9CB] text-[#574D46] hover:border-[#E87A54]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Ear / Style */}
          {activeTab === 'ear' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DOG_EAR_STYLE_OPTIONS.map((opt) => {
                const active = value.earStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({...value, earStyle: opt.id})}
                    className={`min-h-[96px] p-2.5 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1.5 text-center ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] ring-2 ring-[#E87A54]/25'
                        : 'bg-white border-[#E5D9CB] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
                      <DogCharacterSvg
                        config={{...value, earStyle: opt.id}}
                        className="w-full h-full"
                      />
                    </div>
                    <span className="text-xs font-bold text-[#2D2622] leading-tight">
                      {opt.label}
                    </span>
                    <span className="text-[10px] text-[#7A6F67] leading-tight">
                      {opt.breedsHint}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tab 2: Fur Color */}
          {activeTab === 'fur' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {DOG_FUR_COLOR_OPTIONS.map((opt) => {
                const active = value.furColor === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({...value, furColor: opt.id})}
                    className={`min-h-[76px] p-2.5 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] ring-2 ring-[#E87A54]/25'
                        : 'bg-white border-[#E5D9CB] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full border border-[#D4C7B9] shadow-inner relative overflow-hidden shrink-0"
                      style={{backgroundColor: opt.base}}
                    >
                      {opt.tanAccent && (
                        <span
                          className="absolute bottom-0 inset-x-0 h-3"
                          style={{backgroundColor: opt.tanAccent}}
                        />
                      )}
                    </span>
                    <span className="text-xs font-bold text-[#2D2622] whitespace-nowrap">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tab 3: Expression / Features */}
          {activeTab === 'expression' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DOG_EXPRESSION_OPTIONS.map((opt) => {
                const active = value.expression === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({...value, expression: opt.id})}
                    className={`min-h-[96px] p-2.5 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1.5 text-center ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] ring-2 ring-[#E87A54]/25'
                        : 'bg-white border-[#E5D9CB] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
                      <DogCharacterSvg
                        config={{...value, expression: opt.id}}
                        className="w-full h-full"
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#2D2622] leading-tight">
                      {opt.label}
                    </span>
                    <span className="text-[9.5px] text-[#7A6F67] leading-tight">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tab 4: Accessories */}
          {activeTab === 'accessory' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {DOG_ACCESSORY_OPTIONS.map((opt) => {
                const active = value.accessory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({...value, accessory: opt.id})}
                    className={`min-h-[90px] p-2 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1.5 text-center ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] ring-2 ring-[#E87A54]/25'
                        : 'bg-white border-[#E5D9CB] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0">
                      <DogCharacterSvg
                        config={{...value, accessory: opt.id}}
                        className="w-full h-full"
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#2D2622] leading-tight">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tab 5: Background Theme */}
          {activeTab === 'bg' && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {DOG_BG_THEME_OPTIONS.map((opt) => {
                const active = value.bgTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({...value, bgTheme: opt.id})}
                    className={`min-h-[76px] p-2.5 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 ${
                      active
                        ? 'bg-[#FFF3EB] border-[#E87A54] ring-2 ring-[#E87A54]/25'
                        : 'bg-white border-[#E5D9CB] hover:border-[#E87A54]/60'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-xl border border-white shadow-sm shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${opt.bgStart}, ${opt.bgEnd})`,
                      }}
                    />
                    <span className="text-[11px] font-bold text-[#2D2622] whitespace-nowrap">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
