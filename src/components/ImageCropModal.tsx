import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FlipHorizontal2,
  Maximize2,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import { useBackLayer } from '../utils/backNavigation';
import {
  cropAndCompressImage,
  DEFAULT_PHOTO_TRANSFORM,
  drawTransformedPhoto,
  getTransformedBaseSize,
  NormalizedCrop,
  PhotoTransform,
  readFileAsDataUrl,
} from '../utils/image';

type AspectPreset = 'free' | '1:1' | '4:3' | '3:4';
type DragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

interface ImageCropModalProps {
  files: File[] | null;
  onComplete: (croppedDataUrls: string[]) => void | Promise<void>;
  onCancel: () => void;
}

const DEFAULT_CROP: NormalizedCrop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };

function computePresetCrop(
  preset: AspectPreset,
  baseW: number,
  baseH: number
): NormalizedCrop {
  if (preset === 'free' || baseW <= 0 || baseH <= 0) {
    return { ...DEFAULT_CROP };
  }
  const targetRatio = preset === '1:1' ? 1 : preset === '4:3' ? 4 / 3 : 3 / 4;
  const normRatio = targetRatio * (baseH / baseW);
  let w = 0.88;
  let h = w / normRatio;
  if (h > 0.88) {
    h = 0.88;
    w = h * normRatio;
  }
  return {
    x: (1 - w) / 2,
    y: (1 - h) / 2,
    w,
    h,
  };
}

function formatStraightenAngle(deg: number): string {
  const rounded = Math.round(deg * 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0°';
  return `${rounded > 0 ? '+' : ''}${rounded}°`;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  files,
  onComplete,
  onCancel,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resultsRef = useRef<string[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 320, h: 360 });
  const [crop, setCrop] = useState<NormalizedCrop>(DEFAULT_CROP);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('free');
  const [transform, setTransform] = useState<PhotoTransform>(DEFAULT_PHOTO_TRANSFORM);
  const [isProcessing, setIsProcessing] = useState(false);

  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: NormalizedCrop;
    boxW: number;
    boxH: number;
  } | null>(null);

  const isOpen = Boolean(files && files.length > 0);
  useBackLayer(isOpen, onCancel);

  useEffect(() => {
    if (!files || files.length === 0) {
      resultsRef.current = [];
      setCurrentIndex(0);
      setDataUrl(null);
      setLoadedImg(null);
      setNaturalSize(null);
      return;
    }
    resultsRef.current = [];
    setCurrentIndex(0);
  }, [files]);

  useEffect(() => {
    if (!files || !files[currentIndex]) return;
    let cancelled = false;
    setDataUrl(null);
    setLoadedImg(null);
    setTransform(DEFAULT_PHOTO_TRANSFORM);
    setAspectPreset('free');
    setCrop(DEFAULT_CROP);

    readFileAsDataUrl(files[currentIndex])
      .then((url) => {
        if (cancelled) return;
        const img = new Image();
        img.onload = () => {
          if (cancelled) return;
          setDataUrl(url);
          setLoadedImg(img);
          setNaturalSize({
            w: img.naturalWidth || img.width,
            h: img.naturalHeight || img.height,
          });
        };
        img.src = url;
      })
      .catch(() => {
        if (!cancelled) onCancel();
      });

    return () => {
      cancelled = true;
    };
  }, [files, currentIndex, onCancel]);

  useEffect(() => {
    if (!isOpen) return;
    const measure = () => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen, loadedImg]);

  const baseSize = naturalSize
    ? getTransformedBaseSize(naturalSize.w, naturalSize.h, transform)
    : { w: 1, h: 1 };

  const fitScale = Math.min(
    Math.max(120, stageSize.w - 32) / Math.max(1, baseSize.w),
    Math.max(120, stageSize.h - 32) / Math.max(1, baseSize.h)
  );
  const displayW = Math.max(1, Math.round(baseSize.w * fitScale));
  const displayH = Math.max(1, Math.round(baseSize.h * fitScale));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg || !naturalSize) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(displayW * dpr);
    canvas.height = Math.round(displayH * dpr);
    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, displayW, displayH);
    drawTransformedPhoto(ctx, loadedImg, baseSize.w, baseSize.h, fitScale, transform);
  }, [loadedImg, naturalSize, displayW, displayH, baseSize.w, baseSize.h, fitScale, transform]);

  const handleSelectPreset = (preset: AspectPreset) => {
    setAspectPreset(preset);
    setCrop(computePresetCrop(preset, baseSize.w, baseSize.h));
  };

  const handleRotate90 = (delta: 90 | -90) => {
    setTransform((prev) => {
      const nextRot = ((prev.rotate90 + delta + 360) % 360) as 0 | 90 | 180 | 270;
      return { ...prev, rotate90: nextRot };
    });
    setCrop({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
    setAspectPreset('free');
  };

  const handlePointerDown = (handle: DragHandle) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      boxW: displayW,
      boxH: displayH,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.boxW <= 0 || drag.boxH <= 0) return;
    const dx = (e.clientX - drag.startX) / drag.boxW;
    const dy = (e.clientY - drag.startY) / drag.boxH;
    const minSize = 0.12;
    const sc = drag.startCrop;
    let { x, y, w, h } = sc;

    if (drag.handle === 'move') {
      x = Math.max(0, Math.min(1 - w, sc.x + dx));
      y = Math.max(0, Math.min(1 - h, sc.y + dy));
    } else if (drag.handle === 'nw') {
      const nx = Math.max(0, Math.min(sc.x + sc.w - minSize, sc.x + dx));
      const ny = Math.max(0, Math.min(sc.y + sc.h - minSize, sc.y + dy));
      w = sc.x + sc.w - nx;
      h = sc.y + sc.h - ny;
      x = nx;
      y = ny;
    } else if (drag.handle === 'ne') {
      const ny = Math.max(0, Math.min(sc.y + sc.h - minSize, sc.y + dy));
      w = Math.max(minSize, Math.min(1 - sc.x, sc.w + dx));
      h = sc.y + sc.h - ny;
      y = ny;
    } else if (drag.handle === 'sw') {
      const nx = Math.max(0, Math.min(sc.x + sc.w - minSize, sc.x + dx));
      w = sc.x + sc.w - nx;
      h = Math.max(minSize, Math.min(1 - sc.y, sc.h + dy));
      x = nx;
    } else if (drag.handle === 'se') {
      w = Math.max(minSize, Math.min(1 - sc.x, sc.w + dx));
      h = Math.max(minSize, Math.min(1 - sc.y, sc.h + dy));
    }

    setCrop({ x, y, w, h });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const finishCurrent = async (applyCrop: boolean) => {
    if (!files || !dataUrl || isProcessing) return;
    setIsProcessing(true);
    try {
      const result = await cropAndCompressImage(
        dataUrl,
        applyCrop ? crop : null,
        1440,
        0.84,
        applyCrop ? transform : DEFAULT_PHOTO_TRANSFORM
      );
      resultsRef.current.push(result);
      if (currentIndex + 1 < files.length) {
        setCurrentIndex((i) => i + 1);
      } else {
        const finalUrls = [...resultsRef.current];
        await onComplete(finalUrls);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen || !files) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#141626] text-[#FEFDF9]"
      role="dialog"
      aria-modal="true"
      aria-label="Редактор фото"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 pt-safe border-b border-white/10">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Отмена"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="text-sm font-medium text-white/95 tabular-nums">
          {files.length > 1
            ? `Фото ${currentIndex + 1} из ${files.length}`
            : 'Подготовка фото'}
        </div>
        <button
          type="button"
          disabled={isProcessing || !dataUrl}
          onClick={() => void finishCurrent(false)}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Оригинал</span>
        </button>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none touch-none p-4"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {loadedImg ? (
          <div
            className="relative overflow-hidden rounded-lg shadow-2xl"
            style={{ width: displayW, height: displayH }}
          >
            <canvas ref={canvasRef} className="block w-full h-full" />

            {/* Dim outside crop */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'rgba(14, 16, 28, 0.55)',
                clipPath: `polygon(0% 0%, 0% 100%, ${crop.x * 100}% 100%, ${crop.x * 100}% ${crop.y * 100}%, ${(crop.x + crop.w) * 100}% ${crop.y * 100}%, ${(crop.x + crop.w) * 100}% ${(crop.y + crop.h) * 100}%, ${crop.x * 100}% ${(crop.y + crop.h) * 100}%, ${crop.x * 100}% 100%, 100% 100%, 100% 0%)`,
              }}
            />

            {/* Active Crop Box */}
            <div
              onPointerDown={handlePointerDown('move')}
              className="absolute border-2 border-white/95 cursor-move"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
            >
              {/* Rule of thirds */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/25" />
                ))}
              </div>

              {/* Corner handles */}
              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                <div
                  key={corner}
                  onPointerDown={handlePointerDown(corner)}
                  className={`absolute w-7 h-7 -m-3.5 flex items-center justify-center touch-none ${
                    corner === 'nw'
                      ? 'top-0 left-0 cursor-nwse-resize'
                      : corner === 'ne'
                        ? 'top-0 right-0 cursor-nesw-resize'
                        : corner === 'sw'
                          ? 'bottom-0 left-0 cursor-nesw-resize'
                          : 'bottom-0 right-0 cursor-nwse-resize'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow border border-[#232642]/30" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-sm text-white/70">Загрузка изображения…</div>
        )}
      </div>

      {/* Controls */}
      <div className="px-4 py-4 pb-safe border-t border-white/10 bg-[#1B1E32] space-y-3">
        <div className="max-w-lg mx-auto space-y-3">
          {/* Aspect presets & transform buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10">
              {(
                [
                  { id: 'free', label: 'Свободно' },
                  { id: '1:1', label: '1:1' },
                  { id: '4:3', label: '4:3' },
                  { id: '3:4', label: '3:4' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    aspectPreset === preset.id
                      ? 'bg-[#838BCC] text-white'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleRotate90(-90)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Повернуть влево"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleRotate90(90)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Повернуть вправо"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setTransform((prev) => ({ ...prev, flipH: !prev.flipH }))
                }
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                  transform.flipH
                    ? 'bg-[#838BCC] text-white'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                aria-label="Отразить по горизонтали"
              >
                <FlipHorizontal2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Straighten slider */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-white/70 whitespace-nowrap w-20">
              Выровнять
            </span>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.5}
              value={transform.straightenDeg}
              onChange={(e) =>
                setTransform((prev) => ({
                  ...prev,
                  straightenDeg: Number(e.target.value),
                }))
              }
              className="flex-1 accent-[#838BCC]"
            />
            <span className="text-xs text-white/85 tabular-nums w-10 text-right">
              {formatStraightenAngle(transform.straightenDeg)}
            </span>
          </div>

          <button
            type="button"
            disabled={isProcessing || !dataUrl}
            onClick={() => void finishCurrent(true)}
            className="w-full min-h-[46px] rounded-xl bg-[#838BCC] hover:bg-[#6E76BF] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>
              {isProcessing
                ? 'Сохранение…'
                : currentIndex + 1 < files.length
                  ? 'Готово, далее'
                  : 'Применить'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
