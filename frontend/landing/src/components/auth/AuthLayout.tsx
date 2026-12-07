import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Users, Wallet } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col lg:grid lg:grid-cols-12">
      {/* Desktop Brand & Value Panel */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#0066CC] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#00C853]/15 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-white/5 pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <Link to="/" aria-label="Volver a la página principal de AM NEXO" className="inline-flex">
            <BrandLogo size="md" inverted />
          </Link>
          <p className="mt-10 text-3xl font-bold leading-tight tracking-tight max-w-md text-balance">
            Conectamos esfuerzo y recompensa en toda Latinoamérica
          </p>
          <p className="mt-4 text-blue-100 text-base leading-relaxed max-w-md">
            Completa tareas verificadas en redes sociales, suma saldo real en dólares y desbloquea tu acceso al Apoyo Mutuo P2P.
          </p>
        </div>

        <div className="relative z-10 space-y-5 border-t border-white/15 pt-8">
          <div className="flex items-start gap-3.5">
            <Wallet className="w-5 h-5 text-[#7CF3A8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Recompensas verificadas</p>
              <p className="text-xs text-blue-100 mt-0.5">
                Cada interacción aprobada suma directamente a tu billetera disponible.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Users className="w-5 h-5 text-[#7CF3A8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Apoyo Mutuo P2P al 3/3</p>
              <p className="text-xs text-blue-100 mt-0.5">
                Completa 3 tareas diarias gratuitas para habilitar intercambios P2P.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <ShieldCheck className="w-5 h-5 text-[#7CF3A8] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Seguridad en 2 pasos</p>
              <p className="text-xs text-blue-100 mt-0.5">
                Protección con PIN de 4 dígitos y sesiones cifradas en el servidor.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Form Canvas */}
      <main className="flex-1 lg:col-span-7 flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8">
            <Link to="/" aria-label="Volver a la página principal de AM NEXO" className="inline-flex">
              <BrandLogo size="md" />
            </Link>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight text-balance">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            AM NEXO · Plataforma fintech latinoamericana
          </p>
        </div>
      </main>
    </div>
  );
};
