import {Check, Dog, ImagePlus, Pencil, Plus, Trash2, X} from 'lucide-react';
import {ChangeEvent, FormEvent, useRef, useState} from 'react';
import {
  BREEDS_BY_SIZE,
  COAT_LENGTHS,
  CUSTOM_BREED_OPTION,
  DOG_SIZES,
  PRESET_DOG_PORTRAITS,
  getDefaultCoatLengthForBreed,
} from '../data/breeds';
import {CoatLength, DogProfile, DogSize} from '../types';
import {useBackHandler} from '../utils/backHistory';
import {compressImageFile} from '../utils/storage';
import {DogAvatar} from './DogAvatar';

interface DogsTabProps {
  dogs: DogProfile[];
  selectedDogId: string | null;
  onSelectDog: (id: string) => void;
  onAddDog: (dog: Omit<DogProfile, 'id' | 'createdAt'>) => void;
  onUpdateDog: (id: string, updates: Omit<DogProfile, 'id' | 'createdAt'>) => void;
  onDeleteDog: (id: string) => void;
}

export function DogsTab({
  dogs,
  selectedDogId,
  onSelectDog,
  onAddDog,
  onUpdateDog,
  onDeleteDog,
}: DogsTabProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [ageInput, setAgeInput] = useState('3');
  const [weightInput, setWeightInput] = useState('');
  const [size, setSize] = useState<DogSize>('소형견');
  const [breedOption, setBreedOption] = useState<string>(BREEDS_BY_SIZE['소형견'][0]);
  const [customBreed, setCustomBreed] = useState('');
  const [coatLength, setCoatLength] = useState<CoatLength>(
    getDefaultCoatLengthForBreed(BREEDS_BY_SIZE['소형견'][0]),
  );
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useBackHandler(isFormOpen, () => setIsFormOpen(false), 'dog-form');

  const openAddForm = () => {
    const defaultBreed = BREEDS_BY_SIZE['소형견'][0];
    setEditingId(null);
    setName('');
    setAgeInput('3');
    setWeightInput('');
    setSize('소형견');
    setBreedOption(defaultBreed);
    setCustomBreed('');
    setCoatLength(getDefaultCoatLengthForBreed(defaultBreed));
    setPhotoUrl(undefined);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (dog: DogProfile) => {
    const sizeBreeds = BREEDS_BY_SIZE[dog.size];
    const isPresetBreed = sizeBreeds.includes(dog.breed);

    setEditingId(dog.id);
    setName(dog.name);
    setAgeInput(String(dog.ageYears ?? 3));
    setWeightInput(String(dog.weightKg));
    setSize(dog.size);
    setBreedOption(isPresetBreed ? dog.breed : CUSTOM_BREED_OPTION);
    setCustomBreed(isPresetBreed ? '' : dog.breed);
    setCoatLength(dog.coatLength ?? getDefaultCoatLengthForBreed(dog.breed));
    setPhotoUrl(dog.photoUrl);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSizeChange = (nextSize: DogSize) => {
    setSize(nextSize);
    const nextBreeds = BREEDS_BY_SIZE[nextSize];
    if (!nextBreeds.includes(breedOption) && breedOption !== CUSTOM_BREED_OPTION) {
      const nextBreed = nextBreeds[0];
      setBreedOption(nextBreed);
      if (!editingId) {
        setCoatLength(getDefaultCoatLengthForBreed(nextBreed));
      }
    }
  };

  const handleBreedOptionChange = (nextBreed: string) => {
    setBreedOption(nextBreed);
    if (!editingId && nextBreed !== CUSTOM_BREED_OPTION) {
      setCoatLength(getDefaultCoatLengthForBreed(nextBreed));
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
    } catch {
      setFormError('사진을 불러오는 중 문제가 발생했어요. 다른 이미지를 선택해주세요.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedAge = parseFloat(ageInput.replace(',', '.'));
    const parsedWeight = parseFloat(weightInput.replace(',', '.'));
    const finalBreed =
      breedOption === CUSTOM_BREED_OPTION ? customBreed.trim() : breedOption;

    if (!trimmedName) {
      setFormError('반려견 이름을 입력해주세요.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 0.1 || parsedAge > 25) {
      setFormError('나이를 올바른 숫자(0.1~25살)로 입력해주세요.');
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

    const payload: Omit<DogProfile, 'id' | 'createdAt'> = {
      name: trimmedName,
      size,
      breed: finalBreed,
      coatLength,
      ageYears: Math.round(parsedAge * 10) / 10,
      weightKg: Math.round(parsedWeight * 10) / 10,
      photoUrl,
    };

    if (editingId) {
      onUpdateDog(editingId, payload);
    } else {
      onAddDog(payload);
    }
    setSavedBanner(`"${trimmedName}" 정보(견종·털 길이 포함)가 이 기기에 안전하게 저장되었어요.`);
    setIsFormOpen(false);
  };

  const availableBreeds = BREEDS_BY_SIZE[size];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#2D2622]">내 강아지 프로필</h2>
          <p className="text-xs text-[#7A6F67] tabular-nums">
            {dogs.length}마리 저장됨 · 이름, 견종, 털 길이 정보가 기기에 자동 저장돼요
          </p>
        </div>
        <button
          type="button"
          onClick={isFormOpen ? () => setIsFormOpen(false) : openAddForm}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {isFormOpen ? <X size={16} /> : <Plus size={16} />}
          <span>{isFormOpen ? '닫기' : '반려견 추가'}</span>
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

      {/* Add / Edit Dog Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-3xl border border-[#EFE7DD] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#2D2622]">
              {editingId ? '반려견 정보 수정' : '새 반려견 등록'}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              aria-label="폼 닫기"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:bg-[#FBF8F4]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Photo Picker: Gallery Image OR Default Dog Icon */}
          <div className="bg-[#FBF8F4] rounded-2xl border border-[#EFE7DD] p-4 space-y-3">
            <p className="text-xs font-medium text-[#6B6058]">프로필 사진</p>
            <div className="flex flex-wrap items-center gap-4">
              <DogAvatar
                name={name || '반려견'}
                size={size}
                photoUrl={photoUrl}
                dimension="xl"
              />
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E5D9CB] text-xs font-semibold text-[#2D2622] hover:bg-[#FFF3EB] transition-colors flex items-center gap-1.5"
                  >
                    <ImagePlus size={15} className="text-[#E87A54]" aria-hidden="true" />
                    <span>{uploadingPhoto ? '불러오는 중...' : '갤러리 사진 선택'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoUrl(undefined)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      !photoUrl
                        ? 'bg-[#2D2622] text-white border-[#2D2622]'
                        : 'bg-white border-[#E5D9CB] text-[#574D46] hover:bg-[#F4ECE3]'
                    }`}
                  >
                    <Dog size={15} aria-hidden="true" />
                    <span>기본 강아지 아이콘</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#8E8279]">추천 일러스트:</span>
                  {PRESET_DOG_PORTRAITS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setPhotoUrl(preset.url)}
                      title={preset.label}
                      className={`w-8 h-8 rounded-lg overflow-hidden border transition-transform hover:scale-105 ${
                        photoUrl === preset.url ? 'ring-2 ring-[#E87A54] border-white' : 'border-[#E5D9CB]'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Name, Age & Weight */}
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
              <label htmlFor="dog-age" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                나이 (살)
              </label>
              <input
                id="dog-age"
                type="number"
                step="0.1"
                min="0.1"
                max="25"
                inputMode="decimal"
                placeholder="예: 5"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
              />
            </div>

            <div>
              <label htmlFor="dog-weight" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                몸무게 (kg)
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
            </div>

            {breedOption === CUSTOM_BREED_OPTION && (
              <div>
                <label htmlFor="dog-custom-breed" className="block text-xs font-medium text-[#6B6058] mb-1.5">
                  견종 직접 입력
                </label>
                <input
                  id="dog-custom-breed"
                  type="text"
                  placeholder="예: 믹스견, 비숑 프리제"
                  value={customBreed}
                  onChange={(e) => setCustomBreed(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                />
              </div>
            )}
          </div>

          {/* Coat Length (단모 / 중모 / 장모) */}
          <div>
            <p className="text-xs font-medium text-[#6B6058] mb-2">털 길이 (체감온도 · 복장 추천 반영)</p>
            <div className="grid grid-cols-3 gap-2">
              {COAT_LENGTHS.map((item) => {
                const active = coatLength === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCoatLength(item.id)}
                    className={`min-h-[52px] py-2 px-2.5 rounded-xl border transition-colors flex flex-col items-center justify-center text-center ${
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBF8F4] text-sm font-medium text-[#574D46]"
            >
              취소
            </button>
            <button
              type="submit"
              data-sound={editingId ? undefined : 'none'}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] text-white text-sm font-semibold hover:bg-[#D96943] transition-colors"
            >
              {editingId ? '수정 저장' : '등록하기'}
            </button>
          </div>
        </form>
      )}

      {/* Dog Profiles List */}
      {dogs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EFE7DD] p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF6EE] text-[#E87A54] flex items-center justify-center mx-auto">
            <Dog size={28} aria-hidden="true" />
          </div>
          <p className="text-base font-bold text-[#2D2622]">등록된 반려견이 없습니다</p>
          <p className="text-sm text-[#7A6F67]">
            우리 아이의 크기, 견종, 몸무게를 등록해 맞춤 산책 가이드를 받아보세요.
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dogs.map((dog) => {
            const isSelected = selectedDogId === dog.id;
            return (
              <article
                key={dog.id}
                className={`bg-white rounded-3xl border p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors ${
                  isSelected ? 'border-[#E87A54]' : 'border-[#EFE7DD]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDog(dog.id)}
                  className="flex items-center gap-4 text-left min-w-0 flex-1"
                >
                  <DogAvatar
                    name={dog.name}
                    size={dog.size}
                    photoUrl={dog.photoUrl}
                    dimension="lg"
                    active={isSelected}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#2D2622] truncate">{dog.name}</h3>
                      {isSelected && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#C85A32] whitespace-nowrap">
                          <Check size={13} aria-hidden="true" />
                          선택됨
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#7A6F67] tabular-nums">
                      {dog.size} · {dog.breed} · {dog.coatLength ?? '중모'} · {dog.ageYears ?? 3}살 · {dog.weightKg.toFixed(1)}kg
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(dog)}
                    aria-label={`${dog.name} 수정`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:text-[#2D2622] hover:bg-[#FBF8F4] transition-colors"
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDog(dog.id)}
                    aria-label={`${dog.name} 삭제`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9E9086] hover:text-[#C04224] hover:bg-[#FFF0EB] transition-colors"
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
