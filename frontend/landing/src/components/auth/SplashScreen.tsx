import React from 'react';
import { motion } from 'motion/react';
import { BrandLogo } from '../ui/BrandLogo';

export const SplashScreen: React.FC = () => {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#FFFFFF] px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <BrandLogo size="lg" />
        <p className="mt-4 text-base font-medium text-[#475569]">
          Conectamos esfuerzo y recompensa
        </p>
        <div
          className="mt-8 w-44 h-1.5 bg-slate-100 rounded-full overflow-hidden"
          role="progressbar"
          aria-label="Iniciando AM NEXO"
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
            className="w-1/2 h-full bg-gradient-to-r from-[#0066CC] to-[#00C853] rounded-full"
          />
        </div>
      </motion.div>
    </main>
  );
};
