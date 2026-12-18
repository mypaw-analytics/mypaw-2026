import {Check} from 'lucide-react';
import {FormEvent, useMemo, useState} from 'react';
import {
  BREED_INFO,
  CUSTOM_BREED_OPTION,
  DOG_SIZES,
  findBreedInfo,
  getDefaultCoatLengthForBreed,
} from '../data/breeds';
import {DogProfile, DogSize} from '../types';
import {getDefaultCharacterForBreed} from '../utils/dogCharacter';

/**
 * 첫 방문 반려견 등록 화면
 * - 반려견이 한 마리도 없으면 앱 대신 이 화면이 먼저 보여요.
 * - 필수: 이름, 견종, 나이대 (한 번 탭). 선택: 몸무게, 정확한 생일.
 * - 털 유형·체구·캐릭터는 견종으로 자동 설정하고, 나중에 반려견 탭에서 고칠 수 있어요.
 */

type AgeChoice = 'puppy6' | 'puppy12' | 'adult' | 'senior';

const AGE_CHOICES: {id: AgeChoice; label: string; months: number}[] = [
  {id: 'puppy6', label: '6개월 미만', months: 3},
  {id: 'puppy12', label: '6개월~1살', months: 9},
  {id: 'adult', label: '1~6살', months: 36},
  {id: 'senior', label: '7살 이상', months: 108},
];

const DEFAULT_WEIGHT_BY_SIZE: Record<DogSize, number> = {
  소형견: 4,
  중형견: 15,
  대형견: 30,
};

function toYMD(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function approxBirthDate(monthsAgo: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return toYMD(d);
}

export function DogOnboarding({
  onComplete,
}: {
  onComplete: (dog: Omit<DogProfile, 'id' | 'createdAt'>) => void;
}) {
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('');
  const [customBreed, setCustomBreed] = useState('');
  const [customSize, setCustomSize] = useState<DogSize>('소형견');
  const [age, setAge] = useState<AgeChoice | null>(null);
  const [showExactBirth, setShowExactBirth] = useState(false);
  const [birthDate, setBirthDate] = useState('');
  const [weight, setWeight] = useState('');
  const [error, setError] = useState('');

  const isCustom = breed === CUSTOM_BREED_OPTION;
  const breedInfo = isCustom ? undefined : findBreedInfo(breed);
  const size: DogSize = breedInfo?.size ?? customSize;
  const today = toYMD(new Date());

  const grouped = useMemo(
    () => DOG_SIZES.map((s) => ({size: s, breeds: BREED_INFO.filter((b) => b.size === s)})),
    [],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const finalBreed = isCustom ? customBreed.trim() : breed;
    if (!trimmedName) return setError('아이 이름을 알려주세요.');
    if (!finalBreed) return setError('견종을 골라주세요. 모르면 믹스견을 선택하면 돼요.');
    const exactBirth = showExactBirth && birthDate ? birthDate : '';
    if (exactBirth && exactBirth > today) return setError('생일은 오늘 이후로 정할 수 없어요.');
    if (!exactBirth && !age) return setError('나이대를 하나 골라주세요.');

    let weightKg = DEFAULT_WEIGHT_BY_SIZE[size];
    if (weight.trim()) {
      const parsed = parseFloat(weight.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 120) {
        return setError('몸무게는 숫자(kg)로 입력해주세요. 모르면 비워둬도 돼요.');
      }
      weightKg = Math.round(parsed * 10) / 10;
    }

    const months = AGE_CHOICES.find((a) => a.id === age)?.months ?? 36;
    const finalBirth = exactBirth || approxBirthDate(months);

    setError('');
    onComplete({
      name: trimmedName,
      size,
      breed: finalBreed,
      coatLength: breedInfo?.coat ?? getDefaultCoatLengthForBreed(finalBreed),
      birthDate: finalBirth,
      weightKg,
      careRecords: {},
      careCycleOverrides: {},
      character: getDefaultCharacterForBreed(finalBreed, size),
      avatarMode: 'character',
    });
  };

  const chip = (active: boolean) =>
    `min-h-[44px] px-3 rounded-xl border text-sm font-semibold transition-colors ${
      active
        ? 'bg-[#E87A54] border-[#E87A54] text-white'
        : 'bg-white border-[#E5D9CB] text-[#4A4039] hover:border-[#E87A54]'
    }`;
  const inputCls =
    'w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-white border border-[#E5D9CB] text-base text-[#2D2622] focus:outline-none focus:border-[#E87A54]';

  return (
    <div
      className="fixed inset-0 z-[90] bg-gradient-to-b from-[#FFF3EA] to-[#FDF8F2] overflow-y-auto"
      style={{paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)'}}
    >
      <form onSubmit={handleSubmit} className="max-w-md mx-auto px-5 py-8 space-y-7" noValidate>
        <div className="space-y-2">
          <img
            src="/assets/aistudio/logo-horizontal-1200w_86df970e.png"
            alt="마이포우"
            className="h-10 w-auto"
          />
          <h1 className="text-2xl font-extrabold text-[#2D2622] leading-snug pt-3">
            우리 아이를 등록해보세요🐾
          </h1>
          <p className="text-sm text-[#6B6058] leading-relaxed">
            체구와 털, 나이에 맞춰 오늘 산책 옷을 알려드릴게요.
            <br />
            가입 없이 30초면 끝나요.
          </p>
        </div>

        {/* 이름 */}
        <div className="space-y-2">
          <label htmlFor="ob-name" className="block text-sm font-bold text-[#2D2622]">
            이름
          </label>
          <input
            id="ob-name"
            type="text"
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 몽이"
            className={inputCls}
            autoComplete="off"
          />
        </div>

        {/* 견종 */}
        <div className="space-y-2">
          <label htmlFor="ob-breed" className="block text-sm font-bold text-[#2D2622]">
            견종
          </label>
          <select
            id="ob-breed"
            value={breed}
            onChange={(e) => setBreed(e.target.value)}
            className={inputCls}
          >
            <option value="">견종 선택</option>
            {grouped.map((g) => (
              <optgroup key={g.size} label={g.size}>
                {g.breeds.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={CUSTOM_BREED_OPTION}>목록에 없어요 (직접 입력)</option>
          </select>
          {breedInfo && (
            <p className="text-xs text-[#8E8279]">
              {breedInfo.size}
              {breedInfo.weight ? ` · 성견 표준 체중 ${breedInfo.weight}` : ''}
            </p>
          )}
          {isCustom && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={customBreed}
                onChange={(e) => setCustomBreed(e.target.value)}
                placeholder="견종 이름"
                className={inputCls}
                aria-label="견종 직접 입력"
              />
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="체구">
                {DOG_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setCustomSize(s)}
                    className={chip(customSize === s)}
                    aria-pressed={customSize === s}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 나이 */}
        <div className="space-y-2">
          <p className="text-sm font-bold text-[#2D2622]">나이</p>
          {!showExactBirth ? (
            <>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="나이대">
                {AGE_CHOICES.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAge(a.id)}
                    className={chip(age === a.id)}
                    aria-pressed={age === a.id}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowExactBirth(true)}
                className="text-xs font-semibold text-[#C85A32] underline underline-offset-2"
              >
                정확한 생일을 알아요
              </button>
            </>
          ) : (
            <>
              <input
                type="date"
                value={birthDate}
                max={today}
                onChange={(e) => setBirthDate(e.target.value)}
                className={inputCls}
                aria-label="생일"
              />
              <button
                type="button"
                onClick={() => {
                  setShowExactBirth(false);
                  setBirthDate('');
                }}
                className="text-xs font-semibold text-[#C85A32] underline underline-offset-2"
              >
                나이대로 고를게요
              </button>
            </>
          )}
        </div>

        {/* 몸무게 (선택) */}
        <div className="space-y-2">
          <label htmlFor="ob-weight" className="block text-sm font-bold text-[#2D2622]">
            몸무게 <span className="font-medium text-[#9A8E85]">(선택)</span>
          </label>
          <div className="relative">
            <input
              id="ob-weight"
              type="text"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="모르면 비워둬도 돼요"
              className={`${inputCls} pr-12`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#8E8279]">kg</span>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-[#B0413A]">
            {error}
          </p>
        )}

        <div className="space-y-2.5 pb-4">
          <button
            type="submit"
            data-haptic="15"
            className="w-full min-h-[52px] rounded-2xl bg-[#E87A54] hover:bg-[#D96943] text-white text-base font-bold inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm"
          >
            <Check size={18} aria-hidden="true" />
            <span>시작하기</span>
          </button>
          <p className="text-xs text-center text-[#9A8E85]">
            사진, 털 유형, 중성화 여부는 나중에 반려견 탭에서 더 채울 수 있어요.
          </p>
        </div>
      </form>
    </div>
  );
}
