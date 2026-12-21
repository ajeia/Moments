export type MainTab = 'moments' | 'recommendations';

export type MomentsViewMode = 'feed' | 'grid';

export type RecommendationStatus = 'planned' | 'done';

export interface RecommendationCategory {
  id: string;
  name: string;
  emoji: string;
  order: number;
}

export interface MomentItem {
  id: string;
  title?: string;
  comment: string;
  location?: string;
  photos: string[];
  happenedAt: number; // Exact date & time chosen by user (ms timestamp)
  favorite?: boolean;
  archived?: boolean;
  archivedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface RecommendationItem {
  id: string;
  title?: string;
  comment: string;
  categoryId: string;
  source?: string; // e.g., "Маша из чата", "Подруга", "Канал про кино"
  link?: string;
  photos: string[]; // Screenshots from chats, posters, photos
  status: RecommendationStatus;
  rating?: number; // 1-5 when done
  savedAt: number; // Exact date & time saved
  doneAt?: number;
  archived?: boolean;
  archivedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type TrashEntry =
  | {
      id: string;
      kind: 'moment';
      deletedAt: number;
      item: MomentItem;
    }
  | {
      id: string;
      kind: 'recommendation';
      deletedAt: number;
      item: RecommendationItem;
      categoryName?: string;
    };

export interface AppSettings {
  categories: RecommendationCategory[];
  startTab: MainTab;
  momentsViewMode: MomentsViewMode;
  showArchivedMoments: boolean;
  showArchivedRecommendations: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  moments?: MomentItem[];
  recommendations?: RecommendationItem[];
  trash?: TrashEntry[];
  settings?: Partial<AppSettings>;
}
