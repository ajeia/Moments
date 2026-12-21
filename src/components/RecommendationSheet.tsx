import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookmarkPlus,
  CheckCircle2,
  Circle,
  Clock,
  Crop,
  ImagePlus,
  Link2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  RecommendationCategory,
  RecommendationItem,
  RecommendationStatus,
} from '../types';
import { useBackLayer } from '../utils/backNavigation';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../utils/date';
import { compressImageFile } from '../utils/image';
import { ImageCropModal } from './ImageCropModal';

interface RecommendationSheetProps {
  isOpen: boolean;
  editingItem: RecommendationItem | null;
  categories: RecommendationCategory[];
  initialCategoryId?: string;
  initialPhotos?: string[];
  onSave: (data: {
    id?: string;
    title?: string;
    comment: string;
    categoryId: string;
    source?: string;
    link?: string;
    photos: string[];
    status: RecommendationStatus;
    rating?: number;
    savedAt: number;
    doneAt?: number;
    archived?: boolean;
    createdAt?: number;
  }) => Promise<void>;
  onPromoteToMoment?: (item: RecommendationItem) => void;
  onRequestDelete?: (item: RecommendationItem) => void;
  onClose: () => void;
}

export const RecommendationSheet: React.FC<RecommendationSheetProps> = ({
  isOpen,
  editingItem,
  categories,
  initialCategoryId,
  initialPhotos,
  onSave,
  onPromoteToMoment,
  onRequestDelete,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_movies');
  const [source, setSource] = useState('');
  const [link, setLink] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [status, setStatus] = useState<RecommendationStatus>('planned');
  const [rating, setRating] = useState<number>(0);
  const [dateTimeValue, setDateTimeValue] = useState('');
  const [archived, setArchived] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [useCropper, setUseCropper] = useState(false);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useBackLayer(isOpen && !cropFiles, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setIsDragging(false);
    if (editingItem) {
      setTitle(editingItem.title || '');
      setComment(editingItem.comment || '');
      setCategoryId(editingItem.categoryId || categories[0]?.id || 'cat_movies');
      setSource(editingItem.source || '');
      setLink(editingItem.link || '');
      setPhotos([...editingItem.photos]);
      setStatus(editingItem.status);
      setRating(editingItem.rating || 0);
      setDateTimeValue(toDateTimeLocalValue(editingItem.savedAt));
      setArchived(Boolean(editingItem.archived));
    } else {
      setTitle('');
      setComment('');
      setCategoryId(initialCategoryId || categories[0]?.id || 'cat_movies');
      setSource('');
      setLink('');
      setPhotos(initialPhotos ? [...initialPhotos] : []);
      setStatus('planned');
      setRating(0);
      setDateTimeValue(toDateTimeLocalValue(Date.now()));
      setArchived(false);
    }
  }, [isOpen, editingItem, categories, initialCategoryId, initialPhotos]);

  const ingestFiles = async (fileList: File[]) => {
    const images = fileList.filter((f) => f.type.startsWith('image/'));
    if (images.length === 0) return;
    setErrorMsg(null);

    if (useCropper) {
      setCropFiles(images);
      return;
    }

    setIsProcessing(true);
    try {
      const compressed = await Promise.all(
        images.map((file) => compressImageFile(file, 1440, 0.85))
      );
      setPhotos((prev) => [...prev, ...compressed]);
    } catch {
      setErrorMsg('Не удалось обработать скриншот');
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = (e: ClipboardEvent) => {
      if (cropFiles) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void ingestFiles(imageFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    void ingestFiles(picked);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    void ingestFiles(dropped);
  };

  const handleRemovePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedComment = comment.trim();
    const trimmedLink = link.trim();
    if (photos.length === 0 && !trimmedTitle && !trimmedComment && !trimmedLink) {
      setErrorMsg('Добавьте скриншот, название, комментарий или ссылку');
      return;
    }

    setIsProcessing(true);
    try {
      const doneAt =
        status === 'done'
          ? editingItem?.doneAt || Date.now()
          : undefined;
      await onSave({
        id: editingItem?.id,
        createdAt: editingItem?.createdAt,
        title: trimmedTitle || undefined,
        comment: trimmedComment,
        categoryId,
        source: source.trim() || undefined,
        link: trimmedLink || undefined,
        photos,
        status,
        rating: status === 'done' && rating > 0 ? rating : undefined,
        savedAt: fromDateTimeLocalValue(dateTimeValue),
        doneAt,
        archived: archived || undefined,
      });
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#232642]/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? 'Редактировать рекомендацию' : 'Новая рекомендация'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FEFDF9] border shadow-2xl overflow-hidden transition-colors ${
          isDragging ? 'border-[#838BCC] ring-2 ring-[#838BCC]/30' : 'border-[#B8AEE3]/50'
        }`}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#B8AEE3]/70" />
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[#B8AEE3]/30">
          <h2 className="font-display text-lg font-semibold text-[#232642]">
            {editingItem ? 'Редактировать запись' : 'Новая рекомендация'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15 transition-colors"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="recommendation-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Category selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#5D6182]">Категория</span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    categoryId === cat.id
                      ? 'bg-[#838BCC] text-white'
                      : 'bg-white border border-[#B8AEE3]/50 text-[#232642] hover:bg-[#B8AEE3]/15'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Screenshots / photos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5D6182]">
                Скриншоты и фото {photos.length > 0 ? `(${photos.length})` : ''}
              </span>
              <button
                type="button"
                onClick={() => setUseCropper((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  useCropper
                    ? 'bg-[#838BCC]/15 text-[#232642]'
                    : 'text-[#5D6182] hover:bg-[#B8AEE3]/15'
                }`}
              >
                <Crop className="w-3.5 h-3.5 text-[#838BCC]" />
                <span>{useCropper ? 'С обрезкой' : 'Без обрезки'}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />

            {photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#B8AEE3]/45 bg-[#F4F3FA]"
                  >
                    <img
                      src={src}
                      alt={`Скриншот ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-md bg-black/55 hover:bg-red-600 text-white transition-colors"
                      aria-label="Удалить скриншот"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-[4/3] rounded-xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex flex-col items-center justify-center gap-1 text-[#5D6182] transition-colors"
                >
                  <ImagePlus className="w-5 h-5 text-[#838BCC]" />
                  <span className="text-[11px] font-medium">Ещё скрин</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[108px] rounded-2xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex flex-col items-center justify-center gap-1.5 p-4 text-center transition-colors"
              >
                <ImagePlus className="w-6 h-6 text-[#838BCC]" />
                <p className="text-sm font-semibold text-[#232642]">
                  {isProcessing ? 'Обрабатываем…' : 'Закинуть скриншот из чата'}
                </p>
                <p className="text-xs text-[#5D6182]">
                  Можно вставить через Ctrl+V, перетащить или выбрать файл
                </p>
              </button>
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label htmlFor="rec-title" className="text-xs font-medium text-[#5D6182]">
              Название (необязательно, если всё на скрине)
            </label>
            <input
              id="rec-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Фильм, книга, место или идея"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC]"
            />
          </div>

          {/* Comment */}
          <div className="space-y-1.5">
            <label htmlFor="rec-comment" className="text-xs font-medium text-[#5D6182]">
              Комментарий
            </label>
            <textarea
              id="rec-comment"
              rows={3}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Почему посоветовали, под какое настроение посмотреть..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC] resize-none leading-relaxed"
            />
          </div>

          {/* Source & Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="rec-source" className="text-xs font-medium text-[#5D6182]">
                От кого / источник
              </label>
              <input
                id="rec-source"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Чат с друзьями, канал…"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rec-link"
                className="text-xs font-medium text-[#5D6182] inline-flex items-center gap-1"
              >
                <Link2 className="w-3.5 h-3.5 text-[#838BCC]" />
                <span>Ссылка</span>
              </label>
              <input
                id="rec-link"
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] placeholder:text-[#5D6182]/60 focus:outline-none focus:border-[#838BCC]"
              />
            </div>
          </div>

          {/* Status & Rating */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F1F8]">
              <button
                type="button"
                onClick={() => setStatus('planned')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  status === 'planned'
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                <Circle className="w-3.5 h-3.5" />
                <span>В планах</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus('done')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  status === 'done'
                    ? 'bg-white text-[#232642] shadow-xs'
                    : 'text-[#5D6182] hover:text-[#232642]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#838BCC]" />
                <span>Готово</span>
              </button>
            </div>

            {status === 'done' && (
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating((curr) => (curr === star ? 0 : star))}
                    className="min-h-[36px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-[#B8AEE3]/15 transition-colors"
                    aria-label={`Оценка ${star}`}
                  >
                    <Star
                      className={`w-4.5 h-4.5 ${
                        star <= rating
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-[#B8AEE3]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date & Time saved */}
          <div className="space-y-1.5">
            <label
              htmlFor="rec-datetime"
              className="text-xs font-medium text-[#5D6182] inline-flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-[#838BCC]" />
              <span>Дата и время сохранения</span>
            </label>
            <input
              id="rec-datetime"
              type="datetime-local"
              value={dateTimeValue}
              onChange={(e) => setDateTimeValue(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] tabular-nums focus:outline-none focus:border-[#838BCC]"
            />
          </div>

          {editingItem && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#B8AEE3]/25">
              <div className="flex items-center gap-1">
                {onPromoteToMoment && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPromoteToMoment(editingItem);
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-[#838BCC] hover:bg-[#838BCC]/10 transition-colors"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>В моменты</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setArchived((v) => !v)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-[#5D6182] hover:bg-[#B8AEE3]/15 transition-colors"
                >
                  {archived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4 text-[#838BCC]" />
                      <span>Из архива</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>В архив</span>
                    </>
                  )}
                </button>
              </div>
              {onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(editingItem);
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Удалить</span>
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-red-600 bg-red-50 px-3 py-2 rounded-xl">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="px-5 py-3.5 pb-safe border-t border-[#B8AEE3]/30 bg-[#FEFDF9] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#B8AEE3]/55 bg-white hover:bg-[#B8AEE3]/10 text-sm font-semibold text-[#232642] transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            form="recommendation-form"
            disabled={isProcessing}
            className="min-h-[44px] rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {isProcessing ? 'Сохранение…' : editingItem ? 'Сохранить' : 'Сохранить'}
          </button>
        </div>
      </div>

      <ImageCropModal
        files={cropFiles}
        onComplete={(urls) => {
          setCropFiles(null);
          setPhotos((prev) => [...prev, ...urls]);
        }}
        onCancel={() => setCropFiles(null)}
      />
    </div>
  );
};
