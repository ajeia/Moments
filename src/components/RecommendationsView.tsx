import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { RecommendationCategory, RecommendationItem } from '../types';
import { formatShortDateTimeRu } from '../utils/date';
import { getShortDomain, sanitizeExternalUrl } from '../utils/image';
import { ImageCropModal } from './ImageCropModal';

interface RecommendationsViewProps {
  items: RecommendationItem[];
  categories: RecommendationCategory[];
  bookmarkTags: string[];
  visibleTagsCount: number;
  showArchived: boolean;
  onAddNew: (initialCategoryId?: string, initialPhotos?: string[]) => void;
  onEdit: (item: RecommendationItem) => void;
  onChangeCategory: (item: RecommendationItem, nextCategoryId: string) => void;
  onUpdateTags: (item: RecommendationItem, nextTags: string[], newGlobalTag?: string) => void;
  onToggleArchive: (item: RecommendationItem) => void;
  onPromoteToMoment: (item: RecommendationItem) => void;
  onRequestDelete: (item: RecommendationItem) => void;
  onOpenPhoto: (item: RecommendationItem, index?: number) => void;
}

const SWIPE_THRESHOLD = 72;
const MAX_SWIPE = 124;

interface SwipeableRecCardProps {
  item: RecommendationItem;
  categories: RecommendationCategory[];
  allTags: string[];
  onEdit: (item: RecommendationItem) => void;
  onChangeCategory: (item: RecommendationItem, nextCategoryId: string) => void;
  onUpdateTags: (item: RecommendationItem, nextTags: string[], newGlobalTag?: string) => void;
  onToggleArchive: (item: RecommendationItem) => void;
  onPromoteToMoment: (item: RecommendationItem) => void;
  onRequestDelete: (item: RecommendationItem) => void;
  onOpenPhoto: (item: RecommendationItem, index?: number) => void;
}

const SwipeableRecCard: React.FC<SwipeableRecCardProps> = ({
  item,
  categories,
  allTags,
  onEdit,
  onChangeCategory,
  onUpdateTags,
  onToggleArchive,
  onPromoteToMoment,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [isTagPickerOpen, setIsTagPickerOpen] = useState(false);
  const [isCatExpanded, setIsCatExpanded] = useState(false);
  const [quickTagText, setQuickTagText] = useState('');
  const tagInputRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<{
    x: number;
    y: number;
    active: boolean;
    lockedAxis: 'x' | 'y' | null;
  }>({ x: 0, y: 0, active: false, lockedAxis: null });
  const offsetRef = useRef(0);
  const didSwipeRef = useRef(false);

  const safeLink = sanitizeExternalUrl(item.link);
  const domain = getShortDomain(item.link);
  const itemTags = Array.isArray(item.tags) ? item.tags : [];
  const selectedCategory = item.categoryId
    ? categories.find((c) => c.id === item.categoryId)
    : undefined;

  useEffect(() => {
    if (isTagPickerOpen) {
      window.setTimeout(() => tagInputRef.current?.focus(), 40);
    }
  }, [isTagPickerOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, select, input, textarea')) return;
    didSwipeRef.current = false;
    offsetRef.current = 0;
    startRef.current = { x: e.clientX, y: e.clientY, active: true, lockedAxis: null };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = startRef.current;
    if (!s.active) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.lockedAxis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      s.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (s.lockedAxis === 'x') {
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if unsupported
        }
      }
    }
    if (s.lockedAxis !== 'x') return;
    const clamped = Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, dx));
    offsetRef.current = clamped;
    setDragOffset(clamped);
  };

  const finishSwipe = () => {
    const s = startRef.current;
    if (!s.active) return;
    s.active = false;
    const finalOffset = offsetRef.current;
    setIsDragging(false);
    setDragOffset(0);
    offsetRef.current = 0;
    if (finalOffset >= SWIPE_THRESHOLD) {
      didSwipeRef.current = true;
      onToggleArchive(item);
    } else if (finalOffset <= -SWIPE_THRESHOLD) {
      didSwipeRef.current = true;
      onRequestDelete(item);
    }
  };

  const handleAddQuickTag = () => {
    const trimmed = quickTagText.trim();
    if (!trimmed) return;
    const exists = itemTags.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      onUpdateTags(item, [...itemTags, trimmed], trimmed);
    }
    setQuickTagText('');
  };

  const handleToggleTag = (tag: string) => {
    const next = itemTags.includes(tag)
      ? itemTags.filter((t) => t !== tag)
      : [...itemTags, tag];
    onUpdateTags(item, next);
  };

  const availablePool = Array.from(new Set([...allTags, ...itemTags]));
  const previewCategories = categories.slice(0, 3);
  const hasMoreCategories = categories.length > 3;

  return (
    <div className="relative overflow-hidden rounded-2xl h-full">
      {dragOffset !== 0 && (
        <div
          className={`absolute inset-0 flex items-center px-5 text-white text-sm font-semibold ${
            dragOffset > 0
              ? 'justify-start bg-[#838BCC]'
              : 'justify-end bg-red-600'
          }`}
        >
          {dragOffset > 0 ? (
            <span className="inline-flex items-center gap-2">
              {item.archived ? (
                <>
                  <ArchiveRestore className="w-5 h-5" />
                  Из архива
                </>
              ) : (
                <>
                  <Archive className="w-5 h-5" />
                  В архив
                </>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              Удалить
              <Trash2 className="w-5 h-5" />
            </span>
          )}
        </div>
      )}

      <article
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        style={{
          transform: dragOffset ? `translateX(${dragOffset}px)` : undefined,
          transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative select-none touch-pan-y h-full flex flex-col justify-between bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden transition-colors hover:border-[#838BCC]/70 ${
          item.archived ? 'opacity-70' : ''
        }`}
      >
        <div>
          {/* Balanced larger photo preview */}
          {item.photos.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (didSwipeRef.current) return;
                onOpenPhoto(item, 0);
              }}
              className="relative w-full h-40 sm:h-44 bg-[#F4F3FA] overflow-hidden cursor-zoom-in border-b border-[#B8AEE3]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC]"
              aria-label="Открыть фото"
            >
              {!imgFailed ? (
                <img
                  src={item.photos[0]}
                  alt={item.title || 'Изображение закладки'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-[1.02]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#838BCC]/70">
                  <ImagePlus className="w-6 h-6" />
                </div>
              )}
              {item.photos.length > 1 && (
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#141626]/70 text-white text-[11px] font-semibold tabular-nums">
                  {item.photos.length} фото
                </span>
              )}
            </button>
          )}

          {/* Body content */}
          <div className="p-3.5 pb-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#5D6182] tabular-nums">
              <span className="shrink-0 whitespace-nowrap">
                {formatShortDateTimeRu(item.savedAt)}
                {item.archived ? ' · Архив' : ''}
              </span>
              {item.source && (
                <span className="min-w-0 truncate text-right">{item.source}</span>
              )}
            </div>

            {item.title && (
              <h3
                onClick={() => {
                  if (didSwipeRef.current) return;
                  onEdit(item);
                }}
                className="font-display text-sm sm:text-[15px] font-semibold text-[#232642] leading-snug cursor-pointer hover:text-[#838BCC] transition-colors line-clamp-2"
              >
                {item.title}
              </h3>
            )}

            {item.comment && (
              <p className="text-xs sm:text-[13px] text-[#232642]/85 leading-relaxed whitespace-pre-wrap break-words line-clamp-3">
                {item.comment}
              </p>
            )}

            {safeLink && domain && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#838BCC] hover:text-[#6E76BF] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[220px]">{domain}</span>
              </a>
            )}

            {/* Tags row + quick '+' button */}
            <div className="space-y-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-1">
                {itemTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleToggleTag(tag)}
                    title="Убрать тег"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#838BCC]/12 hover:bg-[#838BCC]/22 text-[11px] font-medium text-[#232642] transition-colors"
                  >
                    <span>#{tag}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsTagPickerOpen((v) => !v)}
                  className={`min-h-[24px] min-w-[24px] px-1.5 inline-flex items-center justify-center rounded-lg border transition-colors ${
                    isTagPickerOpen
                      ? 'bg-[#838BCC] border-[#838BCC] text-white'
                      : 'bg-[#FADCFE]/30 border-[#B8AEE3]/45 text-[#5D6182] hover:text-[#232642] hover:bg-[#FADCFE]/60'
                  }`}
                  aria-label="Добавить тег"
                  title="Добавить тег"
                >
                  {isTagPickerOpen ? (
                    <X className="w-3 h-3" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                </button>
              </div>

              {isTagPickerOpen && (
                <div className="p-2 rounded-xl bg-[#F8F7FC] border border-[#B8AEE3]/40 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={tagInputRef}
                      type="text"
                      value={quickTagText}
                      onChange={(e) => setQuickTagText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddQuickTag();
                        } else if (e.key === 'Escape') {
                          setIsTagPickerOpen(false);
                        }
                      }}
                      aria-label="Новый тег"
                      className="flex-1 min-w-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-white border border-[#B8AEE3]/50 text-xs text-[#232642] focus:outline-none focus:border-[#838BCC]"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuickTag}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-[#838BCC] hover:bg-[#6E76BF] text-white shrink-0"
                      aria-label="Сохранить тег"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {availablePool.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {availablePool.map((tag) => {
                        const active = itemTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleTag(tag)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors ${
                              active
                                ? 'bg-[#838BCC] text-[#FEFDF9]'
                                : 'bg-white border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/40'
                            }`}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer: Category selector + quick icons */}
        <div className="px-3.5 pb-3 pt-2 border-t border-[#B8AEE3]/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {selectedCategory ? (
              <button
                type="button"
                onClick={() => setIsCatExpanded((v) => !v)}
                className="min-h-[32px] px-2.5 rounded-xl bg-[#838BCC]/14 hover:bg-[#838BCC]/22 border border-[#838BCC]/35 text-xs font-medium text-[#232642] inline-flex items-center gap-1.5 min-w-0 max-w-[75%] transition-colors"
                aria-expanded={isCatExpanded}
              >
                <span className="shrink-0">{selectedCategory.emoji}</span>
                <span className="truncate">{selectedCategory.name}</span>
                {isCatExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#5D6182] shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#5D6182] shrink-0" />
                )}
              </button>
            ) : (
              <div className="flex items-center gap-1 min-w-0" role="group" aria-label="Категория">
                {previewCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    title={cat.name}
                    aria-label={cat.name}
                    onClick={() => {
                      onChangeCategory(item, cat.id);
                      setIsCatExpanded(false);
                    }}
                    className="min-h-[32px] min-w-[32px] px-1.5 rounded-xl bg-[#FADCFE]/35 border border-[#B8AEE3]/45 hover:bg-[#FADCFE]/65 text-sm flex items-center justify-center shrink-0 transition-colors"
                  >
                    <span>{cat.emoji}</span>
                  </button>
                ))}
                {hasMoreCategories && (
                  <button
                    type="button"
                    onClick={() => setIsCatExpanded((v) => !v)}
                    className={`min-h-[32px] min-w-[30px] px-1.5 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                      isCatExpanded
                        ? 'bg-[#838BCC] border-[#838BCC] text-white'
                        : 'bg-[#FADCFE]/30 border-[#B8AEE3]/45 text-[#5D6182] hover:bg-[#FADCFE]/60'
                    }`}
                    aria-label={isCatExpanded ? 'Свернуть категории' : 'Все категории'}
                    aria-expanded={isCatExpanded}
                  >
                    {isCatExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-0.5 -mr-1 shrink-0">
              <button
                type="button"
                onClick={() => onPromoteToMoment(item)}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-[#838BCC] hover:bg-[#838BCC]/10 transition-colors"
                title="Перенести в моменты"
                aria-label="Перенести в моменты"
              >
                <BookmarkPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
                title="Редактировать"
                aria-label="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Expanded inline emoji category picker */}
          {isCatExpanded && (
            <div className="flex flex-wrap items-center gap-1 p-2 rounded-xl bg-[#F8F7FC] border border-[#B8AEE3]/40">
              {categories.map((cat) => {
                const selected = item.categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selected}
                    title={cat.name}
                    aria-label={cat.name}
                    onClick={() => {
                      onChangeCategory(item, selected ? '' : cat.id);
                      setIsCatExpanded(false);
                    }}
                    className={`min-h-[32px] min-w-[32px] px-1.5 rounded-xl text-sm flex items-center justify-center transition-colors ${
                      selected
                        ? 'bg-[#838BCC] text-[#FEFDF9] shadow-xs'
                        : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 hover:bg-[#FADCFE]/65'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                  </button>
                );
              })}
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeCategory(item, '');
                    setIsCatExpanded(false);
                  }}
                  title="Снять категорию"
                  aria-label="Снять категорию"
                  className="min-h-[32px] px-2 rounded-xl text-[11px] font-medium text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/20 inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    </div>
  );
};

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  items,
  categories,
  bookmarkTags,
  visibleTagsCount,
  showArchived,
  onAddNew,
  onEdit,
  onChangeCategory,
  onUpdateTags,
  onToggleArchive,
  onPromoteToMoment,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);
  const [pasteCropFiles, setPasteCropFiles] = useState<File[] | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  // Ordered master tags + any tags used on items
  const allTags = useMemo(() => {
    const result = [...bookmarkTags];
    const seen = new Set(result.map((t) => t.toLowerCase()));
    for (const it of items) {
      for (const t of it.tags || []) {
        const trimmed = t.trim();
        if (trimmed && !seen.has(trimmed.toLowerCase())) {
          seen.add(trimmed.toLowerCase());
          result.push(trimmed);
        }
      }
    }
    return result;
  }, [bookmarkTags, items]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      if (!showArchived && it.archived) continue;
      if (!it.categoryId) continue;
      counts.set(it.categoryId, (counts.get(it.categoryId) || 0) + 1);
    }
    return counts;
  }, [items, showArchived]);

  const displayedTags = useMemo(() => {
    if (showAllTags || visibleTagsCount === 0) return allTags;
    const head = allTags.slice(0, visibleTagsCount);
    if (tagFilter !== 'all' && !head.includes(tagFilter)) {
      return [...head, tagFilter];
    }
    return head;
  }, [allTags, visibleTagsCount, showAllTags, tagFilter]);

  const hasHiddenTags = visibleTagsCount > 0 && allTags.length > displayedTags.length;

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (pasteCropFiles) return;
      const itemsList = e.clipboardData?.items;
      if (!itemsList) return;
      const files: File[] = [];
      for (const item of Array.from(itemsList)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        setPasteCropFiles(files);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (!showArchived && item.archived) return false;
        if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
        if (tagFilter !== 'all' && !(item.tags || []).includes(tagFilter)) return false;
        if (!q) return true;
        const cat = categoryMap.get(item.categoryId);
        const hay = `${item.title || ''} ${item.comment || ''} ${item.source || ''} ${item.link || ''} ${cat?.name || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.savedAt - a.savedAt);
  }, [items, showArchived, categoryFilter, tagFilter, search, categoryMap]);

  const activeFilterCount =
    (categoryFilter !== 'all' ? 1 : 0) + (tagFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Compact Search + Filter Toggle + Small Add (+) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#838BCC] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск"
            aria-label="Поиск"
            className="w-full min-h-[42px] pl-9 pr-8 py-2 rounded-xl bg-white border border-[#B8AEE3]/50 text-sm text-[#232642] placeholder:text-[#5D6182]/55 focus:outline-none focus:border-[#838BCC]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15"
              aria-label="Очистить поиск"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsFilterPanelOpen((v) => !v)}
          className={`relative min-h-[42px] px-3 shrink-0 inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
            isFilterPanelOpen || activeFilterCount > 0
              ? 'bg-[#838BCC]/14 border-[#838BCC] text-[#232642]'
              : 'bg-white border-[#B8AEE3]/50 text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/10'
          }`}
          aria-label="Фильтр"
          title="Фильтр"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#838BCC]" />
          <span className="hidden sm:inline">Фильтр</span>
          {activeFilterCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#838BCC] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onAddNew(categoryFilter === 'all' ? undefined : categoryFilter)}
          className="min-h-[42px] min-w-[42px] shrink-0 flex items-center justify-center rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] transition-colors active:scale-95"
          aria-label="Добавить закладку"
          title="Добавить закладку"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Collapsible Filter Panel: Categories + Tags together inside */}
      {isFilterPanelOpen && (
        <div className="p-3.5 rounded-2xl bg-white border border-[#B8AEE3]/45 shadow-sm space-y-3.5">
          {/* Categories */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#5D6182]">Категории</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    setTagFilter('all');
                  }}
                  className="text-xs font-medium text-[#838BCC] hover:text-[#6E76BF]"
                >
                  Сбросить
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-[#838BCC] text-[#FEFDF9]'
                    : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                }`}
              >
                <span>Все</span>
              </button>
              {categories.map((cat) => {
                const count = categoryCounts.get(cat.id) || 0;
                const selected = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setCategoryFilter((prev) => (prev === cat.id ? 'all' : cat.id))
                    }
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      selected
                        ? 'bg-[#838BCC] text-[#FEFDF9]'
                        : count > 0
                          ? 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                          : 'bg-[#F6F5FA] border border-[#B8AEE3]/30 text-[#5D6182] hover:text-[#232642]'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.name}</span>
                    {count > 0 && (
                      <span
                        className={`text-[10px] tabular-nums ${
                          selected ? 'text-white/80' : 'text-[#5D6182]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tags inside Filter Panel */}
          {allTags.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[#B8AEE3]/25">
              <span className="text-xs font-semibold text-[#5D6182]">Теги</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {displayedTags.map((tag) => {
                  const active = tagFilter === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter((prev) => (prev === tag ? 'all' : tag))}
                      className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                        active
                          ? 'bg-[#232642] text-[#FEFDF9]'
                          : 'bg-[#FADCFE]/30 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                      }`}
                    >
                      <span>#{tag}</span>
                      {active && <X className="w-3 h-3" />}
                    </button>
                  );
                })}
                {hasHiddenTags && (
                  <button
                    type="button"
                    onClick={() => setShowAllTags(true)}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#838BCC] hover:bg-[#838BCC]/10"
                  >
                    Ещё ({allTags.length - displayedTags.length})
                  </button>
                )}
                {showAllTags && visibleTagsCount > 0 && allTags.length > visibleTagsCount && (
                  <button
                    type="button"
                    onClick={() => setShowAllTags(false)}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#5D6182] hover:bg-[#B8AEE3]/15"
                  >
                    Свернуть
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#5D6182]">
          {search || activeFilterCount > 0 ? 'Ничего не нашлось' : ''}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredItems.map((item) => (
            <SwipeableRecCard
              key={item.id}
              item={item}
              categories={categories}
              allTags={allTags}
              onEdit={onEdit}
              onChangeCategory={onChangeCategory}
              onUpdateTags={onUpdateTags}
              onToggleArchive={onToggleArchive}
              onPromoteToMoment={onPromoteToMoment}
              onRequestDelete={onRequestDelete}
              onOpenPhoto={onOpenPhoto}
            />
          ))}
        </div>
      )}

      <ImageCropModal
        files={pasteCropFiles}
        onComplete={(urls) => {
          setPasteCropFiles(null);
          if (urls.length > 0) {
            onAddNew(categoryFilter === 'all' ? undefined : categoryFilter, urls);
          }
        }}
        onCancel={() => setPasteCropFiles(null)}
      />
    </div>
  );
};
