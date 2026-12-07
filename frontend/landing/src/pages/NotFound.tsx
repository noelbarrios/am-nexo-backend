import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../utils/pageMeta';

export const NotFound: React.FC = () => {
  const { user } = useAuth();

  usePageMeta('Página no encontrada — AM NEXO');

  return (
    <main className="min-h-screen bg-[#F9FAFB] text-[#1A1A2E] flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        <p className="mt-6 text-5xl font-bold font-mono tabular-nums text-[#0066CC]">404</p>
        <h1 className="mt-2 text-2xl font-bold text-[#1A1A2E] tracking-tight">
          Página no encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          La dirección que buscas no existe o fue movida. Puedes volver al inicio para continuar.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/"
            className="min-h-[44px] px-5 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A1A2E] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Ir al inicio</span>
          </Link>
          {user && (
            <Link
              to="/dashboard"
              className="min-h-[44px] px-5 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Ir a mi panel</span>
            </Link>
          )}
        </div>
      </div>
    </main>
  );
};

export default NotFound;
