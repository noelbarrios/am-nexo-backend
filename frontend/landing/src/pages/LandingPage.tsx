import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Handshake,
  Lock,
  Menu,
  MonitorSmartphone,
  Share2,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../utils/pageMeta';

const NAV_LINKS = [
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'apoyo-mutuo', label: 'Apoyo Mutuo' },
  { id: 'referidos', label: 'Referidos' },
];

const STEPS = [
  {
    step: '01',
    title: 'Regístrate',
    description: 'Crea tu cuenta con un código de invitación',
    detail: 'Valida tu correo y configura un PIN de 4 dígitos para proteger tu billetera desde el primer día.',
    icon: UserPlus,
  },
  {
    step: '02',
    title: 'Conecta tus redes',
    description: 'Vincula Instagram, TikTok, YouTube',
    detail: 'También compatible con Facebook, X y LinkedIn con niveles progresivos de seguridad.',
    icon: Share2,
  },
  {
    step: '03',
    title: 'Gana y retira',
    description: 'Completa tareas, acumula saldo, retira cuando quieras',
    detail: 'Cada tarea verificada suma en dólares directamente a tu billetera disponible.',
    icon: Wallet,
  },
];

const BENEFITS = [
  {
    title: 'Multiplataforma',
    subtitle: 'Web, móvil y escritorio',
    description: 'Accede desde cualquier navegador o instálala como app progresiva sin perder tu progreso.',
    icon: MonitorSmartphone,
  },
  {
    title: 'Modo offline',
    subtitle: 'Funciona con internet inestable',
    description: 'Consulta tus saldos, cuentas vinculadas y último historial incluso cuando la señal baja.',
    icon: WifiOff,
  },
  {
    title: 'Retiros flexibles',
    subtitle: 'USDT, LTC, BTC y transferencias',
    description: 'Elige el método que mejor se adapte a tu país en Latinoamérica con montos claros en USD.',
    icon: ArrowLeftRight,
  },
  {
    title: 'Seguridad real',
    subtitle: 'PIN 2FA y sesiones cifradas',
    description: 'Autenticación en 2 pasos, cookies httpOnly protegidas y control de dispositivos.',
    icon: ShieldCheck,
  },
];

const REFERRAL_LEVELS = [
  {
    level: 'Nivel 1',
    rate: '15%',
    title: 'Invitados directos',
    description: 'Recibe el 15% de comisión sobre las recompensas verificadas de las personas que invites con tu código.',
    accent: 'border-[#0066CC]/30 bg-[#0066CC]/5 text-[#0066CC]',
  },
  {
    level: 'Nivel 2',
    rate: '5%',
    title: 'Red de segundo grado',
    description: 'Suma el 5% adicional por la actividad aprobada de los invitados que traigan tus referidos directos.',
    accent: 'border-[#00C853]/35 bg-[#00C853]/8 text-[#008A38]',
  },
  {
    level: 'Nivel 3',
    rate: '2%',
    title: 'Comunidad extendida',
    description: 'Obtén el 2% constante del tercer nivel mientras mantienes tus tareas diarias al día.',
    accent: 'border-slate-300 bg-slate-100 text-[#1A1A2E]',
  },
];

type FooterDialogKey = 'soporte' | 'legal' | null;

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [footerDialog, setFooterDialog] = useState<FooterDialogKey>(null);

  usePageMeta(
    'AM NEXO — Conectamos esfuerzo y recompensa',
    'Gana dinero real completando tareas simples en tus redes sociales y desbloquea Apoyo Mutuo P2P. Disponible en toda Latinoamérica.',
  );

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A2E] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <Link
            to="/"
            aria-label="Ir al inicio de AM NEXO"
            className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066CC] rounded-lg"
          >
            <BrandLogo size="sm" compact />
          </Link>

          <nav
            aria-label="Secciones de AM NEXO"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="hover:text-[#0066CC] transition-colors whitespace-nowrap shrink-0 py-1.5"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            {user ? (
              <Link
                to="/dashboard"
                className="h-10 px-4 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Ir a mi panel</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="h-10 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A1A2E] text-sm font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
                >
                  Iniciar sesión
                </Link>
                <Link
                  to="/register"
                  className="h-10 px-4 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white text-sm font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-[#1A1A2E] hover:bg-slate-50"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0066CC]"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0066CC] text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span>Ir a mi panel</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 text-[#1A1A2E] text-sm font-semibold flex items-center justify-center"
                  >
                    Iniciar sesión
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] rounded-xl bg-[#0066CC] text-white text-sm font-semibold flex items-center justify-center"
                  >
                    Crear cuenta
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#F8FBFF] via-[#FFFFFF] to-[#FFFFFF] border-b border-slate-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#0066CC]/20 bg-[#0066CC]/5 text-xs font-semibold text-[#0066CC]">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Beta cerrada · Acceso por invitación</span>
              </div>

              <div className="mt-6">
                <BrandLogo size="lg" />
              </div>

              <h1 className="mt-5 text-[clamp(2.1rem,4.5vw,3.5rem)] font-bold text-[#1A1A2E] leading-[1.1] tracking-tight text-balance">
                Conectamos esfuerzo y recompensa
              </h1>

              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Gana dinero real completando tareas simples en tus redes sociales. Disponible en toda Latinoamérica.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Link
                  to="/register"
                  className="min-h-[48px] px-6 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all hover:shadow-md whitespace-nowrap shrink-0"
                >
                  <span>Comenzar ahora</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => scrollToSection('como-funciona')}
                  className="min-h-[48px] px-6 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#1A1A2E] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Ver cómo funciona</span>
                  <ArrowDown className="w-4 h-4 text-[#0066CC]" aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            {/* Fintech Preview Visual */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Billetera verificada</p>
                    <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#1A1A2E]">
                      USD 24.50
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#00C853]/12 text-[#008A38] flex items-center justify-center">
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Meta diaria · Apoyo Mutuo P2P</span>
                    <span className="font-mono tabular-nums font-semibold text-[#008A38]">
                      3 / 3 tareas
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-full rounded-full bg-gradient-to-r from-[#0066CC] to-[#00C853]" />
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                  {[
                    { platform: 'Instagram · Dar like', amount: '+USD 0.25' },
                    { platform: 'TikTok · Comentario verificado', amount: '+USD 0.45' },
                    { platform: 'YouTube · Suscripción real', amount: '+USD 0.50' },
                  ].map((item) => (
                    <div
                      key={item.platform}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <span className="flex items-center gap-2 text-slate-700 font-medium truncate">
                        <CheckCircle2 className="w-4 h-4 text-[#008A38] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.platform}</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#008A38] shrink-0">
                        {item.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ¿Cómo funciona? (3 pasos) */}
        <section id="como-funciona" className="py-16 sm:py-20 bg-[#F9FAFB] border-b border-slate-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#0066CC] tracking-wide">
                Proceso en 3 pasos
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1A1A2E] tracking-tight text-balance">
                ¿Cómo funciona?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Empieza en minutos con tus cuentas sociales activas y cobra por cada verificación aprobada.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.article
                    key={item.step}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.3, delay: idx * 0.06 }}
                    className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-[#0066CC]/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="w-11 h-11 rounded-xl bg-[#0066CC]/10 text-[#0066CC] flex items-center justify-center">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span className="font-mono tabular-nums text-xs font-bold text-slate-400">
                          {item.step}
                        </span>
                      </div>
                      <h3 className="mt-5 text-lg font-bold text-[#1A1A2E]">{item.title}</h3>
                      <p className="mt-1.5 text-sm font-medium text-[#0066CC]">{item.description}</p>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ¿Por qué AM NEXO? (4 beneficios) */}
        <section id="beneficios" className="py-16 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#008A38] tracking-wide">
                Diseñada para Latinoamérica
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1A1A2E] tracking-tight text-balance">
                ¿Por qué AM NEXO?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Infraestructura liviana, protección real de cuentas y retiros pensados para la región.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {BENEFITS.map((benefit, idx) => {
                const Icon = benefit.icon;
                return (
                  <motion.article
                    key={benefit.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    className="bg-[#F9FAFB] border border-slate-200 rounded-2xl p-6 hover:bg-white hover:border-[#0066CC]/35 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#0066CC] flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-base font-bold text-[#1A1A2E]">{benefit.title}</h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#008A38]">{benefit.subtitle}</p>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {benefit.description}
                    </p>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Apoyo Mutuo (P2P) */}
        <section id="apoyo-mutuo" className="py-16 sm:py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto rounded-3xl bg-gradient-to-br from-[#0066CC] via-[#0073B8] to-[#00A844] text-white p-8 sm:p-12 lg:p-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-100">
                  <Handshake className="w-4 h-4 text-[#7CF3A8]" aria-hidden="true" />
                  <span>Intercambio comunitario P2P</span>
                </div>
                <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                  Apoyo Mutuo
                </h2>
                <p className="mt-3 text-base sm:text-lg text-blue-50 leading-relaxed max-w-xl">
                  Intercambia servicios directamente con otros usuarios. Impulsa tus proyectos, colabora con creadores de la comunidad y opera en un entorno verificado.
                </p>
                <div className="mt-7">
                  <Link
                    to="/register"
                    className="min-h-[46px] px-6 rounded-xl bg-white text-[#0066CC] hover:bg-blue-50 font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Desbloquear acceso P2P</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-white/12 backdrop-blur-sm border border-white/25 rounded-2xl p-6 sm:p-7 space-y-4">
                  <div className="w-11 h-11 rounded-xl bg-[#00C853] text-white flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold leading-snug">
                    Completa 3 tareas diarias para desbloquear Apoyo Mutuo
                  </h3>
                  <p className="text-sm text-blue-100 leading-relaxed">
                    Al completar tu meta gratuita de 3 acciones verificadas al día, habilitas el intercambio directo P2P con otros miembros activos.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Referidos */}
        <section id="referidos" className="py-16 sm:py-20 bg-[#F9FAFB] border-y border-slate-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="text-xs font-semibold text-[#0066CC] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Programa de referidos en 3 niveles</span>
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1A1A2E] tracking-tight text-balance">
                  Invita y gana
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-600">
                  Comparte tu código de invitación y genera comisiones recurrentes en tres niveles de profundidad.
                </p>
              </div>

              <Link
                to="/register"
                className="min-h-[44px] px-5 rounded-xl bg-[#00C853] hover:bg-[#00A844] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 self-start md:self-auto transition-colors whitespace-nowrap shrink-0"
              >
                <span>Obtener mi código de invitación</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {REFERRAL_LEVELS.map((tier, idx) => (
                <motion.article
                  key={tier.level}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.06 }}
                  className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`px-3 py-1 rounded-lg border text-xs font-semibold ${tier.accent}`}
                      >
                        {tier.level}
                      </span>
                      <span className="text-3xl font-bold font-mono tabular-nums text-[#1A1A2E]">
                        {tier.rate}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold text-[#1A1A2E]">{tier.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {tier.description}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="py-16 sm:py-20 bg-white">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
            <h2 className="text-3xl sm:text-4xl font-bold text-[#1A1A2E] tracking-tight text-balance">
              ¿Listo para empezar?
            </h2>
            <p className="mt-3 text-base text-slate-600 max-w-xl mx-auto">
              Únete a la beta cerrada de AM NEXO con tu código de invitación y comienza a sumar saldo hoy mismo.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                to="/register"
                className="w-full sm:w-auto min-h-[48px] px-7 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-all hover:shadow-md whitespace-nowrap"
              >
                <span>Crear cuenta gratis</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A1A2E] font-semibold text-base inline-flex items-center justify-center transition-colors whitespace-nowrap"
              >
                Ya tengo cuenta
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#F9FAFB] border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo size="sm" />
            <p className="text-xs text-slate-500">
              © 2026 AM NEXO · Hecho con ❤️ para Latinoamérica
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('como-funciona')}
              className="hover:text-[#0066CC] transition-colors py-1"
            >
              Producto
            </button>
            <button
              type="button"
              onClick={() => setFooterDialog('soporte')}
              className="hover:text-[#0066CC] transition-colors py-1"
            >
              Soporte
            </button>
            <button
              type="button"
              onClick={() => setFooterDialog('legal')}
              className="hover:text-[#0066CC] transition-colors py-1"
            >
              Legal
            </button>
          </div>
        </div>
      </footer>

      {/* Support / Legal Modal */}
      {footerDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-dialog-title"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 id="footer-dialog-title" className="text-lg font-bold text-[#1A1A2E]">
                {footerDialog === 'soporte' ? 'Soporte AM NEXO' : 'Información Legal'}
              </h2>
              <button
                type="button"
                onClick={() => setFooterDialog(null)}
                aria-label="Cerrar ventana"
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {footerDialog === 'soporte'
                ? 'Durante la beta cerrada atendemos incidencias de cuentas, verificación de tareas y retiros desde tu panel interno o vía soporte@amnexo.app.'
                : 'AM NEXO protege las sesiones mediante cookies httpOnly cifradas y verificación de dos factores por PIN. Cada cuenta vinculada respeta límites diarios progresivos para evitar bloqueos en redes sociales.'}
            </p>
            <button
              type="button"
              onClick={() => setFooterDialog(null)}
              className="mt-5 w-full h-11 rounded-xl bg-[#0066CC] hover:bg-[#0052A3] text-white font-semibold text-sm"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LandingPage;
