import {AnimatePresence, motion} from 'motion/react';

interface SplashScreenProps {
  visible: boolean;
  onDismiss?: () => void;
}

export function SplashScreen({visible, onDismiss}: SplashScreenProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label="마이포우 앱 로딩 중"
          onClick={onDismiss}
          initial={{opacity: 1}}
          exit={{opacity: 0, transition: {duration: 0.35, ease: 'easeOut'}}}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-gradient-to-b from-[#FFF8F2] via-[#FBF8F4] to-[#F6ECE1] px-6 select-none cursor-pointer"
        >
          {/* Soft ambient peach aura behind logo */}
          <div
            aria-hidden="true"
            className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-radial from-[#F4A688]/25 via-[#F4A688]/8 to-transparent blur-2xl pointer-events-none"
          />

          <motion.div
            initial={{opacity: 0, y: 14, scale: 0.95}}
            animate={{opacity: 1, y: 0, scale: 1}}
            transition={{duration: 0.48, ease: [0.16, 1, 0.3, 1]}}
            className="relative flex flex-col items-center text-center"
          >
            <img
              src="/assets/aistudio/logo-horizontal-1200w_86df970e.png"
              alt="마이포우 MyPaw 로고"
              className="w-[240px] sm:w-[300px] h-auto object-contain drop-shadow-xs"
            />

            <div className="mt-7 w-44 h-1.5 rounded-full bg-[#EDE1D4] overflow-hidden">
              <motion.div
                initial={{width: '0%'}}
                animate={{width: '100%'}}
                transition={{duration: 1.55, ease: [0.22, 1, 0.36, 1]}}
                className="h-full rounded-full bg-gradient-to-r from-[#F3A688] to-[#E87A54]"
              />
            </div>

            <motion.p
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              transition={{delay: 0.2, duration: 0.4}}
              className="mt-3 text-xs sm:text-sm font-medium text-[#7A6559] tracking-tight"
            >
              오늘도 행복한 산책 준비 중...
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
