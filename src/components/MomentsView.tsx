import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { BookmarkCardSize, MomentItem, MomentsViewMode } from '../types';
import { formatShortDateTimeRu } from '../utils/date';
import { ImageCropModal } from './ImageCropModal';

interface MomentsViewProps {
  moments: MomentItem[];
  viewMode: MomentsViewMode;
  cardSize: BookmarkCardSize;
  showArchived: boolean;
  onChangeViewMode: (mode: MomentsViewMode) => void;
  onChangeCardSize: (size: BookmarkCardSize) => void;
  onAddWithPhotos: (photos: string[]) => void;
  onEdit: (moment: MomentItem) => void;
  onToggleFavorite: (moment: MomentItem) => void;
  onToggleArchive: (moment: MomentItem) => void;
  onRequestDelete: (moment: MomentItem) => void;
  onOpenPhoto: (moment: MomentItem, index?: number) => void;
}

type MomentFilter = 'all' | 'favorite' | 'photos';
type SortOrder = 'newest' | 'oldest';

const SWIPE_THRESHOLD = 72;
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
        className={`flex items-center justify-center bg-[#F2F1F8] text-[#838BCC]/70 ${className || ''}`}
      >
        <ImageIcon className="w-5 h-5" />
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
  viewMode: 'grid' | 'list';
  cardSize: BookmarkCardSize;
  onEdit: (moment: MomentItem) => void;
  onToggleFavorite: (moment: MomentItem) => void;
  onToggleArchive: (moment: MomentItem) => void;
  onRequestDelete: (moment: MomentItem) => void;
  onOpenPhoto: (moment: MomentItem, index?: number) => void;
}

const SwipeableMomentCard: React.FC<SwipeableMomentCardProps> = ({
  moment,
  viewMode,
  cardSize,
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

  const isList = viewMode === 'list';
  const isCompactGrid = !isList && cardSize === 'sm';

  const gridImageClass =
    cardSize === 'sm'
      ? 'h-24 sm:h-28'
      : cardSize === 'lg'
        ? 'h-56 sm:h-64'
        : 'h-40 sm:h-44';

  const listImageClass =
    cardSize === 'sm'
      ? 'w-16 h-16 sm:w-20 sm:h-20'
      : cardSize === 'lg'
        ? 'w-32 h-32 sm:w-40 sm:h-36'
        : 'w-24 h-24 sm:w-28 sm:h-28';

  const bodyPaddingClass =
    cardSize === 'sm'
      ? isList
        ? 'p-2.5 pb-2 space-y-1'
        : 'p-2.5 pb-2 space-y-1.5'
      : cardSize === 'lg'
        ? 'p-4 pb-3 space-y-2.5'
        : 'p-3.5 pb-2.5 space-y-2';

  const titleClass =
    cardSize === 'sm'
      ? isList
        ? 'text-xs sm:text-sm line-clamp-1'
        : 'text-xs sm:text-[13px] line-clamp-2'
      : cardSize === 'lg'
        ? 'text-base sm:text-[17px] line-clamp-2'
        : 'text-sm sm:text-[15px] line-clamp-2';

  const commentClass =
    cardSize === 'sm'
      ? isList
        ? 'text-xs line-clamp-1'
        : 'text-[11px] sm:text-xs line-clamp-2'
      : cardSize === 'lg'
        ? 'text-sm line-clamp-5'
        : 'text-xs sm:text-[13px] line-clamp-3';

  const footerPaddingClass =
    cardSize === 'sm'
      ? 'px-2.5 pb-2 pt-1.5'
      : cardSize === 'lg'
        ? 'px-4 pb-3 pt-2'
        : 'px-3.5 pb-2.5 pt-1.5';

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
        className={`relative select-none touch-pan-y h-full flex flex-col justify-between bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden transition-colors hover:border-[#838BCC]/70 ${
          moment.archived ? 'opacity-70' : ''
        }`}
      >
        <div className={isList ? 'flex items-stretch' : ''}>
          {/* Photo preview — shows all photos */}
          {moment.photos.length > 0 &&
            (isList || moment.photos.length === 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (didSwipeRef.current) return;
                  onOpenPhoto(moment, 0);
                }}
                className={`relative bg-[#F4F3FA] overflow-hidden cursor-zoom-in shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC] ${
                  isList
                    ? `${listImageClass} self-start ${
                        cardSize === 'sm'
                          ? 'm-2.5 mr-0 rounded-xl'
                          : cardSize === 'lg'
                            ? 'm-4 mr-0 rounded-xl'
                            : 'm-3 mr-0 rounded-xl'
                      } border border-[#B8AEE3]/25`
                    : `w-full ${gridImageClass} border-b border-[#B8AEE3]/25`
                }`}
                aria-label="Открыть фото"
              >
                <ResilientImage
                  src={moment.photos[0]}
                  alt={moment.title || 'Фото момента'}
                  className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                />
              </button>
            ) : (
              <div
                className={`bg-[#F4F3FA] border-b border-[#B8AEE3]/25 grid gap-1 ${
                  moment.photos.length === 2 || moment.photos.length === 4
                    ? 'grid-cols-2'
                    : 'grid-cols-3'
                }`}
              >
                {moment.photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (didSwipeRef.current) return;
                      onOpenPhoto(moment, idx);
                    }}
                    className={`relative overflow-hidden cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC] ${
                      moment.photos.length === 3 && idx === 0
                        ? 'col-span-2 row-span-2 aspect-[4/3]'
                        : 'aspect-[4/3]'
                    }`}
                    aria-label={`Открыть фото ${idx + 1}`}
                  >
                    <ResilientImage
                      src={src}
                      alt={moment.title || `Фото момента ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                    />
                  </button>
                ))}
              </div>
            ))}

          {/* Body content */}
          <div className={`flex-1 min-w-0 ${bodyPaddingClass}`}>
            {/* Compact single row: Date & time left, Location right */}
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#5D6182] tabular-nums">
              <span className="shrink-0 whitespace-nowrap">
                {formatShortDateTimeRu(moment.happenedAt)}
                {moment.archived ? ' · Архив' : ''}
              </span>
              {moment.location && !isCompactGrid && (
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
                className={`font-display font-semibold text-[#232642] leading-snug cursor-pointer hover:text-[#838BCC] transition-colors ${titleClass}`}
              >
                {moment.title}
              </h3>
            )}

            {moment.comment && (
              <p
                className={`text-[#232642]/85 leading-relaxed whitespace-pre-wrap break-words ${commentClass}`}
              >
                {moment.comment}
              </p>
            )}

            {/* All remaining photos in list mode */}
            {isList && moment.photos.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {moment.photos.slice(1).map((src, idx) => (
                  <button
                    key={idx + 1}
                    type="button"
                    onClick={() => {
                      if (didSwipeRef.current) return;
                      onOpenPhoto(moment, idx + 1);
                    }}
                    className={`relative overflow-hidden rounded-lg border border-[#B8AEE3]/30 bg-[#F4F3FA] cursor-zoom-in shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#838BCC] ${
                      cardSize === 'sm'
                        ? 'w-10 h-10'
                        : cardSize === 'lg'
                          ? 'w-16 h-16'
                          : 'w-12 h-12'
                    }`}
                    aria-label={`Открыть фото ${idx + 2}`}
                  >
                    <ResilientImage
                      src={src}
                      alt={moment.title || `Фото момента ${idx + 2}`}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.04]"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div
          className={`${footerPaddingClass} border-t border-[#B8AEE3]/25 flex items-center justify-between gap-2`}
        >
          <span className="text-[11px] text-[#5D6182] truncate">
            {isCompactGrid && moment.location ? moment.location : ''}
          </span>
          <div className="flex items-center gap-0.5 -mr-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(moment)}
              className={`${
                isCompactGrid ? 'min-h-[28px] min-w-[28px]' : 'min-h-[32px] min-w-[32px]'
              } flex items-center justify-center rounded-xl transition-colors ${
                moment.favorite
                  ? 'text-amber-500 hover:bg-amber-50'
                  : 'text-[#5D6182]/70 hover:text-amber-500 hover:bg-[#B8AEE3]/15'
              }`}
              aria-label={moment.favorite ? 'Убрать из избранного' : 'В избранное'}
            >
              <Star
                className={`${isCompactGrid ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
                  moment.favorite ? 'fill-amber-400' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onEdit(moment)}
              className={`${
                isCompactGrid ? 'min-h-[28px] min-w-[28px]' : 'min-h-[32px] min-w-[32px]'
              } flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors`}
              title="Редактировать"
              aria-label="Редактировать"
            >
              <Pencil className={isCompactGrid ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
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
  cardSize,
  showArchived,
  onChangeViewMode,
  onChangeCardSize,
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
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveMode: 'grid' | 'list' = viewMode === 'list' ? 'list' : 'grid';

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

  const activeFilterCount =
    (filter !== 'all' ? 1 : 0) + (sortOrder !== 'newest' ? 1 : 0);

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleGalleryPick(e)}
      />

      {/* Single-row Toolbar (matches Bookmarks): Search + Filter + View + Size + Small Add (+) */}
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
          onClick={() => onChangeViewMode(effectiveMode === 'grid' ? 'list' : 'grid')}
          className="min-h-[42px] min-w-[40px] shrink-0 flex items-center justify-center rounded-xl bg-white border border-[#B8AEE3]/50 text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/10 transition-colors"
          aria-label={effectiveMode === 'grid' ? 'Показать списком' : 'Показать плитками'}
          title={effectiveMode === 'grid' ? 'Показать списком' : 'Показать плитками'}
        >
          {effectiveMode === 'grid' ? (
            <List className="w-4 h-4 text-[#838BCC]" />
          ) : (
            <LayoutGrid className="w-4 h-4 text-[#838BCC]" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            onChangeCardSize(
              cardSize === 'sm' ? 'md' : cardSize === 'md' ? 'lg' : 'sm'
            )
          }
          className="min-h-[42px] min-w-[40px] shrink-0 flex items-center justify-center rounded-xl bg-white border border-[#B8AEE3]/50 text-[#5D6182] hover:text-[#232642] hover:bg-[#B8AEE3]/10 transition-colors"
          aria-label={`Размер карточек: ${cardSize === 'sm' ? 'мелкий' : cardSize === 'lg' ? 'крупный' : 'средний'}`}
          title={`Размер карточек: ${cardSize === 'sm' ? 'мелкий' : cardSize === 'lg' ? 'крупный' : 'средний'} (нажмите для смены)`}
        >
          {cardSize === 'sm' ? (
            <Grid3x3 className="w-4 h-4 text-[#838BCC]" />
          ) : cardSize === 'lg' ? (
            <Square className="w-4 h-4 text-[#838BCC]" />
          ) : (
            <Grid2x2 className="w-4 h-4 text-[#838BCC]" />
          )}
        </button>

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

      {/* Collapsible Filter Panel (matches Bookmarks): View, Size, Show Filter & Sort */}
      {isFilterPanelOpen && (
        <div className="p-3.5 rounded-2xl bg-white border border-[#B8AEE3]/45 shadow-sm space-y-3.5">
          {/* Display mode & Card size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-[#B8AEE3]/25">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#5D6182]">Вид</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2F1F8]">
                <button
                  type="button"
                  onClick={() => onChangeViewMode('grid')}
                  className={`min-h-[34px] rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    effectiveMode === 'grid'
                      ? 'bg-white text-[#232642] shadow-xs'
                      : 'text-[#5D6182] hover:text-[#232642]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Плитки</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('list')}
                  className={`min-h-[34px] rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                    effectiveMode === 'list'
                      ? 'bg-white text-[#232642] shadow-xs'
                      : 'text-[#5D6182] hover:text-[#232642]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Список</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#5D6182]">Размер карточек</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F2F1F8]">
                {(
                  [
                    { id: 'sm', label: 'Мелкий' },
                    { id: 'md', label: 'Средний' },
                    { id: 'lg', label: 'Крупный' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeCardSize(opt.id)}
                    className={`min-h-[34px] px-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      cardSize === opt.id
                        ? 'bg-white text-[#232642] shadow-xs'
                        : 'text-[#5D6182] hover:text-[#232642]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Filter & Sort */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5D6182]">Показывать</span>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('all');
                      setSortOrder('newest');
                    }}
                    className="text-xs font-medium text-[#838BCC] hover:text-[#6E76BF]"
                  >
                    Сбросить
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                    onClick={() => setFilter(opt.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                      filter === opt.id
                        ? 'bg-[#838BCC] text-[#FEFDF9]'
                        : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#5D6182] block">Сортировка</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'newest', label: 'Сначала новые' },
                    { id: 'oldest', label: 'Сначала старые' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortOrder(opt.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                      sortOrder === opt.id
                        ? 'bg-[#838BCC] text-[#FEFDF9]'
                        : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Moments List / Grid */}
      {visibleMoments.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#5D6182]">
          {search || filter !== 'all' ? 'Ничего не нашлось' : 'Пока нет записей'}
        </div>
      ) : (
        <div
          className={
            effectiveMode === 'list'
              ? cardSize === 'sm'
                ? 'flex flex-col gap-2.5'
                : cardSize === 'lg'
                  ? 'flex flex-col gap-4'
                  : 'flex flex-col gap-3'
              : cardSize === 'sm'
                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-stretch'
                : cardSize === 'lg'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch'
                  : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch'
          }
        >
          {visibleMoments.map((moment) => (
            <SwipeableMomentCard
              key={moment.id}
              moment={moment}
              viewMode={effectiveMode}
              cardSize={cardSize}
              onEdit={onEdit}
              onToggleFavorite={onToggleFavorite}
              onToggleArchive={onToggleArchive}
              onRequestDelete={onRequestDelete}
              onOpenPhoto={onOpenPhoto}
            />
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
