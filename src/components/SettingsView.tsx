import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  History,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CURRENT_APP_VERSION, RELEASE_NOTES } from '../data/releases';
import {
  createId,
  DEFAULT_MAIN_NAV_TABS,
  DEFAULT_OTHER_TOOLS_ORDER,
  normalizeStartTab,
} from '../db/storage';
import {
  AppSettings,
  BackupPayload,
  MomentItem,
  NavSectionId,
  OtherToolId,
  RecommendationCategory,
  RecommendationItem,
  TrashEntry,
  WishItem,
} from '../types';
import { useBackLayer } from '../utils/backNavigation';
import { formatDeletedAtRu } from '../utils/date';
import { ConfirmDialog } from './ConfirmDialog';
import { OTHER_TOOL_META } from './OtherTabView';
import { PWAInstallButton } from './PWAInstallButton';

export type SettingsSection =
  | 'sections'
  | 'categories'
  | 'tags'
  | 'trash'
  | 'data'
  | 'releases';

const EMOJI_SUGGESTIONS = [
  '🎬',
  '📚',
  '📍',
  '✈️',
  '🎓',
  '🏫',
  '💼',
  '📖',
  '✏️',
  '🌍',
  '🗺️',
  '🏨',
  '🖼️',
  '☕',
  '🍽️',
  '💡',
  '🛍️',
  '🌳',
  '🧸',
  '🌿',
  '✨',
];

const VISIBLE_TAG_PRESETS = [
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
  { value: 8, label: '8' },
  { value: 10, label: '10' },
  { value: 0, label: 'Все' },
];

function getNavLabel(id: NavSectionId): string {
  if (id === 'other') return 'Другое';
  return OTHER_TOOL_META[id].label;
}

interface ExportSelection {
  moments: boolean;
  recommendations: boolean;
  wishes: boolean;
  trash: boolean;
  settings: boolean;
}

interface SettingsViewProps {
  isOpen: boolean;
  initialSection?: SettingsSection;
  settings: AppSettings;
  moments: MomentItem[];
  recommendations: RecommendationItem[];
  wishes: WishItem[];
  trash: TrashEntry[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onImportBackup: (mode: 'replace' | 'merge', payload: BackupPayload) => Promise<void>;
  onRestoreTrash: (entryId: string) => Promise<void>;
  onDeleteTrashForever: (entryId: string) => Promise<void>;
  onClearTrash: () => Promise<void>;
  onClose: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  isOpen,
  initialSection = 'sections',
  settings,
  moments,
  recommendations,
  wishes,
  trash,
  onSaveSettings,
  onImportBackup,
  onRestoreTrash,
  onDeleteTrashForever,
  onClearTrash,
  onClose,
}) => {
  const [section, setSection] = useState<Exclude<SettingsSection, 'releases'>>(
    initialSection === 'releases' ? 'sections' : initialSection
  );
  const [showReleasesModal, setShowReleasesModal] = useState(
    initialSection === 'releases'
  );
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportSel, setExportSel] = useState<ExportSelection>({
    moments: true,
    recommendations: true,
    wishes: true,
    trash: true,
    settings: true,
  });
  const [newEmoji, setNewEmoji] = useState('🎬');
  const [newName, setNewName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [confirmClearTrash, setConfirmClearTrash] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  useBackLayer(isOpen, onClose);
  useBackLayer(isOpen && showReleasesModal, () => setShowReleasesModal(false));
  useBackLayer(isOpen && showExportModal, () => setShowExportModal(false));
  useBackLayer(isOpen && Boolean(pendingImport), () => setPendingImport(null));
  useBackLayer(isOpen && confirmClearTrash, () => setConfirmClearTrash(false));

  React.useEffect(() => {
    if (isOpen) {
      if (initialSection === 'releases') {
        setShowReleasesModal(true);
      } else {
        setSection(initialSection);
        setShowReleasesModal(false);
      }
      setStatusMessage(null);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const sortedCategories = [...settings.categories].sort((a, b) => a.order - b.order);
  const bookmarkTags = settings.bookmarkTags || [];
  const mainNavTabs = settings.mainNavTabs?.length
    ? settings.mainNavTabs
    : DEFAULT_MAIN_NAV_TABS;
  const otherToolsOrder = settings.otherToolsOrder?.length
    ? settings.otherToolsOrder
    : DEFAULT_OTHER_TOOLS_ORDER;
  const hiddenSet = new Set(settings.hiddenOtherTools || []);
  const navSet = new Set(mainNavTabs);

  const toolsInOther = otherToolsOrder.filter((id) => !navSet.has(id));

  // --- Navigation / Sections handlers ---
  const handleSetSectionPlacement = async (
    id: OtherToolId,
    placement: 'tab' | 'other'
  ) => {
    let nextTabs = [...mainNavTabs];
    if (placement === 'tab') {
      if (!nextTabs.includes(id)) {
        const otherIdx = nextTabs.indexOf('other');
        if (otherIdx >= 0) {
          nextTabs.splice(otherIdx, 0, id);
        } else {
          nextTabs.push(id, 'other');
        }
      }
    } else {
      nextTabs = nextTabs.filter((t) => t !== id);
      if (!nextTabs.includes('other')) {
        nextTabs.push('other');
      }
    }
    const nextHidden =
      placement === 'tab'
        ? settings.hiddenOtherTools.filter((h) => h !== id)
        : settings.hiddenOtherTools;

    await onSaveSettings({
      ...settings,
      mainNavTabs: nextTabs,
      hiddenOtherTools: nextHidden,
      startTab: normalizeStartTab(settings.startTab, nextTabs),
    });
  };

  const handleMoveNavTab = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= mainNavTabs.length) return;
    const next = [...mainNavTabs];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await onSaveSettings({
      ...settings,
      mainNavTabs: next,
    });
  };

  const handleToggleHiddenTool = async (id: OtherToolId) => {
    const nextHidden = hiddenSet.has(id)
      ? settings.hiddenOtherTools.filter((h) => h !== id)
      : [...settings.hiddenOtherTools, id];
    await onSaveSettings({
      ...settings,
      hiddenOtherTools: nextHidden,
    });
  };

  const handleMoveOtherTool = async (id: OtherToolId, delta: -1 | 1) => {
    const currentPos = toolsInOther.indexOf(id);
    const targetPos = currentPos + delta;
    if (currentPos < 0 || targetPos < 0 || targetPos >= toolsInOther.length) return;
    const swapWithId = toolsInOther[targetPos];
    const nextOrder = [...otherToolsOrder];
    const idxA = nextOrder.indexOf(id);
    const idxB = nextOrder.indexOf(swapWithId);
    if (idxA < 0 || idxB < 0) return;
    [nextOrder[idxA], nextOrder[idxB]] = [nextOrder[idxB], nextOrder[idxA]];
    await onSaveSettings({
      ...settings,
      otherToolsOrder: nextOrder,
    });
  };

  // --- Categories handlers ---
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const nextCat: RecommendationCategory = {
      id: createId('cat'),
      name: trimmed,
      emoji: newEmoji || '✨',
      order: sortedCategories.length,
    };
    await onSaveSettings({
      ...settings,
      categories: [...sortedCategories, nextCat],
    });
    setNewName('');
  };

  const handleMoveCategory = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedCategories.length) return;
    const next = [...sortedCategories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await onSaveSettings({
      ...settings,
      categories: next.map((c, i) => ({ ...c, order: i })),
    });
  };

  const handleDeleteCategory = async (catId: string) => {
    if (sortedCategories.length <= 1) return;
    const next = sortedCategories
      .filter((c) => c.id !== catId)
      .map((c, i) => ({ ...c, order: i }));
    await onSaveSettings({ ...settings, categories: next });
  };

  // --- Bookmark Tags handlers ---
  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const exists = bookmarkTags.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setNewTagName('');
      return;
    }
    await onSaveSettings({
      ...settings,
      bookmarkTags: [...bookmarkTags, trimmed],
    });
    setNewTagName('');
  };

  const handleMoveTag = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= bookmarkTags.length) return;
    const next = [...bookmarkTags];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await onSaveSettings({
      ...settings,
      bookmarkTags: next,
    });
  };

  const handleDeleteTag = async (tag: string) => {
    await onSaveSettings({
      ...settings,
      bookmarkTags: bookmarkTags.filter((t) => t !== tag),
    });
  };

  // --- Backup handlers ---
  const handlePerformExport = () => {
    const payload: BackupPayload = {
      version: 2,
      exportedAt: Date.now(),
    };
    if (exportSel.moments) payload.moments = moments;
    if (exportSel.recommendations) payload.recommendations = recommendations;
    if (exportSel.wishes) payload.wishes = wishes;
    if (exportSel.trash) payload.trash = trash;
    if (exportSel.settings) payload.settings = settings;

    setShowExportModal(false);

    const jsonContent = JSON.stringify(payload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `my-archive-backup-${dateStamp}.json`;
    const bridge = (
      window as unknown as {
        AndroidBridge?: { saveBackup?: (name: string, content: string) => void };
      }
    ).AndroidBridge;
    if (bridge?.saveBackup) {
      bridge.saveBackup(filename, jsonContent);
      setStatusMessage('Выберите папку для сохранения резервной копии');
      return;
    }
    const blob = new Blob([jsonContent], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Резервная копия сохранена в файл JSON');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object') {
        setStatusMessage('Файл не похож на резервную копию');
        return;
      }
      setPendingImport(parsed);
    } catch {
      setStatusMessage('Не удалось прочитать JSON-файл');
    }
  };

  const confirmImport = async (mode: 'replace' | 'merge') => {
    if (!pendingImport) return;
    const payload = pendingImport;
    setPendingImport(null);
    await onImportBackup(mode, payload);
    setStatusMessage(
      mode === 'replace'
        ? 'Данные восстановлены из резервной копии'
        : 'Записи из резервной копии добавлены'
    );
  };

  const totalBytesApprox =
    JSON.stringify(moments).length +
    JSON.stringify(recommendations).length +
    JSON.stringify(wishes).length;
  const approxMb = (totalBytesApprox / (1024 * 1024)).toFixed(1);
  const nothingSelectedToExport =
    !exportSel.moments &&
    !exportSel.recommendations &&
    !exportSel.wishes &&
    !exportSel.trash &&
    !exportSel.settings;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#232642]/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Настройки"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[600px] max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#B8AEE3]/70" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#B8AEE3]/30">
          <h2 className="font-display text-lg font-semibold text-[#232642]">
            Настройки
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowReleasesModal(true)}
              className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/15 inline-flex items-center gap-1.5 transition-colors tabular-nums"
              title="История обновлений"
            >
              <History className="w-3.5 h-3.5 text-[#838BCC]" />
              <span>v{CURRENT_APP_VERSION}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15 transition-colors"
              aria-label="Закрыть"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-3.5 sm:px-5 pt-2.5 pb-2 border-b border-[#B8AEE3]/20">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2F1F8]">
            {(
              [
                { id: 'sections', label: 'Разделы', count: 0 },
                { id: 'categories', label: 'Категории', count: 0 },
                { id: 'tags', label: 'Теги', count: 0 },
                { id: 'trash', label: 'Корзина', count: trash.length },
                { id: 'data', label: 'Бэкап', count: 0 },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSection(tab.id);
                  setStatusMessage(null);
                }}
                className={`flex-auto min-h-[34px] px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap tabular-nums inline-flex items-center justify-center gap-1 ${
                  section === tab.id
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#838BCC]/18 text-[#232642] text-[10px] font-semibold leading-none inline-flex items-center justify-center tabular-nums">
                    {tab.count > 99 ? '99+' : tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {section === 'sections' && (
            <div className="space-y-5">
              {/* Active main tabs order */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#5D6182]">
                  Порядок нижних и верхних вкладок
                </div>
                <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                  {mainNavTabs.map((tabId, idx) => (
                    <div
                      key={tabId}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <span className="text-sm font-medium text-[#232642] truncate">
                        {getNavLabel(tabId)}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveNavTab(idx, -1)}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                          aria-label="Выше"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === mainNavTabs.length - 1}
                          onClick={() => void handleMoveNavTab(idx, 1)}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                          aria-label="Ниже"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        {tabId !== 'other' && (
                          <button
                            type="button"
                            onClick={() => void handleSetSectionPlacement(tabId, 'other')}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/15"
                            aria-label="Перенести в «Другое»"
                            title="Перенести в «Другое»"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Placement toggle for every functional section */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#5D6182]">
                  Где показывать разделы
                </div>
                <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                  {DEFAULT_OTHER_TOOLS_ORDER.map((toolId) => {
                    const isTab = navSet.has(toolId);
                    const meta = OTHER_TOOL_META[toolId];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={toolId}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-[#838BCC] shrink-0" />
                          <span className="text-sm font-medium text-[#232642] truncate">
                            {meta.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F2F1F8] shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleSetSectionPlacement(toolId, 'tab')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                              isTab
                                ? 'bg-white text-[#232642] shadow-xs'
                                : 'text-[#5D6182] hover:text-[#232642]'
                            }`}
                          >
                            Вкладка
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSetSectionPlacement(toolId, 'other')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                              !isTab
                                ? 'bg-white text-[#232642] shadow-xs'
                                : 'text-[#5D6182] hover:text-[#232642]'
                            }`}
                          >
                            В Другое
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Order & Visibility of tiles inside Другое */}
              {toolsInOther.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#5D6182]">
                    Плитки во вкладке «Другое»
                  </div>
                  <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                    {toolsInOther.map((toolId, idx) => {
                      const isHidden = hiddenSet.has(toolId);
                      const meta = OTHER_TOOL_META[toolId];
                      return (
                        <div
                          key={toolId}
                          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                            isHidden ? 'opacity-55' : ''
                          }`}
                        >
                          <span className="text-sm font-medium text-[#232642] truncate">
                            {meta.label}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleHiddenTool(toolId)}
                              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                                isHidden
                                  ? 'text-[#5D6182] hover:bg-[#B8AEE3]/15'
                                  : 'text-[#838BCC] hover:bg-[#838BCC]/10'
                              }`}
                              title={isHidden ? 'Скрыт в «Другом»' : 'Виден в «Другом»'}
                            >
                              {isHidden ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Скрыта</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Видна</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => void handleMoveOtherTool(toolId, -1)}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                              aria-label="Выше"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === toolsInOther.length - 1}
                              onClick={() => void handleMoveOtherTool(toolId, 1)}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                              aria-label="Ниже"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Start Tab */}
              <div className="space-y-2 pt-2 border-t border-[#B8AEE3]/25">
                <div className="text-xs font-semibold text-[#5D6182]">
                  Стартовый раздел
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mainNavTabs.map((tabId) => (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() =>
                        void onSaveSettings({ ...settings, startTab: tabId })
                      }
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                        settings.startTab === tabId
                          ? 'bg-[#838BCC] text-white'
                          : 'bg-white border border-[#B8AEE3]/50 text-[#232642] hover:bg-[#B8AEE3]/15'
                      }`}
                    >
                      {getNavLabel(tabId)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'categories' && (
            <div className="space-y-4">
              <form onSubmit={handleAddCategory} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    aria-label="Название категории"
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span className="hidden sm:inline">Добавить</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_SUGGESTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setNewEmoji(emoji)}
                      className={`w-9 h-9 rounded-lg text-base flex items-center justify-center transition-colors ${
                        newEmoji === emoji
                          ? 'bg-[#838BCC]/20 ring-1 ring-[#838BCC]'
                          : 'bg-white border border-[#B8AEE3]/35 hover:bg-[#B8AEE3]/10'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </form>

              <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                {sortedCategories.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg shrink-0">{cat.emoji}</span>
                      <span className="text-sm font-medium text-[#232642] truncate">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveCategory(idx, -1)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                        aria-label="Выше"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedCategories.length - 1}
                        onClick={() => void handleMoveCategory(idx, 1)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                        aria-label="Ниже"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={sortedCategories.length <= 1}
                        onClick={() => void handleDeleteCategory(cat.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                        aria-label="Удалить категорию"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'tags' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#5D6182]">
                  Отображать сначала тегов
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {VISIBLE_TAG_PRESETS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        void onSaveSettings({ ...settings, visibleTagsCount: opt.value })
                      }
                      className={`min-h-[34px] min-w-[40px] px-2.5 rounded-xl text-xs font-semibold transition-colors tabular-nums ${
                        settings.visibleTagsCount === opt.value
                          ? 'bg-[#838BCC] text-white'
                          : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddTag} className="flex gap-2">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  aria-label="Новый тег"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Добавить</span>
                </button>
              </form>

              {bookmarkTags.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#5D6182]">
                  Тегов пока нет
                </div>
              ) : (
                <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                  {bookmarkTags.map((tag, idx) => (
                    <div
                      key={tag}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <span className="text-sm font-medium text-[#232642] truncate">
                        #{tag}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveTag(idx, -1)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                          aria-label="Выше"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === bookmarkTags.length - 1}
                          onClick={() => void handleMoveTag(idx, 1)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15 disabled:opacity-30"
                          aria-label="Ниже"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTag(tag)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:text-red-600 hover:bg-red-50"
                          aria-label="Удалить тег"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'trash' && (
            <div className="space-y-3">
              {trash.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-medium text-[#232642]">Корзина пуста</p>
                  <p className="text-xs text-[#5D6182]">
                    Удалённые записи сначала попадают сюда.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#5D6182] tabular-nums">
                      Записей в корзине: {trash.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmClearTrash(true)}
                      className="text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      Очистить корзину
                    </button>
                  </div>

                  <div className="divide-y divide-[#B8AEE3]/25 border border-[#B8AEE3]/40 rounded-2xl bg-white overflow-hidden">
                    {trash.map((entry) => {
                      const label =
                        entry.kind === 'moment'
                          ? 'Момент'
                          : entry.kind === 'wish'
                            ? 'Пожелание'
                            : entry.categoryName || 'Закладка';
                      const title =
                        entry.kind === 'wish'
                          ? entry.item.text.slice(0, 60)
                          : entry.item.title ||
                            entry.item.comment?.slice(0, 60) ||
                            'Без текста';
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-medium text-[#232642] truncate">
                              {title}
                            </p>
                            <p className="text-xs text-[#5D6182] tabular-nums">
                              {label} · удалено {formatDeletedAtRu(entry.deletedAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void onRestoreTrash(entry.id)}
                              className="min-h-[38px] px-2.5 rounded-xl bg-[#838BCC]/12 hover:bg-[#838BCC]/20 text-[#232642] text-xs font-medium inline-flex items-center gap-1"
                              title="Восстановить"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-[#838BCC]" />
                              <span className="hidden sm:inline">Вернуть</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteTrashForever(entry.id)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#5D6182] hover:text-red-600 hover:bg-red-50"
                              aria-label="Удалить навсегда"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {section === 'data' && (
            <div className="space-y-5">
              {/* Preferences */}
              <div className="space-y-2 pb-4 border-b border-[#B8AEE3]/25">
                <h3 className="text-xs font-semibold text-[#5D6182]">
                  Архив в списках
                </h3>

                <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                  <span className="text-sm text-[#232642]">Показывать архивные моменты</span>
                  <input
                    type="checkbox"
                    checked={settings.showArchivedMoments}
                    onChange={(e) =>
                      void onSaveSettings({
                        ...settings,
                        showArchivedMoments: e.target.checked,
                      })
                    }
                    className="w-4.5 h-4.5 accent-[#838BCC] rounded"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                  <span className="text-sm text-[#232642]">Показывать архив закладок</span>
                  <input
                    type="checkbox"
                    checked={settings.showArchivedRecommendations}
                    onChange={(e) =>
                      void onSaveSettings({
                        ...settings,
                        showArchivedRecommendations: e.target.checked,
                      })
                    }
                    className="w-4.5 h-4.5 accent-[#838BCC] rounded"
                  />
                </label>
              </div>

              {/* Backup export/import */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-[#5D6182]">
                    Локальное хранилище и резервная копия
                  </h3>
                  <p className="text-xs text-[#5D6182] leading-relaxed tabular-nums">
                    Хранилище на устройстве (IndexedDB): {moments.length} моментов ·{' '}
                    {recommendations.length} закладок · {wishes.length} пожеланий · ~
                    {approxMb} МБ.
                  </p>
                </div>

                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportFile}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Экспорт JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#B8AEE3]/60 bg-white hover:bg-[#B8AEE3]/15 text-[#232642] text-sm font-semibold transition-colors"
                  >
                    <Upload className="w-4 h-4 text-[#838BCC]" />
                    <span>Импорт JSON</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowReleasesModal(true)}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#B8AEE3]/45 bg-white hover:bg-[#B8AEE3]/10 text-[#232642] text-xs font-medium transition-colors"
                >
                  <History className="w-4 h-4 text-[#838BCC]" />
                  <span>О релизах (версия {CURRENT_APP_VERSION})</span>
                </button>

                <PWAInstallButton />

                {statusMessage && (
                  <p className="text-xs font-medium text-[#232642] bg-[#838BCC]/12 px-3 py-2 rounded-xl">
                    {statusMessage}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selective Export Modal */}
      {showExportModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowExportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-[#232642]">
              Что включить в экспорт?
            </h3>
            <div className="space-y-2.5">
              {(
                [
                  { key: 'moments', label: `Моменты (${moments.length})` },
                  { key: 'recommendations', label: `Закладки (${recommendations.length})` },
                  { key: 'wishes', label: `Пожелания (${wishes.length})` },
                  { key: 'trash', label: `Корзина (${trash.length})` },
                  { key: 'settings', label: 'Настройки, категории и теги' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#B8AEE3]/35 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={exportSel[item.key]}
                    onChange={(e) =>
                      setExportSel((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="w-4.5 h-4.5 accent-[#838BCC] rounded"
                  />
                  <span className="text-sm text-[#232642] tabular-nums">{item.label}</span>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="min-h-[42px] rounded-xl border border-[#B8AEE3]/55 bg-white text-sm font-semibold text-[#232642]"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={nothingSelectedToExport}
                onClick={handlePerformExport}
                className="min-h-[42px] rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold disabled:opacity-50"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Release Notes Modal */}
      {showReleasesModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowReleasesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#B8AEE3]/30">
              <h3 className="font-display text-base font-semibold text-[#232642]">
                О релизах
              </h3>
              <button
                type="button"
                onClick={() => setShowReleasesModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15"
                aria-label="Закрыть"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {RELEASE_NOTES.map((rel, idx) => (
                <div
                  key={rel.version}
                  className="p-4 rounded-2xl bg-white border border-[#B8AEE3]/40 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#232642] tabular-nums">
                        Версия {rel.version}
                      </span>
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#838BCC]/15 text-[#232642] text-[10px] font-semibold">
                          Текущая
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#5D6182] tabular-nums">{rel.date}</span>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#232642]/90 leading-relaxed list-disc pl-4">
                    {rel.changes.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Import Mode Dialog */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPendingImport(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-[#232642]">
                Как импортировать копию?
              </h3>
              <p className="text-xs text-[#5D6182] leading-relaxed tabular-nums">
                В файле: {pendingImport.moments?.length || 0} моментов,{' '}
                {pendingImport.recommendations?.length || 0} закладок и{' '}
                {pendingImport.wishes?.length || 0} пожеланий.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void confirmImport('merge')}
                className="w-full min-h-[44px] rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold"
              >
                Объединить с текущими
              </button>
              <button
                type="button"
                onClick={() => void confirmImport('replace')}
                className="w-full min-h-[44px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold"
              >
                Заменить всё полностью
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="w-full min-h-[42px] rounded-xl text-sm font-medium text-[#5D6182] hover:bg-[#B8AEE3]/15"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearTrash}
        title="Очистить корзину?"
        description="Все записи в корзине будут удалены без возможности восстановления."
        confirmLabel="Очистить"
        onConfirm={() => {
          setConfirmClearTrash(false);
          void onClearTrash();
        }}
        onCancel={() => setConfirmClearTrash(false)}
      />
    </div>
  );
};
