export type OtherToolId =
  | 'moments'
  | 'recommendations'
  | 'wishes'
  | 'trash'
  | 'categories'
  | 'backup'
  | 'releases';

export type NavSectionId = OtherToolId | 'other';

export type MainTab = NavSectionId;

export type MomentsViewMode = 'feed' | 'grid' | 'list';

export type RecommendationsViewMode = 'grid' | 'list';

export type BookmarkCardSize = 'sm' | 'md' | 'lg';

export type RecommendationStatus = 'planned' | 'done';

export interface RecommendationCategory {
  id: string;
  name: string;
  emoji: string;
  order: number;
}

export interface WishItem {
  id: string;
  text: string;
  done?: boolean;
  createdAt: number;
  updatedAt: number;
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
  tags?: string[];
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
    }
  | {
      id: string;
      kind: 'wish';
      deletedAt: number;
      item: WishItem;
    };

export interface AppSettings {
  categories: RecommendationCategory[];
  bookmarkTags: string[];
  visibleTagsCount: number;
  startTab: NavSectionId;
  mainNavTabs: NavSectionId[];
  otherToolsOrder: OtherToolId[];
  hiddenOtherTools: OtherToolId[];
  momentsViewMode: MomentsViewMode;
  momentsCardSize: BookmarkCardSize;
  recommendationsViewMode: RecommendationsViewMode;
  recommendationsCardSize: BookmarkCardSize;
  showArchivedMoments: boolean;
  showArchivedRecommendations: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  moments?: MomentItem[];
  recommendations?: RecommendationItem[];
  wishes?: WishItem[];
  trash?: TrashEntry[];
  settings?: Partial<AppSettings>;
}
