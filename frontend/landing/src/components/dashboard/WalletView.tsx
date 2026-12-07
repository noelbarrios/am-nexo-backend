import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Info, Wallet } from 'lucide-react';
import type { WalletBalance, WalletMovement } from '../../types/api';
import { formatCurrencyUSD } from '../../utils/validation';

interface WalletViewProps {
  balance: WalletBalance;
  movements: WalletMovement[];
  loading: boolean;
}

export const WalletView: React.FC<WalletViewProps> = ({ balance, movements, loading }) => {
  const [withdrawInfoOpen, setWithdrawInfoOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A2E] tracking-tight">Billetera</h1>
          <p className="mt-1 text-sm text-slate-600">
            Administra tus recompensas verificadas y revisa cada movimiento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWithdrawInfoOpen((prev) => !prev)}
          className="h-11 px-5 rounded-xl bg-[#00C853] hover:bg-[#00A844] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 self-start sm:self-auto transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          <span>Retirar fondos</span>
        </button>
      </div>

      {withdrawInfoOpen && (
        <div
          role="status"
          className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3 text-sm text-slate-700"
        >
          <Info className="w-5 h-5 text-[#0066CC] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#1A1A2E]">
              Retiros disponibles desde $5.00 USD disponibles
            </p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Tu saldo disponible actual es{' '}
              <strong className="font-mono tabular-nums">{formatCurrencyUSD(balance.available)}</strong>.
              Cuando tus tareas en verificación sean aprobadas y alcances el mínimo de retiro, podrás solicitar el envío directo desde aquí.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Disponible</span>
            <Wallet className="w-4 h-4 text-[#0066CC]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1A1A2E]">
            {formatCurrencyUSD(balance.available)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs font-medium text-slate-500">Pendiente de verificación</span>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0066CC]">
            {formatCurrencyUSD(balance.pending)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs font-medium text-slate-500">Total ganado histórico</span>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#008A38]">
            {formatCurrencyUSD(balance.total_earned)}
          </p>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-2xl">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-[#1A1A2E]">Movimientos recientes</h2>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : movements.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#1A1A2E]">Sin movimientos todavía</p>
            <p className="mt-1 text-xs text-slate-500">
              Completa tu primera tarea para ver tus ganancias registradas aquí.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {movements.map((mov) => {
              const isWithdrawal = mov.type.includes('withdrawal') || mov.type.includes('retiro');
              const isPending = mov.type.includes('pending');
              return (
                <li
                  key={mov.id}
                  className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isWithdrawal
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-[#00C853]/12 text-[#008A38]'
                      }`}
                    >
                      {isWithdrawal ? (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1A1A2E] truncate">
                        {mov.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        {isPending ? 'En verificación' : isWithdrawal ? 'Retiro' : 'Acreditado'} ·{' '}
                        {new Date(mov.created_at).toLocaleDateString('es-419', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                      isWithdrawal ? 'text-[#1A1A2E]' : 'text-[#008A38]'
                    }`}
                  >
                    {isWithdrawal ? '-' : '+'}
                    {formatCurrencyUSD(mov.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
