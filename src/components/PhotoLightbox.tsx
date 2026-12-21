import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Crop,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useBackLayer } from '../utils/backNavigation';
import { ImageCropModal } from './ImageCropModal';

interface PhotoLightboxProps {
  photos: string[];
  initialIndex?: number;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onUpdatePhotos?: (nextPhotos: string[]) => Promise<void>;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  initialIndex = 0,
  title,
  subtitle,
  onClose,
  onUpdatePhotos,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);
  const [editingPhotoUrl, setEditingPhotoUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const touchStartXRef = useRef<number | null>(null);

  useBackLayer(true, onClose);
  useBackLayer(confirmDelete, () => setConfirmDelete(false));

  const safeIndex = Math.min(Math.max(0, index), Math.max(0, photos.length - 1));
  const currentPhoto = photos[safeIndex];

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex, photos.length]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (confirmDelete || cropFiles || editingPhotoUrl) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((curr) => (curr - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((curr) => (curr + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, photos.length, confirmDelete, cropFiles, editingPhotoUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    e.target.value = '';
    if (picked.length > 0) {
      setCropFiles(picked);
    }
  };

  const handleCropComplete = async (urls: string[]) => {
    setCropFiles(null);
    if (!onUpdatePhotos || urls.length === 0) return;
    setIsProcessing(true);
    try {
      const next = [...photos, ...urls];
      await onUpdatePhotos(next);
      setIndex(next.length - 1);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEditCurrentComplete = async (urls: string[]) => {
    const edited = urls[0];
    setEditingPhotoUrl(null);
    if (!onUpdatePhotos || !edited) return;
    setIsProcessing(true);
    try {
      const next = photos.map((p, i) => (i === safeIndex ? edited : p));
      await onUpdatePhotos(next);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetMain = async () => {
    if (!onUpdatePhotos || safeIndex === 0 || photos.length < 2) return;
    setIsProcessing(true);
    try {
      const selected = photos[safeIndex];
      const next = [selected, ...photos.filter((_, i) => i !== safeIndex)];
      await onUpdatePhotos(next);
      setIndex(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteCurrent = async () => {
    setConfirmDelete(false);
    if (!onUpdatePhotos) return;
    setIsProcessing(true);
    try {
      const next = photos.filter((_, i) => i !== safeIndex);
      await onUpdatePhotos(next);
      if (next.length === 0) {
        onClose();
      } else {
        setIndex((curr) => Math.max(0, Math.min(curr, next.length - 1)));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || photos.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 52) {
      if (delta < 0) {
        setIndex((curr) => (curr + 1) % photos.length);
      } else {
        setIndex((curr) => (curr - 1 + photos.length) % photos.length);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-[#121422]/96 text-white select-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Просмотр фото'}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 pt-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          {title && (
            <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate">
              {title}
            </h3>
          )}
          <div className="flex items-center gap-2 text-xs text-white/65 tabular-nums">
            {subtitle && <span className="truncate">{subtitle}</span>}
            {subtitle && photos.length > 1 && <span aria-hidden="true">·</span>}
            {photos.length > 1 && (
              <span>
                {safeIndex + 1} / {photos.length}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
          aria-label="Закрыть"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Viewer */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((curr) => (curr - 1 + photos.length) % photos.length);
            }}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/12 hover:bg-white/25 text-white transition-colors"
            aria-label="Предыдущее фото"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {currentPhoto && (
          <img
            src={currentPhoto}
            alt={title || 'Фотография'}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
          />
        )}

        {photos.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((curr) => (curr + 1) % photos.length);
            }}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/12 hover:bg-white/25 text-white transition-colors"
            aria-label="Следующее фото"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Thumbnails */}
      {photos.length > 1 && (
        <div
          className="flex items-center justify-center gap-2 px-4 py-2.5 overflow-x-auto no-scrollbar"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              className={`relative w-12 h-12 rounded-lg overflow-hidden shrink-0 transition-opacity ${
                i === safeIndex
                  ? 'ring-2 ring-white opacity-100'
                  : 'opacity-50 hover:opacity-80'
              }`}
              aria-label={`Фото ${i + 1}`}
            >
              <img
                src={src}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Bottom Actions */}
      {onUpdatePhotos && (
        <div
          className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-3 pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#232642] text-sm font-semibold active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {photos.length > 0 ? (
              <Plus className="w-4 h-4" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
            <span>
              {isProcessing
                ? 'Загрузка…'
                : photos.length > 0
                  ? 'Добавить фото'
                  : 'Прикрепить фото'}
            </span>
          </button>

          {currentPhoto && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setEditingPhotoUrl(currentPhoto)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
              aria-label="Редактировать фото"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Изменить</span>
            </button>
          )}

          {photos.length > 1 && safeIndex > 0 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void handleSetMain()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
            >
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>Главным</span>
            </button>
          )}

          {currentPhoto && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white/12 text-white hover:bg-red-500/80 transition-colors"
              aria-label="Удалить текущее фото"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Delete Photo Confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmDelete(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-[#FEFDF9] border border-[#B8AEE3]/45 shadow-2xl p-5 space-y-4 text-[#232642]"
          >
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold">
                Точно удалить?
              </h3>
              <p className="text-xs text-[#5D6182]">
                Текущее изображение будет удалено из этой записи.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] rounded-xl border border-[#B8AEE3]/55 bg-white text-sm font-semibold text-[#232642]"
              >
                Нет
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteCurrent()}
                className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
              >
                Да
              </button>
            </div>
          </div>
        </div>
      )}

      <ImageCropModal
        files={cropFiles}
        onComplete={handleCropComplete}
        onCancel={() => setCropFiles(null)}
      />

      <ImageCropModal
        dataUrls={editingPhotoUrl ? [editingPhotoUrl] : null}
        onComplete={handleEditCurrentComplete}
        onCancel={() => setEditingPhotoUrl(null)}
      />
    </div>
  );
};
