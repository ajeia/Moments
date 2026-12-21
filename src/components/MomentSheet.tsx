import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Crop,
  ImagePlus,
  MapPin,
  Star,
  X,
} from 'lucide-react';
import { MomentItem } from '../types';
import { useBackLayer } from '../utils/backNavigation';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../utils/date';
import { compressImageFile } from '../utils/image';
import { ImageCropModal } from './ImageCropModal';

interface MomentSheetProps {
  isOpen: boolean;
  editingMoment: MomentItem | null;
  draftFromRecommendation?: {
    title?: string;
    comment: string;
    photos: string[];
  } | null;
  initialPhotos?: string[];
  onSave: (data: {
    id?: string;
    title?: string;
    comment: string;
    location?: string;
    photos: string[];
    happenedAt: number;
    favorite?: boolean;
    archived?: boolean;
    createdAt?: number;
  }) => Promise<void>;
  onRequestDelete?: (moment: MomentItem) => void;
  onClose: () => void;
}

export const MomentSheet: React.FC<MomentSheetProps> = ({
  isOpen,
  editingMoment,
  draftFromRecommendation,
  initialPhotos,
  onSave,
  onRequestDelete,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [location, setLocation] = useState('');
  const [dateTimeValue, setDateTimeValue] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [favorite, setFavorite] = useState(false);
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
    if (editingMoment) {
      setTitle(editingMoment.title || '');
      setComment(editingMoment.comment || '');
      setLocation(editingMoment.location || '');
      setDateTimeValue(toDateTimeLocalValue(editingMoment.happenedAt));
      setPhotos([...editingMoment.photos]);
      setFavorite(Boolean(editingMoment.favorite));
      setArchived(Boolean(editingMoment.archived));
    } else if (draftFromRecommendation) {
      setTitle(draftFromRecommendation.title || '');
      setComment(draftFromRecommendation.comment || '');
      setLocation('');
      setDateTimeValue(toDateTimeLocalValue(Date.now()));
      setPhotos([...draftFromRecommendation.photos]);
      setFavorite(false);
      setArchived(false);
    } else {
      setTitle('');
      setComment('');
      setLocation('');
      setDateTimeValue(toDateTimeLocalValue(Date.now()));
      setPhotos(initialPhotos ? [...initialPhotos] : []);
      setFavorite(false);
      setArchived(false);
    }
  }, [isOpen, editingMoment, draftFromRecommendation, initialPhotos]);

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
      setErrorMsg('Не удалось обработать изображение');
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

  const handleMakeMain = (index: number) => {
    if (index <= 0) return;
    setPhotos((prev) => {
      const chosen = prev[index];
      return [chosen, ...prev.filter((_, i) => i !== index)];
    });
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedComment = comment.trim();
    if (photos.length === 0 && !trimmedTitle && !trimmedComment) {
      setErrorMsg('Добавьте фото или напишите комментарий к моменту');
      return;
    }

    setIsProcessing(true);
    try {
      await onSave({
        id: editingMoment?.id,
        createdAt: editingMoment?.createdAt,
        title: trimmedTitle || undefined,
        comment: trimmedComment,
        location: location.trim() || undefined,
        photos,
        happenedAt: fromDateTimeLocalValue(dateTimeValue),
        favorite: favorite || undefined,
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
      aria-label={editingMoment ? 'Редактировать момент' : 'Новый момент'}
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
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#B8AEE3]/70" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[#B8AEE3]/30">
          <h2 className="font-display text-lg font-semibold text-[#232642]">
            {editingMoment ? 'Редактировать момент' : 'Новый момент'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFavorite((v) => !v)}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                favorite
                  ? 'text-amber-500 bg-amber-50'
                  : 'text-[#5D6182] hover:bg-[#B8AEE3]/15'
              }`}
              aria-label={favorite ? 'Убрать из избранного' : 'В избранное'}
              title="Избранное"
            >
              <Star className={`w-5 h-5 ${favorite ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-[#5D6182] hover:bg-[#B8AEE3]/15 transition-colors"
              aria-label="Закрыть"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <form
          id="moment-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Photos section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5D6182]">
                Фотографии {photos.length > 0 ? `(${photos.length})` : ''}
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
                    className="relative group aspect-[4/3] rounded-xl overflow-hidden border border-[#B8AEE3]/40 bg-[#F3F2FA]"
                  >
                    <img
                      src={src}
                      alt={`Фото ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 p-1 bg-gradient-to-t from-black/65 to-transparent">
                      {idx === 0 ? (
                        <span className="text-[10px] font-medium text-white px-1 truncate">
                          Главное
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMakeMain(idx)}
                          className="text-[10px] font-medium text-white/95 hover:text-white px-1.5 py-0.5 rounded bg-black/35 truncate"
                        >
                          Главным
                        </button>
                      )}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingPhotoIdx(idx)}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-black/45 hover:bg-[#838BCC] text-white transition-colors"
                          aria-label="Редактировать фото"
                          title="Обрезать / повернуть"
                        >
                          <Crop className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-black/45 hover:bg-red-600 text-white transition-colors"
                          aria-label="Удалить фото"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-[4/3] rounded-xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex flex-col items-center justify-center gap-1 text-[#5D6182] transition-colors"
                >
                  <ImagePlus className="w-5 h-5 text-[#838BCC]" />
                  <span className="text-[11px] font-medium">Ещё фото</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[120px] rounded-2xl border border-dashed border-[#B8AEE3] bg-white hover:bg-[#B8AEE3]/10 flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-[#838BCC]/12 flex items-center justify-center text-[#838BCC]">
                  <Camera className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#232642]">
                  {isProcessing ? 'Обрабатываем фото…' : 'Добавить фотографии'}
                </p>
              </button>
            )}
          </div>

          {/* Compact single row: Date & time (left) + Location (right) */}
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <label
                  htmlFor="moment-datetime"
                  className="text-xs font-medium text-[#5D6182] inline-flex items-center gap-1 truncate"
                >
                  <Clock className="w-3.5 h-3.5 text-[#838BCC] shrink-0" />
                  <span className="truncate">Дата и время</span>
                </label>
                <button
                  type="button"
                  onClick={() => setDateTimeValue(toDateTimeLocalValue(Date.now()))}
                  className="text-[11px] font-medium text-[#838BCC] hover:text-[#6E76BF] transition-colors shrink-0"
                >
                  Сейчас
                </button>
              </div>
              <input
                id="moment-datetime"
                type="datetime-local"
                value={dateTimeValue}
                onChange={(e) => setDateTimeValue(e.target.value)}
                className="w-full min-h-[42px] px-2.5 py-1.5 rounded-xl bg-white border border-[#B8AEE3]/55 text-xs sm:text-sm text-[#232642] tabular-nums focus:outline-none focus:border-[#838BCC]"
                required
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label
                htmlFor="moment-location"
                className="text-xs font-medium text-[#5D6182] inline-flex items-center gap-1 truncate"
              >
                <MapPin className="w-3.5 h-3.5 text-[#838BCC] shrink-0" />
                <span className="truncate">Место</span>
              </label>
              <input
                id="moment-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
              />
            </div>
          </div>

          {/* Title above Comment */}
          <div className="space-y-1.5">
            <label htmlFor="moment-title" className="text-xs font-medium text-[#5D6182]">
              Заголовок
            </label>
            <input
              id="moment-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC]"
            />
          </div>

          {/* Comment */}
          <div className="space-y-1.5">
            <label htmlFor="moment-comment" className="text-xs font-medium text-[#5D6182]">
              Комментарий
            </label>
            <textarea
              id="moment-comment"
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#B8AEE3]/55 text-sm text-[#232642] focus:outline-none focus:border-[#838BCC] resize-none leading-relaxed"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-600 bg-red-50 px-3 py-2 rounded-xl">
              {errorMsg}
            </p>
          )}
        </form>

        {/* Footer */}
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
            form="moment-form"
            disabled={isProcessing}
            className="min-h-[44px] rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-[#FEFDF9] text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {isProcessing ? 'Сохранение…' : editingMoment ? 'Сохранить' : 'Добавить'}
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
