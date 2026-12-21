import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDownUp,
  Camera,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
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

interface MomentsViewProps {
  moments: MomentItem[];
  viewMode: MomentsViewMode;
  showArchived: boolean;
  onChangeViewMode: (mode: MomentsViewMode) => void;
  onAddNew: () => void;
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
    if (e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;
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
      onToggleFavorite(moment);
    } else if (finalOffset <= -SWIPE_THRESHOLD) {
      didSwipeRef.current = true;
      onRequestDelete(moment);
    }
  };

  const metaParts: string[] = [formatDateTimeRu(moment.happenedAt)];
  if (moment.location) metaParts.push(moment.location);
  if (moment.archived) metaParts.push('Архив');

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe background actions */}
      {dragOffset !== 0 && (
        <div
          className={`absolute inset-0 flex items-center px-6 text-white text-sm font-semibold ${
            dragOffset > 0
              ? 'justify-start bg-amber-500'
              : 'justify-end bg-red-600'
          }`}
        >
          {dragOffset > 0 ? (
            <span className="inline-flex items-center gap-2">
              <Star className="w-5 h-5 fill-white" />
              {moment.favorite ? 'Убрать' : 'В избранное'}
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
        className={`relative bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden ${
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

        <div className="p-4 sm:p-5 space-y-2.5">
          {/* Quiet unboxed metadata line */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5D6182] tabular-nums">
              {metaParts.map((part, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{part}</span>
                </React.Fragment>
              ))}
              {moment.favorite && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-600 font-medium">Избранное</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-0.5 -my-1.5 -mr-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(moment)}
                className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors ${
                  moment.favorite
                    ? 'text-amber-500 hover:bg-amber-50'
                    : 'text-[#5D6182]/70 hover:text-amber-500 hover:bg-[#B8AEE3]/15'
                }`}
                aria-label={moment.favorite ? 'Убрать из избранного' : 'В избранное'}
              >
                <Star className={`w-4 h-4 ${moment.favorite ? 'fill-amber-400' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onEdit(moment)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
                aria-label="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleArchive(moment)}
                className="min-h-[38px] min-w-[38px] hidden sm:flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
                aria-label={moment.archived ? 'Вернуть из архива' : 'В архив'}
                title={moment.archived ? 'Вернуть из архива' : 'В архив'}
              >
                {moment.archived ? (
                  <ArchiveRestore className="w-4 h-4" />
                ) : (
                  <Archive className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(moment)}
                className="min-h-[38px] min-w-[38px] hidden sm:flex items-center justify-center rounded-xl text-[#5D6182]/75 hover:text-red-600 hover:bg-red-50 transition-colors"
                aria-label="Удалить"
                title="Удалить"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {moment.title && (
            <h3
              onClick={() => onEdit(moment)}
              className="font-display text-lg font-semibold text-[#232642] leading-snug cursor-pointer hover:text-[#838BCC] transition-colors"
            >
              {moment.title}
            </h3>
          )}

          {moment.comment && (
            <p className="text-sm sm:text-[15px] text-[#232642]/90 leading-relaxed whitespace-pre-wrap break-words max-w-[70ch]">
              {moment.comment}
            </p>
          )}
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
  onAddNew,
  onEdit,
  onToggleFavorite,
  onToggleArchive,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MomentFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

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

  const totalCount = moments.filter((m) => showArchived || !m.archived).length;
  const photosCount = moments
    .filter((m) => showArchived || !m.archived)
    .reduce((acc, m) => acc + m.photos.length, 0);

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#232642] text-balance">
            Памятные моменты
          </h1>
          <p className="text-sm text-[#5D6182] tabular-nums">
            {totalCount} {totalCount === 1 ? 'запись' : totalCount >= 2 && totalCount <= 4 ? 'записи' : 'записей'}
            <span aria-hidden="true" className="mx-2">·</span>
            {photosCount} фото
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="sm:hidden min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Записать момент</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#838BCC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по комментариям и местам"
            className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-white border border-[#B8AEE3]/50 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5D6182] hover:bg-[#B8AEE3]/15"
              aria-label="Очистить поиск"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-2 overflow-x-auto no-scrollbar">
          {/* Interactive Filter Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8] shrink-0">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'favorite', label: 'Избранное' },
                { id: 'photos', label: 'С фото' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((curr) => (curr === 'newest' ? 'oldest' : 'newest'))
            }
            className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-[#B8AEE3]/50 hover:bg-[#B8AEE3]/10 text-xs font-medium text-[#232642] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Переключить сортировку по дате"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-[#838BCC]" />
            <span>{sortOrder === 'newest' ? 'Сначала новые' : 'Сначала старые'}</span>
          </button>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8] shrink-0">
            <button
              type="button"
              onClick={() => onChangeViewMode('feed')}
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg transition-colors ${
                viewMode === 'feed'
                  ? 'bg-white text-[#232642] shadow-xs'
                  : 'text-[#5D6182] hover:text-[#232642]'
              }`}
              aria-label="Лента"
              title="Лента"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('grid')}
              className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-[#232642] shadow-xs'
                  : 'text-[#5D6182] hover:text-[#232642]'
              }`}
              aria-label="Сетка фото"
              title="Сетка"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {visibleMoments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#B8AEE3] bg-white/70 p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#838BCC]/12 flex items-center justify-center text-[#838BCC]">
            <Camera className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-[#232642]">
              {search || filter !== 'all' ? 'Ничего не нашлось' : 'Пока нет моментов'}
            </h3>
            <p className="text-sm text-[#5D6182]">
              {search || filter !== 'all'
                ? 'Попробуйте изменить запрос или сбросить фильтр.'
                : 'Сохраните первое фото с датой, временем и коротким комментарием.'}
            </p>
          </div>
          {!search && filter === 'all' && (
            <button
              type="button"
              onClick={onAddNew}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить первый момент</span>
            </button>
          )}
        </div>
      ) : viewMode === 'feed' ? (
        <div className="space-y-8">
          {groupedByMonth.map((group) => (
            <section key={group.key} className="space-y-4">
              <div className="flex items-center gap-3 pb-2 border-b border-[#B8AEE3]/30">
                <h2 className="font-display text-base font-semibold text-[#232642]">
                  {group.label}
                </h2>
                <span className="text-xs text-[#5D6182] tabular-nums">
                  {group.items.length}
                </span>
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
    </div>
  );
};
