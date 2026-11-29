'use client';

import { useMemo, useRef, useState } from 'react';
import { Columns2, MoveHorizontal, SlidersHorizontal } from 'lucide-react';
import type { CvdMode } from '@/types';
import { Segmented } from '@/components/ui/visual';
import { ImageDataCanvas } from '@/components/ImageDataCanvas';
import { simulateCvd } from '@/lib/adapters/colorAnalysisAdapter';
import { CVD_MODE_OPTIONS } from '@/lib/constants';
import { useSessionStore } from '@/stores/useSessionStore';

interface BeforeAfterComparisonProps {
  sourceImage: ImageData;
  repairedImage: ImageData;
  title?: string;
}

type ViewType = 'side-by-side' | 'slider';

const SLIDER_MAX_H = 640;

const VIEW_OPTIONS = [
  { value: 'side-by-side', label: 'Berdampingan', icon: Columns2 },
  { value: 'slider', label: 'Geser', icon: SlidersHorizontal },
] as const;

function ImageLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-semibold text-background backdrop-blur">
      {children}
    </span>
  );
}

export function BeforeAfterComparison({
  sourceImage,
  repairedImage,
  title = 'Sebelum & sesudah',
}: BeforeAfterComparisonProps) {
  const previewMode = useSessionStore((s) => s.previewMode);
  const setPreviewMode = useSessionStore((s) => s.setPreviewMode);

  const [viewType, setViewType] = useState<ViewType>('side-by-side');
  const [sliderPos, setSliderPos] = useState(50);
  const sliderContainerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const updateSliderFromClientX = (clientX: number) => {
    const el = sliderContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(0, Math.min(100, Math.round(pct))));
  };

  const beforeSim = useMemo(
    () => simulateCvd(sourceImage, previewMode),
    [previewMode, sourceImage],
  );
  const afterSim = useMemo(
    () => simulateCvd(repairedImage, previewMode),
    [previewMode, repairedImage],
  );

  const activeModeLabel =
    CVD_MODE_OPTIONS.find((m) => m.value === previewMode)?.label ?? previewMode;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <Segmented<ViewType>
          ariaLabel="Tampilan perbandingan"
          size="sm"
          value={viewType}
          options={VIEW_OPTIONS}
          onChange={setViewType}
        />
      </div>

      <Segmented<CvdMode>
        ariaLabel="Mode simulasi perbandingan (sama untuk kedua gambar)"
        size="sm"
        value={previewMode}
        options={CVD_MODE_OPTIONS.map((o) => ({
          value: o.value,
          label: o.label,
          title: o.description,
        }))}
        onChange={setPreviewMode}
        className="w-full justify-between"
      />

      {viewType === 'side-by-side' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { img: beforeSim, label: 'Sebelum', alt: 'Gambar asli sebelum perbaikan' },
            { img: afterSim, label: 'Sesudah + pola', alt: 'Gambar sesudah perbaikan' },
          ].map((item) => (
            <figure
              key={item.label}
              className="relative flex min-h-[200px] items-center justify-center rounded-2xl bg-muted/50 p-3 pt-10"
            >
              <figcaption className="absolute top-2.5 left-2.5 flex gap-1.5">
                <ImageLabel>{item.label}</ImageLabel>
                <span className="rounded-full bg-card px-2.5 py-1 text-xs font-medium ring-1 ring-border">
                  {activeModeLabel}
                </span>
              </figcaption>
              <ImageDataCanvas
                image={item.img}
                alt={`${item.alt}, mode ${activeModeLabel}`}
                maxHeight={520}
                className="mx-auto border-0 shadow-sm"
              />
            </figure>
          ))}
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl bg-muted/50 p-4">
          <div
            ref={sliderContainerRef}
            style={{ maxWidth: `${Math.round((SLIDER_MAX_H * sourceImage.width) / sourceImage.height)}px` }}
            onPointerDown={(e) => {
              isDraggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSliderFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!isDraggingRef.current) return;
              updateSliderFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              isDraggingRef.current = false;
            }}
            onPointerCancel={() => {
              isDraggingRef.current = false;
            }}
            className="relative mx-auto w-full cursor-ew-resize touch-none overflow-hidden rounded-xl bg-white shadow-sm select-none"
          >
            <ImageDataCanvas
              image={afterSim}
              alt={`Sesudah perbaikan mode ${activeModeLabel}`}
              maxHeight={SLIDER_MAX_H}
              className="rounded-none border-0"
            />
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <ImageDataCanvas
                image={beforeSim}
                alt={`Sebelum perbaikan mode ${activeModeLabel}`}
                maxHeight={SLIDER_MAX_H}
              className="rounded-none border-0"
              />
            </div>
            <span className="pointer-events-none absolute top-2.5 left-2.5">
              <ImageLabel>Sebelum</ImageLabel>
            </span>
            <span className="pointer-events-none absolute top-2.5 right-2.5">
              <ImageLabel>Sesudah</ImageLabel>
            </span>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary"
              style={{ left: `${sliderPos}%` }}
            >
              <span className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-white">
                <MoveHorizontal className="size-4" />
              </span>
            </div>
          </div>

          <input
            id="comparison-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={sliderPos}
            aria-label="Geser perbandingan sebelum dan sesudah"
            aria-valuetext={`${sliderPos}% gambar sebelum`}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            className="mx-auto block h-2 w-full max-w-md cursor-pointer accent-primary"
          />
        </div>
      )}
    </div>
  );
}
