import {
  ArrowUpDown,
  BellRing,
  Check,
  Clock,
  MapPin,
  MessageCircleHeart,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useMemo, useState} from 'react';
import {
  DogProfile,
  DogSize,
  IncomingWalkGreeting,
  WalkBuddyPlan,
  WalkGreeting,
} from '../types';
import {playPopSound, playRewardFanfare} from '../utils/soundEffects';
import {useBackHandler} from '../utils/backHistory';
import {
  SAFE_PRESET_GREETINGS,
  TEMPERAMENT_TAGS,
  buildNeighborWalkPlans,
  generateAnonymousAlias,
  getCurrentRoundedHHMM,
  getDogSizeDiff,
  getMinutesDiff,
  parseDistanceMeters,
  prefersSimilarSizeMatch,
  timeToMinutes,
} from '../utils/walkBuddies';
import {DogAvatar} from './DogAvatar';
import SampleBadge from './SampleBadge';

export interface FocusGreetingSignal {
  id?: string;
  nonce: number;
}

interface WalkFriendsSectionProps {
  dogs: DogProfile[];
  dongName?: string;
  myPlans: WalkBuddyPlan[];
  sentGreetings: WalkGreeting[];
  incomingGreetings: IncomingWalkGreeting[];
  onAddPlan: (plan: Omit<WalkBuddyPlan, 'id' | 'isMine' | 'createdAt'>) => void;
  onDeletePlan: (id: string) => void;
  onSendGreeting: (planId: string, message: string) => void;
  onCancelGreeting: (planId: string) => void;
  onSimulateIncomingGreeting: (plan?: WalkBuddyPlan) => void;
  onGoToGreetingsTab?: () => void;
}

type MatchFilter = 'all' | 'similar' | 'today' | 'tomorrow';
type SizeFilter = '전체' | DogSize;
type SortMode = 'similar-size' | 'similar-time' | 'distance';

const QUICK_TIMES = [
  {label: '오전 08:30', value: '08:30'},
  {label: '오후 13:00', value: '13:00'},
  {label: '저녁 18:30', value: '18:30'},
  {label: '밤 20:30', value: '20:30'},
];

const SIZE_FILTER_OPTIONS: {
  id: SizeFilter;
  shortLabel: string;
  title: string;
  desc: string;
}[] = [
  {
    id: '전체',
    shortLabel: '전체',
    title: '전체 크기 보기',
    desc: '소형 · 중형 · 대형 모든 강아지 친구를 보여드려요',
  },
  {
    id: '소형견',
    shortLabel: '소형',
    title: '소형 (10kg 이하)',
    desc: '말티즈, 푸들, 포메라니안 등 소형견 친구만 골라봐요',
  },
  {
    id: '중형견',
    shortLabel: '중형',
    title: '중형 (10~25kg)',
    desc: '웰시코기, 시바견, 비글 등 중형견 친구만 골라봐요',
  },
  {
    id: '대형견',
    shortLabel: '대형',
    title: '대형 (25kg 이상)',
    desc: '리트리버, 사모예드 등 대형견 친구만 골라봐요',
  },
];

export function WalkFriendsSection({
  dogs,
  dongName,
  myPlans,
  sentGreetings,
  incomingGreetings,
  onAddPlan,
  onDeletePlan,
  onSendGreeting,
  onCancelGreeting,
  onSimulateIncomingGreeting,
  onGoToGreetingsTab,
}: WalkFriendsSectionProps) {
  const areaLabel = dongName?.trim() || '우리 동네';

  // Form state
  const [showForm, setShowForm] = useState<boolean>(myPlans.length === 0);
  const [selectedDogId, setSelectedDogId] = useState<string>(dogs[0]?.id ?? '');
  const [anonymousAlias, setAnonymousAlias] = useState<string>(() =>
    generateAnonymousAlias(),
  );
  const [dateType, setDateType] = useState<'today' | 'tomorrow'>('today');
  const [plannedTime, setPlannedTime] = useState<string>(() =>
    getCurrentRoundedHHMM(30),
  );
  const [spotArea, setSpotArea] = useState<string>(`${areaLabel} 공원 산책로`);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    '비슷한 체급 선호',
    '친구 좋아해요',
    '리드줄 매너 산책',
  ]);
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Fallback dog inputs if user hasn't registered a dog yet
  const [fallbackDogName, setFallbackDogName] = useState<string>('우리 강아지');
  const [fallbackDogBreed, setFallbackDogBreed] = useState<string>('믹스견');
  const [fallbackDogSize, setFallbackDogSize] = useState<DogSize>('소형견');

  // Filter, sort & greeting UI state
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('전체');
  const [sortMode, setSortMode] = useState<SortMode>('similar-size');
  const [preferredDogSize, setPreferredDogSize] = useState<DogSize>(
    () => myPlans[0]?.dogSize ?? dogs[0]?.size ?? '소형견',
  );
  const [activeGreetingPlanId, setActiveGreetingPlanId] = useState<string | null>(null);
  const [showSizeFilterModal, setShowSizeFilterModal] = useState<boolean>(false);

  useBackHandler(
    Boolean(activeGreetingPlanId),
    () => setActiveGreetingPlanId(null),
    'friends-greeting-picker',
  );
  useBackHandler(
    showSizeFilterModal,
    () => setShowSizeFilterModal(false),
    'friends-size-filter',
  );

  const unreadIncomingCount = incomingGreetings.filter(
    (g) => !g.read && !g.accepted,
  ).length;

  const neighborPlans = useMemo(() => buildNeighborWalkPlans(dongName), [dongName]);

  // Reference time for similarity matching: latest user walk plan or rounded current time
  const referencePlan = myPlans[0] ?? null;
  const referenceDateType: 'today' | 'tomorrow' = referencePlan?.dateType ?? 'today';
  const referenceTime: string = referencePlan?.plannedTime ?? getCurrentRoundedHHMM(30);

  const sizeCounts = useMemo(
    () => ({
      전체: neighborPlans.length,
      소형견: neighborPlans.filter((p) => p.dogSize === '소형견').length,
      중형견: neighborPlans.filter((p) => p.dogSize === '중형견').length,
      대형견: neighborPlans.filter((p) => p.dogSize === '대형견').length,
    }),
    [neighborPlans],
  );

  const enrichedNeighbors = useMemo(() => {
    return neighborPlans
      .map((plan) => {
        const sameDay = plan.dateType === referenceDateType;
        const diffMinutes = sameDay
          ? getMinutesDiff(plan.plannedTime, referenceTime)
          : 999;
        const isTimeMatch = sameDay && diffMinutes <= 60;
        const sizeDiff = getDogSizeDiff(plan.dogSize, preferredDogSize);
        const isExactSize = sizeDiff === 0;
        const prefersSameSize = prefersSimilarSizeMatch(plan, preferredDogSize);
        const distanceMeters = parseDistanceMeters(plan.distanceLabel);
        const sizePriorityTier =
          isExactSize && prefersSameSize
            ? 0
            : isExactSize
              ? 1
              : sizeDiff === 1
                ? 2
                : 3;
        return {
          ...plan,
          diffMinutes,
          isTimeMatch,
          sizeDiff,
          isExactSize,
          prefersSameSize,
          sizePriorityTier,
          distanceMeters,
        };
      })
      .filter((plan) => {
        if (matchFilter === 'similar' && !plan.isTimeMatch) return false;
        if (matchFilter === 'today' && plan.dateType !== 'today') return false;
        if (matchFilter === 'tomorrow' && plan.dateType !== 'tomorrow') return false;
        if (sizeFilter !== '전체' && plan.dogSize !== sizeFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'similar-size') {
          if (a.sizePriorityTier !== b.sizePriorityTier) {
            return a.sizePriorityTier - b.sizePriorityTier;
          }
          if (a.isTimeMatch !== b.isTimeMatch) return a.isTimeMatch ? -1 : 1;
          if (a.isTimeMatch && b.isTimeMatch && a.diffMinutes !== b.diffMinutes) {
            return a.diffMinutes - b.diffMinutes;
          }
          return a.distanceMeters - b.distanceMeters;
        }

        if (sortMode === 'distance') {
          if (a.distanceMeters !== b.distanceMeters) {
            return a.distanceMeters - b.distanceMeters;
          }
          return a.sizeDiff - b.sizeDiff;
        }

        // 'similar-time'
        if (a.isTimeMatch !== b.isTimeMatch) return a.isTimeMatch ? -1 : 1;
        if (a.dateType !== b.dateType) return a.dateType === 'today' ? -1 : 1;
        if (a.isTimeMatch && b.isTimeMatch && a.diffMinutes !== b.diffMinutes) {
          return a.diffMinutes - b.diffMinutes;
        }
        if (a.sizePriorityTier !== b.sizePriorityTier) {
          return a.sizePriorityTier - b.sizePriorityTier;
        }
        return timeToMinutes(a.plannedTime) - timeToMinutes(b.plannedTime);
      });
  }, [
    neighborPlans,
    referenceDateType,
    referenceTime,
    matchFilter,
    sizeFilter,
    sortMode,
    preferredDogSize,
  ]);

  const similarCount = useMemo(
    () =>
      neighborPlans.filter(
        (p) =>
          p.dateType === referenceDateType &&
          getMinutesDiff(p.plannedTime, referenceTime) <= 60,
      ).length,
    [neighborPlans, referenceDateType, referenceTime],
  );

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmitPlan = (e: FormEvent) => {
    e.preventDefault();
    const chosenDog = dogs.find((d) => d.id === selectedDogId) ?? dogs[0];
    const cleanAlias = anonymousAlias.trim() || generateAnonymousAlias();
    const cleanSpot = spotArea.trim();

    if (!cleanSpot) {
      setFormError('만날 대략적인 장소(예: 동네 공원 입구)를 입력해주세요.');
      return;
    }
    if (!plannedTime) {
      setFormError('산책 예정 시간을 선택해주세요.');
      return;
    }

    const submittedDogSize = chosenDog?.size ?? fallbackDogSize;
    setPreferredDogSize(submittedDogSize);

    onAddPlan({
      anonymousAlias: cleanAlias,
      dogName: chosenDog?.name ?? (fallbackDogName.trim() || '우리 강아지'),
      dogBreed: chosenDog?.breed ?? (fallbackDogBreed.trim() || '반려견'),
      dogSize: submittedDogSize,
      dogAgeYears: chosenDog?.ageYears,
      dogPhotoUrl: chosenDog?.photoUrl,
      dateType,
      plannedTime,
      spotArea: cleanSpot,
      temperamentTags:
        selectedTags.length > 0 ? selectedTags : ['리드줄 매너 산책'],
      note: note.trim() || '비슷한 시간대에 산책하시는 이웃과 가볍게 인사하고 싶어요.',
    });

    playRewardFanfare();
    setShowForm(false);
    setNote('');
    setFormError('');
  };

  return (
    <div className="space-y-5">
      {/* Safety & Privacy Banner */}
      <section
        aria-label="익명 안전 산책 안내"
        className="rounded-3xl bg-gradient-to-r from-[#EEF7F1] via-[#F5FAF6] to-[#FFF7EE] border border-[#CFE4D5] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white border border-[#CFE4D5] flex items-center justify-center text-[#356F4B] shrink-0">
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-[#2D2622]">
                동네 산책 친구 찾기
              </h2>
              <span className="px-2 py-0.5 rounded-lg bg-[#356F4B] text-white text-[11px] font-bold">
                익명 안심 매칭
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#496252] mt-1 leading-relaxed">
              실명이나 상세 집 주소 없이 <strong>익명 별칭</strong>과{' '}
              <strong>산책 예정 시간</strong>만으로 비슷한 시간에 걷는 이웃 강아지를 찾아보세요.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSizeFilterModal(true)}
            aria-label="반려견 크기 필터 열기"
            aria-haspopup="dialog"
            aria-expanded={showSizeFilterModal}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              sizeFilter !== '전체'
                ? 'bg-[#FFF3EB] border-[#E87A54] text-[#C85A32]'
                : 'bg-white border-[#CFE4D5] text-[#2D2622] hover:border-[#356F4B]'
            }`}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>
              {sizeFilter === '전체'
                ? '크기 필터'
                : `필터 · ${sizeFilter.replace('견', '')}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!showForm) {
                setSpotArea(`${areaLabel} 공원 산책로`);
                setFormError('');
              }
              setShowForm((prev) => !prev);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            {showForm ? (
              <>
                <X size={16} aria-hidden="true" />
                <span>등록 창 닫기</span>
              </>
            ) : (
              <>
                <Plus size={16} aria-hidden="true" />
                <span>익명 산책 시간 올리기</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Dog Size Filter Popup Modal */}
      <AnimatePresence>
        {showSizeFilterModal && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16}}
            onClick={() => setShowSizeFilterModal(false)}
            className="fixed inset-0 z-[100] bg-[#2D2622]/45 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="size-filter-modal-title"
              initial={{opacity: 0, scale: 0.95, y: 12}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.95, y: 12}}
              transition={{duration: 0.18, ease: 'easeOut'}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-3xl border border-[#EFE7DD] shadow-xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3
                    id="size-filter-modal-title"
                    className="text-base font-bold text-[#2D2622] flex items-center gap-1.5"
                  >
                    <SlidersHorizontal size={17} className="text-[#E87A54]" aria-hidden="true" />
                    <span>반려견 크기 필터</span>
                  </h3>
                  <p className="text-xs text-[#7A6F67] mt-0.5">
                    원하는 크기를 선택하면 목록이 바로 업데이트돼요
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSizeFilterModal(false)}
                  aria-label="필터 팝업 닫기"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#8E8279] hover:bg-[#FBF8F4]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2">
                {SIZE_FILTER_OPTIONS.map((opt) => {
                  const selected = sizeFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSizeFilter(opt.id);
                        if (opt.id !== '전체') {
                          setPreferredDogSize(opt.id);
                        }
                        playPopSound();
                        setShowSizeFilterModal(false);
                      }}
                      className={`w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-all ${
                        selected
                          ? 'bg-[#FFF3EB] border-[#E87A54] shadow-xs'
                          : 'bg-[#FBF8F4] border-[#EFE7DD] hover:border-[#D9CBB9]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#2D2622]">
                            {opt.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#EFE7DD] text-[11px] font-bold text-[#574D46] tabular-nums">
                            {sizeCounts[opt.id]}마리
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B6058] mt-0.5">{opt.desc}</p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#E87A54] text-white'
                            : 'bg-white border border-[#DFD2C3] text-transparent'
                        }`}
                      >
                        <Check size={14} aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Anonymous Walk Schedule Posting Form */}
      {showForm && (
        <form
          onSubmit={handleSubmitPlan}
          className="bg-white rounded-3xl border border-[#F0CFAF] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#2D2622]">
                익명으로 내 산책 예정 시간 올리기
              </h3>
              <p className="text-xs text-[#7A6F67] mt-0.5">
                공공 공원이나 산책로 등 공개된 장소만 입력해 안전하게 교류하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="등록 창 닫기"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#7A6F67] hover:bg-[#FBF8F4]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Dog Picker */}
          <div>
            <span className="block text-xs font-semibold text-[#574D46] mb-2">
              함께 산책할 강아지
            </span>
            {dogs.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {dogs.map((dog) => {
                  const active = (selectedDogId || dogs[0].id) === dog.id;
                  return (
                    <button
                      key={dog.id}
                      type="button"
                      onClick={() => setSelectedDogId(dog.id)}
                      className={`min-h-[44px] pl-1.5 pr-3.5 py-1.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-[#FFF3EB] border-[#E87A54] text-[#2D2622]'
                          : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#6B6058] hover:border-[#DFD2C3]'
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
                      <span>
                        {dog.name} ({dog.breed})
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="강아지 이름"
                  value={fallbackDogName}
                  onChange={(e) => setFallbackDogName(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs sm:text-sm"
                />
                <input
                  type="text"
                  placeholder="견종"
                  value={fallbackDogBreed}
                  onChange={(e) => setFallbackDogBreed(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs sm:text-sm"
                />
                <select
                  value={fallbackDogSize}
                  onChange={(e) => setFallbackDogSize(e.target.value as DogSize)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-xs sm:text-sm"
                >
                  <option value="소형견">소형견</option>
                  <option value="중형견">중형견</option>
                  <option value="대형견">대형견</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Anonymous Alias */}
            <div>
              <label
                htmlFor="buddy-alias"
                className="block text-xs font-semibold text-[#574D46] mb-1.5"
              >
                익명 별칭 (개인정보 비공개)
              </label>
              <div className="flex gap-2">
                <input
                  id="buddy-alias"
                  type="text"
                  maxLength={20}
                  value={anonymousAlias}
                  onChange={(e) => setAnonymousAlias(e.target.value)}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
                />
                <button
                  type="button"
                  onClick={() => setAnonymousAlias(generateAnonymousAlias())}
                  title="새 익명 별칭 추천"
                  className="min-h-[44px] px-3 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] hover:border-[#E87A54] text-xs font-semibold text-[#574D46] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>랜덤</span>
                </button>
              </div>
            </div>

            {/* Rough Public Location */}
            <div>
              <label
                htmlFor="buddy-spot"
                className="block text-xs font-semibold text-[#574D46] mb-1.5"
              >
                희망 산책 장소 (공개 공원/산책로)
              </label>
              <input
                id="buddy-spot"
                type="text"
                placeholder="예: 역삼동 공원 산책로 (상세 주소 비공개)"
                value={spotArea}
                onChange={(e) => {
                  setSpotArea(e.target.value);
                  if (formError) setFormError('');
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
              />
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-4">
              <span className="block text-xs font-semibold text-[#574D46] mb-1.5">
                날짜
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD]">
                <button
                  type="button"
                  onClick={() => setDateType('today')}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                    dateType === 'today'
                      ? 'bg-[#E87A54] text-white'
                      : 'text-[#6B6058] hover:text-[#2D2622]'
                  }`}
                >
                  오늘
                </button>
                <button
                  type="button"
                  onClick={() => setDateType('tomorrow')}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                    dateType === 'tomorrow'
                      ? 'bg-[#E87A54] text-white'
                      : 'text-[#6B6058] hover:text-[#2D2622]'
                  }`}
                >
                  내일
                </button>
              </div>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="buddy-time"
                className="block text-xs font-semibold text-[#574D46] mb-1.5"
              >
                산책 예정 시간
              </label>
              <input
                id="buddy-time"
                type="time"
                value={plannedTime}
                onChange={(e) => setPlannedTime(e.target.value)}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:border-[#E87A54]"
              />
            </div>

            <div className="sm:col-span-5 flex flex-wrap gap-1.5">
              {QUICK_TIMES.map((qt) => (
                <button
                  key={qt.value}
                  type="button"
                  onClick={() => setPlannedTime(qt.value)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                    plannedTime === qt.value
                      ? 'bg-[#FFF0E5] border-[#E87A54] text-[#C85A32]'
                      : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#6B6058] hover:border-[#DFD2C3]'
                  }`}
                >
                  {qt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Temperament & Safety Tags */}
          <div>
            <span className="block text-xs font-semibold text-[#574D46] mb-2">
              반려견 성향 · 산책 매너 태그
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TEMPERAMENT_TAGS.map((tag) => {
                const selected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleTag(tag)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-[#EEF6F0] border-[#356F4B] text-[#225536]'
                        : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#6B6058] hover:border-[#DFD2C3]'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note */}
          <div>
            <label
              htmlFor="buddy-note"
              className="block text-xs font-semibold text-[#574D46] mb-1.5"
            >
              이웃에게 남길 안전 한마디 (선택)
            </label>
            <input
              id="buddy-note"
              type="text"
              maxLength={80}
              placeholder="예: 공원 입구 벤치 쪽에서 20분 정도 가볍게 걸어요"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FBF8F4] border border-[#E5D9CB] text-sm text-[#2D2622] focus:outline-none focus:border-[#E87A54]"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-[#C04224]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBF8F4] border border-[#EFE7DD] text-sm font-medium text-[#574D46]"
            >
              취소
            </button>
            <button
              type="submit"
              data-sound="none"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-sm font-semibold transition-colors"
            >
              익명으로 예정 시간 올리기
            </button>
          </div>
        </form>
      )}

      {/* Compact Unread Incoming Greetings Strip linking to 인사 목록 Sub-Tab */}
      {unreadIncomingCount > 0 && onGoToGreetingsTab && (
        <button
          type="button"
          onClick={onGoToGreetingsTab}
          className="w-full rounded-2xl bg-[#EEF6F0] hover:bg-[#E2F1E6] border border-[#BBDAC5] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#356F4B] text-white flex items-center justify-center shrink-0">
              <BellRing size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#225536] truncate">
                이웃에게서 도착한 새로운 산책 인사가 {unreadIncomingCount}건 있어요!
              </p>
              <p className="text-[11px] text-[#496F57]">
                인사 목록 탭에서 메시지를 확인하고 수락해 보세요
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-[#356F4B] text-white text-xs font-bold whitespace-nowrap shrink-0">
            인사 목록 보기
          </span>
        </button>
      )}

      {/* My Active Anonymous Walk Schedules */}
      {myPlans.length > 0 && (
        <section
          aria-label="내가 올린 익명 산책 예정"
          className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-[#2D2622] flex items-center gap-2">
              <Clock size={16} className="text-[#E87A54]" aria-hidden="true" />
              <span>내가 올린 익명 산책 예정 ({myPlans.length})</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#356F4B] bg-[#EEF6F0] px-2.5 py-1 rounded-lg">
                비슷한 시간 이웃 {similarCount}마리 매칭 중
              </span>
              {/* 개발용 테스트 버튼: 로컬 개발 환경(npm run dev)에서만 보여요 */}
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => onSimulateIncomingGreeting(myPlans[0])}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#FFF3EB] hover:bg-[#FFE6D6] border border-[#F2DFCD] text-[11px] font-bold text-[#C85A32] transition-colors inline-flex items-center gap-1"
                >
                  <BellRing size={12} aria-hidden="true" />
                  <span>받은 인사 알림 테스트</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myPlans.map((plan) => (
              <article
                key={plan.id}
                className="rounded-2xl bg-[#FFF9F3] border border-[#F2DFCD] p-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <DogAvatar
                    name={plan.dogName}
                    size={plan.dogSize}
                    photoUrl={plan.dogPhotoUrl}
                    dimension="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#E87A54] text-white text-[11px] font-bold tabular-nums">
                        {plan.dateType === 'today' ? '오늘' : '내일'} {plan.plannedTime}
                      </span>
                      <span className="text-xs font-semibold text-[#8E6248] truncate">
                        익명 · {plan.anonymousAlias}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#2D2622] truncate">
                      {plan.dogName} · {plan.dogBreed} ({plan.dogSize})
                    </p>
                    <p className="text-xs text-[#6B6058] flex items-center gap-1 truncate">
                      <MapPin size={12} className="text-[#E87A54] shrink-0" aria-hidden="true" />
                      <span className="truncate">{plan.spotArea}</span>
                    </p>
                    {plan.note && (
                      <p className="text-xs text-[#574D46] leading-relaxed">{plan.note}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeletePlan(plan.id)}
                  aria-label="내 산책 예정 삭제"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#9E9086] hover:text-[#C04224] hover:bg-white shrink-0"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Matching Neighbor Dogs Section */}
      <section
        aria-label="비슷한 시간에 산책하는 이웃 반려견"
        className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#2D2622] flex items-center gap-2">
              <Users size={18} className="text-[#356F4B]" aria-hidden="true" />
              <span>이웃 산책 친구 ({enrichedNeighbors.length})</span>
            </h3>
            <p className="text-xs text-[#7A6F67] mt-0.5 tabular-nums">
              {sortMode === 'similar-size'
                ? `${preferredDogSize}과 비슷한 체급 및 체급 선호 친구를 먼저 보여드려요`
                : sortMode === 'distance'
                  ? '내 주변에서 가까운 거리 순서대로 보여드려요'
                  : referencePlan
                    ? `내 예정 시간(${referencePlan.dateType === 'today' ? '오늘' : '내일'} ${referencePlan.plannedTime}) 기준 ±1시간 이내 친구를 먼저 보여드려요`
                    : `현재 시간대(오늘 ${referenceTime} 전후)에 산책 예정인 우리 동네 친구들이에요`}
            </p>
          </div>

          {/* Sort Mode Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#7A6F67] flex items-center gap-1 mr-0.5">
              <ArrowUpDown size={12} aria-hidden="true" />
              <span>정렬</span>
            </span>
            {(
              [
                {id: 'similar-size', label: '비슷한 체급 우선'},
                {id: 'similar-time', label: '비슷한 시간 우선'},
                {id: 'distance', label: '가까운 거리순'},
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSortMode(option.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-colors ${
                  sortMode === option.id
                    ? 'bg-[#356F4B] border-[#356F4B] text-white'
                    : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#574D46] hover:border-[#356F4B]/50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Chips: Time + Dog Size (소형/중형/대형) + Reference Size */}
        <div className="space-y-2.5 pb-3 border-b border-[#EFE7DD]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {id: 'all', label: '전체'},
                  {id: 'similar', label: `✨ 비슷한 시간 (${similarCount})`},
                  {id: 'today', label: '오늘'},
                  {id: 'tomorrow', label: '내일'},
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMatchFilter(item.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-semibold transition-colors ${
                    matchFilter === item.id
                      ? 'bg-[#2D2622] border-[#2D2622] text-white'
                      : 'bg-[#FBF8F4] border-[#EFE7DD] text-[#574D46] hover:border-[#D9CBB9]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {sortMode === 'similar-size' && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-semibold text-[#6B6058]">
                  기준 체급:
                </span>
                {(['소형견', '중형견', '대형견'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPreferredDogSize(sz)}
                    className={`min-h-[30px] px-2.5 py-0.5 rounded-lg border text-[11px] font-bold transition-colors ${
                      preferredDogSize === sz
                        ? 'bg-[#EEF6F0] border-[#356F4B] text-[#225536]'
                        : 'bg-white border-[#EFE7DD] text-[#6B6058] hover:border-[#356F4B]/50'
                    }`}
                  >
                    {sz.replace('견', '')}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            role="group"
            aria-label="반려견 크기별 필터"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-[11px] font-semibold text-[#7A6F67] mr-1">
              크기 필터:
            </span>
            {(
              [
                {id: '전체', label: '전체 크기'},
                {id: '소형견', label: '소형 (10kg 이하)'},
                {id: '중형견', label: '중형 (10~25kg)'},
                {id: '대형견', label: '대형 (25kg 이상)'},
              ] as const
            ).map((sz) => (
              <button
                key={sz.id}
                type="button"
                aria-pressed={sizeFilter === sz.id}
                onClick={() => setSizeFilter(sz.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl border text-[11px] font-semibold transition-colors tabular-nums ${
                  sizeFilter === sz.id
                    ? 'bg-[#FFF3EB] border-[#E87A54] text-[#C85A32]'
                    : 'bg-white border-[#EFE7DD] text-[#6B6058] hover:border-[#DFD2C3]'
                }`}
              >
                {sz.label} ({sizeCounts[sz.id]})
              </button>
            ))}
          </div>
        </div>

        {/* Neighbor Dog Cards */}
        {enrichedNeighbors.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2D6C8] bg-[#FFFBF7] px-5 py-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#574D46]">
              선택한 조건에 맞는 산책 친구가 아직 없어요.
            </p>
            <button
              type="button"
              onClick={() => {
                setMatchFilter('all');
                setSizeFilter('전체');
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FFF3EB] text-[#C85A32] text-xs font-bold"
            >
              전체 이웃 보기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrichedNeighbors.map((neighbor) => {
              const sent = sentGreetings.find((g) => g.planId === neighbor.id);
              const isPickingGreeting = activeGreetingPlanId === neighbor.id;

              return (
                <article
                  key={neighbor.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    neighbor.isExactSize && sortMode === 'similar-size'
                      ? 'bg-[#F8FCF9] border-[#BBDAC5]'
                      : neighbor.isTimeMatch
                        ? 'bg-[#FFFBF6] border-[#F0CFAF]'
                        : 'bg-[#FBF8F4] border-[#EFE7DD]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <DogAvatar
                          name={neighbor.dogName}
                          size={neighbor.dogSize}
                          photoUrl={neighbor.dogPhotoUrl}
                          dimension="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-semibold text-[#7A6F67]">
                              익명 · {neighbor.anonymousAlias}
                            </span>
                            {neighbor.isSample && <SampleBadge />}
                            {neighbor.isExactSize && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#EEF6F0] text-[#225536] text-[10px] font-bold">
                                🐾 같은 체급
                              </span>
                            )}
                            {neighbor.prefersSameSize && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#E4F3EA] text-[#1D4E31] text-[10px] font-bold">
                                비슷한 체급 희망
                              </span>
                            )}
                            {neighbor.isTimeMatch && (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#FFF0E5] text-[#C85A32] text-[10px] font-bold tabular-nums">
                                <Sparkles size={10} aria-hidden="true" />
                                {neighbor.diffMinutes === 0
                                  ? '시간 딱 맞아요'
                                  : `비슷한 시간 (${neighbor.diffMinutes}분 차이)`}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm sm:text-base font-bold text-[#2D2622] mt-0.5">
                            {neighbor.dogName} · {neighbor.dogBreed}
                          </h4>
                          <p className="text-xs text-[#6B6058]">
                            {neighbor.dogSize}
                            {neighbor.dogAgeYears ? ` · ${neighbor.dogAgeYears}살` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-block px-2.5 py-1 rounded-xl bg-white border border-[#EFE7DD] text-xs font-bold text-[#2D2622] tabular-nums">
                          {neighbor.dateType === 'today' ? '오늘' : '내일'} {neighbor.plannedTime}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-[#574D46] flex items-center gap-1.5">
                      <MapPin size={13} className="text-[#356F4B] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{neighbor.spotArea}</span>
                      {neighbor.distanceLabel && (
                        <span className="text-[#8E8279] shrink-0 tabular-nums">
                          · {neighbor.distanceLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {neighbor.temperamentTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-lg bg-white border border-[#EFE7DD] text-[11px] font-medium text-[#496252]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-[#4A4039] bg-white rounded-xl border border-[#EFE7DD] px-3 py-2 leading-relaxed">
                      {neighbor.note}
                    </p>
                  </div>

                  {/* Safe Preset Greeting Footer */}
                  <div className="pt-1">
                    {sent ? (
                      <div className="rounded-xl bg-[#EEF6F0] border border-[#C7E0CE] px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#225536] flex items-center gap-1">
                            <Check size={13} aria-hidden="true" />
                            <span>익명 인사 보냄</span>
                          </p>
                          <p className="text-[11px] text-[#496252] truncate">{sent.message}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCancelGreeting(neighbor.id)}
                          className="text-[11px] font-semibold text-[#6B6058] hover:text-[#C04224] whitespace-nowrap shrink-0"
                        >
                          취소
                        </button>
                      </div>
                    ) : isPickingGreeting ? (
                      <div className="rounded-xl bg-white border border-[#F0CFAF] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#A45B37]">
                            안심 인사말 선택하기
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveGreetingPlanId(null)}
                            aria-label="인사 선택 닫기"
                            className="text-[#8E8279] hover:text-[#2D2622]"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        {SAFE_PRESET_GREETINGS.map((msg) => (
                          <button
                            key={msg}
                            type="button"
                            onClick={() => {
                              onSendGreeting(neighbor.id, msg);
                              setActiveGreetingPlanId(null);
                              playPopSound();
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg bg-[#FFF9F3] hover:bg-[#FFF0E5] border border-[#F2DFCD] text-[11px] font-medium text-[#2D2622] transition-colors"
                          >
                            {msg}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveGreetingPlanId(neighbor.id)}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF5EE] border border-[#E5D9CB] hover:border-[#E87A54] text-xs font-bold text-[#2D2622] transition-colors flex items-center justify-center gap-1.5"
                      >
                        <MessageCircleHeart size={15} className="text-[#E87A54]" aria-hidden="true" />
                        <span>가볍게 익명 인사하기</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
