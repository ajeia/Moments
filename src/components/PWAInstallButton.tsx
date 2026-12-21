import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { canInstall, promptInstall } = usePWAInstall();

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#B8AEE3]/60 bg-white hover:bg-[#B8AEE3]/15 text-sm font-medium text-[#232642] transition-colors whitespace-nowrap"
    >
      <Download className="w-4 h-4 text-[#838BCC]" />
      <span>Установить на устройство</span>
    </button>
  );
};
