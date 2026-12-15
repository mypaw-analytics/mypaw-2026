import {BellRing, Check, MessageCircleHeart, Sparkles, Users, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {IncomingWalkGreeting, WalkBuddyPlan, WalkGreeting} from '../types';
import {buildNeighborWalkPlans} from '../utils/walkBuddies';
import {DogAvatar} from './DogAvatar';
import type {FocusGreetingSignal} from './WalkFriendsSection';
import SampleBadge from './SampleBadge';

interface WalkGreetingsSectionProps {
  dongName?: string;
  myPlans: WalkBuddyPlan[];
  sentGreetings: WalkGreeting[];
  incomingGreetings: IncomingWalkGreeting[];
  focusGreetingSignal?: FocusGreetingSignal | null;
  onAcceptIncomingGreeting: (id: string) => void;
  onDismissIncomingGreeting: (id: string) => void;
  onCancelSentGreeting: (planId: string) => void;
  onSimulateIncomingGreeting: (plan?: WalkBuddyPlan) => void;
  onGoToFriendsTab: () => void;
}

export function WalkGreetingsSection({
  dongName,
  myPlans,
  sentGreetings,
  incomingGreetings,
  focusGreetingSignal,
  onAcceptIncomingGreeting,
  onDismissIncomingGreeting,
  onCancelSentGreeting,
  onSimulateIncomingGreeting,
  onGoToFriendsTab,
}: WalkGreetingsSectionProps) {
  const [highlightedGreetingId, setHighlightedGreetingId] = useState<string | null>(null);
  const inboxSectionRef = useRef<HTMLElement | null>(null);

  const neighborLookup = useMemo(() => {
    const list = buildNeighborWalkPlans(dongName);
    return new Map(list.map((n) => [n.id, n]));
  }, [dongName]);

  useEffect(() => {
    if (!focusGreetingSignal || incomingGreetings.length === 0) return;

    const targetId = focusGreetingSignal.id ?? incomingGreetings[0]?.id ?? null;
    setHighlightedGreetingId(targetId);

    const scrollTimer = window.setTimeout(() => {
      const targetEl = targetId
        ? document.getElementById(`greeting-inbox-card-${targetId}`)
        : null;
      (targetEl ?? inboxSectionRef.current)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);

    const clearTimer = window.setTimeout(() => {
      setHighlightedGreetingId(null);
    }, 3600);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusGreetingSignal, incomingGreetings.length]);

  return (
    <div className="space-y-5">
      {/* Received Incoming Greetings */}
      <section
        id="greetings-inbox-section"
        ref={inboxSectionRef}
        aria-label="이웃에게서 받은 산책 인사"
        className="bg-white rounded-3xl border border-[#C8E2D0] p-4 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#225536] flex items-center gap-2">
              <BellRing size={18} className="text-[#356F4B]" aria-hidden="true" />
              <span>이웃에게서 받은 산책 인사 ({incomingGreetings.length})</span>
            </h2>
            <p className="text-xs text-[#496F57] mt-0.5">
              내 산책 일정에 이웃 반려인이 보낸 익명 인사를 확인하고 수락해 보세요
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSimulateIncomingGreeting(myPlans[0])}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFF3EB] hover:bg-[#FFE6D6] border border-[#F2DFCD] text-xs font-bold text-[#C85A32] transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <BellRing size={13} aria-hidden="true" />
            <span>받은 인사 알림 테스트</span>
          </button>
        </div>

        {incomingGreetings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFE4D5] bg-[#F8FCF9] px-5 py-8 text-center space-y-3">
            <p className="text-sm font-medium text-[#3D5A47]">
              아직 이웃에게서 받은 산책 인사가 없어요.
            </p>
            <p className="text-xs text-[#5E7B68]">
              동네 산책 친구 탭에서 익명 산책 시간을 올리거나 알림 테스트 버튼으로 미리 확인해보세요.
            </p>
            <button
              type="button"
              onClick={onGoToFriendsTab}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#356F4B] hover:bg-[#2A593C] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Users size={14} aria-hidden="true" />
              <span>동네 산책 친구 보러가기</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {incomingGreetings.map((item) => {
              const isHighlighted = highlightedGreetingId === item.id;
              return (
                <article
                  key={item.id}
                  id={`greeting-inbox-card-${item.id}`}
                  className={`rounded-2xl border p-4 space-y-3 transition-all duration-300 ${
                    isHighlighted
                      ? 'ring-3 ring-[#356F4B] bg-[#E8F6EC] border-[#2E6A44] shadow-lg scale-[1.01]'
                      : item.accepted
                        ? 'bg-[#EEF6F0] border-[#BBDAC5]'
                        : 'bg-[#F8FCF9] border-[#D6E9DC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <DogAvatar
                        name={item.fromDogName}
                        size={item.fromDogSize}
                        photoUrl={item.fromDogPhotoUrl}
                        dimension="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-semibold text-[#496F57]">
                            익명 · {item.fromAlias}
                          </span>
                          {item.isSample !== false && <SampleBadge />}
                          {isHighlighted && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#356F4B] text-white text-[10px] font-bold animate-pulse">
                              <Sparkles size={10} aria-hidden="true" />
                              <span>방금 도착한 인사</span>
                            </span>
                          )}
                          {!item.read && !item.accepted && !isHighlighted && (
                            <span className="px-1.5 py-0.5 rounded bg-[#E87A54] text-white text-[10px] font-bold">
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-sm sm:text-base font-bold text-[#2D2622] truncate mt-0.5">
                          {item.fromDogName} · {item.fromDogBreed} ({item.fromDogSize})
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDismissIncomingGreeting(item.id)}
                      aria-label="받은 인사 삭제"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#8E8279] hover:text-[#C04224] hover:bg-white shrink-0"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  <p
                    className={`text-xs sm:text-sm rounded-xl border px-3.5 py-2.5 leading-relaxed font-medium ${
                      isHighlighted
                        ? 'bg-white border-[#8CC39E] text-[#1D3E29]'
                        : 'bg-white border-[#DCEADF] text-[#3A302A]'
                    }`}
                  >
                    “{item.message}”
                  </p>

                  {item.accepted ? (
                    <p className="text-xs font-bold text-[#225536] flex items-center gap-1.5">
                      <Check size={14} aria-hidden="true" />
                      <span>인사를 수락했어요! 약속 장소에서 반갑게 만나요.</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAcceptIncomingGreeting(item.id)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#356F4B] hover:bg-[#2A593C] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Check size={14} aria-hidden="true" />
                      <span>반갑게 인사 수락하기</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sent Greetings List */}
      <section
        aria-label="내가 보낸 산책 인사"
        className="bg-white rounded-3xl border border-[#EFE7DD] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#2D2622] flex items-center gap-2">
              <MessageCircleHeart size={17} className="text-[#E87A54]" aria-hidden="true" />
              <span>내가 보낸 산책 인사 ({sentGreetings.length})</span>
            </h3>
            <p className="text-xs text-[#7A6F67] mt-0.5">
              비슷한 시간대에 산책하는 이웃 반려견에게 보낸 인사 목록이에요
            </p>
          </div>
        </div>

        {sentGreetings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2D6C8] bg-[#FFFBF7] px-5 py-6 text-center space-y-2">
            <p className="text-xs sm:text-sm font-medium text-[#574D46]">
              아직 내가 보낸 산책 인사가 없어요.
            </p>
            <button
              type="button"
              onClick={onGoToFriendsTab}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FFF3EB] text-[#C85A32] text-xs font-bold hover:bg-[#FFE6D6] transition-colors"
            >
              이웃 친구에게 인사 보내기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sentGreetings.map((sent) => {
              const targetNeighbor = neighborLookup.get(sent.planId);
              return (
                <article
                  key={sent.planId}
                  className="rounded-2xl bg-[#FBF8F4] border border-[#EFE7DD] p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {targetNeighbor && (
                      <DogAvatar
                        name={targetNeighbor.dogName}
                        size={targetNeighbor.dogSize}
                        photoUrl={targetNeighbor.dogPhotoUrl}
                        dimension="md"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-bold text-[#2D2622] truncate">
                        {targetNeighbor
                          ? `${targetNeighbor.dogName} (${targetNeighbor.dogBreed}) · ${targetNeighbor.anonymousAlias}`
                          : '이웃 산책 친구'}
                        {targetNeighbor?.isSample && (
                          <span className="ml-1 align-middle">
                            <SampleBadge />
                          </span>
                        )}
                      </p>
                      {targetNeighbor && (
                        <p className="text-[11px] text-[#6B6058] tabular-nums">
                          {targetNeighbor.dateType === 'today' ? '오늘' : '내일'}{' '}
                          {targetNeighbor.plannedTime} · {targetNeighbor.spotArea}
                        </p>
                      )}
                      <p className="text-xs text-[#4A4039] bg-white rounded-xl border border-[#EFE7DD] px-2.5 py-1.5">
                        {sent.message}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCancelSentGreeting(sent.planId)}
                    className="text-[11px] font-semibold text-[#8E8279] hover:text-[#C04224] whitespace-nowrap shrink-0 px-2 py-1"
                  >
                    취소
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
