import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Plus,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { MomentSheet } from './components/MomentSheet';
import { MomentsView } from './components/MomentsView';
import { PhotoLightbox } from './components/PhotoLightbox';
import { RecommendationSheet } from './components/RecommendationSheet';
import { RecommendationsView } from './components/RecommendationsView';
import { SettingsSection, SettingsView } from './components/SettingsView';
import {
  clearTrashStore,
  createId,
  DEFAULT_SETTINGS,
  deleteMomentItem,
  deleteRecommendationItem,
  deleteTrashEntry,
  loadAllData,
  replaceAllData,
  saveMomentItem,
  saveRecommendationItem,
  saveSettings,
  saveTrashEntry,
} from './db/storage';
import {
  AppSettings,
  BackupPayload,
  MainTab,
  MomentItem,
  MomentsViewMode,
  RecommendationItem,
  RecommendationStatus,
  TrashEntry,
} from './types';
import { formatDateTimeRu } from './utils/date';

type UndoToastState = {
  id: number;
  message: string;
  onUndo?: () => Promise<void> | void;
};

type LightboxState = {
  kind: 'moment' | 'recommendation';
  id: string;
  index: number;
};

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [moments, setMoments] = useState<MomentItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<MainTab>('moments');

  // Sheets & modals
  const [isMomentSheetOpen, setIsMomentSheetOpen] = useState(false);
  const [editingMoment, setEditingMoment] = useState<MomentItem | null>(null);
  const [momentDraftFromRec, setMomentDraftFromRec] = useState<{
    title?: string;
    comment: string;
    photos: string[];
  } | null>(null);

  const [isRecSheetOpen, setIsRecSheetOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecommendationItem | null>(null);
  const [recInitialCategoryId, setRecInitialCategoryId] = useState<string | undefined>(
    undefined
  );
  const [recInitialPhotos, setRecInitialPhotos] = useState<string[] | undefined>(undefined);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('categories');

  const [pendingDeleteMoment, setPendingDeleteMoment] = useState<MomentItem | null>(null);
  const [pendingDeleteRec, setPendingDeleteRec] = useState<RecommendationItem | null>(null);

  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    loadAllData().then((data) => {
      setMoments(data.moments);
      setRecommendations(data.recommendations);
      setTrash(data.trash);
      setSettings(data.settings);
      setActiveTab(data.settings.startTab);
      setIsLoaded(true);
    });
  }, []);

  const showToast = (message: string, onUndo?: () => Promise<void> | void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleChangeMomentsViewMode = async (mode: MomentsViewMode) => {
    const next: AppSettings = { ...settings, momentsViewMode: mode };
    await handleSaveSettings(next);
  };

  // --- Moments CRUD ---
  const handleSaveMoment = async (data: {
    id?: string;
    title?: string;
    comment: string;
    location?: string;
    photos: string[];
    happenedAt: number;
    favorite?: boolean;
    archived?: boolean;
    createdAt?: number;
  }) => {
    const now = Date.now();
    const record: MomentItem = {
      id: data.id || createId('mom'),
      title: data.title,
      comment: data.comment,
      location: data.location,
      photos: data.photos,
      happenedAt: data.happenedAt,
      favorite: data.favorite,
      archived: data.archived,
      archivedAt: data.archived ? now : undefined,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };
    await saveMomentItem(record);
    setMoments((prev) => {
      const rest = prev.filter((m) => m.id !== record.id);
      return [record, ...rest].sort((a, b) => b.happenedAt - a.happenedAt);
    });
    showToast(data.id ? 'Момент обновлён' : 'Момент сохранён');
  };

  const handleToggleMomentFavorite = async (moment: MomentItem) => {
    const nextFavorite = !moment.favorite;
    const updated: MomentItem = {
      ...moment,
      favorite: nextFavorite || undefined,
      updatedAt: Date.now(),
    };
    await saveMomentItem(updated);
    setMoments((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleToggleMomentArchive = async (moment: MomentItem) => {
    const nextArchived = !moment.archived;
    const updated: MomentItem = {
      ...moment,
      archived: nextArchived || undefined,
      archivedAt: nextArchived ? Date.now() : undefined,
      updatedAt: Date.now(),
    };
    await saveMomentItem(updated);
    setMoments((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    showToast(nextArchived ? 'Перенесено в архив' : 'Возвращено из архива', async () => {
      await saveMomentItem(moment);
      setMoments((prev) => prev.map((m) => (m.id === moment.id ? moment : m)));
    });
  };

  const handleDeleteMoment = async (moment: MomentItem) => {
    setPendingDeleteMoment(null);
    const trashEntry: TrashEntry = {
      id: createId('tr'),
      kind: 'moment',
      deletedAt: Date.now(),
      item: moment,
    };
    await deleteMomentItem(moment.id);
    await saveTrashEntry(trashEntry);
    setMoments((prev) => prev.filter((m) => m.id !== moment.id));
    setTrash((prev) => [trashEntry, ...prev]);
    showToast('Момент перемещён в корзину', async () => {
      await handleRestoreTrash(trashEntry.id, trashEntry);
    });
  };

  // --- Recommendations CRUD ---
  const handleSaveRec = async (data: {
    id?: string;
    title?: string;
    comment: string;
    categoryId: string;
    source?: string;
    link?: string;
    photos: string[];
    status: RecommendationStatus;
    rating?: number;
    savedAt: number;
    doneAt?: number;
    archived?: boolean;
    createdAt?: number;
  }) => {
    const now = Date.now();
    const record: RecommendationItem = {
      id: data.id || createId('rec'),
      title: data.title,
      comment: data.comment,
      categoryId: data.categoryId,
      source: data.source,
      link: data.link,
      photos: data.photos,
      status: data.status,
      rating: data.rating,
      savedAt: data.savedAt,
      doneAt: data.doneAt,
      archived: data.archived,
      archivedAt: data.archived ? now : undefined,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };
    await saveRecommendationItem(record);
    setRecommendations((prev) => {
      const rest = prev.filter((r) => r.id !== record.id);
      return [record, ...rest].sort((a, b) => b.savedAt - a.savedAt);
    });
    showToast(data.id ? 'Рекомендация обновлена' : 'Сохранено в рекомендации');
  };

  const handleToggleRecStatus = async (item: RecommendationItem) => {
    const nextStatus: RecommendationStatus = item.status === 'done' ? 'planned' : 'done';
    const updated: RecommendationItem = {
      ...item,
      status: nextStatus,
      doneAt: nextStatus === 'done' ? Date.now() : undefined,
      updatedAt: Date.now(),
    };
    await saveRecommendationItem(updated);
    setRecommendations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast(
      nextStatus === 'done' ? 'Отмечено как готовое' : 'Возвращено в планы',
      async () => {
        await saveRecommendationItem(item);
        setRecommendations((prev) => prev.map((r) => (r.id === item.id ? item : r)));
      }
    );
  };

  const handleDeleteRec = async (item: RecommendationItem) => {
    setPendingDeleteRec(null);
    const cat = settings.categories.find((c) => c.id === item.categoryId);
    const trashEntry: TrashEntry = {
      id: createId('tr'),
      kind: 'recommendation',
      deletedAt: Date.now(),
      item,
      categoryName: cat ? `${cat.emoji} ${cat.name}` : undefined,
    };
    await deleteRecommendationItem(item.id);
    await saveTrashEntry(trashEntry);
    setRecommendations((prev) => prev.filter((r) => r.id !== item.id));
    setTrash((prev) => [trashEntry, ...prev]);
    showToast('Рекомендация в корзине', async () => {
      await handleRestoreTrash(trashEntry.id, trashEntry);
    });
  };

  const handlePromoteToMoment = (item: RecommendationItem) => {
    const parts: string[] = [];
    if (item.comment) parts.push(item.comment);
    if (item.source) parts.push(`Источник: ${item.source}`);
    setEditingMoment(null);
    setMomentDraftFromRec({
      title: item.title,
      comment: parts.join('\n\n'),
      photos: item.photos,
    });
    setActiveTab('moments');
    setIsMomentSheetOpen(true);
  };

  // --- Trash & Backup ---
  const handleRestoreTrash = async (entryId: string, directEntry?: TrashEntry) => {
    const entry = directEntry || trash.find((t) => t.id === entryId);
    if (!entry) return;
    await deleteTrashEntry(entry.id);
    setTrash((prev) => prev.filter((t) => t.id !== entry.id));

    if (entry.kind === 'moment') {
      await saveMomentItem(entry.item);
      setMoments((prev) =>
        [entry.item, ...prev.filter((m) => m.id !== entry.item.id)].sort(
          (a, b) => b.happenedAt - a.happenedAt
        )
      );
    } else {
      await saveRecommendationItem(entry.item);
      setRecommendations((prev) =>
        [entry.item, ...prev.filter((r) => r.id !== entry.item.id)].sort(
          (a, b) => b.savedAt - a.savedAt
        )
      );
    }
    showToast('Запись восстановлена');
  };

  const handleDeleteTrashForever = async (entryId: string) => {
    await deleteTrashEntry(entryId);
    setTrash((prev) => prev.filter((t) => t.id !== entryId));
  };

  const handleClearTrash = async () => {
    await clearTrashStore();
    setTrash([]);
    showToast('Корзина очищена');
  };

  const handleImportBackup = async (
    mode: 'replace' | 'merge',
    payload: BackupPayload
  ) => {
    if (mode === 'replace') {
      const next = await replaceAllData(payload);
      setMoments(next.moments);
      setRecommendations(next.recommendations);
      setTrash(next.trash);
      setSettings(next.settings);
      return;
    }

    // Merge mode: combine by ID (incoming wins on duplicate id)
    const mMap = new Map(moments.map((m) => [m.id, m]));
    for (const m of payload.moments || []) mMap.set(m.id, m);
    const mergedMoments = Array.from(mMap.values()).sort(
      (a, b) => b.happenedAt - a.happenedAt
    );

    const rMap = new Map(recommendations.map((r) => [r.id, r]));
    for (const r of payload.recommendations || []) rMap.set(r.id, r);
    const mergedRecs = Array.from(rMap.values()).sort((a, b) => b.savedAt - a.savedAt);

    const tMap = new Map(trash.map((t) => [t.id, t]));
    for (const t of payload.trash || []) tMap.set(t.id, t);
    const mergedTrash = Array.from(tMap.values()).sort((a, b) => b.deletedAt - a.deletedAt);

    const cMap = new Map(settings.categories.map((c) => [c.id, c]));
    for (const c of payload.settings?.categories || []) cMap.set(c.id, c);
    const mergedSettings: AppSettings = {
      ...settings,
      categories: Array.from(cMap.values())
        .sort((a, b) => a.order - b.order)
        .map((c, idx) => ({ ...c, order: idx })),
    };

    const next = await replaceAllData({
      version: 1,
      exportedAt: Date.now(),
      moments: mergedMoments,
      recommendations: mergedRecs,
      trash: mergedTrash,
      settings: mergedSettings,
    });
    setMoments(next.moments);
    setRecommendations(next.recommendations);
    setTrash(next.trash);
    setSettings(next.settings);
  };

  // --- Lightbox resolution ---
  const activeLightboxData = useMemo(() => {
    if (!lightbox) return null;
    if (lightbox.kind === 'moment') {
      const m = moments.find((x) => x.id === lightbox.id);
      if (!m || m.photos.length === 0) return null;
      return {
        photos: m.photos,
        title: m.title || 'Памятный момент',
        subtitle: formatDateTimeRu(m.happenedAt),
        onUpdatePhotos: async (nextPhotos: string[]) => {
          const updated: MomentItem = {
            ...m,
            photos: nextPhotos,
            updatedAt: Date.now(),
          };
          await saveMomentItem(updated);
          setMoments((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        },
      };
    }
    const r = recommendations.find((x) => x.id === lightbox.id);
    if (!r || r.photos.length === 0) return null;
    return {
      photos: r.photos,
      title: r.title || 'Скриншот рекомендации',
      subtitle: r.source ? `${r.source} · ${formatDateTimeRu(r.savedAt)}` : formatDateTimeRu(r.savedAt),
      onUpdatePhotos: async (nextPhotos: string[]) => {
        const updated: RecommendationItem = {
          ...r,
          photos: nextPhotos,
          updatedAt: Date.now(),
        };
        await saveRecommendationItem(updated);
        setRecommendations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      },
    };
  }, [lightbox, moments, recommendations]);

  const openPrimaryCreate = () => {
    if (activeTab === 'moments') {
      setEditingMoment(null);
      setMomentDraftFromRec(null);
      setIsMomentSheetOpen(true);
    } else {
      setEditingRec(null);
      setRecInitialCategoryId(undefined);
      setRecInitialPhotos(undefined);
      setIsRecSheetOpen(true);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#FEFDF9] flex items-center justify-center text-sm text-[#5D6182]">
        Загрузка дневника…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FEFDF9] text-[#232642] flex flex-col">
      {/* Top Bar — 3-Zone Contract on Desktop, Compact on Mobile */}
      <header className="sticky top-0 z-30 bg-[#FEFDF9]/92 backdrop-blur-md border-b border-[#B8AEE3]/30 pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('moments')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#232642] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Moments
          </button>

          {/* Zone 2: Clean single-line text nav links (Desktop) */}
          <nav className="hidden sm:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('moments')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'moments'
                  ? 'text-[#232642] border-[#838BCC]'
                  : 'text-[#5D6182] border-transparent hover:text-[#232642]'
              }`}
            >
              Моменты
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recommendations')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'recommendations'
                  ? 'text-[#232642] border-[#838BCC]'
                  : 'text-[#5D6182] border-transparent hover:text-[#232642]'
              }`}
            >
              Рекомендации
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsSection('categories');
                setIsSettingsOpen(true);
              }}
              className="py-1 whitespace-nowrap shrink-0 text-[#5D6182] hover:text-[#232642] border-b-2 border-transparent transition-colors"
            >
              Настройки
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={openPrimaryCreate}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsSection('categories');
                setIsSettingsOpen(true);
              }}
              className="sm:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#232642] hover:bg-[#B8AEE3]/15"
              aria-label="Настройки"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24 sm:py-8">
        {activeTab === 'moments' ? (
          <MomentsView
            moments={moments}
            viewMode={settings.momentsViewMode}
            showArchived={settings.showArchivedMoments}
            onChangeViewMode={handleChangeMomentsViewMode}
            onAddNew={() => {
              setEditingMoment(null);
              setMomentDraftFromRec(null);
              setIsMomentSheetOpen(true);
            }}
            onEdit={(m) => {
              setEditingMoment(m);
              setMomentDraftFromRec(null);
              setIsMomentSheetOpen(true);
            }}
            onToggleFavorite={handleToggleMomentFavorite}
            onToggleArchive={handleToggleMomentArchive}
            onRequestDelete={(m) => setPendingDeleteMoment(m)}
            onOpenPhoto={(m, index = 0) =>
              setLightbox({ kind: 'moment', id: m.id, index })
            }
          />
        ) : (
          <RecommendationsView
            items={recommendations}
            categories={settings.categories}
            showArchived={settings.showArchivedRecommendations}
            onAddNew={(initialCat, initialPhotos) => {
              setEditingRec(null);
              setRecInitialCategoryId(initialCat);
              setRecInitialPhotos(initialPhotos);
              setIsRecSheetOpen(true);
            }}
            onEdit={(item) => {
              setEditingRec(item);
              setRecInitialCategoryId(undefined);
              setRecInitialPhotos(undefined);
              setIsRecSheetOpen(true);
            }}
            onToggleStatus={handleToggleRecStatus}
            onPromoteToMoment={handlePromoteToMoment}
            onRequestDelete={(item) => setPendingDeleteRec(item)}
            onOpenPhoto={(item, index = 0) =>
              setLightbox({ kind: 'recommendation', id: item.id, index })
            }
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden sm:block border-t border-[#B8AEE3]/25 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-[#5D6182]">
          <span>Moments — локальный дневник и копилка рекомендаций</span>
          <button
            type="button"
            onClick={() => {
              setSettingsSection('data');
              setIsSettingsOpen(true);
            }}
            className="hover:text-[#232642] transition-colors"
          >
            Резервная копия и настройки
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FEFDF9]/95 backdrop-blur-md border-t border-[#B8AEE3]/35 pb-safe"
        aria-label="Основная навигация"
      >
        <div className="grid grid-cols-3 h-15 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('moments')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'moments' ? 'text-[#838BCC]' : 'text-[#5D6182]'
            }`}
          >
            <Camera className="w-5 h-5" />
            <span className="text-[11px] font-medium">Моменты</span>
          </button>

          <button
            type="button"
            onClick={openPrimaryCreate}
            className="min-h-[44px] flex flex-col items-center justify-center"
            aria-label="Добавить"
          >
            <span className="w-10 h-10 rounded-2xl bg-[#838BCC] text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform">
              <Plus className="w-5 h-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recommendations')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'recommendations' ? 'text-[#838BCC]' : 'text-[#5D6182]'
            }`}
          >
            <Bookmark className="w-5 h-5" />
            <span className="text-[11px] font-medium">Советы</span>
          </button>
        </div>
      </nav>

      {/* Undo Toast */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#232642] text-[#FEFDF9] shadow-xl">
            <span className="text-sm font-medium truncate">{toast.message}</span>
            <div className="flex items-center gap-1 shrink-0">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    const undo = toast.onUndo;
                    setToast(null);
                    if (undo) void undo();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Отменить</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 text-white/70 hover:text-white"
                aria-label="Скрыть"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Sheets */}
      <MomentSheet
        isOpen={isMomentSheetOpen}
        editingMoment={editingMoment}
        draftFromRecommendation={momentDraftFromRec}
        onSave={handleSaveMoment}
        onRequestDelete={(m) => setPendingDeleteMoment(m)}
        onClose={() => {
          setIsMomentSheetOpen(false);
          setMomentDraftFromRec(null);
        }}
      />

      <RecommendationSheet
        isOpen={isRecSheetOpen}
        editingItem={editingRec}
        categories={settings.categories}
        initialCategoryId={recInitialCategoryId}
        initialPhotos={recInitialPhotos}
        onSave={handleSaveRec}
        onPromoteToMoment={handlePromoteToMoment}
        onRequestDelete={(item) => setPendingDeleteRec(item)}
        onClose={() => {
          setIsRecSheetOpen(false);
          setRecInitialPhotos(undefined);
        }}
      />

      <SettingsView
        isOpen={isSettingsOpen}
        initialSection={settingsSection}
        settings={settings}
        moments={moments}
        recommendations={recommendations}
        trash={trash}
        onSaveSettings={handleSaveSettings}
        onImportBackup={handleImportBackup}
        onRestoreTrash={handleRestoreTrash}
        onDeleteTrashForever={handleDeleteTrashForever}
        onClearTrash={handleClearTrash}
        onClose={() => setIsSettingsOpen(false)}
      />

      {activeLightboxData && lightbox && (
        <PhotoLightbox
          photos={activeLightboxData.photos}
          initialIndex={lightbox.index}
          title={activeLightboxData.title}
          subtitle={activeLightboxData.subtitle}
          onClose={() => setLightbox(null)}
          onUpdatePhotos={activeLightboxData.onUpdatePhotos}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteMoment)}
        title="Удалить момент?"
        description="Запись переместится в корзину — при желании её можно будет восстановить в настройках."
        confirmLabel="В корзину"
        onConfirm={() => {
          if (pendingDeleteMoment) void handleDeleteMoment(pendingDeleteMoment);
        }}
        onCancel={() => setPendingDeleteMoment(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteRec)}
        title="Удалить рекомендацию?"
        description="Запись переместится в корзину — при желании её можно будет восстановить."
        confirmLabel="В корзину"
        onConfirm={() => {
          if (pendingDeleteRec) void handleDeleteRec(pendingDeleteRec);
        }}
        onCancel={() => setPendingDeleteRec(null)}
      />
    </div>
  );
}
