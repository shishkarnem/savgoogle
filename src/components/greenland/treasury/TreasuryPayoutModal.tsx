import React from 'react';
import { CreditCard, CheckCircle2, Send } from 'lucide-react';

interface TreasuryPayoutModalProps {
  showPayoutModal: boolean;
  setShowPayoutModal: (v: boolean) => void;
  payoutSuccess: string;
  payoutMethod: 'sbp' | 'account' | 'crypto';
  setPayoutMethod: (m: 'sbp' | 'account' | 'crypto') => void;
  payoutAmount: string;
  setPayoutAmount: (v: string) => void;
  payoutRequisites: string;
  setPayoutRequisites: (v: string) => void;
  totalPending: number;
  isSubmittingPayout: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const TreasuryPayoutModal: React.FC<TreasuryPayoutModalProps> = ({
  showPayoutModal,
  setShowPayoutModal,
  payoutSuccess,
  payoutMethod,
  setPayoutMethod,
  payoutAmount,
  setPayoutAmount,
  payoutRequisites,
  setPayoutRequisites,
  totalPending,
  isSubmittingPayout,
  onSubmit,
}) => {
  if (!showPayoutModal) return null;

  return (
    <div
      className="fixed inset-0 z-[250] bg-transparent flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) setShowPayoutModal(false);
      }}
    >
      <div className="liquid-bubble-plate border border-amber-400/40 rounded-3xl p-6 md:p-8 max-w-lg w-full relative overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)] backdrop-blur-2xl my-auto">
        <span className="liquid-bubble-glare" />

        <div className="flex items-center justify-between mb-4 relative z-10">
          <h3 className="text-xl font-bold text-white flex items-center gap-2">
            <CreditCard className="text-amber-400" />
            <span>Запрос на выплату вознаграждения</span>
          </h3>
          <button
            onClick={() => setShowPayoutModal(false)}
            className="text-zinc-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            ✕
          </button>
        </div>

        {payoutSuccess ? (
          <div className="p-4 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-sm space-y-2 relative z-10 text-center">
            <CheckCircle2 size={32} className="mx-auto text-amber-400" />
            <p className="font-semibold text-base">{payoutSuccess}</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4 relative z-10">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Способ получения средств:
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPayoutMethod('sbp')}
                  className={`p-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer text-center ${
                    payoutMethod === 'sbp'
                      ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300'
                      : 'bg-black/50 text-zinc-300 border-white/10 hover:border-amber-400/40'
                  }`}
                >
                  СБП / Карта
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMethod('account')}
                  className={`p-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer text-center ${
                    payoutMethod === 'account'
                      ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300'
                      : 'bg-black/50 text-zinc-300 border-white/10 hover:border-amber-400/40'
                  }`}
                >
                  Р/С (ИП/СЗ)
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMethod('crypto')}
                  className={`p-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer text-center ${
                    payoutMethod === 'crypto'
                      ? 'liquid-bubble-gold text-amber-950 font-bold border-amber-300'
                      : 'bg-black/50 text-zinc-300 border-white/10 hover:border-amber-400/40'
                  }`}
                >
                  USDT / TON
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1">
                Сумма вывода (₽)
              </label>
              <input
                type="text"
                placeholder={`Например: ${totalPending || 50000}`}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400"
              />
              <p className="text-sm text-zinc-400 mt-1">
                Доступно к выводу: {totalPending.toLocaleString('ru-RU')} ₽
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1">
                Реквизиты для зачисления <span className="text-amber-400">*</span>
              </label>
              <textarea
                required
                rows={3}
                placeholder={
                  payoutMethod === 'sbp'
                    ? '+7 (999) 000-00-00 (Тинькофф / Сбербанк)'
                    : payoutMethod === 'account'
                      ? 'ИНН, БИК банка, Номер расчетного счета'
                      : 'Адрес кошелька TRC20 или TON'
                }
                value={payoutRequisites}
                onChange={(e) => setPayoutRequisites(e.target.value)}
                className="w-full px-3.5 py-2 bg-black/50 border border-amber-400/30 rounded-xl text-white text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="submit"
                disabled={isSubmittingPayout}
                className="liquid-bubble-gold text-amber-950 font-bold flex-1 py-2.5 rounded-xl text-sm border border-amber-300 shadow-md flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95 transition-all"
              >
                <Send size={15} />
                <span>{isSubmittingPayout ? 'Отправка...' : 'Отправить заявку'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPayoutModal(false)}
                className="liquid-bubble-secondary px-4 py-2.5 rounded-xl text-sm text-zinc-300 hover:text-white border border-white/15 cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
