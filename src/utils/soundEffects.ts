const SOUND_MUTED_KEY = 'pawwalk_sound_muted_v1';

let audioCtx: AudioContext | null = null;
let cachedMuted: boolean | null = null;

export function loadSoundMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  try {
    const raw = localStorage.getItem(SOUND_MUTED_KEY);
    cachedMuted = raw === 'true';
    return cachedMuted;
  } catch {
    cachedMuted = false;
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  try {
    localStorage.setItem(SOUND_MUTED_KEY, String(muted));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {
      // Ignore autoplay policy rejections
    });
  }
  return audioCtx;
}

/**
 * 부드럽고 경쾌한 물방울 소리 ("뽁")
 * 버튼 클릭 및 탭 전환 시 사용
 */
export function playPopSound(): void {
  if (loadSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(460, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.065);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.095);
}

/**
 * 밝고 경쾌한 보상 팡파르 멜로디 ("띠링~♪")
 * 산책 기록하기 및 산책로 등록 완료 시 사용
 */
export function playRewardFanfare(): void {
  if (loadSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // C5 -> E5 -> G5 -> C6 bright cheerful arpeggio
  const notes = [
    {freq: 523.25, delay: 0, duration: 0.14, peak: 0.11},
    {freq: 659.25, delay: 0.075, duration: 0.14, peak: 0.11},
    {freq: 783.99, delay: 0.15, duration: 0.16, peak: 0.12},
    {freq: 1046.5, delay: 0.225, duration: 0.42, peak: 0.15},
  ];

  notes.forEach((note) => {
    const start = now + note.delay;

    const oscMain = ctx.createOscillator();
    const oscShimmer = ctx.createOscillator();
    const gain = ctx.createGain();

    oscMain.type = 'triangle';
    oscMain.frequency.setValueAtTime(note.freq, start);

    oscShimmer.type = 'sine';
    oscShimmer.frequency.setValueAtTime(note.freq * 2, start);

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.22, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(note.peak, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

    oscMain.connect(gain);
    oscShimmer.connect(shimmerGain);
    shimmerGain.connect(gain);
    gain.connect(ctx.destination);

    oscMain.start(start);
    oscShimmer.start(start);
    oscMain.stop(start + note.duration + 0.02);
    oscShimmer.stop(start + note.duration + 0.02);
  });
}

/**
 * 귀엽고 짧은 강아지 짖는 소리 느낌의 효과음 ("멍!")
 * 강아지 프로필 등록 및 강아지 아이콘 터치 시 사용
 */
export function playBarkSound(): void {
  if (loadSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Vocal bark tone (short pitch rise then warm drop through resonant filter)
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const vocalGain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(250, now);
  osc.frequency.exponentialRampToValueAtTime(440, now + 0.035);
  osc.frequency.exponentialRampToValueAtTime(195, now + 0.13);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(720, now);
  filter.frequency.exponentialRampToValueAtTime(1150, now + 0.035);
  filter.frequency.exponentialRampToValueAtTime(480, now + 0.13);
  filter.Q.setValueAtTime(2.6, now);

  vocalGain.gain.setValueAtTime(0.001, now);
  vocalGain.gain.linearRampToValueAtTime(0.24, now + 0.014);
  vocalGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

  osc.connect(filter);
  filter.connect(vocalGain);
  vocalGain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.145);

  // Tiny soft breath transient for organic "멍!" attack
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.setValueAtTime(950, now);
  noiseFilter.Q.setValueAtTime(1.5, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.09, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);

  noise.start(now);
  noise.stop(now + 0.05);
}
