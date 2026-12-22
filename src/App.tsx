import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  DatabaseBackup,
  History,
  LayoutGrid,
  Lightbulb,
  RotateCcw,
  Settings,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { AppWishesView } from './components/AppWishesView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { MomentSheet } from './components/MomentSheet';
import { MomentsView } from './components/MomentsView';
import { OtherTabView } from './components/OtherTabView';
import { PhotoLightbox } from './components/PhotoLightbox';
import { RecommendationSheet } from './components/RecommendationSheet';
import { RecommendationsView } from './components/RecommendationsView';
import { SettingsSection, SettingsView } from './components/SettingsView';
import {
  clearTrashStore,
  createId,
  DEFAULT_MAIN_NAV_TABS,
  DEFAULT_SETTINGS,
  deleteMomentItem,
  deleteRecommendationItem,
  deleteTrashEntry,
  deleteWishItem,
  loadAllData,
  replaceAllData,
  saveMomentItem,
  saveRecommendationItem,
  saveSettings,
  saveTrashEntry,
  saveWishItem,
} from './db/storage';
import {
  AppSettings,
  BackupPayload,
  BookmarkCardSize,
  MomentItem,
  MomentsViewMode,
  NavSectionId,
  OtherToolId,
  RecommendationItem,
  RecommendationStatus,
  RecommendationsViewMode,
  TrashEntry,
  WishItem,
} from './types';
import { useBackLayer } from './utils/backNavigation';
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

const NAV_TAB_META: Record<
  NavSectionId,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  moments: { label: 'Моменты', icon: Camera },
  recommendations: { label: 'Закладки', icon: Bookmark },
  wishes: { label: 'Пожелания', icon: Lightbulb },
  trash: { label: 'Корзина', icon: Trash2 },
  categories: { label: 'Категории', icon: Tags },
  backup: { label: 'Бэкап', icon: DatabaseBackup },
  releases: { label: 'Релизы', icon: History },
  other: { label: 'Другое', icon: LayoutGrid },
};

function toolToSettingsSection(tool: OtherToolId): SettingsSection | null {
  if (tool === 'trash') return 'trash';
  if (tool === 'categories') return 'categories';
  if (tool === 'backup') return 'data';
  if (tool === 'releases') return 'releases';
  return null;
}

function readHashTab(validTabs: NavSectionId[]): NavSectionId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '').trim() as NavSectionId;
  return validTabs.includes(raw) ? raw : null;
}

export default function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [moments, setMoments] = useState<MomentItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [wishes, setWishes] = useState<WishItem[]>([]);
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<NavSectionId>('moments');
  const [openedFromOther, setOpenedFromOther] = useState<
    'moments' | 'recommendations' | 'wishes' | null
  >(null);

  // Sheets & modals
  const [isMomentSheetOpen, setIsMomentSheetOpen] = useState(false);
  const [editingMoment, setEditingMoment] = useState<MomentItem | null>(null);
  const [momentDraftFromRec, setMomentDraftFromRec] = useState<{
    title?: string;
    comment: string;
    photos: string[];
  } | null>(null);
  const [momentInitialPhotos, setMomentInitialPhotos] = useState<string[] | undefined>(
    undefined
  );

  const [isRecSheetOpen, setIsRecSheetOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecommendationItem | null>(null);
  const [recInitialCategoryId, setRecInitialCategoryId] = useState<string | undefined>(
    undefined
  );
  const [recInitialPhotos, setRecInitialPhotos] = useState<string[] | undefined>(undefined);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('sections');

  const [pendingDeleteMoment, setPendingDeleteMoment] = useState<MomentItem | null>(null);
  const [pendingDeleteRec, setPendingDeleteRec] = useState<RecommendationItem | null>(null);

  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useBackLayer(
    activeTab === 'other' && Boolean(openedFromOther),
    () => setOpenedFromOther(null)
  );

  useEffect(() => {
    loadAllData().then((data) => {
      setMoments(data.moments);
      setRecommendations(data.recommendations);
      setWishes(data.wishes);
      setTrash(data.trash);
      setSettings(data.settings);
      const fromHash = readHashTab(data.settings.mainNavTabs);
      setActiveTab(fromHash || data.settings.startTab);
      setIsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!isLoaded || typeof window === 'undefined') return;
    const nextHash = `#${activeTab}`;
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(null, '', nextHash);
      } catch {
        // ignore history error in restricted frames
      }
    }
  }, [activeTab, isLoaded]);

  const mainNavTabs = useMemo(
    () =>
      settings.mainNavTabs?.length ? settings.mainNavTabs : DEFAULT_MAIN_NAV_TABS,
    [settings.mainNavTabs]
  );

  const activeWishesCount = useMemo(
    () => wishes.filter((w) => !w.done).length,
    [wishes]
  );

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
    if (!next.mainNavTabs.includes(activeTab)) {
      setActiveTab('other');
      setOpenedFromOther(null);
    }
  };

  const handleChangeMomentsViewMode = async (mode: MomentsViewMode) => {
    const next: AppSettings = { ...settings, momentsViewMode: mode };
    await handleSaveSettings(next);
  };

  const handleChangeMomentsCardSize = async (size: BookmarkCardSize) => {
    const next: AppSettings = { ...settings, momentsCardSize: size };
    await handleSaveSettings(next);
  };

  const handleChangeRecViewMode = async (mode: RecommendationsViewMode) => {
    const next: AppSettings = { ...settings, recommendationsViewMode: mode };
    await handleSaveSettings(next);
  };

  const handleChangeRecCardSize = async (size: BookmarkCardSize) => {
    const next: AppSettings = { ...settings, recommendationsCardSize: size };
    await handleSaveSettings(next);
  };

  const handleSelectNavTab = (tabId: NavSectionId) => {
    setOpenedFromOther(null);
    if (
      tabId === 'trash' ||
      tabId === 'categories' ||
      tabId === 'backup' ||
      tabId === 'releases'
    ) {
      const targetSection = toolToSettingsSection(tabId);
      if (targetSection) {
        setSettingsSection(targetSection);
        setIsSettingsOpen(true);
      }
      return;
    }
    setActiveTab(tabId);
  };

  const handleOpenOtherTool = (tool: OtherToolId) => {
    const targetSection = toolToSettingsSection(tool);
    if (targetSection) {
      setSettingsSection(targetSection);
      setIsSettingsOpen(true);
      return;
    }
    if (tool === 'moments' || tool === 'recommendations' || tool === 'wishes') {
      setOpenedFromOther(tool);
    }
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
    tags?: string[];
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
      tags: data.tags?.length ? data.tags : undefined,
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

    // Also register any newly typed tags into master settings list
    if (record.tags && record.tags.length > 0) {
      const existingLower = new Set(settings.bookmarkTags.map((t) => t.toLowerCase()));
      const additions = record.tags.filter((t) => !existingLower.has(t.toLowerCase()));
      if (additions.length > 0) {
        const nextSettings: AppSettings = {
          ...settings,
          bookmarkTags: [...settings.bookmarkTags, ...additions],
        };
        setSettings(nextSettings);
        await saveSettings(nextSettings);
      }
    }

    showToast(data.id ? 'Закладка обновлена' : 'Сохранено в закладки');
  };

  const handleChangeRecCategory = async (
    item: RecommendationItem,
    nextCategoryId: string
  ) => {
    if (item.categoryId === nextCategoryId) return;
    const updated: RecommendationItem = {
      ...item,
      categoryId: nextCategoryId,
      updatedAt: Date.now(),
    };
    await saveRecommendationItem(updated);
    setRecommendations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleUpdateRecTags = async (
    item: RecommendationItem,
    nextTags: string[],
    newGlobalTag?: string
  ) => {
    const cleaned = nextTags.map((t) => t.trim()).filter(Boolean);
    const updated: RecommendationItem = {
      ...item,
      tags: cleaned.length > 0 ? cleaned : undefined,
      updatedAt: Date.now(),
    };
    await saveRecommendationItem(updated);
    setRecommendations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

    if (newGlobalTag) {
      const trimmed = newGlobalTag.trim();
      const exists = settings.bookmarkTags.some(
        (t) => t.toLowerCase() === trimmed.toLowerCase()
      );
      if (trimmed && !exists) {
        const nextSettings: AppSettings = {
          ...settings,
          bookmarkTags: [...settings.bookmarkTags, trimmed],
        };
        setSettings(nextSettings);
        await saveSettings(nextSettings);
      }
    }
  };

  const handleToggleRecArchive = async (item: RecommendationItem) => {
    const nextArchived = !item.archived;
    const updated: RecommendationItem = {
      ...item,
      archived: nextArchived || undefined,
      archivedAt: nextArchived ? Date.now() : undefined,
      updatedAt: Date.now(),
    };
    await saveRecommendationItem(updated);
    setRecommendations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast(nextArchived ? 'Перенесено в архив' : 'Возвращено из архива', async () => {
      await saveRecommendationItem(item);
      setRecommendations((prev) => prev.map((r) => (r.id === item.id ? item : r)));
    });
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
    showToast('Закладка в корзине', async () => {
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
    if (mainNavTabs.includes('moments')) {
      setActiveTab('moments');
      setOpenedFromOther(null);
    } else {
      setActiveTab('other');
      setOpenedFromOther('moments');
    }
    setIsMomentSheetOpen(true);
  };

  // --- Wishes CRUD ---
  const handleSaveWish = async (
    wish: Omit<WishItem, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
    }
  ) => {
    const now = Date.now();
    const record: WishItem = {
      id: wish.id || createId('wish'),
      text: wish.text,
      done: wish.done,
      createdAt: wish.createdAt || now,
      updatedAt: now,
    };
    await saveWishItem(record);
    setWishes((prev) => {
      const rest = prev.filter((w) => w.id !== record.id);
      return [record, ...rest].sort((a, b) => b.createdAt - a.createdAt);
    });
  };

  const handleDeleteWish = async (id: string) => {
    const target = wishes.find((w) => w.id === id);
    if (!target) return;
    const trashEntry: TrashEntry = {
      id: createId('tr'),
      kind: 'wish',
      deletedAt: Date.now(),
      item: target,
    };
    await deleteWishItem(id);
    await saveTrashEntry(trashEntry);
    setWishes((prev) => prev.filter((w) => w.id !== id));
    setTrash((prev) => [trashEntry, ...prev]);
    showToast('Пожелание в корзине', async () => {
      await handleRestoreTrash(trashEntry.id, trashEntry);
    });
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
    } else if (entry.kind === 'wish') {
      await saveWishItem(entry.item);
      setWishes((prev) =>
        [entry.item, ...prev.filter((w) => w.id !== entry.item.id)].sort(
          (a, b) => b.createdAt - a.createdAt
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
      setWishes(next.wishes);
      setTrash(next.trash);
      setSettings(next.settings);
      return;
    }

    const mMap = new Map(moments.map((m) => [m.id, m]));
    for (const m of payload.moments || []) mMap.set(m.id, m);
    const mergedMoments = Array.from(mMap.values()).sort(
      (a, b) => b.happenedAt - a.happenedAt
    );

    const rMap = new Map(recommendations.map((r) => [r.id, r]));
    for (const r of payload.recommendations || []) rMap.set(r.id, r);
    const mergedRecs = Array.from(rMap.values()).sort((a, b) => b.savedAt - a.savedAt);

    const wMap = new Map(wishes.map((w) => [w.id, w]));
    for (const w of payload.wishes || []) wMap.set(w.id, w);
    const mergedWishes = Array.from(wMap.values()).sort(
      (a, b) => b.createdAt - a.createdAt
    );

    const tMap = new Map(trash.map((t) => [t.id, t]));
    for (const t of payload.trash || []) tMap.set(t.id, t);
    const mergedTrash = Array.from(tMap.values()).sort(
      (a, b) => b.deletedAt - a.deletedAt
    );

    const cMap = new Map(settings.categories.map((c) => [c.id, c]));
    for (const c of payload.settings?.categories || []) cMap.set(c.id, c);

    const mergedTags = Array.from(
      new Set([...settings.bookmarkTags, ...(payload.settings?.bookmarkTags || [])])
    );

    const mergedSettings: AppSettings = {
      ...settings,
      categories: Array.from(cMap.values())
        .sort((a, b) => a.order - b.order)
        .map((c, idx) => ({ ...c, order: idx })),
      bookmarkTags: mergedTags,
    };

    const next = await replaceAllData({
      version: 2,
      exportedAt: Date.now(),
      moments: mergedMoments,
      recommendations: mergedRecs,
      wishes: mergedWishes,
      trash: mergedTrash,
      settings: mergedSettings,
    });
    setMoments(next.moments);
    setRecommendations(next.recommendations);
    setWishes(next.wishes);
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
        title: m.title || 'Момент',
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
      title: r.title || 'Изображение закладки',
      subtitle: r.source
        ? `${r.source} · ${formatDateTimeRu(r.savedAt)}`
        : formatDateTimeRu(r.savedAt),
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

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#FEFDF9] flex items-center justify-center text-sm text-[#5D6182]">
        Загрузка…
      </div>
    );
  }

  const effectiveView: 'moments' | 'recommendations' | 'wishes' | 'other' =
    activeTab === 'other' && openedFromOther
      ? openedFromOther
      : activeTab === 'moments' ||
          activeTab === 'recommendations' ||
          activeTab === 'wishes'
        ? activeTab
        : 'other';

  const mobileGridCols =
    mainNavTabs.length <= 2
      ? 'grid-cols-2'
      : mainNavTabs.length === 3
        ? 'grid-cols-3'
        : mainNavTabs.length === 4
          ? 'grid-cols-4'
          : 'grid-cols-5';

  return (
    <div className="min-h-screen bg-[#FEFDF9] text-[#232642] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FEFDF9]/92 backdrop-blur-md border-b border-[#B8AEE3]/30 pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setOpenedFromOther(null);
              setActiveTab(settings.startTab || mainNavTabs[0] || 'other');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[#232642] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/icon.svg"
              alt=""
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0"
            />
            <span>Мой архив</span>
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium overflow-x-auto no-scrollbar">
            {mainNavTabs.map((tabId) => {
              const meta = NAV_TAB_META[tabId];
              const isActive = activeTab === tabId;
              const wishBadge =
                tabId === 'wishes' && activeWishesCount > 0
                  ? activeWishesCount > 99
                    ? '99+'
                    : String(activeWishesCount)
                  : undefined;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => handleSelectNavTab(tabId)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#232642] border-[#838BCC]'
                      : 'text-[#5D6182] border-transparent hover:text-[#232642]'
                  }`}
                >
                  <span>{meta.label}</span>
                  {wishBadge && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#838BCC] text-[#FEFDF9] text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums">
                      {wishBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setSettingsSection('sections');
                setIsSettingsOpen(true);
              }}
              className="min-h-[42px] min-w-[42px] -mr-2 flex items-center justify-center rounded-xl text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
              aria-label="Настройки"
              title="Настройки"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-24 sm:py-6">
        {activeTab === 'other' && openedFromOther && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => setOpenedFromOther(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D6182] hover:text-[#232642] py-1"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Другое</span>
            </button>
          </div>
        )}

        {effectiveView === 'moments' ? (
          <MomentsView
            moments={moments}
            viewMode={settings.momentsViewMode}
            cardSize={settings.momentsCardSize}
            showArchived={settings.showArchivedMoments}
            onChangeViewMode={handleChangeMomentsViewMode}
            onChangeCardSize={handleChangeMomentsCardSize}
            onAddWithPhotos={(photos) => {
              setEditingMoment(null);
              setMomentDraftFromRec(null);
              setMomentInitialPhotos(photos);
              setIsMomentSheetOpen(true);
            }}
            onEdit={(m) => {
              setEditingMoment(m);
              setMomentDraftFromRec(null);
              setMomentInitialPhotos(undefined);
              setIsMomentSheetOpen(true);
            }}
            onToggleFavorite={handleToggleMomentFavorite}
            onToggleArchive={handleToggleMomentArchive}
            onRequestDelete={(m) => setPendingDeleteMoment(m)}
            onOpenPhoto={(m, index = 0) =>
              setLightbox({ kind: 'moment', id: m.id, index })
            }
          />
        ) : effectiveView === 'recommendations' ? (
          <RecommendationsView
            items={recommendations}
            categories={settings.categories}
            bookmarkTags={settings.bookmarkTags}
            visibleTagsCount={settings.visibleTagsCount}
            viewMode={settings.recommendationsViewMode}
            cardSize={settings.recommendationsCardSize}
            showArchived={settings.showArchivedRecommendations}
            onChangeViewMode={handleChangeRecViewMode}
            onChangeCardSize={handleChangeRecCardSize}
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
            onChangeCategory={(item, nextCatId) =>
              void handleChangeRecCategory(item, nextCatId)
            }
            onUpdateTags={(item, nextTags, newGlobalTag) =>
              void handleUpdateRecTags(item, nextTags, newGlobalTag)
            }
            onToggleArchive={(item) => void handleToggleRecArchive(item)}
            onPromoteToMoment={handlePromoteToMoment}
            onRequestDelete={(item) => setPendingDeleteRec(item)}
            onOpenPhoto={(item, index = 0) =>
              setLightbox({ kind: 'recommendation', id: item.id, index })
            }
          />
        ) : effectiveView === 'wishes' ? (
          <AppWishesView
            wishes={wishes}
            onSaveWish={handleSaveWish}
            onDeleteWish={handleDeleteWish}
          />
        ) : (
          <OtherTabView
            settings={settings}
            trashCount={trash.length}
            activeWishesCount={activeWishesCount}
            onOpenTool={handleOpenOtherTool}
            onOpenNavigationSettings={() => {
              setSettingsSection('sections');
              setIsSettingsOpen(true);
            }}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="hidden sm:block border-t border-[#B8AEE3]/25 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-[#5D6182]">
          <span>Мой архив</span>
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

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FEFDF9]/95 backdrop-blur-md border-t border-[#B8AEE3]/35 pb-safe"
        aria-label="Основная навигация"
      >
        <div className={`grid ${mobileGridCols} h-15 items-center`}>
          {mainNavTabs.slice(0, 5).map((tabId) => {
            const meta = NAV_TAB_META[tabId];
            const Icon = meta.icon;
            const isActive = activeTab === tabId;
            const wishBadge =
              tabId === 'wishes' && activeWishesCount > 0
                ? activeWishesCount > 99
                  ? '99+'
                  : String(activeWishesCount)
                : undefined;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => handleSelectNavTab(tabId)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'text-[#838BCC]' : 'text-[#5D6182]'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="w-5 h-5 shrink-0" />
                  {wishBadge && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#838BCC] text-[#FEFDF9] text-[10px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-[#FEFDF9]">
                      {wishBadge}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-medium truncate max-w-full">
                  {meta.label}
                </span>
              </button>
            );
          })}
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
        initialPhotos={momentInitialPhotos}
        onSave={handleSaveMoment}
        onRequestDelete={(m) => setPendingDeleteMoment(m)}
        onClose={() => {
          setIsMomentSheetOpen(false);
          setMomentDraftFromRec(null);
          setMomentInitialPhotos(undefined);
        }}
      />

      <RecommendationSheet
        isOpen={isRecSheetOpen}
        editingItem={editingRec}
        categories={settings.categories}
        availableTags={settings.bookmarkTags}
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
        wishes={wishes}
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
        title="Удалить закладку?"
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
