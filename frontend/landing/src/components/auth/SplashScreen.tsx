import React from 'react';
import { motion } from 'motion/react';
import { FIRST_VISIT_SPLASH_MS } from '../../utils/splash';
import { BrandLogo } from '../ui/BrandLogo';

interface SplashScreenProps {
  durationMs?: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  durationMs = FIRST_VISIT_SPLASH_MS,
}) => {
  const progressSeconds = Math.max(0.35, durationMs / 1000);

  return (
    <motion.main
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25, ease: 'easeOut' } }}
      className="min-h-screen flex flex-col items-center justify-center bg-[#FFFFFF] px-6"
      data-testid="splash-screen"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <BrandLogo size="lg" />
        <p className="mt-4 text-base font-medium text-[#475569]">
          Conectamos esfuerzo y recompensa
        </p>
        <div
          className="mt-8 w-48 h-1.5 bg-slate-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-label="Iniciando AM NEXO"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: progressSeconds, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'left' }}
            className="w-full h-full bg-gradient-to-r from-[#0066CC] to-[#00C853] rounded-full"
          />
        </div>
      </motion.div>
    </motion.main>
  );
};
