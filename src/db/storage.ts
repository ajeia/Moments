import {
  AppSettings,
  BackupPayload,
  MomentItem,
  RecommendationCategory,
  RecommendationItem,
  TrashEntry,
} from '../types';

const DB_NAME = 'moments-journal-db';
const DB_VERSION = 1;

const STORE_MOMENTS = 'moments';
const STORE_RECOMMENDATIONS = 'recommendations';
const STORE_TRASH = 'trash';
const STORE_SETTINGS = 'settings';

const SETTINGS_KEY = 'app_settings';
const CLEANED_SEED_KEY = 'demo_seed_removed_v1';

export const DEFAULT_CATEGORIES: RecommendationCategory[] = [
  { id: 'cat_movies', name: 'Фильмы', emoji: '🎬', order: 0 },
  { id: 'cat_series', name: 'Сериалы', emoji: '📺', order: 1 },
  { id: 'cat_books', name: 'Книги', emoji: '📚', order: 2 },
  { id: 'cat_places', name: 'Места', emoji: '📍', order: 3 },
  { id: 'cat_podcasts', name: 'Подкасты', emoji: '🎧', order: 4 },
  { id: 'cat_other', name: 'Разное', emoji: '✨', order: 5 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  categories: DEFAULT_CATEGORIES,
  startTab: 'moments',
  momentsViewMode: 'feed',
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

function putInStore<T>(db: IDBDatabase, storeName: string, value: T, key?: IDBValidKey): Promise<void> {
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
  trash: TrashEntry[];
  settings: AppSettings;
}> {
  try {
    const db = await openDatabase();
    let moments = await readAllFromStore<MomentItem>(db, STORE_MOMENTS);
    let recommendations = await readAllFromStore<RecommendationItem>(db, STORE_RECOMMENDATIONS);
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

    const storedSettings = await new Promise<Partial<AppSettings> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY);
      req.onsuccess = () => resolve(req.result as Partial<AppSettings> | undefined);
      req.onerror = () => reject(req.error);
    });

    const settings: AppSettings = {
      categories:
        Array.isArray(storedSettings?.categories) && storedSettings.categories.length > 0
          ? [...storedSettings.categories].sort((a, b) => a.order - b.order)
          : DEFAULT_CATEGORIES,
      startTab:
        storedSettings?.startTab === 'recommendations' ? 'recommendations' : 'moments',
      momentsViewMode: storedSettings?.momentsViewMode === 'grid' ? 'grid' : 'feed',
      showArchivedMoments: Boolean(storedSettings?.showArchivedMoments),
      showArchivedRecommendations: Boolean(storedSettings?.showArchivedRecommendations),
    };

    moments.sort((a, b) => b.happenedAt - a.happenedAt);
    recommendations.sort((a, b) => b.savedAt - a.savedAt);
    trash.sort((a, b) => b.deletedAt - a.deletedAt);

    return { moments, recommendations, trash, settings };
  } catch (err) {
    console.error('Failed to load IndexedDB data:', err);
    return {
      moments: [],
      recommendations: [],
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

export async function replaceAllData(
  payload: BackupPayload
): Promise<{
  moments: MomentItem[];
  recommendations: RecommendationItem[];
  trash: TrashEntry[];
  settings: AppSettings;
}> {
  const db = await openDatabase();
  const nextMoments = Array.isArray(payload.moments) ? payload.moments : [];
  const nextRecs = Array.isArray(payload.recommendations) ? payload.recommendations : [];
  const nextTrash = Array.isArray(payload.trash) ? payload.trash : [];
  const nextSettings: AppSettings = {
    categories:
      Array.isArray(payload.settings?.categories) && payload.settings.categories.length > 0
        ? [...payload.settings.categories].sort((a, b) => a.order - b.order)
        : DEFAULT_CATEGORIES,
    startTab:
      payload.settings?.startTab === 'recommendations' ? 'recommendations' : 'moments',
    momentsViewMode: payload.settings?.momentsViewMode === 'grid' ? 'grid' : 'feed',
    showArchivedMoments: Boolean(payload.settings?.showArchivedMoments),
    showArchivedRecommendations: Boolean(payload.settings?.showArchivedRecommendations),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_MOMENTS, STORE_RECOMMENDATIONS, STORE_TRASH, STORE_SETTINGS],
      'readwrite'
    );
    const mStore = tx.objectStore(STORE_MOMENTS);
    mStore.clear();
    for (const m of nextMoments) mStore.put(m);

    const rStore = tx.objectStore(STORE_RECOMMENDATIONS);
    rStore.clear();
    for (const r of nextRecs) rStore.put(r);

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
  nextTrash.sort((a, b) => b.deletedAt - a.deletedAt);

  return {
    moments: nextMoments,
    recommendations: nextRecs,
    trash: nextTrash,
    settings: nextSettings,
  };
}
