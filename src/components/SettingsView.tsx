import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FolderPlus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createId } from '../db/storage';
import {
  AppSettings,
  BackupPayload,
  MomentItem,
  RecommendationCategory,
  RecommendationItem,
  TrashEntry,
} from '../types';
import { useBackLayer } from '../utils/backNavigation';
import { formatDeletedAtRu } from '../utils/date';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

export type SettingsSection = 'categories' | 'trash' | 'data';

const EMOJI_SUGGESTIONS = [
  '🎬',
  '📺',
  '📚',
  '📍',
  '🎧',
  '✨',
  '☕',
  '🍽️',
  '🎵',
  '🎮',
  '✈️',
  '🖼️',
  '💡',
  '🛍️',
  '🌿',
  '📌',
];

interface SettingsViewProps {
  isOpen: boolean;
  initialSection?: SettingsSection;
  settings: AppSettings;
  moments: MomentItem[];
  recommendations: RecommendationItem[];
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
  initialSection = 'categories',
  settings,
  moments,
  recommendations,
  trash,
  onSaveSettings,
  onImportBackup,
  onRestoreTrash,
  onDeleteTrashForever,
  onClearTrash,
  onClose,
}) => {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [newEmoji, setNewEmoji] = useState('🎬');
  const [newName, setNewName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [confirmClearTrash, setConfirmClearTrash] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  useBackLayer(isOpen && !confirmClearTrash && !pendingImport, onClose);

  React.useEffect(() => {
    if (isOpen) {
      setSection(initialSection);
      setStatusMessage(null);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const sortedCategories = [...settings.categories].sort((a, b) => a.order - b.order);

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

  const handleExportBackup = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: Date.now(),
      moments,
      recommendations,
      trash,
      settings,
    };
    const jsonContent = JSON.stringify(payload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `moments-backup-${dateStamp}.json`;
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
    JSON.stringify(moments).length + JSON.stringify(recommendations).length;
  const approxMb = (totalBytesApprox / (1024 * 1024)).toFixed(1);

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
        className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/50 shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#B8AEE3]/70" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#B8AEE3]/30">
          <h2 className="font-display text-lg font-semibold text-[#232642]">
            Настройки и данные
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15 transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#B8AEE3]/20">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8]">
            {(
              [
                { id: 'categories', label: 'Категории' },
                { id: 'trash', label: `Корзина (${trash.length})` },
                { id: 'data', label: 'Резервная копия' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSection(tab.id);
                  setStatusMessage(null);
                }}
                className={`flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  section === tab.id
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {section === 'categories' && (
            <div className="space-y-4">
              <form onSubmit={handleAddCategory} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Новая категория рекомендаций"
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC]"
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

          {section === 'trash' && (
            <div className="space-y-3">
              {trash.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-medium text-[#232642]">Корзина пуста</p>
                  <p className="text-xs text-[#5D6182]">
                    Удалённые моменты и рекомендации сначала попадают сюда.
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
                        entry.kind === 'moment' ? 'Момент' : entry.categoryName || 'Рекомендация';
                      const title =
                        entry.item.title ||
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
              <div className="space-y-3 pb-4 border-b border-[#B8AEE3]/25">
                <h3 className="text-xs font-semibold text-[#5D6182]">Параметры отображения</h3>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-[#232642]">Стартовый раздел</span>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8]">
                    {(
                      [
                        { id: 'moments', label: 'Моменты' },
                        { id: 'recommendations', label: 'Рекомендации' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          void onSaveSettings({ ...settings, startTab: opt.id })
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          settings.startTab === opt.id
                            ? 'bg-white text-[#232642] shadow-xs'
                            : 'text-[#5D6182]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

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
                  <span className="text-sm text-[#232642]">Показывать архив рекомендаций</span>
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
                    Все записи и сжатые фото хранятся локально в браузере (IndexedDB):{' '}
                    {moments.length} моментов · {recommendations.length} рекомендаций · ~{approxMb} МБ.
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
                    onClick={handleExportBackup}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Скачать бэкап</span>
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
                В файле: {pendingImport.moments?.length || 0} моментов и{' '}
                {pendingImport.recommendations?.length || 0} рекомендаций.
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
