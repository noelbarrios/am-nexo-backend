import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AtSign,
  CheckSquare,
  History,
  Home,
  LogOut,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, ApiError } from '../../services/apiClient';
import { listSocialAccounts } from '../../services/socialAccounts';
import type {
  DailyLimitStatus,
  TaskItem,
  TaskListResponse,
  WalletBalance,
  WalletMovement,
} from '../../types/api';
import type { SocialAccount } from '../../types/socialAccounts';
import { readOfflineCache, writeOfflineCache } from '../../utils/offlineCache';
import { usePageMeta } from '../../utils/pageMeta';
import { BrandLogo } from '../ui/BrandLogo';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { TaskDetailModal } from './TaskDetailModal';

const HomeDashboard = lazy(() =>
  import('./HomeDashboard').then((m) => ({ default: m.HomeDashboard })),
);
const TasksView = lazy(() =>
  import('./TasksView').then((m) => ({ default: m.TasksView })),
);
const TaskHistoryView = lazy(() =>
  import('./TaskHistoryView').then((m) => ({ default: m.TaskHistoryView })),
);
const WalletView = lazy(() =>
  import('./WalletView').then((m) => ({ default: m.WalletView })),
);
const SocialAccountsList = lazy(() =>
  import('../social/SocialAccountsList').then((m) => ({ default: m.SocialAccountsList })),
);
const ConnectAccountForm = lazy(() =>
  import('../social/ConnectAccountForm').then((m) => ({ default: m.ConnectAccountForm })),
);

export type DashboardTab = 'home' | 'tasks' | 'accounts' | 'history' | 'wallet';

const TAB_TO_PATH: Record<DashboardTab, string> = {
  home: '/dashboard',
  tasks: '/tasks',
  accounts: '/social-accounts',
  history: '/history',
  wallet: '/wallet',
};

const TAB_META: Record<DashboardTab, { title: string; description: string }> = {
  home: {
    title: 'Inicio — AM NEXO',
    description: 'Resumen de billetera, progreso diario hacia Apoyo Mutuo P2P y tareas disponibles.',
  },
  tasks: {
    title: 'Tareas — AM NEXO',
    description: 'Completa tareas verificadas en redes sociales y suma saldo en dólares.',
  },
  accounts: {
    title: 'Cuentas Sociales — AM NEXO',
    description: 'Administra tus cuentas sociales conectadas y niveles de seguridad.',
  },
  history: {
    title: 'Historial — AM NEXO',
    description: 'Revisa el estado de verificación de tus tareas enviadas.',
  },
  wallet: {
    title: 'Billetera — AM NEXO',
    description: 'Consulta tu saldo disponible, pendiente y movimientos de recompensas.',
  },
};

function resolveTabFromPath(pathname: string): DashboardTab {
  if (pathname.startsWith('/tasks')) return 'tasks';
  if (pathname.startsWith('/social-accounts')) return 'accounts';
  if (pathname.startsWith('/history')) return 'history';
  if (pathname.startsWith('/wallet')) return 'wallet';
  return 'home';
}

const DEFAULT_BALANCE: WalletBalance = { available: 0, pending: 0, total_earned: 0 };
const DEFAULT_LIMIT: DailyLimitStatus = {
  date: new Date().toISOString().slice(0, 10),
  completed_count: 0,
  remaining: 3,
  max_daily: 3,
};

const ViewLoadingFallback: React.FC = () => (
  <div className="space-y-4 py-2" aria-busy="true" aria-label="Cargando sección">
    <div className="h-8 w-48 bg-slate-200/70 rounded-lg animate-pulse" />
    <div className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
  </div>
);

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = useMemo(() => resolveTabFromPath(location.pathname), [location.pathname]);
  const meta = TAB_META[activeTab];
  usePageMeta(meta.title, meta.description);

  const [accountsMode, setAccountsMode] = useState<'list' | 'connect'>('list');
  const [balance, setBalance] = useState<WalletBalance>(DEFAULT_BALANCE);
  const [dailyLimit, setDailyLimit] = useState<DailyLimitStatus>(DEFAULT_LIMIT);
  const [availableTasks, setAvailableTasks] = useState<TaskItem[]>([]);
  const [historyTasks, setHistoryTasks] = useState<TaskItem[]>([]);
  const [movements, setMovements] = useState<WalletMovement[]>([]);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [balRes, limRes, availRes, histRes, movRes, socRes] = await Promise.all([
        apiClient.get<WalletBalance>('/tasks/wallet/balance'),
        apiClient.get<DailyLimitStatus>('/tasks/daily-limit'),
        apiClient.get<TaskListResponse>('/tasks/available'),
        apiClient.get<TaskListResponse>('/tasks/history'),
        apiClient.get<WalletMovement[] | { movements?: WalletMovement[] }>(
          '/tasks/wallet/movements',
        ),
        listSocialAccounts(),
      ]);

      const nextTasks = Array.isArray(availRes.tasks) ? availRes.tasks : [];
      const nextHistory = Array.isArray(histRes.tasks) ? histRes.tasks : [];
      const nextMovements = Array.isArray(movRes)
        ? movRes
        : Array.isArray(movRes.movements)
          ? movRes.movements
          : [];
      const nextAccounts = Array.isArray(socRes.accounts) ? socRes.accounts : [];

      setBalance(balRes);
      setDailyLimit(limRes);
      setAvailableTasks(nextTasks);
      setHistoryTasks(nextHistory);
      setMovements(nextMovements);
      setSocialAccounts(nextAccounts);
      setIsOfflineFallback(false);

      writeOfflineCache('wallet_balance', balRes);
      writeOfflineCache('daily_limit', limRes);
      writeOfflineCache('available_tasks', nextTasks);
      writeOfflineCache('history_tasks', nextHistory);
      writeOfflineCache('wallet_movements', nextMovements);
      writeOfflineCache('social_accounts', nextAccounts);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        const cachedBal = readOfflineCache<WalletBalance>('wallet_balance');
        const cachedLim = readOfflineCache<DailyLimitStatus>('daily_limit');
        const cachedTasks = readOfflineCache<TaskItem[]>('available_tasks');
        const cachedHist = readOfflineCache<TaskItem[]>('history_tasks');
        const cachedMov = readOfflineCache<WalletMovement[]>('wallet_movements');
        const cachedSoc = readOfflineCache<SocialAccount[]>('social_accounts');

        if (cachedBal) setBalance(cachedBal.data);
        if (cachedLim) setDailyLimit(cachedLim.data);
        if (cachedTasks) setAvailableTasks(cachedTasks.data);
        if (cachedHist) setHistoryTasks(cachedHist.data);
        if (cachedMov) setMovements(cachedMov.data);
        if (cachedSoc) setSocialAccounts(cachedSoc.data);
        setIsOfflineFallback(true);
      } else if (err instanceof ApiError && err.status !== 401) {
        showToast('error', err.message);
      }
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setLogoutModalOpen(false);
  };

  const handleSelectTab = useCallback(
    (tab: DashboardTab) => {
      if (tab === 'accounts') {
        setAccountsMode('list');
      }
      navigate(TAB_TO_PATH[tab]);
    },
    [navigate],
  );

  if (!user) return null;

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    mobileLabel: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Inicio', mobileLabel: 'Inicio', path: '/dashboard', icon: Home },
    { id: 'tasks', label: 'Tareas', mobileLabel: 'Tareas', path: '/tasks', icon: CheckSquare },
    {
      id: 'accounts',
      label: 'Cuentas Sociales',
      mobileLabel: 'Cuentas',
      path: '/social-accounts',
      icon: AtSign,
    },
    { id: 'history', label: 'Historial', mobileLabel: 'Historial', path: '/history', icon: History },
    { id: 'wallet', label: 'Billetera', mobileLabel: 'Billetera', path: '/wallet', icon: Wallet },
  ];

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#1A1A2E] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between bg-white border-r border-slate-200 p-6 sticky top-0 h-screen">
        <div>
          <Link to="/dashboard" aria-label="Inicio AM NEXO" className="inline-flex">
            <BrandLogo size="md" />
          </Link>

          <nav aria-label="Navegación principal" className="mt-8 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0066CC]/10 text-[#0066CC]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#1A1A2E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-slate-100 space-y-3">
          <div className="px-1">
            <p className="text-sm font-semibold text-[#1A1A2E] truncate">{user.display_name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-sm font-medium flex items-center gap-2.5 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between">
        <Link to="/dashboard" aria-label="Inicio AM NEXO" className="inline-flex">
          <BrandLogo size="sm" compact />
        </Link>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          aria-label="Cerrar sesión"
          className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Salir</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 py-6 pb-24 sm:px-8 lg:px-10 lg:py-8 lg:pb-10">
        <div className="max-w-5xl mx-auto">
          <Suspense fallback={<ViewLoadingFallback />}>
            {activeTab === 'home' && (
              <HomeDashboard
                user={user}
                balance={balance}
                dailyLimit={dailyLimit}
                availableTasks={availableTasks}
                socialAccounts={socialAccounts}
                loading={loadingData}
                isOfflineFallback={isOfflineFallback}
                onSelectTask={setSelectedTask}
                onNavigateTab={handleSelectTab}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView
                tasks={availableTasks}
                dailyLimit={dailyLimit}
                loading={loadingData}
                onSelectTask={setSelectedTask}
              />
            )}

            {activeTab === 'accounts' &&
              (accountsMode === 'connect' ? (
                <ConnectAccountForm
                  existingAccounts={socialAccounts}
                  onConnected={loadDashboardData}
                  onCancel={() => setAccountsMode('list')}
                  onToast={showToast}
                />
              ) : (
                <SocialAccountsList
                  accounts={socialAccounts}
                  loading={loadingData}
                  onRefresh={loadDashboardData}
                  onOpenConnect={() => setAccountsMode('connect')}
                  onToast={showToast}
                />
              ))}

            {activeTab === 'history' && (
              <TaskHistoryView historyTasks={historyTasks} loading={loadingData} />
            )}

            {activeTab === 'wallet' && (
              <WalletView balance={balance} movements={movements} loading={loadingData} />
            )}
          </Suspense>
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-full flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#0066CC]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <TaskDetailModal
        task={selectedTask}
        dailyRemaining={dailyLimit.remaining}
        onClose={() => setSelectedTask(null)}
        onSubmitted={loadDashboardData}
        onToast={showToast}
      />

      <LogoutConfirmModal
        open={logoutModalOpen}
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};

export default AppShell;
