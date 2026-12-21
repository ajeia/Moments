import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDownUp,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { MomentItem, MomentsViewMode } from '../types';
import {
  formatDateTimeRu,
  formatMonthGroupRu,
  formatShortDateTimeRu,
  getMonthGroupKey,
} from '../utils/date';
import { ImageCropModal } from './ImageCropModal';

interface MomentsViewProps {
  moments: MomentItem[];
  viewMode: MomentsViewMode;
  showArchived: boolean;
  onChangeViewMode: (mode: MomentsViewMode) => void;
  onAddWithPhotos: (photos: string[]) => void;
  onEdit: (moment: MomentItem) => void;
  onToggleFavorite: (moment: MomentItem) => void;
  onToggleArchive: (moment: MomentItem) => void;
  onRequestDelete: (moment: MomentItem) => void;
  onOpenPhoto: (moment: MomentItem, index?: number) => void;
}

type MomentFilter = 'all' | 'favorite' | 'photos';
type SortOrder = 'newest' | 'oldest';

const SWIPE_THRESHOLD = 82;
const MAX_SWIPE = 124;

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
}

const ResilientImage: React.FC<ResilientImageProps> = ({ src, alt, className }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[#F2F1F8] text-[#5D6182] ${className || ''}`}
      >
        <ImageIcon className="w-6 h-6 text-[#838BCC]/70" />
        <span className="text-xs">Нет предпросмотра</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface SwipeableMomentCardProps {
  moment: MomentItem;
  onEdit: (moment: MomentItem) => void;
  onToggleFavorite: (moment: MomentItem) => void;
  onToggleArchive: (moment: MomentItem) => void;
  onRequestDelete: (moment: MomentItem) => void;
  onOpenPhoto: (moment: MomentItem, index?: number) => void;
}

const SwipeableMomentCard: React.FC<SwipeableMomentCardProps> = ({
  moment,
  onEdit,
  onToggleFavorite,
  onToggleArchive,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startRef = useRef<{
    x: number;
    y: number;
    active: boolean;
    lockedAxis: 'x' | 'y' | null;
  }>({
    x: 0,
    y: 0,
    active: false,
    lockedAxis: null,
  });
  const offsetRef = useRef(0);
  const didSwipeRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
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
          // ignore if capture unsupported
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
      onToggleArchive(moment);
    } else if (finalOffset <= -SWIPE_THRESHOLD) {
      didSwipeRef.current = true;
      onRequestDelete(moment);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {dragOffset !== 0 && (
        <div
          className={`absolute inset-0 flex items-center px-6 text-white text-sm font-semibold ${
            dragOffset > 0
              ? 'justify-start bg-[#838BCC]'
              : 'justify-end bg-red-600'
          }`}
        >
          {dragOffset > 0 ? (
            <span className="inline-flex items-center gap-2">
              {moment.archived ? (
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
        className={`relative select-none touch-pan-y bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden ${
          moment.archived ? 'opacity-75' : ''
        }`}
      >
        {moment.photos.length > 0 && (
          <div className="relative bg-[#F4F3FA]">
            {moment.photos.length === 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (didSwipeRef.current) return;
                  onOpenPhoto(moment, 0);
                }}
                className="block w-full aspect-[16/10] sm:aspect-[4/3] overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC]"
              >
                <ResilientImage
                  src={moment.photos[0]}
                  alt={moment.title || 'Фото момента'}
                  className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.015]"
                />
              </button>
            ) : (
              <div
                className={`grid gap-1 ${
                  moment.photos.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                }`}
              >
                {moment.photos.slice(0, 3).map((src, idx) => {
                  const remaining = moment.photos.length - 3;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (didSwipeRef.current) return;
                        onOpenPhoto(moment, idx);
                      }}
                      className={`relative overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC] ${
                        moment.photos.length === 2
                          ? 'aspect-[4/3]'
                          : idx === 0
                            ? 'col-span-2 row-span-2 aspect-[4/3]'
                            : 'aspect-[4/3]'
                      }`}
                    >
                      <ResilientImage
                        src={src}
                        alt={moment.title || `Фото момента ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                      />
                      {idx === 2 && remaining > 0 && (
                        <div className="absolute inset-0 bg-[#141626]/55 flex items-center justify-center text-white text-lg font-semibold tabular-nums">
                          +{remaining}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-2">
          {/* Compact single row: Date & time left, Location right */}
          <div className="flex items-center justify-between gap-3 text-xs text-[#5D6182] tabular-nums">
            <span className="shrink-0 whitespace-nowrap">
              {formatDateTimeRu(moment.happenedAt)}
              {moment.archived ? ' · Архив' : ''}
            </span>
            {moment.location && (
              <span className="min-w-0 truncate text-right">{moment.location}</span>
            )}
          </div>

          {/* Title above comment */}
          {moment.title && (
            <h3
              onClick={() => {
                if (didSwipeRef.current) return;
                onEdit(moment);
              }}
              className="font-display text-base sm:text-lg font-semibold text-[#232642] leading-snug cursor-pointer hover:text-[#838BCC] transition-colors"
            >
              {moment.title}
            </h3>
          )}

          {moment.comment && (
            <p className="text-sm sm:text-[15px] text-[#232642]/90 leading-relaxed whitespace-pre-wrap break-words max-w-[70ch]">
              {moment.comment}
            </p>
          )}

          <div className="flex items-center justify-end gap-0.5 pt-1 -mb-1.5 -mr-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(moment)}
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl transition-colors ${
                moment.favorite
                  ? 'text-amber-500 hover:bg-amber-50'
                  : 'text-[#5D6182]/60 hover:text-amber-500 hover:bg-[#B8AEE3]/15'
              }`}
              aria-label={moment.favorite ? 'Убрать из избранного' : 'В избранное'}
            >
              <Star className={`w-4 h-4 ${moment.favorite ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(moment)}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-[#5D6182]/65 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
              aria-label="Редактировать"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};

export const MomentsView: React.FC<MomentsViewProps> = ({
  moments,
  viewMode,
  showArchived,
  onChangeViewMode,
  onAddWithPhotos,
  onEdit,
  onToggleFavorite,
  onToggleArchive,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MomentFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFilterOpen && !isSortOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
        setIsSortOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isFilterOpen, isSortOpen]);

  const handleGalleryPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    e.target.value = '';
    if (picked.length === 0) return;
    setCropFiles(picked);
  };

  const visibleMoments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return moments
      .filter((m) => {
        if (!showArchived && m.archived) return false;
        if (filter === 'favorite' && !m.favorite) return false;
        if (filter === 'photos' && m.photos.length === 0) return false;
        if (!q) return true;
        const haystack = `${m.title || ''} ${m.comment || ''} ${m.location || ''}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.happenedAt - a.happenedAt
          : a.happenedAt - b.happenedAt
      );
  }, [moments, showArchived, filter, search, sortOrder]);

  const groupedByMonth = useMemo(() => {
    const groups: { key: string; label: string; items: MomentItem[] }[] = [];
    const map = new Map<string, { key: string; label: string; items: MomentItem[] }>();
    for (const m of visibleMoments) {
      const key = getMonthGroupKey(m.happenedAt);
      let group = map.get(key);
      if (!group) {
        group = { key, label: formatMonthGroupRu(m.happenedAt), items: [] };
        map.set(key, group);
        groups.push(group);
      }
      group.items.push(m);
    }
    return groups;
  }, [visibleMoments]);

  const hasActiveFilter = filter !== 'all';

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleGalleryPick(e)}
      />

      {/* Single-row Toolbar: Search + Filter + Sort + Small Add (+) */}
      <div ref={toolbarRef} className="relative flex items-center gap-2">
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

        {/* Filter Icon Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsSortOpen(false);
              setIsFilterOpen((v) => !v);
            }}
            className={`relative min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors ${
              isFilterOpen || hasActiveFilter
                ? 'bg-[#838BCC]/12 border-[#838BCC] text-[#232642]'
                : 'bg-white border-[#B8AEE3]/50 text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/10'
            }`}
            aria-label="Фильтр"
            title="Фильтр"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {hasActiveFilter && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#838BCC]" />
            )}
          </button>

          {isFilterOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#B8AEE3]/50 shadow-xl p-3 space-y-3 z-30">
              <div className="space-y-1">
                <div className="px-2 text-[11px] font-semibold text-[#5D6182]">
                  Показывать
                </div>
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'favorite', label: 'Избранное' },
                    { id: 'photos', label: 'С фото' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setFilter(opt.id);
                      setIsFilterOpen(false);
                    }}
                    className={`w-full min-h-[38px] px-2.5 rounded-xl text-left text-sm transition-colors ${
                      filter === opt.id
                        ? 'bg-[#838BCC]/15 text-[#232642] font-medium'
                        : 'text-[#5D6182] hover:bg-[#F2F1F8] hover:text-[#232642]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#B8AEE3]/25 space-y-1.5">
                <div className="px-2 text-[11px] font-semibold text-[#5D6182]">
                  Вид
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2F1F8]">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeViewMode('feed');
                      setIsFilterOpen(false);
                    }}
                    className={`min-h-[34px] rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'feed'
                        ? 'bg-white text-[#232642] shadow-xs'
                        : 'text-[#5D6182]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Лента</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeViewMode('grid');
                      setIsFilterOpen(false);
                    }}
                    className={`min-h-[34px] rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#232642] shadow-xs'
                        : 'text-[#5D6182]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Сетка</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sort Icon Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsFilterOpen(false);
              setIsSortOpen((v) => !v);
            }}
            className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors ${
              isSortOpen || sortOrder === 'oldest'
                ? 'bg-[#838BCC]/12 border-[#838BCC] text-[#232642]'
                : 'bg-white border-[#B8AEE3]/50 text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/10'
            }`}
            aria-label="Сортировка"
            title={sortOrder === 'newest' ? 'Сначала новые' : 'Сначала старые'}
          >
            <ArrowDownUp className="w-4 h-4" />
          </button>

          {isSortOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-[#B8AEE3]/50 shadow-xl p-2 space-y-1 z-30">
              {(
                [
                  { id: 'newest', label: 'Сначала новые' },
                  { id: 'oldest', label: 'Сначала старые' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSortOrder(opt.id);
                    setIsSortOpen(false);
                  }}
                  className={`w-full min-h-[38px] px-2.5 rounded-xl text-left text-sm transition-colors ${
                    sortOrder === opt.id
                      ? 'bg-[#838BCC]/15 text-[#232642] font-medium'
                      : 'text-[#5D6182] hover:bg-[#F2F1F8] hover:text-[#232642]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Small Add (+) Button — opens gallery immediately */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[42px] min-w-[42px] shrink-0 flex items-center justify-center rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] transition-colors active:scale-95"
          aria-label="Добавить фото"
          title="Добавить фото"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Empty State */}
      {visibleMoments.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#5D6182]">
          {search || filter !== 'all' ? 'Ничего не нашлось' : 'Пока нет записей'}
        </div>
      ) : viewMode === 'feed' ? (
        <div className="space-y-8">
          {groupedByMonth.map((group) => (
            <section key={group.key} className="space-y-4">
              <div className="pb-2 border-b border-[#B8AEE3]/30">
                <h2 className="font-display text-base font-semibold text-[#232642]">
                  {group.label}
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {group.items.map((moment) => (
                  <SwipeableMomentCard
                    key={moment.id}
                    moment={moment}
                    onEdit={onEdit}
                    onToggleFavorite={onToggleFavorite}
                    onToggleArchive={onToggleArchive}
                    onRequestDelete={onRequestDelete}
                    onOpenPhoto={onOpenPhoto}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleMoments.map((moment) => (
            <article
              key={moment.id}
              onClick={() =>
                moment.photos.length > 0 ? onOpenPhoto(moment, 0) : onEdit(moment)
              }
              className="group bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden cursor-pointer flex flex-col transition-colors hover:border-[#838BCC]"
            >
              <div className="relative aspect-[4/3] bg-[#F4F3FA] overflow-hidden">
                {moment.photos.length > 0 ? (
                  <ResilientImage
                    src={moment.photos[0]}
                    alt={moment.title || 'Фото момента'}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full p-4 flex items-center justify-center text-center">
                    <p className="text-xs text-[#5D6182] line-clamp-4 leading-relaxed">
                      {moment.comment || moment.title}
                    </p>
                  </div>
                )}
                {moment.photos.length > 1 && (
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[11px] font-medium tabular-nums">
                    {moment.photos.length}
                  </span>
                )}
              </div>
              <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                <div className="space-y-0.5">
                  <div className="text-[11px] text-[#5D6182] tabular-nums truncate">
                    {formatShortDateTimeRu(moment.happenedAt)}
                  </div>
                  {(moment.title || moment.comment) && (
                    <p className="text-xs font-medium text-[#232642] line-clamp-2 leading-snug">
                      {moment.title || moment.comment}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(moment);
                    }}
                    className="text-[11px] font-medium text-[#838BCC] hover:text-[#6E76BF]"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(moment);
                    }}
                    className="p-1 text-[#5D6182]/70 hover:text-amber-500"
                    aria-label="Избранное"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        moment.favorite ? 'text-amber-400 fill-amber-400' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ImageCropModal
        files={cropFiles}
        onComplete={(urls) => {
          setCropFiles(null);
          if (urls.length > 0) {
            onAddWithPhotos(urls);
          }
        }}
        onCancel={() => setCropFiles(null)}
      />
    </div>
  );
};
