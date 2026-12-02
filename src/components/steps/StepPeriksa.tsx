'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  Pipette,
  ScanEye,
  Upload,
  X,
} from 'lucide-react';
import type { ColorSwatch, CvdMode } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { ColorDot, Segmented, StepHeader } from '@/components/ui/visual';
import { ImageDataCanvas } from '@/components/ImageDataCanvas';
import {
  analyzeColors,
  decodeImageFile,
  extractColorsFromImage,
  CONFLICT_MODES,
  DEFAULT_CONFLICT_THRESHOLD,
  pickColorFromImage,
  simulateCvd,
} from '@/lib/adapters/colorAnalysisAdapter';
import {
  CVD_MODE_OPTIONS,
  EXAMPLE_PRESETS,
  SIMULATED_MODE_LABELS,
  type ExamplePreset,
} from '@/lib/constants';
import { useSessionStore } from '@/stores/useSessionStore';
import { cn } from 'cn';

interface StepPeriksaProps {
  onNext: () => void;
  inspectionOnly?: boolean;
  informationIds?: string[];
}

const FILE_INPUT_ID = 'periksa-file-input';

export function StepPeriksa({ onNext, inspectionOnly = false, informationIds }: StepPeriksaProps) {
  const sourceImage = useSessionStore((s) => s.sourceImage);
  const colorAnalysis = useSessionStore((s) => s.colorAnalysis);
  const previewMode = useSessionStore((s) => s.previewMode);
  const setSourceImage = useSessionStore((s) => s.setSourceImage);
  const setColorAnalysis = useSessionStore((s) => s.setColorAnalysis);
  const setPreviewMode = useSessionStore((s) => s.setPreviewMode);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerActive, setPickerActive] = useState(false);
  const [pickerMessage, setPickerMessage] = useState<string | null>(null);
  const uploadToken = useRef(0);

  useEffect(() => () => { uploadToken.current += 1; }, []);

  const processFile = useCallback(
    async (file: Blob, name: string, token = ++uploadToken.current) => {
      setIsLoading(true);
      setSourceImage(null);
      setError(null);
      setPickerMessage(null);
      try {
        const imageData = await decodeImageFile(file);
        if (token !== uploadToken.current) return;
        setSourceImage({ file, name, image: imageData });
        const swatches = extractColorsFromImage(imageData);
        const analysis = analyzeColors(swatches, DEFAULT_CONFLICT_THRESHOLD);
        setColorAnalysis(analysis);
        setPickerActive(false);
      } catch (err) {
        if (token !== uploadToken.current) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memproses gambar. Pastikan format PNG/JPEG valid.',
        );
      } finally {
        if (token === uploadToken.current) setIsLoading(false);
      }
    },
    [setColorAnalysis, setSourceImage],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processFile(file, file.name);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processFile(file, file.name);
  };

  const handleLoadExample = async (preset: ExamplePreset) => {
    const token = ++uploadToken.current;
    setIsLoading(true);
    setSourceImage(null);
    setError(null);
    try {
      const res = await fetch(preset.url);
      if (!res.ok) throw new Error('Gagal mengunduh gambar contoh.');
      const blob = await res.blob();
      if (token !== uploadToken.current) return;
      await processFile(blob, preset.filename, token);
    } catch (err) {
      if (token !== uploadToken.current) return;
      setError(
        err instanceof Error ? err.message : 'Gagal memuat contoh gambar.',
      );
      setIsLoading(false);
    }
  };

  // Mendukung tempel gambar dari clipboard (Ctrl+V).
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type === 'image/png' || item.type === 'image/jpeg') {
          const blob = item.getAsFile();
          if (blob) {
            void processFile(blob, `clipboard-${Date.now()}.png`);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processFile]);

  const previewImage = useMemo(() => {
    if (!sourceImage) return null;
    return simulateCvd(sourceImage.image, previewMode);
  }, [previewMode, sourceImage]);

  const handlePickPixel = (x: number, y: number) => {
    if (!sourceImage || !colorAnalysis) return;
    const hex = pickColorFromImage(sourceImage.image, x, y);
    if (!hex) {
      setPickerMessage('Piksel di luar batas atau transparan; pilih area berwarna.');
      return;
    }

    const exists = colorAnalysis.colors.some(
      (c) => c.hex.toUpperCase() === hex.toUpperCase(),
    );
    if (exists) {
      setPickerMessage(`Warna ${hex} sudah ada di daftar.`);
      return;
    }

    const nextNum =
      colorAnalysis.colors.reduce((max, c) => {
        const n = parseInt(c.id.replace(/\D/g, ''), 10);
        return Number.isFinite(n) ? Math.max(max, n) : max;
      }, 0) + 1;

    const nextColors: ColorSwatch[] = [
      ...colorAnalysis.colors,
      { id: `c${nextNum}`, hex },
    ];
    setColorAnalysis(analyzeColors(nextColors, colorAnalysis.threshold));
    setPickerMessage(`Warna ${hex} ditambahkan. Pemetaan & perbaikan sebelumnya direset.`);
  };

  const handleRemoveSwatch = (id: string) => {
    if (!colorAnalysis) return;
    if (colorAnalysis.colors.length <= 1) {
      setPickerMessage('Minimal harus ada 1 warna.');
      return;
    }
    const nextColors = colorAnalysis.colors.filter((c) => c.id !== id);
    setColorAnalysis(analyzeColors(nextColors, colorAnalysis.threshold));
    setPickerMessage('Daftar warna diperbarui.');
  };

  const swatchMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of colorAnalysis?.colors ?? []) {
      map.set(c.id, c.hex);
    }
    return map;
  }, [colorAnalysis]);

  const togglePicker = () => {
    const next = !pickerActive;
    setPickerActive(next);
    if (next && previewMode !== 'normal') {
      setPreviewMode('normal');
    }
    setPickerMessage(next ? 'Klik area berwarna pada gambar untuk menambah warna.' : null);
  };

  const fileInput = (
    <input
      id={FILE_INPUT_ID}
      type="file"
      accept="image/png,image/jpeg"
      onChange={handleFileChange}
      disabled={isLoading}
      className="sr-only"
    />
  );

  const dragHandlers = {
    onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(true);
    },
    onDragLeave: () => setIsDragging(false),
    onDrop: handleDrop,
  };

  const errorAlert = error && (
    <Alert variant="destructive">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{error}</span>
    </Alert>
  );

  // ── Belum ada gambar: dropzone besar ──────────────────────────────
  if (!sourceImage || !previewImage || !colorAnalysis) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <StepHeader
          icon={ScanEye}
          title="Pilih Gambar"
          subtitle="Grafik, peta, atau tabel berwarna. Satu gambar per sesi."
        />

        <div
          {...dragHandlers}
          className={cn(
            'relative flex min-h-[300px] flex-col items-center justify-center gap-5 rounded-[2rem] border-2 border-dashed p-8 text-center transition-all',
            isDragging
              ? 'scale-[1.01] border-primary bg-secondary'
              : 'border-input bg-card hover:border-primary/50',
          )}
        >
          <span className="flex size-16 items-center justify-center rounded-3xl bg-secondary text-brand-ink">
            {isLoading ? (
              <Loader2 className="size-7 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-7" aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1" aria-live="polite">
            <p className="text-lg font-semibold">
              {isLoading
                ? 'Menganalisis warna…'
                : isDragging
                  ? 'Lepaskan untuk mengunggah'
                  : 'Tarik gambar ke sini'}
            </p>
            <p className="text-sm text-muted-foreground">
              PNG atau JPEG, maks. 5 MB · atau tekan{' '}
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                Ctrl
              </kbd>{' '}
              +{' '}
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                V
              </kbd>
            </p>
          </div>
          <label
            htmlFor={FILE_INPUT_ID}
            className={cn(
              'inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 font-medium text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:bg-foreground hover:text-background hover:shadow-md hover:shadow-foreground/25 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50',
              isLoading && 'pointer-events-none opacity-60',
            )}
          >
            <ImagePlus className="size-4" aria-hidden="true" />
            Pilih Gambar
            {fileInput}
          </label>
        </div>

        {errorAlert}

        <div className="space-y-3">
          <p className="text-center text-sm font-medium text-muted-foreground">
            atau coba contoh
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {EXAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isLoading}
                onClick={() => void handleLoadExample(preset)}
                className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-card p-2.5 text-left transition-all card-hover hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preset.url}
                  alt=""
                  className="size-14 shrink-0 rounded-xl bg-white object-contain ring-1 ring-border"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{preset.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {preset.badge}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Sudah ada gambar: preview + panel warna ───────────────────────
  const conflicts = colorAnalysis.conflicts.filter((c) => !informationIds ||
    (informationIds.includes(c.colorAId) && informationIds.includes(c.colorBId)));
  const conflictCount = conflicts.length;

  if (!inspectionOnly) return (
    <div className="space-y-6" {...dragHandlers}>
      <StepHeader icon={ScanEye} title="Pilih Gambar" subtitle={`${sourceImage.name} · ${sourceImage.image.width}×${sourceImage.image.height} px`} />
      <Card className="p-4 sm:p-6">
        <ImageDataCanvas image={sourceImage.image} alt={`Gambar sumber ${sourceImage.name}`} maxHeight={520} className="mx-auto" />
        <p className="mt-4 text-sm text-muted-foreground">PNG/JPEG maksimal 5 MiB, sisi terpanjang 4096 px. Satu visual dengan 1–4 kategori informasi; jumlah batang boleh lebih banyak.</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={FILE_INPUT_ID} className="cursor-pointer rounded-lg border border-input px-4 py-2 text-sm font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">Ganti gambar{fileInput}</label>
          <Button onClick={onNext}>Lanjut: Periksa &amp; Konfirmasi<ArrowRight className="size-4" aria-hidden="true" /></Button>
        </div>
      </Card>
      {errorAlert}
    </div>
  );

  return (
    <div {...dragHandlers} className="relative space-y-6">
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-[2rem] border-2 border-dashed border-primary bg-secondary/80 backdrop-blur-sm">
          <p className="text-lg font-semibold text-brand-ink">Lepaskan untuk mengganti gambar</p>
        </div>
      )}

      <StepHeader
        icon={ScanEye}
        title="Pemeriksaan warna"
        headingLevel="h2"
        subtitle={
          <>
            <span className="font-medium text-foreground">{sourceImage.name}</span> ·{' '}
            {sourceImage.image.width}×{sourceImage.image.height} px
          </>
        }
        actions={
          <>
            <label
              htmlFor={FILE_INPUT_ID}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[0.8rem] font-medium hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
            >
              {isLoading ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-3.5" aria-hidden="true" />
              )}
              Ganti gambar
              {fileInput}
            </label>
          </>
        }
      />

      {errorAlert}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Preview */}
        <Card className="overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 p-3">
            <Segmented<CvdMode>
              ariaLabel="Mode simulasi preview"
              size="sm"
              value={previewMode}
              options={CVD_MODE_OPTIONS.map((o) => ({
                value: o.value,
                label: o.label,
                title: o.description,
              }))}
              onChange={(mode) => {
                setPreviewMode(mode);
                if (mode !== 'normal' && pickerActive) setPickerActive(false);
              }}
            />
            <Button
              variant={pickerActive ? 'default' : 'outline'}
              size="sm"
              onClick={togglePicker}
              aria-pressed={pickerActive}
              title="Tambah warna yang belum terdeteksi dengan mengklik gambar"
            >
              <Pipette className="size-3.5" aria-hidden="true" />
              {pickerActive ? 'Klik gambar…' : 'Ambil warna'}
            </Button>
          </div>

          <div className="flex min-h-[240px] items-center justify-center bg-muted/40 p-4 sm:min-h-[420px] sm:p-6">
            <ImageDataCanvas
              image={pickerActive ? sourceImage.image : previewImage}
              alt={`Preview ${sourceImage.name} mode ${previewMode}`}
              interactivePicker={pickerActive}
              onPickPixel={handlePickPixel}
              maxHeight={680}
              className="mx-auto border-0 shadow-md"
            />
          </div>

          <div className="flex items-start gap-2 border-t border-border/70 px-4 py-2.5 text-xs text-muted-foreground" aria-live="polite">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pickerMessage ??
                CVD_MODE_OPTIONS.find((o) => o.value === previewMode)?.description}
            </span>
          </div>
        </Card>

        {/* Panel warna */}
        <div className="space-y-6 lg:col-span-4">
          <details className="rounded-2xl border border-border bg-card p-5">
            <summary className="cursor-pointer text-sm font-medium">Semua kandidat warna ({colorAnalysis.colors.length})</summary>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Warna terdeteksi</h2>
              <Badge variant="secondary">{colorAnalysis.colors.length}</Badge>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {colorAnalysis.colors.map((swatch) => (
                <li
                  key={swatch.id}
                  className="group flex items-center gap-2 rounded-xl border border-border/80 bg-background py-1.5 pr-1 pl-1.5"
                >
                  <ColorDot hex={swatch.hex} className="size-7 rounded-lg" />
                  <span className="flex-1 truncate font-mono text-xs font-medium">
                    {swatch.hex}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSwatch(swatch.id)}
                    aria-label={`Hapus warna ${swatch.hex}`}
                    title="Hapus warna"
                    className="rounded-md p-1 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </details>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">{informationIds ? 'Konflik kategori informasi' : 'Potensi konflik kandidat'}</h2>
              {conflictCount === 0 ? (
                <Badge variant="success">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Tidak ada
                </Badge>
              ) : (
                <Badge variant="warning">
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  {conflictCount} pasangan
                </Badge>
              )}
            </div>

            {conflictCount === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada pasangan di bawah ambang ΔE {colorAnalysis.threshold} pada {CONFLICT_MODES.map((mode) => SIMULATED_MODE_LABELS[mode]).join(', ')}. Ini bukan jaminan keterbacaan.
              </p>
            ) : (
              <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {conflicts.map((conflict, idx) => (
                  <li
                    key={`${conflict.colorAId}-${conflict.colorBId}-${conflict.mode}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs"
                  >
                    <span className="flex items-center">
                      <ColorDot
                        hex={swatchMap.get(conflict.colorAId) ?? '#000000'}
                        className="size-5 rounded-full ring-2 ring-card"
                      />
                      <ColorDot
                        hex={swatchMap.get(conflict.colorBId) ?? '#000000'}
                        className="-ml-1.5 size-5 rounded-full ring-2 ring-card"
                      />
                      <span className="sr-only">
                        {swatchMap.get(conflict.colorAId)} dan {swatchMap.get(conflict.colorBId)}
                      </span>
                    </span>
                    <span className="font-medium">{SIMULATED_MODE_LABELS[conflict.mode]}</span>
                    <span
                      className="font-mono text-muted-foreground"
                      title={`Selisih warna ΔE00; konflik bila di bawah ${colorAnalysis.threshold}`}
                    >
                      ΔE {conflict.deltaE.toFixed(1)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Indikator berbasis piksel, bukan diagnosis. Seluruh {colorAnalysis.conflicts.length} temuan mentah tetap disimpan untuk analisis.
            </p>
          </Card>

        </div>
      </div>
    </div>
  );
}
