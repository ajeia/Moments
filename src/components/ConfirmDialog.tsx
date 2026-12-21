import React from 'react';
import { useBackLayer } from '../utils/backNavigation';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Удалить',
  cancelLabel = 'Отмена',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  useBackLayer(open, onCancel);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#232642]/50 backdrop-blur-xs p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl p-5 space-y-4"
      >
        <div className="space-y-1.5">
          <h3 className="font-display text-base font-semibold text-[#232642]">
            {title}
          </h3>
          <p className="text-sm text-[#5D6182] leading-relaxed">{description}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#B8AEE3]/55 bg-white hover:bg-[#B8AEE3]/10 text-sm font-semibold text-[#232642] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] rounded-xl text-sm font-semibold text-white transition-colors ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#838BCC] hover:bg-[#6E76BF]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
