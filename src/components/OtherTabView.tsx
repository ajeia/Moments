import React from 'react';
import {
  Bookmark,
  Camera,
  DatabaseBackup,
  History,
  Lightbulb,
  Settings,
  Tags,
  Trash2,
} from 'lucide-react';
import { CURRENT_APP_VERSION } from '../data/releases';
import { AppSettings, OtherToolId } from '../types';

export const OTHER_TOOL_META: Record<
  OtherToolId,
  {
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  moments: {
    label: 'Моменты',
    description: 'Фото и заметки',
    icon: Camera,
  },
  recommendations: {
    label: 'Закладки',
    description: 'Скриншоты и ссылки',
    icon: Bookmark,
  },
  wishes: {
    label: 'Пожелания',
    description: 'Идеи для приложения',
    icon: Lightbulb,
  },
  trash: {
    label: 'Корзина',
    description: 'Удалённые записи',
    icon: Trash2,
  },
  categories: {
    label: 'Категории',
    description: 'Списки и порядок',
    icon: Tags,
  },
  backup: {
    label: 'Импорт и экспорт',
    description: 'Резервная копия',
    icon: DatabaseBackup,
  },
  releases: {
    label: 'О релизах',
    description: `Версия ${CURRENT_APP_VERSION}`,
    icon: History,
  },
};

interface OtherTabViewProps {
  settings: AppSettings;
  trashCount: number;
  activeWishesCount: number;
  onOpenTool: (tool: OtherToolId) => void;
  onOpenNavigationSettings: () => void;
}

export const OtherTabView: React.FC<OtherTabViewProps> = ({
  settings,
  trashCount,
  activeWishesCount,
  onOpenTool,
  onOpenNavigationSettings,
}) => {
  const navSet = new Set(settings.mainNavTabs);
  const hiddenSet = new Set(settings.hiddenOtherTools);

  const visibleTools = settings.otherToolsOrder.filter(
    (id) => !navSet.has(id) && !hiddenSet.has(id)
  );

  if (visibleTools.length === 0) {
    return (
      <div className="py-16 px-4 text-center space-y-4">
        <p className="text-sm font-medium text-[#232642]">
          Все разделы вынесены или скрыты
        </p>
        <button
          type="button"
          onClick={onOpenNavigationSettings}
          className="min-h-[42px] px-4 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Settings className="w-4 h-4" />
          <span>Настроить разделы</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {visibleTools.map((toolId) => {
          const meta = OTHER_TOOL_META[toolId];
          const Icon = meta.icon;
          const badge =
            toolId === 'trash' && trashCount > 0 ? String(trashCount) : undefined;
          const iconBadge =
            toolId === 'wishes' && activeWishesCount > 0
              ? activeWishesCount > 99
                ? '99+'
                : String(activeWishesCount)
              : undefined;

          return (
            <button
              key={toolId}
              type="button"
              onClick={() => onOpenTool(toolId)}
              className="group relative flex flex-col items-start gap-3 p-4 rounded-2xl bg-white border border-[#B8AEE3]/45 hover:border-[#838BCC] hover:bg-[#F7F6FC] text-left transition-colors active:scale-[0.98]"
            >
              <div className="w-full flex items-start justify-between gap-2">
                <div className="relative w-10 h-10 rounded-xl bg-[#838BCC]/12 group-hover:bg-[#838BCC]/20 flex items-center justify-center text-[#838BCC] transition-colors">
                  <Icon className="w-5 h-5" />
                  {iconBadge && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#838BCC] text-[#FEFDF9] text-[10px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-white">
                      {iconBadge}
                    </span>
                  )}
                </div>
                {badge && (
                  <span className="px-2 py-0.5 rounded-lg bg-[#838BCC]/15 text-[#232642] text-xs font-semibold tabular-nums">
                    {badge}
                  </span>
                )}
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="font-display text-sm sm:text-[15px] font-semibold text-[#232642] truncate">
                  {meta.label}
                </div>
                <div className="text-xs text-[#5D6182] truncate">
                  {meta.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
