import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookmarkPlus,
  Clock,
  Crop,
  ImagePlus,
  Link2,
  Plus,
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
  availableTags: string[];
  initialCategoryId?: string;
  initialPhotos?: string[];
  onSave: (data: {
    id?: string;
    title?: string;
    comment: string;
    categoryId: string;
    tags?: string[];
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
  availableTags,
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
  const [tags, setTags] = useState<string[]>([]);
  const [newTagText, setNewTagText] = useState('');
  const [isNewTagOpen, setIsNewTagOpen] = useState(false);
  const [source, setSource] = useState('');
  const [link, setLink] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [dateTimeValue, setDateTimeValue] = useState('');
  const [archived, setArchived] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [useCropper, setUseCropper] = useState(true);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);
  const [editingPhotoIdx, setEditingPhotoIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useBackLayer(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setIsDragging(false);
    setNewTagText('');
    setIsNewTagOpen(false);
    if (editingItem) {
      setTitle(editingItem.title || '');
      setComment(editingItem.comment || '');
      setCategoryId(editingItem.categoryId || categories[0]?.id || 'cat_movies');
      setTags(Array.isArray(editingItem.tags) ? [...editingItem.tags] : []);
      setSource(editingItem.source || '');
      setLink(editingItem.link || '');
      setPhotos([...editingItem.photos]);
      setDateTimeValue(toDateTimeLocalValue(editingItem.savedAt));
      setArchived(Boolean(editingItem.archived));
    } else {
      setTitle('');
      setComment('');
      setCategoryId(initialCategoryId || '');
      setTags([]);
      setSource('');
      setLink('');
      setPhotos(initialPhotos ? [...initialPhotos] : []);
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
        images.map((file) => compressImageFile(file, 1280, 0.82))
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
      if (cropFiles || editingPhotoIdx !== null) return;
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
      await onSave({
        id: editingItem?.id,
        createdAt: editingItem?.createdAt,
        title: trimmedTitle || undefined,
        comment: trimmedComment,
        categoryId,
        tags: tags.length > 0 ? tags : undefined,
        source: source.trim() || undefined,
        link: trimmedLink || undefined,
        photos,
        status: editingItem?.status || 'planned',
        rating: editingItem?.rating,
        savedAt: fromDateTimeLocalValue(dateTimeValue),
        doneAt: editingItem?.doneAt,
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
      aria-label={editingItem ? 'Редактировать закладку' : 'Новая закладка'}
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
            {editingItem ? 'Редактировать закладку' : 'Новая закладка'}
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
          {/* Compact Screenshots / photos at the top */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5D6182]">
                Скриншоты и фото {photos.length > 0 ? `(${photos.length})` : ''}
              </span>
              <button
                type="button"
                onClick={() => setUseCropper((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors ${
                  useCropper
                    ? 'bg-[#838BCC]/15 text-[#232642]'
                    : 'text-[#5D6182] hover:bg-[#B8AEE3]/15'
                }`}
              >
                <Crop className="w-3 h-3 text-[#838BCC]" />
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
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {photos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative w-18 h-18 shrink-0 rounded-xl overflow-hidden border border-[#B8AEE3]/45 bg-[#F4F3FA]"
                  >
                    <img
                      src={src}
                      alt={`Скриншот ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 top-0 flex items-center justify-end gap-0.5 p-0.5 bg-gradient-to-b from-black/45 to-transparent">
                      <button
                        type="button"
                        onClick={() => setEditingPhotoIdx(idx)}
                        className="w-5 h-5 flex items-center justify-center rounded bg-black/50 hover:bg-[#838BCC] text-white transition-colors"
                        aria-label="Редактировать фото"
                        title="Обрезать / повернуть"
                      >
                        <Crop className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="w-5 h-5 flex items-center justify-center rounded bg-black/50 hover:bg-red-600 text-white transition-colors"
                        aria-label="Удалить скриншот"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-18 h-18 shrink-0 rounded-xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex flex-col items-center justify-center gap-0.5 text-[#5D6182] transition-colors"
                  aria-label="Добавить ещё фото"
                >
                  <ImagePlus className="w-4 h-4 text-[#838BCC]" />
                  <span className="text-[10px] font-medium">Ещё</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[54px] rounded-xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex items-center justify-center gap-2 px-3 py-2 text-center transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-[#838BCC] shrink-0" />
                <span className="text-xs font-semibold text-[#232642]">
                  {isProcessing ? 'Обрабатываем…' : 'Добавить фото или скриншот'}
                </span>
              </button>
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label htmlFor="rec-title" className="text-xs font-medium text-[#5D6182]">
              Название
            </label>
            <input
              id="rec-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC] resize-none leading-relaxed"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {(['рандом из инсты', 'блогер', 'ТГ-канал', 'Твиттер'] as const).map(
                  (preset) => {
                    const active = source.trim() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSource(active ? '' : preset)}
                        className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#838BCC] text-[#FEFDF9]'
                            : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/65'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  }
                )}
              </div>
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
              />
            </div>
          </div>

          {/* Tags selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#5D6182]">Теги</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {Array.from(new Set([...availableTags, ...tags])).map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setTags((prev) =>
                        prev.includes(tag)
                          ? prev.filter((t) => t !== tag)
                          : [...prev, tag]
                      );
                      setIsNewTagOpen(false);
                      setNewTagText('');
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-[#838BCC] text-[#FEFDF9]'
                        : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
              {isNewTagOpen ? (
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newTagText}
                    onChange={(e) => setNewTagText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = newTagText.trim();
                        if (val && !tags.includes(val)) {
                          setTags((prev) => [...prev, val]);
                        }
                        setNewTagText('');
                        setIsNewTagOpen(false);
                      } else if (e.key === 'Escape') {
                        setNewTagText('');
                        setIsNewTagOpen(false);
                      }
                    }}
                    aria-label="Добавить тег"
                    className="w-28 min-h-[32px] px-2.5 py-1 rounded-xl bg-white border border-[#B8AEE3]/50 text-xs text-[#232642] focus:outline-none focus:border-[#838BCC]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newTagText.trim();
                      if (val && !tags.includes(val)) {
                        setTags((prev) => [...prev, val]);
                      }
                      setNewTagText('');
                      setIsNewTagOpen(false);
                    }}
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white"
                    aria-label="Сохранить тег"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewTagText('');
                      setIsNewTagOpen(false);
                    }}
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15"
                    aria-label="Закрыть ввод тега"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsNewTagOpen(true)}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-xl bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#5D6182] hover:text-[#232642] hover:bg-[#FADCFE]/65 transition-colors"
                  aria-label="Добавить тег"
                  title="Добавить тег"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category selector right above Date & Time */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#5D6182]">Категория</span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setCategoryId((prev) => (prev === cat.id ? '' : cat.id))
                  }
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    categoryId === cat.id
                      ? 'bg-[#838BCC] text-[#FEFDF9]'
                      : 'bg-[#FADCFE]/35 border border-[#B8AEE3]/45 text-[#232642] hover:bg-[#FADCFE]/60'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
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

      <ImageCropModal
        dataUrls={
          editingPhotoIdx !== null && photos[editingPhotoIdx]
            ? [photos[editingPhotoIdx]]
            : null
        }
        onComplete={(urls) => {
          const edited = urls[0];
          const targetIdx = editingPhotoIdx;
          setEditingPhotoIdx(null);
          if (edited !== undefined && targetIdx !== null) {
            setPhotos((prev) => prev.map((p, i) => (i === targetIdx ? edited : p)));
          }
        }}
        onCancel={() => setEditingPhotoIdx(null)}
      />
    </div>
  );
};
