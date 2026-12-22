import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Dog,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {ChangeEvent, FormEvent, useEffect, useState} from 'react';
import {
  BREEDS_BY_SIZE,
  COAT_LENGTHS,
  CUSTOM_BREED_OPTION,
  DOG_SIZES,
  findBreedInfo,
  getDefaultCoatLengthForBreed,
} from '../data/breeds';
import {
  CoatLength,
  DogAvatarMode,
  DogCareTaskId,
  DogCharacterConfig,
  DogProfile,
  DogSize,
  WalkLog,
  WeatherCondition,
} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {
  DogLifeStage,
  calculateDogAgeInfo,
  calculateDogVetHealthStats,
  estimateBirthDateFromAge,
  getDogCareSchedule,
  parseLocalDateYMD,
} from '../utils/dogCare';
import {getDefaultCharacterForBreed} from '../utils/dogCharacter';
import {compressImageFile, getTodayDateString} from '../utils/storage';
import {StoreFilterCategory} from '../utils/storeProducts';
import {AppInfoSection} from './AppInfoSection';
import {DogAvatar} from './DogAvatar';
import {DogCharacterBuilder} from './DogCharacterBuilder';
import {DogHealthDetailModal} from './DogHealthDetailModal';

interface DogsTabProps {
  dogs: DogProfile[];
  selectedDogId: string | null;
  logs: WalkLog[];
  weather: WeatherCondition;
  onSelectDog: (id: string) => void;
  onAddDog: (dog: Omit<DogProfile, 'id' | 'createdAt'>) => void;
  onUpdateDog: (id: string, updates: Omit<DogProfile, 'id' | 'createdAt'>) => void;
  onDeleteDog: (id: string) => void;
  onCompleteDogCare: (dogId: string, taskId: DogCareTaskId, completedDate?: string) => void;
  onUpdateDogCareCycle: (dogId: string, taskId: DogCareTaskId, cycleDays: number | null) => void;
  onOpenStoreCategory?: (category: StoreFilterCategory, dogId?: string) => void;
  /** true면 탭에 들어오자마자 반려견 등록 창을 열어요 (첫 방문 등록 흐름) */
  autoOpenAddForm?: boolean;
  onAutoOpenAddFormHandled?: () => void;
}

const LIFE_STAGE_BADGE_STYLE: Record<DogLifeStage, string> = {
  puppy: 'bg-[#EEF5FD] text-[#1D4ED8] border-[#C9DDF8]',
  adult: 'bg-[#EEF6F0] text-[#225536] border-[#C1E2C9]',
  senior: 'bg-[#FFF4E4] text-[#9A5B12] border-[#ECCA9E]',
};

type NeuteredChoice = 'unspecified' | 'yes' | 'no';

export function DogsTab({
  dogs,
  selectedDogId,
  logs,
  weather,
  onSelectDog,
  onAddDog,
  onUpdateDog,
  onDeleteDog,
  onCompleteDogCare,
  onUpdateDogCareCycle,
  onOpenStoreCategory,
  autoOpenAddForm,
  onAutoOpenAddFormHandled,
}: DogsTabProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState(() => estimateBirthDateFromAge(3));
  const [weightInput, setWeightInput] = useState('');
  const [neuteredChoice, setNeuteredChoice] = useState<NeuteredChoice>('unspecified');
  const [size, setSize] = useState<DogSize>('소형견');
  const [breedOption, setBreedOption] = useState<string>(BREEDS_BY_SIZE['소형견'][0]);
  const [customBreed, setCustomBreed] = useState('');
  const [coatLength, setCoatLength] = useState<CoatLength>(
    getDefaultCoatLengthForBreed(BREEDS_BY_SIZE['소형견'][0]),
  );
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [avatarMode, setAvatarMode] = useState<DogAvatarMode>('character');
  const [characterConfig, setCharacterConfig] = useState<DogCharacterConfig>(() =>
    getDefaultCharacterForBreed(BREEDS_BY_SIZE['소형견'][0], '소형견'),
  );
  const [customCharacterTouched, setCustomCharacterTouched] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [detailDogId, setDetailDogId] = useState<string | null>(null);
  const [editingCycleKey, setEditingCycleKey] = useState<string | null>(null);
  const [cycleDaysDraft, setCycleDaysDraft] = useState<string>('');
  const [confirmDeleteInModal, setConfirmDeleteInModal] = useState(false);

  const todayYmd = getTodayDateString();
  const detailDog = detailDogId ? dogs.find((d) => d.id === detailDogId) ?? null : null;

  useBackHandler(isFormOpen, () => setIsFormOpen(false), 'dog-form');

  const openAddForm = () => {
    const defaultBreed = BREEDS_BY_SIZE['소형견'][0];
    setEditingId(null);
    setName('');
    setBirthDate(estimateBirthDateFromAge(2));
    setWeightInput('');
    setNeuteredChoice('unspecified');
    setSize('소형견');
    setBreedOption(defaultBreed);
    setCustomBreed('');
    setCoatLength(getDefaultCoatLengthForBreed(defaultBreed));
    setPhotoUrl(undefined);
    setAvatarMode('character');
    setCharacterConfig(getDefaultCharacterForBreed(defaultBreed, '소형견'));
    setCustomCharacterTouched(false);
    setFormError('');
    setConfirmDeleteInModal(false);
    setIsFormOpen(true);
  };

  // 첫 방문 등록 흐름: 홈에서 '우리 아이 등록하기'를 누르고 들어오면 등록 창을 바로 열어요
  useEffect(() => {
    if (!autoOpenAddForm) return;
    openAddForm();
    onAutoOpenAddFormHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAddForm]);

  const openEditForm = (dog: DogProfile) => {
    const sizeBreeds = BREEDS_BY_SIZE[dog.size];
    const isPresetBreed = sizeBreeds.includes(dog.breed);
    const validCoat = COAT_LENGTHS.some((c) => c.id === dog.coatLength)
      ? dog.coatLength!
      : getDefaultCoatLengthForBreed(dog.breed);

    setEditingId(dog.id);
    setName(dog.name);
    setBirthDate(dog.birthDate ?? estimateBirthDateFromAge(dog.ageYears ?? 3));
    setWeightInput(String(dog.weightKg));
    setNeuteredChoice(
      dog.isNeutered === true ? 'yes' : dog.isNeutered === false ? 'no' : 'unspecified',
    );
    setSize(dog.size);
    setBreedOption(isPresetBreed ? dog.breed : CUSTOM_BREED_OPTION);
    setCustomBreed(isPresetBreed ? '' : dog.breed);
    setCoatLength(validCoat);
    setPhotoUrl(dog.photoUrl);
    setAvatarMode(dog.avatarMode ?? 'character');
    setCharacterConfig({
      ...getDefaultCharacterForBreed(dog.breed, dog.size),
      ...(dog.character ?? {}),
    });
    setCustomCharacterTouched(true);
    setFormError('');
    setConfirmDeleteInModal(false);
    setIsFormOpen(true);
  };

  const applyBreedCharacterDefaults = (nextBreed: string, nextSize: DogSize) => {
    const preset = getDefaultCharacterForBreed(nextBreed, nextSize);
    setCharacterConfig((prev) => ({
      ...preset,
      accessory: prev.accessory,
    }));
  };

  const handleSizeChange = (nextSize: DogSize) => {
    setSize(nextSize);
    const nextBreeds = BREEDS_BY_SIZE[nextSize];
    if (!nextBreeds.includes(breedOption) && breedOption !== CUSTOM_BREED_OPTION) {
      const nextBreed = nextBreeds[0];
      setBreedOption(nextBreed);
      if (!editingId) {
        setCoatLength(getDefaultCoatLengthForBreed(nextBreed));
        if (!customCharacterTouched) {
          applyBreedCharacterDefaults(nextBreed, nextSize);
        }
      }
    } else if (!editingId && !customCharacterTouched) {
      const targetBreed =
        breedOption === CUSTOM_BREED_OPTION ? customBreed : breedOption;
      applyBreedCharacterDefaults(targetBreed, nextSize);
    }
  };

  const handleBreedOptionChange = (nextBreed: string) => {
    setBreedOption(nextBreed);
    if (!editingId && nextBreed !== CUSTOM_BREED_OPTION) {
      setCoatLength(getDefaultCoatLengthForBreed(nextBreed));
      if (!customCharacterTouched) {
        applyBreedCharacterDefaults(nextBreed, size);
      }
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormError('');
    try {
      const dataUrl = await compressImageFile(file);
      setPhotoUrl(dataUrl);
      setAvatarMode('photo');
    } catch {
      setFormError('사진을 불러오는 중 문제가 발생했어요. 다른 이미지를 선택해주세요.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const parsedBirth = parseLocalDateYMD(birthDate);
  const liveAgePreview = parsedBirth ? calculateDogAgeInfo(birthDate) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedWeight = parseFloat(weightInput.replace(',', '.'));
    const finalBreed =
      breedOption === CUSTOM_BREED_OPTION ? customBreed.trim() : breedOption;

    if (!trimmedName) {
      setFormError('반려견 이름을 입력해주세요.');
      return;
    }
    if (!birthDate || !parsedBirth) {
      setFormError('생년월일(YYYY-MM-DD)을 정확히 선택해주세요.');
      return;
    }
    const computedAge = calculateDogAgeInfo(birthDate);
    if (computedAge.isFutureDate) {
      setFormError('생년월일은 오늘 이후 날짜로 설정할 수 없어요.');
      return;
    }
    if (computedAge.years > 25) {
      setFormError('생년월일을 다시 확인해주세요 (최대 25세 이하).');
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 120) {
      setFormError('몸무게를 올바른 숫자(kg, 소수점 가능)로 입력해주세요.');
      return;
    }
    if (!finalBreed) {
      setFormError('견종을 선택하거나 직접 입력해주세요.');
      return;
    }

    const existingDog = editingId ? dogs.find((d) => d.id === editingId) : undefined;
    const isNeuteredValue =
      neuteredChoice === 'yes' ? true : neuteredChoice === 'no' ? false : undefined;

    const payload: Omit<DogProfile, 'id' | 'createdAt'> = {
      name: trimmedName,
      size,
      breed: finalBreed,
      coatLength,
      birthDate,
      ageYears: computedAge.exactAgeYears,
      weightKg: Math.round(parsedWeight * 10) / 10,
      isNeutered: isNeuteredValue,
      careRecords: existingDog?.careRecords ?? {},
      careCycleOverrides: existingDog?.careCycleOverrides ?? {},
      character: characterConfig,
      avatarMode,
      photoUrl,
    };

    if (editingId) {
      onUpdateDog(editingId, payload);
    } else {
      onAddDog(payload);
    }
    setSavedBanner(
      `"${trimmedName}" 정보(${computedAge.ageLabel} · ${computedAge.lifeStageLabel})가 안전하게 저장되었어요.`,
    );
    setIsFormOpen(false);
  };

  const handleCareCompleteClick = (dog: DogProfile, taskId: DogCareTaskId, taskTitle: string) => {
    onCompleteDogCare(dog.id, taskId, todayYmd);
    setSavedBanner(`${dog.name}의 "${taskTitle}" 케어를 오늘(${todayYmd}) 완료로 기록했어요!`);
  };

  const handleCareDateChange = (
    dog: DogProfile,
    taskId: DogCareTaskId,
    taskTitle: string,
    nextDate: string,
  ) => {
    const parsed = parseLocalDateYMD(nextDate);
    if (!parsed) return;
    if (nextDate > todayYmd) {
      setSavedBanner('미래 날짜는 완료일로 선택할 수 없어요. 오늘 이전 날짜를 선택해주세요.');
      return;
    }
    onCompleteDogCare(dog.id, taskId, nextDate);
    setSavedBanner(`${dog.name}의 "${taskTitle}" 마지막 케어 날짜를 ${nextDate}로 변경했어요.`);
  };

  const handleSaveCycleDays = (
    dog: DogProfile,
    taskId: DogCareTaskId,
    taskTitle: string,
    defaultDays: number,
  ) => {
    const parsed = parseInt(cycleDaysDraft, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 180) {
      setSavedBanner('권장 주기는 1일~180일 사이의 숫자로 입력해주세요.');
      return;
    }
    onUpdateDogCareCycle(dog.id, taskId, parsed === defaultDays ? null : parsed);
    setEditingCycleKey(null);
    setSavedBanner(`${dog.name}의 "${taskTitle}" 권장 주기를 ${parsed}일마다로 설정했어요.`);
  };

  const availableBreeds = BREEDS_BY_SIZE[size];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#2D2622]">내 강아지 프로필</h2>
          <p className="text-xs text-[#7A6F67] tabular-nums">
            {dogs.length}마리 저장됨 · 생년월일·체중·견종 맞춤 칼로리와 케어 D-Day가 자동 계산돼요
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>반려견 추가</span>
        </button>
      </div>

      {savedBanner && (
        <div
          role="status"
          className="bg-[#EEF7F0] border border-[#CBE5D1] text-[#285E37] rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <Check size={15} className="shrink-0" aria-hidden="true" />
            <span>{savedBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setSavedBanner(null)}
            aria-label="저장 알림 닫기"
            className="text-[#4F7E5B] hover:text-[#285E37] shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Add / Edit Dog Modal */}
      {isFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? `${name || '반려견'} 정보 및 캐릭터 편집` : '새 반려견 등록'}
          className="fixed inset-0 z-50 bg-[#FBF8F4] sm:bg-black/45 sm:backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
          onClick={() => setIsFormOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            noValidate
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-2xl bg-[#FBF8F4] sm:bg-white sm:rounded-3xl sm:border sm:border-[#EFE7DD] sm:shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#EFE7DD] px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="뒤로가기"
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-sm font-bold text-[#2D2622] hover:bg-[#FBF8F4] transition-colors inline-flex items-center gap-1 shrink-0"
              >
                <ChevronLeft size={20} className="text-[#E87A54]" aria-hidden="true" />
                <span>뒤로가기</span>
              </button>

              <h3 className="text-sm sm:text-base font-bold text-[#2D2622] truncate">
                {editingId ? `${name || '반려견'} 프로필 편집` : '새 반려견 등록'}
              </h3>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="편집 화면 닫기"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:bg-[#FBF8F4] shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-white">

          {/* Custom SVG Vector Dog Character Builder + Optional Gallery Photo */}
          <DogCharacterBuilder
            value={characterConfig}
            breed={breedOption === CUSTOM_BREED_OPTION ? customBreed : breedOption}
            size={size}
            dogName={name}
            avatarMode={avatarMode}
            photoUrl={photoUrl}
            uploadingPhoto={uploadingPhoto}
            onChange={(next) => {
              setCharacterConfig(next);
              setCustomCharacterTouched(true);
            }}
            onChangeAvatarMode={setAvatarMode}
            onSelectPhotoFile={handlePhotoUpload}
          />

          {/* Name, BirthDate (auto-calculates age & life stage) & Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="dog-name" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                이름
              </label>
              <input
                id="dog-name"
                type="text"
                placeholder="예: 몽이"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
              />
            </div>

            <div>
              <label htmlFor="dog-birth-date" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                생년월일 (자동 나이 계산)
              </label>
              <div className="relative">
                <input
                  id="dog-birth-date"
                  type="date"
                  max={todayYmd}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
                />
              </div>
              {liveAgePreview && !liveAgePreview.isFutureDate && (
                <p className="mt-1.5 text-[11px] font-semibold text-[#C85A32] flex items-center gap-1 tabular-nums">
                  <Calendar size={11} className="shrink-0" aria-hidden="true" />
                  <span>
                    {liveAgePreview.ageLabel} · {liveAgePreview.lifeStageLabel}
                  </span>
                </p>
              )}
              {liveAgePreview?.isFutureDate && (
                <p className="mt-1.5 text-[11px] font-medium text-[#C04224]">
                  오늘 이전 날짜를 선택해주세요.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="dog-weight" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                체중 (kg)
              </label>
              <input
                id="dog-weight"
                type="number"
                step="0.1"
                min="0.1"
                max="120"
                inputMode="decimal"
                placeholder="예: 4.2"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
              />
            </div>
          </div>

          {/* Optional Neutering Status (Used for Veterinary DER Formula) */}
          <div>
            <p className="text-xs font-medium text-[#6B6058] mb-2">
              중성화 여부 (선택 · 권장 칼로리 계산 반영)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                {id: 'unspecified' as const, label: '선택 안 함'},
                {id: 'yes' as const, label: '중성화 완료'},
                {id: 'no' as const, label: '중성화 전'},
              ].map((opt) => {
                const active = neuteredChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNeuteredChoice(opt.id)}
                    className={`min-h-[42px] py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                      active
                        ? 'bg-[#356F4B] text-white border-[#356F4B]'
                        : 'bg-[#FBF8F4] text-[#574D46] border-[#E5D9CB] hover:bg-[#EEF6F0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Category (소형견 / 중형견 / 대형견) */}
          <div>
            <p className="text-xs font-medium text-[#6B6058] mb-2">크기 대분류</p>
            <div className="grid grid-cols-3 gap-2">
              {DOG_SIZES.map((item) => {
                const active = size === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSizeChange(item)}
                    className={`min-h-[44px] py-2.5 px-3 rounded-xl text-sm font-semibold border transition-colors ${
                      active
                        ? 'bg-[#E87A54] text-white border-[#E87A54]'
                        : 'bg-[#FBF8F4] text-[#574D46] border-[#E5D9CB] hover:bg-[#FFF3EB]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Breed Dropdown Filtered by Size + Custom Input */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dog-breed-select" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                견종 ({size} 기준)
              </label>
              <select
                id="dog-breed-select"
                value={breedOption}
                onChange={(e) => handleBreedOptionChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
              >
                {availableBreeds.map((breed) => (
                  <option key={breed} value={breed}>
                    {breed}
                  </option>
                ))}
                <option value={CUSTOM_BREED_OPTION}>{CUSTOM_BREED_OPTION}</option>
              </select>
              {findBreedInfo(breedOption)?.weight && (
                <p className="mt-1.5 text-[11px] text-[#8E8279]">
                  성견 표준 체중 {findBreedInfo(breedOption)?.weight}
                </p>
              )}
            </div>

            {breedOption === CUSTOM_BREED_OPTION && (
              <div>
                <label htmlFor="dog-custom-breed" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                  견종 직접 입력
                </label>
                <input
                  id="dog-custom-breed"
                  type="text"
                  placeholder="예: 제주개, 베들링턴테리어"
                  value={customBreed}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCustomBreed(nextVal);
                    if (!editingId && !customCharacterTouched && nextVal.trim().length >= 2) {
                      applyBreedCharacterDefaults(nextVal, size);
                    }
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                />
              </div>
            )}
          </div>

          {/* Coat Type (단모종 / 장모종 / 이중모 / 곱슬모) */}
          <div>
            <p className="text-xs font-medium text-[#6B6058] mb-2">
              모질 / 털 타입 (체감온도 · 미용/목욕 주기 자동 반영)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {COAT_LENGTHS.map((item) => {
                const active = coatLength === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCoatLength(item.id)}
                    className={`min-h-[54px] py-2 px-2.5 rounded-xl border transition-colors flex flex-col items-center justify-center text-center ${
                      active
                        ? 'bg-[#E87A54] text-white border-[#E87A54]'
                        : 'bg-[#FBF8F4] text-[#574D46] border-[#E5D9CB] hover:bg-[#FFF3EB]'
                    }`}
                  >
                    <span className="text-sm font-semibold">{item.label}</span>
                    <span
                      className={`text-[10px] mt-0.5 leading-tight ${
                        active ? 'text-white/90' : 'text-[#8E8279]'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

              {formError && <p className="text-xs font-medium text-[#C04224]">{formError}</p>}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#F3ECE3]">
                {editingId ? (
                  <div className="flex items-center">
                    {!confirmDeleteInModal ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteInModal(true)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#9E9086] hover:text-[#C04224] hover:bg-[#FFF0EB] transition-colors inline-flex items-center gap-1"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        <span>프로필 삭제</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-[#FFF5F0] border border-[#F3C5B3] rounded-xl px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold text-[#B54120]">
                          정말 삭제할까요?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const deletedName = name.trim() || '반려견';
                            onDeleteDog(editingId);
                            setConfirmDeleteInModal(false);
                            setIsFormOpen(false);
                            setSavedBanner(`"${deletedName}" 프로필을 삭제했어요.`);
                          }}
                          className="min-h-[28px] px-2.5 py-1 rounded-lg bg-[#C04224] text-white text-[11px] font-bold hover:bg-[#A6351A]"
                        >
                          삭제
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteInModal(false)}
                          className="min-h-[28px] px-2 py-1 rounded-lg bg-white border border-[#E5D9CB] text-[11px] font-medium text-[#574D46]"
                        >
                          취소
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <span />
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm font-medium text-[#574D46] hover:bg-[#F3ECE3]"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    data-sound={editingId ? undefined : 'none'}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors"
                  >
                    {editingId ? '저장하기' : '등록하기'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Dog Profiles List with Individual Health Stats + Breed-Tailored Care D-Day Tracker */}
      {dogs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EFE7DD] p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF6EE] text-[#E87A54] flex items-center justify-center mx-auto">
            <Dog size={28} aria-hidden="true" />
          </div>
          <p className="text-base font-bold text-[#2D2622]">등록된 반려견이 없습니다</p>
          <p className="text-sm text-[#7A6F67]">
            생년월일과 체중을 등록해 우리 아이만의 권장 칼로리와 케어 D-Day 관리를 시작해보세요.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors inline-flex items-center gap-1.5"
          >
            <Plus size={16} />
            <span>첫 번째 반려견 등록</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
          {dogs.map((dog) => {
            const isSelected = selectedDogId === dog.id;
            const ageInfo = calculateDogAgeInfo(dog.birthDate, dog.ageYears ?? 3);
            const vetStats = calculateDogVetHealthStats(dog, logs, weather);
            const careSchedule = getDogCareSchedule(dog, todayYmd);

            return (
              <article
                key={dog.id}
                onClick={() => onSelectDog(dog.id)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectDog(dog.id);
                  }
                }}
                tabIndex={0}
                aria-label={`${dog.name} 프로필 카드 선택`}
                className={`rounded-3xl border p-4 sm:p-5 space-y-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-gradient-to-b from-[#FFFBF8] to-white border-[#E87A54] ring-2 ring-[#E87A54]/25 shadow-[0_12px_30px_-14px_rgba(232,122,84,0.28)]'
                    : 'bg-white border-[#EFE7DD] hover:border-[#E5B8A2] hover:shadow-md shadow-[0_10px_28px_-16px_rgba(45,38,34,0.14)]'
                }`}
              >
                {/* 1. Profile Header Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 text-left min-w-0 flex-1">
                    <DogAvatar
                      name={dog.name}
                      size={dog.size}
                      breed={dog.breed}
                      character={dog.character}
                      avatarMode={dog.avatarMode}
                      photoUrl={dog.photoUrl}
                      dimension="lg"
                      active={isSelected}
                    />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base sm:text-lg font-bold text-[#2D2622] truncate">
                          {dog.name}
                        </h3>
                        {isSelected && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#FFF3EB] border border-[#F4CBB5] text-[11px] font-bold text-[#C85A32] whitespace-nowrap">
                            <Check size={12} aria-hidden="true" />
                            선택됨
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${LIFE_STAGE_BADGE_STYLE[ageInfo.lifeStage]}`}
                        >
                          {ageInfo.lifeStageLabel}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#4A4039] tabular-nums">
                        {ageInfo.ageLabel}
                        {dog.birthDate ? ` (${dog.birthDate}생)` : ''} · {dog.weightKg.toFixed(1)}kg
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A6F67]">
                        <span>
                          {dog.size} · {dog.breed} · {dog.coatLength ?? '장모'}
                        </span>
                        {dog.isNeutered !== undefined && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#F7F3ED] border border-[#E8DFD4] text-[10.5px] font-semibold text-[#5A4E46]">
                            {dog.isNeutered ? '중성화 완료' : '중성화 전'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditForm(dog);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                      }}
                      title={`${dog.name} 정보 및 캐릭터 편집`}
                      aria-label={`${dog.name} 편집`}
                      className="min-h-[40px] min-w-[40px] px-2 flex items-center justify-center gap-1 rounded-xl text-[#7A6F67] hover:text-[#C85A32] hover:bg-[#FFF3EB] transition-colors"
                    >
                      <Pencil size={15} aria-hidden="true" />
                      <span className="text-[11px] font-semibold">편집</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDog(dog.id);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                      }}
                      aria-label={`${dog.name} 삭제`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#9E9086] hover:text-[#C04224] hover:bg-[#FFF0EB] transition-colors"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* 2. Per-Dog Veterinary Daily Calorie & Health Stats Widget (Clickable -> Detail Modal) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDog(dog.id);
                    setDetailDogId(dog.id);
                  }}
                  aria-label={`${dog.name} 일일 권장 칼로리 및 건강 통계 상세보기`}
                  className="w-full text-left rounded-2xl bg-gradient-to-br from-[#FFF8F2] via-[#FFFDFB] to-[#F3F9F5] border border-[#F0E2D4] hover:border-[#E87A54]/75 hover:shadow-sm p-3.5 space-y-3 cursor-pointer transition-all group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-white border border-[#F2DFCD] text-[#E87A54] flex items-center justify-center shrink-0">
                        <HeartPulse size={15} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#2D2622]">
                          일일 권장 칼로리 및 건강 통계
                        </h4>
                        <p className="text-[10.5px] font-medium text-[#8C624A] tabular-nums truncate">
                          기초대사(RER) {vetStats.rerKcal}kcal · {vetStats.derConditionLabel}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/90 border border-[#F0D9C5] text-[11px] font-bold text-[#C85A32] group-hover:bg-[#FFF3EB] transition-colors whitespace-nowrap shrink-0">
                      <span>상세보기</span>
                      <ChevronRight
                        size={13}
                        className="group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                      />
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white/90 rounded-xl border border-[#EFE5DA] px-2.5 py-2">
                      <p className="text-[10.5px] font-medium text-[#7A6F67] flex items-center gap-1">
                        <Flame size={11} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                        <span className="truncate">일일 권장 (DER)</span>
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[#2D2622] tabular-nums mt-0.5">
                        {vetStats.derKcal} kcal
                      </p>
                      <p className="text-[10px] text-[#8E8279] tabular-nums truncate">
                        RER×{vetStats.derFactor}
                      </p>
                    </div>

                    <div className="bg-white/90 rounded-xl border border-[#EFE5DA] px-2.5 py-2">
                      <p className="text-[10.5px] font-medium text-[#7A6F67] flex items-center gap-1">
                        <Footprints size={11} className="text-[#356F4B] shrink-0" aria-hidden="true" />
                        <span className="truncate">권장 산책</span>
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[#2D2622] tabular-nums mt-0.5">
                        {vetStats.recommendedWalkMinutes}분/일
                      </p>
                      <p className="text-[10px] text-[#8E8279] tabular-nums truncate">
                        오늘 {vetStats.todayWalkMinutes}분 ({vetStats.todayBurnedCalories}kcal)
                      </p>
                    </div>

                    <div className="bg-white/90 rounded-xl border border-[#EFE5DA] px-2.5 py-2">
                      <p className="text-[10.5px] font-medium text-[#7A6F67] flex items-center gap-1">
                        <Droplets size={11} className="text-[#3B76A8] shrink-0" aria-hidden="true" />
                        <span className="truncate">적정 음수량</span>
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[#2D2622] tabular-nums mt-0.5">
                        {vetStats.dailyWaterMl} ml
                      </p>
                      <p className="text-[10px] text-[#8E8279] truncate">하루 권장 급수</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#7A6F67] pt-0.5 tabular-nums">
                    <span>사료 스푼·종이컵 환산 및 맞춤 영양 가이드를 확인해 보세요</span>
                    <span className="font-semibold text-[#A45B37] whitespace-nowrap">
                      7일 {vetStats.weeklyWalkCount}회 · {vetStats.weeklyDistanceKm.toFixed(1)}km
                    </span>
                  </div>
                </button>

                {/* 3. Breed & Coat-Tailored Hygiene / Grooming / Bath D-Day Care Tracker */}
                <section
                  aria-label={`${dog.name} 케어 주기 및 D-Day 관리`}
                  className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 space-y-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-[#2D2622] flex items-center gap-1.5">
                        <span aria-hidden="true">🧼</span>
                        <span>케어 주기 & D-Day 관리</span>
                      </h4>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#E7DDD1] text-[10.5px] font-semibold text-[#574D46]">
                        <Sparkles size={10} className="text-[#E87A54]" aria-hidden="true" />
                        <span>{careSchedule.careProfileLabel}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[#7A6F67] leading-snug">
                      케어한 날을 기록하면 견종별 권장 주기에 맞춰 다음 예정일(D-Day)을 자동으로 계산해 드려요! (D-7 · D-3 · D-1 · D-day 푸쉬 및 홈 팝업 알림)
                    </p>
                  </div>

                  <div className="space-y-2">
                    {careSchedule.items.map((item) => {
                      const badgeStyle =
                        item.status === 'overdue'
                          ? 'bg-[#FFF0EB] text-[#B54120] border-[#F3BFA9]'
                          : item.status === 'due_today'
                            ? 'bg-[#FFF3EB] text-[#C85A32] border-[#F0BEA2]'
                            : item.status === 'upcoming'
                              ? 'bg-[#EEF6F0] text-[#225536] border-[#C1E2C9]'
                              : 'bg-[#F3EFE9] text-[#6B6058] border-[#E2D8CC]';

                      const cycleEditorKey = `${dog.id}:${item.id}`;
                      const isEditingCycle = editingCycleKey === cycleEditorKey;

                      return (
                        <div
                          key={item.id}
                          className="bg-white rounded-xl border border-[#EDE4DA] px-3 py-2.5 space-y-2"
                        >
                          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#2D2622]">
                                  {item.title}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isEditingCycle) {
                                      setEditingCycleKey(null);
                                    } else {
                                      setEditingCycleKey(cycleEditorKey);
                                      setCycleDaysDraft(String(item.cycleDays));
                                    }
                                  }}
                                  title="클릭하여 권장 주기(일수) 직접 변경"
                                  aria-label={`${item.title} 권장 주기 ${item.cycleDays}일마다 변경`}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap transition-colors ${
                                    isEditingCycle
                                      ? 'bg-[#FFF3EB] border-[#E87A54] text-[#C85A32]'
                                      : 'bg-[#F7F3ED] border-[#E5D9CB] text-[#574D46] hover:bg-[#FFF3EB] hover:border-[#E8B29A]'
                                  }`}
                                >
                                  <span>{item.cycleLabel}</span>
                                  <Pencil size={9} aria-hidden="true" />
                                </button>
                              </div>
                              <p className="text-[11px] text-[#7A6F67] leading-snug">
                                {item.subtitle}
                              </p>

                              {/* Editable Last Care Date + Next Due Date */}
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                                <label
                                  onClick={(e) => e.stopPropagation()}
                                  title="클릭하여 마지막 케어 날짜(과거 날짜 포함) 직접 선택"
                                  className="relative inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF8F4] border border-[#E5D9CB] hover:border-[#E87A54] text-[10.5px] font-semibold text-[#4A4039] cursor-pointer transition-colors tabular-nums"
                                >
                                  <Calendar
                                    size={10}
                                    className="text-[#E87A54] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {item.lastCompletedDate
                                      ? `마지막: ${item.lastCompletedDate}`
                                      : '마지막 케어일 선택'}
                                  </span>
                                  <Pencil
                                    size={9}
                                    className="text-[#9E9086] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <input
                                    type="date"
                                    max={todayYmd}
                                    value={item.lastCompletedDate ?? ''}
                                    aria-label={`${dog.name} ${item.title} 마지막 케어 날짜`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const input = e.currentTarget as HTMLInputElement & {
                                        showPicker?: () => void;
                                      };
                                      try {
                                        input.showPicker?.();
                                      } catch {
                                        // Ignore on browsers where showPicker is unsupported
                                      }
                                    }}
                                    onChange={(e) => {
                                      e.stopPropagation();
                                      if (e.target.value) {
                                        handleCareDateChange(
                                          dog,
                                          item.id,
                                          item.title,
                                          e.target.value,
                                        );
                                      }
                                    }}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                  />
                                </label>
                                {item.nextDueDate && (
                                  <span className="text-[10.5px] text-[#8E8279] tabular-nums">
                                    다음 예정 {item.nextDueDate}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 ml-auto">
                              <span
                                className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap tabular-nums ${badgeStyle}`}
                              >
                                {item.badgeText}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCareCompleteClick(dog, item.id, item.title);
                                }}
                                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#2D2622] text-white text-[11px] font-semibold hover:bg-[#433933] transition-colors whitespace-nowrap"
                              >
                                오늘 완료!
                              </button>
                            </div>
                          </div>

                          {/* Inline Cycle Days Customizer */}
                          {isEditingCycle && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="rounded-lg bg-[#FFF9F4] border border-[#F0D9C5] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-1.5 text-[11px] text-[#4A4039]">
                                <span className="font-semibold">권장 주기:</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={180}
                                  inputMode="numeric"
                                  value={cycleDaysDraft}
                                  onChange={(e) => setCycleDaysDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveCycleDays(
                                        dog,
                                        item.id,
                                        item.title,
                                        item.defaultCycleDays,
                                      );
                                    } else if (e.key === 'Escape') {
                                      setEditingCycleKey(null);
                                    }
                                  }}
                                  aria-label={`${item.title} 권장 주기 일수 입력`}
                                  className="w-16 min-h-[30px] px-2 py-1 rounded-md bg-white border border-[#E5D9CB] text-xs font-bold text-[#2D2622] text-center tabular-nums focus:outline-none focus:border-[#E87A54]"
                                />
                                <span className="font-semibold">일마다</span>
                              </div>
                              <div className="flex items-center gap-1.5 ml-auto">
                                {item.isCustomCycle && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateDogCareCycle(dog.id, item.id, null);
                                      setEditingCycleKey(null);
                                      setSavedBanner(
                                        `${dog.name}의 "${item.title}" 주기를 기본값(${item.defaultCycleDays}일마다)으로 되돌렸어요.`,
                                      );
                                    }}
                                    className="min-h-[28px] px-2 py-1 rounded-md bg-white border border-[#E5D9CB] text-[10.5px] font-semibold text-[#6B6058] hover:bg-[#FBF8F4]"
                                  >
                                    기본({item.defaultCycleDays}일)
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditingCycleKey(null)}
                                  className="min-h-[28px] px-2 py-1 rounded-md bg-white border border-[#E5D9CB] text-[10.5px] font-medium text-[#6B6058]"
                                >
                                  취소
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSaveCycleDays(
                                      dog,
                                      item.id,
                                      item.title,
                                      item.defaultCycleDays,
                                    )
                                  }
                                  className="min-h-[28px] px-2.5 py-1 rounded-md bg-[#E87A54] text-white text-[10.5px] font-bold hover:bg-[#D96943]"
                                >
                                  적용
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </article>
            );
          })}
        </div>
      )}

      <AppInfoSection />

      {/* Dog Daily Health, Feeding Spoon/Cup & Affiliate Recommendation Detail Modal */}
      <DogHealthDetailModal
        dog={detailDog}
        logs={logs}
        weather={weather}
        onClose={() => setDetailDogId(null)}
        onOpenStoreCategory={onOpenStoreCategory}
      />
    </div>
  );
}
