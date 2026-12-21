import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Circle,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  RecommendationCategory,
  RecommendationItem,
  RecommendationStatus,
} from '../types';
import { formatShortDateTimeRu } from '../utils/date';
import { compressImageFile, getShortDomain, sanitizeExternalUrl } from '../utils/image';

interface RecommendationsViewProps {
  items: RecommendationItem[];
  categories: RecommendationCategory[];
  showArchived: boolean;
  onAddNew: (initialCategoryId?: string, initialPhotos?: string[]) => void;
  onEdit: (item: RecommendationItem) => void;
  onToggleStatus: (item: RecommendationItem) => void;
  onPromoteToMoment: (item: RecommendationItem) => void;
  onRequestDelete: (item: RecommendationItem) => void;
  onOpenPhoto: (item: RecommendationItem, index?: number) => void;
}

type StatusFilter = 'all' | RecommendationStatus;

const SWIPE_THRESHOLD = 82;
const MAX_SWIPE = 124;

interface SwipeableRecCardProps {
  item: RecommendationItem;
  category?: RecommendationCategory;
  onEdit: (item: RecommendationItem) => void;
  onToggleStatus: (item: RecommendationItem) => void;
  onPromoteToMoment: (item: RecommendationItem) => void;
  onRequestDelete: (item: RecommendationItem) => void;
  onOpenPhoto: (item: RecommendationItem, index?: number) => void;
}

const SwipeableRecCard: React.FC<SwipeableRecCardProps> = ({
  item,
  category,
  onEdit,
  onToggleStatus,
  onPromoteToMoment,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button, a')) return;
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
      if (s.lockedAxis === 'x') setIsDragging(true);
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
      onToggleStatus(item);
    } else if (finalOffset <= -SWIPE_THRESHOLD) {
      didSwipeRef.current = true;
      onRequestDelete(item);
    }
  };

  const metaParts: string[] = [];
  if (category) metaParts.push(`${category.emoji} ${category.name}`);
  metaParts.push(formatShortDateTimeRu(item.savedAt));
  if (item.source) metaParts.push(item.source);
  if (item.archived) metaParts.push('Архив');

  return (
    <div className="relative overflow-hidden rounded-2xl h-full">
      {dragOffset !== 0 && (
        <div
          className={`absolute inset-0 flex items-center px-5 text-white text-sm font-semibold ${
            dragOffset > 0 ? 'justify-start bg-[#838BCC]' : 'justify-end bg-red-600'
          }`}
        >
          {dragOffset > 0 ? (
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              {item.status === 'done' ? 'В планы' : 'Готово'}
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
        className={`relative h-full flex flex-col bg-white border border-[#B8AEE3]/40 rounded-2xl overflow-hidden transition-colors hover:border-[#838BCC]/70 ${
          item.status === 'done' ? 'bg-[#FBFAFD]' : ''
        } ${item.archived ? 'opacity-70' : ''}`}
      >
        {/* Screenshot / Image Preview */}
        {item.photos.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (didSwipeRef.current) return;
              onOpenPhoto(item, 0);
            }}
            className="relative w-full aspect-[4/3] bg-[#F4F3FA] overflow-hidden cursor-zoom-in border-b border-[#B8AEE3]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#838BCC]"
          >
            {!imgFailed ? (
              <img
                src={item.photos[0]}
                alt={item.title || 'Скриншот рекомендации'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-[1.02]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#5D6182]">
                <ImagePlus className="w-6 h-6 text-[#838BCC]/70" />
                <span className="text-xs">Скриншот</span>
              </div>
            )}
            {item.photos.length > 1 && (
              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#141626]/70 text-white text-[11px] font-medium tabular-nums">
                {item.photos.length} фото
              </span>
            )}
          </button>
        )}

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            {/* Unboxed quiet metadata */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5D6182] tabular-nums">
              {metaParts.map((part, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span className={idx === 0 ? 'text-[#232642] font-medium' : ''}>
                    {part}
                  </span>
                </React.Fragment>
              ))}
            </div>

            {item.title && (
              <h3
                onClick={() => onEdit(item)}
                className={`font-display text-base font-semibold leading-snug cursor-pointer hover:text-[#838BCC] transition-colors ${
                  item.status === 'done'
                    ? 'text-[#5D6182] line-through decoration-[#B8AEE3]'
                    : 'text-[#232642]'
                }`}
              >
                {item.title}
              </h3>
            )}

            {item.comment && (
              <p className="text-sm text-[#232642]/85 leading-relaxed whitespace-pre-wrap break-words line-clamp-4">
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
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="truncate max-w-[220px]">{domain}</span>
              </a>
            )}

            {item.status === 'done' && item.rating && item.rating > 0 && (
              <div className="flex items-center gap-0.5 pt-0.5" aria-label={`Оценка ${item.rating} из 5`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      s <= (item.rating || 0)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-[#B8AEE3]/50'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Card footer actions */}
          <div className="flex items-center justify-between pt-2 border-t border-[#B8AEE3]/25">
            <button
              type="button"
              onClick={() => onToggleStatus(item)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 -ml-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                item.status === 'done'
                  ? 'text-[#838BCC] hover:bg-[#838BCC]/10'
                  : 'text-[#232642] hover:bg-[#B8AEE3]/15'
              }`}
            >
              {item.status === 'done' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 fill-[#838BCC]/15 text-[#838BCC]" />
                  <span>Готово</span>
                </>
              ) : (
                <>
                  <Circle className="w-4 h-4 text-[#838BCC]" />
                  <span>Отметить</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-0.5 -mr-1.5">
              <button
                type="button"
                onClick={() => onPromoteToMoment(item)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#5D6182]/80 hover:text-[#838BCC] hover:bg-[#838BCC]/10 transition-colors"
                title="Перенести в моменты"
                aria-label="Перенести в моменты"
              >
                <BookmarkPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#5D6182]/80 hover:text-[#232642] hover:bg-[#B8AEE3]/15 transition-colors"
                title="Редактировать"
                aria-label="Редактировать"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(item)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#5D6182]/80 hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Удалить"
                aria-label="Удалить"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  items,
  categories,
  showArchived,
  onAddNew,
  onEdit,
  onToggleStatus,
  onPromoteToMoment,
  onRequestDelete,
  onOpenPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('planned');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isDragging, setIsDragging] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const handleQuickFiles = async (fileList: File[]) => {
    const images = fileList.filter((f) => f.type.startsWith('image/'));
    if (images.length === 0) return;
    const compressed = await Promise.all(
      images.map((file) => compressImageFile(file, 1440, 0.85))
    );
    onAddNew(categoryFilter === 'all' ? undefined : categoryFilter, compressed);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (document.querySelector('[role="dialog"]')) return;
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
        void handleQuickFiles(files);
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
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
        if (!q) return true;
        const cat = categoryMap.get(item.categoryId);
        const hay = `${item.title || ''} ${item.comment || ''} ${item.source || ''} ${item.link || ''} ${cat?.name || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.savedAt - a.savedAt);
  }, [items, showArchived, statusFilter, categoryFilter, search, categoryMap]);

  const plannedCount = items.filter((i) => (showArchived || !i.archived) && i.status === 'planned').length;
  const doneCount = items.filter((i) => (showArchived || !i.archived) && i.status === 'done').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#232642] text-balance">
            Рекомендации и находки
          </h1>
          <p className="text-sm text-[#5D6182] tabular-nums">
            {plannedCount} в планах
            <span aria-hidden="true" className="mx-2">·</span>
            {doneCount} готово
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddNew(categoryFilter === 'all' ? undefined : categoryFilter)}
          className="sm:hidden min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Добавить рекомендацию</span>
        </button>
      </div>

      {/* Quick Screenshot Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleQuickFiles(Array.from(e.dataTransfer.files || []));
        }}
        className={`rounded-2xl border border-dashed p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 transition-colors ${
          isDragging
            ? 'border-[#838BCC] bg-[#838BCC]/10'
            : 'border-[#B8AEE3] bg-white/80 hover:bg-white'
        }`}
      >
        <input
          ref={quickInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = '';
            void handleQuickFiles(files);
          }}
        />
        <div className="flex items-center gap-3.5 text-center sm:text-left">
          <div className="hidden sm:flex w-11 h-11 rounded-xl bg-[#838BCC]/12 items-center justify-center text-[#838BCC] shrink-0">
            <ImagePlus className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#232642]">
              Быстрый сброс скриншотов из чатов
            </p>
            <p className="text-xs text-[#5D6182]">
              Перетащите изображение сюда, нажмите Ctrl+V или выберите файл с устройства
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => quickInputRef.current?.click()}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-[#B8AEE3]/60 bg-[#FEFDF9] hover:bg-[#B8AEE3]/15 text-xs font-semibold text-[#232642] whitespace-nowrap shrink-0 transition-colors"
        >
          Выбрать скриншот
        </button>
      </div>

      {/* Filters & Search */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#838BCC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию, заметке или источнику"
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

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8] shrink-0 self-start md:self-auto">
            {(
              [
                { id: 'planned', label: 'В планах' },
                { id: 'done', label: 'Готово' },
                { id: 'all', label: 'Все' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-[#232642] text-[#FEFDF9]'
                : 'bg-white border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#B8AEE3]/15'
            }`}
          >
            Все категории
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-[#232642] text-[#FEFDF9]'
                  : 'bg-white border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#B8AEE3]/15'
              }`}
            >
              <span>{cat.emoji}</span>
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#B8AEE3] bg-white/70 p-10 text-center space-y-3">
          <p className="font-display text-base font-semibold text-[#232642]">
            {search || categoryFilter !== 'all' || statusFilter !== 'planned'
              ? 'В этом фильтре пока пусто'
              : 'Копилка рекомендаций пуста'}
          </p>
          <p className="text-sm text-[#5D6182]">
            Сохраняйте фильмы, сериалы, книги и места — можно просто закинуть скриншот из чата.
          </p>
          <button
            type="button"
            onClick={() => onAddNew(categoryFilter === 'all' ? undefined : categoryFilter)}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить рекомендацию</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {filteredItems.map((item) => (
            <SwipeableRecCard
              key={item.id}
              item={item}
              category={categoryMap.get(item.categoryId)}
              onEdit={onEdit}
              onToggleStatus={onToggleStatus}
              onPromoteToMoment={onPromoteToMoment}
              onRequestDelete={onRequestDelete}
              onOpenPhoto={onOpenPhoto}
            />
          ))}
        </div>
      )}
    </div>
  );
};
