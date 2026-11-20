import React, { useState, useEffect } from "react";
import { AlertTriangle, HelpCircle, X } from "lucide-react";

export interface LiquidConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  mode?: "confirm" | "prompt";
  defaultValue?: string;
  placeholder?: string;
  secondInputLabel?: string;
  secondDefaultValue?: string;
  secondPlaceholder?: string;
  onConfirm: (value?: string, secondValue?: string) => void | Promise<void>;
  onCancel: () => void;
}

export const LiquidConfirmDialog: React.FC<LiquidConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = "Подтвердить",
  cancelLabel = "Отмена",
  mode = "confirm",
  defaultValue = "",
  placeholder = "",
  secondInputLabel,
  secondDefaultValue = "",
  secondPlaceholder = "",
  onConfirm,
  onCancel,
}) => {
  const [inputValue, setInputValue] = useState(defaultValue);
  const [secondValue, setSecondValue] = useState(secondDefaultValue);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setInputValue(defaultValue);
      setSecondValue(secondDefaultValue);
      setSubmitting(false);
    }
  }, [open, defaultValue, secondDefaultValue]);

  if (!open) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirm(inputValue, secondValue);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 liquid-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div className="liquid-modal-card w-full max-w-md rounded-3xl p-5 sm:p-6 text-white shadow-2xl border border-amber-400/35 relative">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="absolute top-4 right-4 p-2 rounded-full liquid-bubble-secondary text-white/80 hover:text-white transition"
          aria-label="Закрыть"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 mb-4 pr-8">
          <div className="w-10 h-10 rounded-2xl liquid-bubble-secondary flex items-center justify-center shrink-0 border border-amber-400/40">
            {mode === "prompt" ? (
              <HelpCircle className="w-5 h-5 text-amber-300" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-500 bg-clip-text text-transparent text-smoke-anim leading-snug">
              {title}
            </h3>
            <p className="text-sm text-white/85 mt-1.5 leading-relaxed break-words">
              {message}
            </p>
          </div>
        </div>

        {mode === "prompt" && (
          <div className="space-y-3 mb-5">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={placeholder}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/25 focus:border-amber-400/70 outline-none text-sm text-white placeholder:text-white/45"
            />
            {secondInputLabel && (
              <div>
                <label className="block text-sm text-white/75 mb-1.5">
                  {secondInputLabel}
                </label>
                <input
                  type="text"
                  value={secondValue}
                  onChange={(e) => setSecondValue(e.target.value)}
                  placeholder={secondPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/25 focus:border-amber-400/70 outline-none text-sm text-white placeholder:text-white/45"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2.5 rounded-2xl liquid-bubble-secondary text-sm font-medium text-white border border-white/25 hover:border-white/50 transition w-full sm:w-auto"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting || (mode === "prompt" && !inputValue.trim())}
            className="px-5 py-2.5 rounded-2xl liquid-bubble-gold text-sm font-bold text-black transition disabled:opacity-50 w-full sm:w-auto"
          >
            {submitting ? "Выполнение..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
