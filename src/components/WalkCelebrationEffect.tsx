import {Heart, Share2, Sparkles, X} from 'lucide-react';
import {CSSProperties, useEffect, useState} from 'react';
import {WalkShareCardData} from '../utils/walkShareCard';
import {WalkShareCardModal} from './WalkShareCardModal';
import {CountUp} from './CountUp';

export interface WalkCelebrationPayload {
  id: number;
  durationMinutes: number;
  routeName?: string;
  streakDays: number;
  /** 있으면 '공유 카드 만들기' 버튼을 보여줘요 */
  share?: WalkShareCardData;
}

interface WalkCelebrationEffectProps {
  celebration: WalkCelebrationPayload | null;
  onDismiss: () => void;
}

const HEART_PARTICLES: Array<{
  tx: string;
  ty: string;
  rot: string;
  delay: string;
  size: number;
  color: string;
}> = [
  {tx: '-130px', ty: '-115px', rot: '-22deg', delay: '0ms', size: 22, color: '#E87A54'},
  {tx: '-92px', ty: '-155px', rot: '-14deg', delay: '60ms', size: 18, color: '#F39CA8'},
  {tx: '-45px', ty: '-130px', rot: '-8deg', delay: '110ms', size: 24, color: '#F5B567'},
  {tx: '0px', ty: '-165px', rot: '4deg', delay: '40ms', size: 26, color: '#E87A54'},
  {tx: '48px', ty: '-136px', rot: '12deg', delay: '90ms', size: 20, color: '#F39CA8'},
  {tx: '96px', ty: '-152px', rot: '18deg', delay: '30ms', size: 22, color: '#8CC49E'},
  {tx: '134px', ty: '-112px', rot: '26deg', delay: '120ms', size: 18, color: '#E87A54'},
  {tx: '-112px', ty: '-72px', rot: '-28deg', delay: '140ms', size: 16, color: '#F5B567'},
  {tx: '115px', ty: '-74px', rot: '24deg', delay: '150ms', size: 16, color: '#F39CA8'},
  {tx: '-66px', ty: '-95px', rot: '-16deg', delay: '180ms', size: 15, color: '#8CC49E'},
  {tx: '68px', ty: '-98px', rot: '16deg', delay: '170ms', size: 15, color: '#F5B567'},
  {tx: '18px', ty: '-110px', rot: '8deg', delay: '200ms', size: 17, color: '#E87A54'},
];

export function WalkCelebrationEffect({
  celebration,
  onDismiss,
}: WalkCelebrationEffectProps) {
  const [shareData, setShareData] = useState<WalkShareCardData | null>(null);

  useEffect(() => {
    if (!celebration || shareData) return;
    // 공유 버튼이 있으면 누를 시간을 넉넉히 줘요
    const timer = window.setTimeout(() => {
      onDismiss();
    }, celebration.share ? 9000 : 4200);
    return () => window.clearTimeout(timer);
  }, [celebration, onDismiss, shareData]);

  if (!celebration) return null;

  if (shareData) {
    return (
      <WalkShareCardModal
        data={shareData}
        onClose={() => {
          setShareData(null);
          onDismiss();
        }}
      />
    );
  }

  return (
    <div
      key={celebration.id}
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-20 md:bottom-8 z-50 flex justify-center px-4 pointer-events-none"
    >
      <div className="relative w-full max-w-md pointer-events-auto">
        {/* Warm Pastel Heart Burst Particles */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-4 -translate-x-1/2 pointer-events-none"
        >
          {HEART_PARTICLES.map((p, idx) => {
            const style = {
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
              '--delay': p.delay,
              color: p.color,
            } as CSSProperties;

            return (
              <span
                key={idx}
                style={style}
                className="pawwalk-heart-particle absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
              >
                <Heart size={p.size} fill="currentColor" />
              </span>
            );
          })}
        </div>

        {/* Warm Pastel Congratulatory Toast Card */}
        <div className="pawwalk-celebration-card rounded-3xl border border-[#F2C9B2] bg-gradient-to-br from-[#FFF6EE] via-[#FFFBF6] to-[#F1F8F3] shadow-xl p-4 sm:p-5 flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#F4D5C2] text-[#E87A54] flex items-center justify-center shrink-0">
            <Heart size={24} fill="currentColor" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C85A32]">
              <Sparkles size={13} aria-hidden="true" />
              <span>오늘의 산책 기록 완료!</span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-[#2D2622] mt-0.5">
              <CountUp value={celebration.durationMinutes} duration={1100} />분 동안 멋진 산책을 해냈어요!
            </h3>
            <p className="text-xs text-[#574D46] mt-1 leading-relaxed tabular-nums">
              {celebration.routeName ? `${celebration.routeName} 완주 · ` : ''}
              현재 <CountUp value={celebration.streakDays} duration={1100} />일 연속 산책 중이에요.
            </p>
            {celebration.share && (
              <button
                type="button"
                onClick={() => setShareData(celebration.share ?? null)}
                className="mt-2.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E87A54] hover:bg-[#D96943] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Share2 size={13} aria-hidden="true" />
                <span>공유 카드 만들기</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="축하 알림 닫기"
            className="min-h-[38px] min-w-[38px] rounded-xl text-[#8E8279] hover:bg-white/80 flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
