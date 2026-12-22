import {
  AppSettings,
  BackupPayload,
  BookmarkCardSize,
  MomentItem,
  NavSectionId,
  OtherToolId,
  RecommendationCategory,
  RecommendationItem,
  RecommendationsViewMode,
  TrashEntry,
  WishItem,
} from '../types';

const DB_NAME = 'moments-journal-db';
const DB_VERSION = 2;

const STORE_MOMENTS = 'moments';
const STORE_RECOMMENDATIONS = 'recommendations';
const STORE_WISHES = 'wishes';
const STORE_TRASH = 'trash';
const STORE_SETTINGS = 'settings';

const SETTINGS_KEY = 'app_settings';
const CLEANED_SEED_KEY = 'demo_seed_removed_v1';
const CATEGORIES_MIGRATED_KEY = 'categories_migrated_v2';

export const DEFAULT_CATEGORIES: RecommendationCategory[] = [
  { id: 'cat_movies', name: 'Фильмы, сериалы, etc', emoji: '🎬', order: 0 },
  { id: 'cat_books', name: 'Книги', emoji: '📚', order: 1 },
  { id: 'cat_places', name: 'Места', emoji: '📍', order: 2 },
  { id: 'cat_travel', name: 'Путешествия', emoji: '✈️', order: 3 },
  { id: 'cat_schools', name: 'Школы и обучения', emoji: '🎓', order: 4 },
  { id: 'cat_hotels', name: 'Отели и кондо', emoji: '🏨', order: 5 },
  { id: 'cat_exhibitions', name: 'Выставки', emoji: '🖼️', order: 6 },
  { id: 'cat_cafes', name: 'Кофейни', emoji: '☕', order: 7 },
  { id: 'cat_routes', name: 'Маршруты', emoji: '🗺️', order: 8 },
  { id: 'cat_ideas', name: 'Идеи', emoji: '💡', order: 9 },
  { id: 'cat_shopping', name: 'Покупки', emoji: '🛍️', order: 10 },
  { id: 'cat_parks', name: 'Парки', emoji: '🌳', order: 11 },
  { id: 'cat_playgrounds', name: 'Игровые', emoji: '🧸', order: 12 },
  { id: 'cat_other', name: 'Разное', emoji: '✨', order: 13 },
];

export const DEFAULT_MAIN_NAV_TABS: NavSectionId[] = [
  'moments',
  'recommendations',
  'other',
];

export const DEFAULT_OTHER_TOOLS_ORDER: OtherToolId[] = [
  'moments',
  'recommendations',
  'wishes',
  'trash',
  'categories',
  'backup',
  'releases',
];

const VALID_OTHER_TOOL_IDS = new Set<OtherToolId>(DEFAULT_OTHER_TOOLS_ORDER);
const VALID_NAV_SECTION_IDS = new Set<NavSectionId>([
  ...DEFAULT_OTHER_TOOLS_ORDER,
  'other',
]);

export function normalizeMainNavTabs(input: unknown): NavSectionId[] {
  const result: NavSectionId[] = [];
  if (Array.isArray(input)) {
    for (const item of input) {
      if (
        typeof item === 'string' &&
        VALID_NAV_SECTION_IDS.has(item as NavSectionId) &&
        !result.includes(item as NavSectionId)
      ) {
        result.push(item as NavSectionId);
      }
    }
  }
  if (result.length === 0) {
    return [...DEFAULT_MAIN_NAV_TABS];
  }
  if (!result.includes('other')) {
    result.push('other');
  }
  return result;
}

export function normalizeOtherToolsOrder(input: unknown): OtherToolId[] {
  const result: OtherToolId[] = [];
  if (Array.isArray(input)) {
    for (const item of input) {
      if (
        typeof item === 'string' &&
        VALID_OTHER_TOOL_IDS.has(item as OtherToolId) &&
        !result.includes(item as OtherToolId)
      ) {
        result.push(item as OtherToolId);
      }
    }
  }
  for (const id of DEFAULT_OTHER_TOOLS_ORDER) {
    if (!result.includes(id)) {
      result.push(id);
    }
  }
  return result;
}

export function normalizeHiddenOtherTools(input: unknown): OtherToolId[] {
  const result: OtherToolId[] = [];
  if (Array.isArray(input)) {
    for (const item of input) {
      if (
        typeof item === 'string' &&
        VALID_OTHER_TOOL_IDS.has(item as OtherToolId) &&
        !result.includes(item as OtherToolId)
      ) {
        result.push(item as OtherToolId);
      }
    }
  }
  return result;
}

export function normalizeBookmarkTags(input: unknown): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }
  }
  return result;
}

export function normalizeVisibleTagsCount(input: unknown): number {
  const num = Number(input);
  if (!Number.isFinite(num) || num < 0) return 5;
  return Math.min(50, Math.round(num));
}

export function normalizeStartTab(
  input: unknown,
  mainNavTabs: NavSectionId[]
): NavSectionId {
  if (typeof input === 'string' && mainNavTabs.includes(input as NavSectionId)) {
    return input as NavSectionId;
  }
  return mainNavTabs[0] || 'other';
}

export function normalizeMomentsViewMode(input: unknown): 'grid' | 'list' {
  return input === 'list' ? 'list' : 'grid';
}

export function normalizeRecommendationsViewMode(
  input: unknown
): RecommendationsViewMode {
  return input === 'list' ? 'list' : 'grid';
}

export function normalizeBookmarkCardSize(input: unknown): BookmarkCardSize {
  if (input === 'sm' || input === 'lg') return input;
  return 'md';
}

export const DEFAULT_SETTINGS: AppSettings = {
  categories: DEFAULT_CATEGORIES,
  bookmarkTags: [],
  visibleTagsCount: 5,
  startTab: 'moments',
  mainNavTabs: [...DEFAULT_MAIN_NAV_TABS],
  otherToolsOrder: [...DEFAULT_OTHER_TOOLS_ORDER],
  hiddenOtherTools: [],
  momentsViewMode: 'grid',
  momentsCardSize: 'md',
  recommendationsViewMode: 'grid',
  recommendationsCardSize: 'md',
  showArchivedMoments: false,
  showArchivedRecommendations: false,
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isSeededId(id: string): boolean {
  return id.startsWith('seed_moment_') || id.startsWith('seed_rec_');
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MOMENTS)) {
        db.createObjectStore(STORE_MOMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RECOMMENDATIONS)) {
        db.createObjectStore(STORE_RECOMMENDATIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_WISHES)) {
        db.createObjectStore(STORE_WISHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_TRASH)) {
        db.createObjectStore(STORE_TRASH, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function putInStore<T>(
  db: IDBDatabase,
  storeName: string,
  value: T,
  key?: IDBValidKey
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    if (key !== undefined) {
      store.put(value, key);
    } else {
      store.put(value);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllData(): Promise<{
  moments: MomentItem[];
  recommendations: RecommendationItem[];
  wishes: WishItem[];
  trash: TrashEntry[];
  settings: AppSettings;
}> {
  try {
    const db = await openDatabase();
    let moments = await readAllFromStore<MomentItem>(db, STORE_MOMENTS);
    let recommendations = await readAllFromStore<RecommendationItem>(
      db,
      STORE_RECOMMENDATIONS
    );
    const wishes = await readAllFromStore<WishItem>(db, STORE_WISHES);
    let trash = await readAllFromStore<TrashEntry>(db, STORE_TRASH);

    const cleanedSeed = await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(CLEANED_SEED_KEY);
      req.onsuccess = () => resolve(Boolean(req.result));
      req.onerror = () => reject(req.error);
    });

    if (!cleanedSeed) {
      const seededMoments = moments.filter((m) => isSeededId(m.id));
      const seededRecs = recommendations.filter((r) => isSeededId(r.id));
      const seededTrash = trash.filter((t) => isSeededId(t.item.id));

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          [STORE_MOMENTS, STORE_RECOMMENDATIONS, STORE_TRASH, STORE_SETTINGS],
          'readwrite'
        );
        const mStore = tx.objectStore(STORE_MOMENTS);
        for (const m of seededMoments) mStore.delete(m.id);
        const rStore = tx.objectStore(STORE_RECOMMENDATIONS);
        for (const r of seededRecs) rStore.delete(r.id);
        const tStore = tx.objectStore(STORE_TRASH);
        for (const t of seededTrash) tStore.delete(t.id);
        tx.objectStore(STORE_SETTINGS).put(true, CLEANED_SEED_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      moments = moments.filter((m) => !isSeededId(m.id));
      recommendations = recommendations.filter((r) => !isSeededId(r.id));
      trash = trash.filter((t) => !isSeededId(t.item.id));
    }

    const storedSettings = await new Promise<Partial<AppSettings> | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_SETTINGS, 'readonly');
        const req = tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY);
        req.onsuccess = () => resolve(req.result as Partial<AppSettings> | undefined);
        req.onerror = () => reject(req.error);
      }
    );

    const categoriesMigrated = await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(CATEGORIES_MIGRATED_KEY);
      req.onsuccess = () => resolve(Boolean(req.result));
      req.onerror = () => reject(req.error);
    });

    let resolvedCategories: RecommendationCategory[] =
      Array.isArray(storedSettings?.categories) && storedSettings.categories.length > 0
        ? [...storedSettings.categories].sort((a, b) => a.order - b.order)
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    if (!categoriesMigrated) {
      const usedCategoryIds = new Set(recommendations.map((r) => r.categoryId));
      const migrated: RecommendationCategory[] = [];
      for (const cat of resolvedCategories) {
        if (cat.id === 'cat_movies' && cat.name.trim() === 'Фильмы') {
          migrated.push({ ...cat, name: 'Фильмы, сериалы, etc' });
        } else if (
          (cat.id === 'cat_series' || cat.id === 'cat_podcasts') &&
          !usedCategoryIds.has(cat.id)
        ) {
          continue;
        } else {
          migrated.push(cat);
        }
      }
      const existingIds = new Set(migrated.map((c) => c.id));
      const existingNames = new Set(migrated.map((c) => c.name.trim().toLowerCase()));
      for (const defCat of DEFAULT_CATEGORIES) {
        if (!existingIds.has(defCat.id) && !existingNames.has(defCat.name.trim().toLowerCase())) {
          migrated.push({ ...defCat });
        }
      }
      resolvedCategories = migrated.map((c, idx) => ({ ...c, order: idx }));
    }

    const mainNavTabs = normalizeMainNavTabs(storedSettings?.mainNavTabs);
    const otherToolsOrder = normalizeOtherToolsOrder(storedSettings?.otherToolsOrder);
    const hiddenOtherTools = normalizeHiddenOtherTools(storedSettings?.hiddenOtherTools);

    const settings: AppSettings = {
      categories: resolvedCategories,
      bookmarkTags: normalizeBookmarkTags(storedSettings?.bookmarkTags),
      visibleTagsCount: normalizeVisibleTagsCount(storedSettings?.visibleTagsCount),
      startTab: normalizeStartTab(storedSettings?.startTab, mainNavTabs),
      mainNavTabs,
      otherToolsOrder,
      hiddenOtherTools,
      momentsViewMode: normalizeMomentsViewMode(storedSettings?.momentsViewMode),
      momentsCardSize: normalizeBookmarkCardSize(storedSettings?.momentsCardSize),
      recommendationsViewMode: normalizeRecommendationsViewMode(
        storedSettings?.recommendationsViewMode
      ),
      recommendationsCardSize: normalizeBookmarkCardSize(
        storedSettings?.recommendationsCardSize
      ),
      showArchivedMoments: Boolean(storedSettings?.showArchivedMoments),
      showArchivedRecommendations: Boolean(storedSettings?.showArchivedRecommendations),
    };

    if (!categoriesMigrated) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SETTINGS, 'readwrite');
        const store = tx.objectStore(STORE_SETTINGS);
        store.put(settings, SETTINGS_KEY);
        store.put(true, CATEGORIES_MIGRATED_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    moments.sort((a, b) => b.happenedAt - a.happenedAt);
    recommendations.sort((a, b) => b.savedAt - a.savedAt);
    wishes.sort((a, b) => b.createdAt - a.createdAt);
    trash.sort((a, b) => b.deletedAt - a.deletedAt);

    return { moments, recommendations, wishes, trash, settings };
  } catch (err) {
    console.error('Failed to load IndexedDB data:', err);
    return {
      moments: [],
      recommendations: [],
      wishes: [],
      trash: [],
      settings: DEFAULT_SETTINGS,
    };
  }
}

export async function saveMomentItem(item: MomentItem): Promise<void> {
  const db = await openDatabase();
  await putInStore(db, STORE_MOMENTS, item);
}

export async function deleteMomentItem(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteFromStore(db, STORE_MOMENTS, id);
}

export async function saveRecommendationItem(item: RecommendationItem): Promise<void> {
  const db = await openDatabase();
  await putInStore(db, STORE_RECOMMENDATIONS, item);
}

export async function deleteRecommendationItem(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteFromStore(db, STORE_RECOMMENDATIONS, id);
}

export async function saveWishItem(item: WishItem): Promise<void> {
  const db = await openDatabase();
  await putInStore(db, STORE_WISHES, item);
}

export async function deleteWishItem(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteFromStore(db, STORE_WISHES, id);
}

export async function saveTrashEntry(entry: TrashEntry): Promise<void> {
  const db = await openDatabase();
  await putInStore(db, STORE_TRASH, entry);
}

export async function deleteTrashEntry(id: string): Promise<void> {
  const db = await openDatabase();
  await deleteFromStore(db, STORE_TRASH, id);
}

export async function clearTrashStore(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRASH, 'readwrite');
    tx.objectStore(STORE_TRASH).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  await putInStore(db, STORE_SETTINGS, settings, SETTINGS_KEY);
}

export async function replaceAllData(payload: BackupPayload): Promise<{
  moments: MomentItem[];
  recommendations: RecommendationItem[];
  wishes: WishItem[];
  trash: TrashEntry[];
  settings: AppSettings;
}> {
  const db = await openDatabase();
  const nextMoments = Array.isArray(payload.moments) ? payload.moments : [];
  const nextRecs = Array.isArray(payload.recommendations) ? payload.recommendations : [];
  const nextWishes = Array.isArray(payload.wishes) ? payload.wishes : [];
  const nextTrash = Array.isArray(payload.trash) ? payload.trash : [];
  const nextMainNavTabs = normalizeMainNavTabs(payload.settings?.mainNavTabs);
  const nextSettings: AppSettings = {
    categories:
      Array.isArray(payload.settings?.categories) && payload.settings.categories.length > 0
        ? [...payload.settings.categories].sort((a, b) => a.order - b.order)
        : DEFAULT_CATEGORIES,
    bookmarkTags: normalizeBookmarkTags(payload.settings?.bookmarkTags),
    visibleTagsCount: normalizeVisibleTagsCount(payload.settings?.visibleTagsCount),
    startTab: normalizeStartTab(payload.settings?.startTab, nextMainNavTabs),
    mainNavTabs: nextMainNavTabs,
    otherToolsOrder: normalizeOtherToolsOrder(payload.settings?.otherToolsOrder),
    hiddenOtherTools: normalizeHiddenOtherTools(payload.settings?.hiddenOtherTools),
    momentsViewMode: normalizeMomentsViewMode(payload.settings?.momentsViewMode),
    momentsCardSize: normalizeBookmarkCardSize(payload.settings?.momentsCardSize),
    recommendationsViewMode: normalizeRecommendationsViewMode(
      payload.settings?.recommendationsViewMode
    ),
    recommendationsCardSize: normalizeBookmarkCardSize(
      payload.settings?.recommendationsCardSize
    ),
    showArchivedMoments: Boolean(payload.settings?.showArchivedMoments),
    showArchivedRecommendations: Boolean(payload.settings?.showArchivedRecommendations),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_MOMENTS, STORE_RECOMMENDATIONS, STORE_WISHES, STORE_TRASH, STORE_SETTINGS],
      'readwrite'
    );
    const mStore = tx.objectStore(STORE_MOMENTS);
    mStore.clear();
    for (const m of nextMoments) mStore.put(m);

    const rStore = tx.objectStore(STORE_RECOMMENDATIONS);
    rStore.clear();
    for (const r of nextRecs) rStore.put(r);

    const wStore = tx.objectStore(STORE_WISHES);
    wStore.clear();
    for (const w of nextWishes) wStore.put(w);

    const tStore = tx.objectStore(STORE_TRASH);
    tStore.clear();
    for (const t of nextTrash) tStore.put(t);

    const sStore = tx.objectStore(STORE_SETTINGS);
    sStore.put(nextSettings, SETTINGS_KEY);
    sStore.put(true, CLEANED_SEED_KEY);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  nextMoments.sort((a, b) => b.happenedAt - a.happenedAt);
  nextRecs.sort((a, b) => b.savedAt - a.savedAt);
  nextWishes.sort((a, b) => b.createdAt - a.createdAt);
  nextTrash.sort((a, b) => b.deletedAt - a.deletedAt);

  return {
    moments: nextMoments,
    recommendations: nextRecs,
    wishes: nextWishes,
    trash: nextTrash,
    settings: nextSettings,
  };
}
