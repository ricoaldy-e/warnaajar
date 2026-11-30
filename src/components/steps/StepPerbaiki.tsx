'use client';

import { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type { PatternConfig } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import {
  ColorDot,
  MessageList,
  PatternSwatch,
  StepHeader,
} from '@/components/ui/visual';
import { BeforeAfterComparison } from '@/components/BeforeAfterComparison';
import { PATTERN_KIND_LABELS } from '@/lib/constants';
import {
  MAX_SPACING_PX,
  MIN_SPACING_PX,
  PATTERN_KINDS,
  repairImage,
  resetPatterns,
  validatePatternConfigs,
} from '@/modules/image-repair';
import { useSessionStore } from '@/stores/useSessionStore';
import { cn } from 'cn';

interface StepPerbaikiProps {
  onNext: () => void;
}

export function StepPerbaiki({ onNext }: StepPerbaikiProps) {
  const sourceImage = useSessionStore((s) => s.sourceImage);
  const colorAnalysis = useSessionStore((s) => s.colorAnalysis);
  const confirmedMapping = useSessionStore((s) => s.confirmedMapping);
  const patterns = useSessionStore((s) => s.patterns);
  const repairResult = useSessionStore((s) => s.repairResult);

  const setPatterns = useSessionStore((s) => s.setPatterns);
  const setRepairResult = useSessionStore((s) => s.setRepairResult);

  const isRendering = Boolean(
    sourceImage &&
      colorAnalysis &&
      confirmedMapping &&
      patterns.length > 0 &&
      !repairResult,
  );

  const includedCategories = useMemo(
    () => (confirmedMapping?.categories ?? []).filter((c) => c.included),
    [confirmedMapping],
  );

  const swatchHexMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of colorAnalysis?.colors ?? []) map.set(s.id, s.hex);
    return map;
  }, [colorAnalysis]);

  const validation = useMemo(() => {
    if (!confirmedMapping || !colorAnalysis) {
      return { errors: [] as string[], warnings: [] as string[] };
    }
    return validatePatternConfigs(
      patterns,
      confirmedMapping.categories,
      colorAnalysis.colors,
      confirmedMapping.dataType,
    );
  }, [colorAnalysis, confirmedMapping, patterns]);

  // Re-render selalu berangkat dari sourceImage.image (menghindari penumpukan pola).
  useEffect(() => {
    if (!sourceImage || !colorAnalysis || !confirmedMapping) return;
    if (patterns.length === 0 || validation.errors.length > 0) return;

    const timer = window.setTimeout(() => {
      const result = repairImage(
        sourceImage.image,
        colorAnalysis.colors,
        confirmedMapping.categories,
        confirmedMapping.dataType,
        patterns,
      );
      setRepairResult(result);
    }, 80);

    return () => {
      window.clearTimeout(timer);
    };
  }, [colorAnalysis, confirmedMapping, patterns, setRepairResult, sourceImage, validation.errors.length]);

  const handleUpdatePattern = (
    colorId: string,
    patch: Partial<PatternConfig>,
  ) => {
    if (confirmedMapping?.dataType === 'ordinal' && patch.kind) {
      setPatterns(patterns.map((p) => ({ ...p, kind: patch.kind! })));
      return;
    }
    const next = patterns.map((p) =>
      p.colorId === colorId ? { ...p, ...patch } : p,
    );
    setPatterns(next);
  };

  const handleReset = () => {
    if (!confirmedMapping || !colorAnalysis) return;
    const { configs } = resetPatterns(
      confirmedMapping.categories,
      colorAnalysis.colors,
      confirmedMapping.dataType,
    );
    setPatterns(configs);
  };

  if (!sourceImage || !colorAnalysis || !confirmedMapping) {
    return (
      <Alert variant="warning">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>Konfirmasi kategori pada tahap Pahami terlebih dahulu.</span>
      </Alert>
    );
  }

  const isOrdinal = confirmedMapping.dataType === 'ordinal';
  const appliedSet = new Set(repairResult?.appliedColorIds ?? []);
  const unpatterned = includedCategories.filter(
    (c) => !appliedSet.has(c.colorId),
  );
  const repairWarnings = repairResult?.warnings ?? [];
  const isCleanSuccess =
    validation.errors.length === 0 &&
    unpatterned.length === 0 &&
    repairWarnings.length === 0 &&
    Boolean(repairResult);

  // Untuk menandai jenis pola yang sudah dipakai kategori lain (categorical).
  const usedByOther = (kind: string, colorId: string): string | null => {
    const other = patterns.find((p) => p.kind === kind && p.colorId !== colorId);
    if (!other) return null;
    return (
      includedCategories.find((c) => c.colorId === other.colorId)?.label ??
      other.colorId
    );
  };

  return (
    <div className="space-y-6">
      <StepHeader
        icon={Layers}
        title="Perbaiki dengan pola"
        subtitle={
          isOrdinal
            ? 'Data bertingkat: satu jenis arsir, makin tinggi makin rapat.'
            : 'Setiap kategori wajib memakai pola yang berbeda.'
        }
        actions={
          <Button variant="outline" size="sm" onClick={handleReset} title="Kembalikan ke rekomendasi awal">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editor pola */}
        <div className="space-y-4 lg:col-span-4">
          {includedCategories.map((cat) => {
            const cfg = patterns.find((p) => p.colorId === cat.colorId);
            if (!cfg) return null;
            const hex = swatchHexMap.get(cat.colorId) ?? '#000000';
            const applied = appliedSet.has(cat.colorId);
            const kinds = PATTERN_KINDS;
            const activeKind = cfg.kind;
            const label = cat.label ?? cat.colorId;

            return (
              <Card key={cat.colorId} className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ColorDot hex={hex} className="size-8 rounded-lg" />
                    <span className="truncate font-semibold">{label}</span>
                    {isOrdinal && cat.order !== null && (
                      <Badge variant="outline">Tingkat {cat.order}</Badge>
                    )}
                  </div>
                  {applied ? (
                    <Badge variant="success">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      Berpola
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Belum berpola</Badge>
                  )}
                </div>

                <div
                  role="group"
                  aria-label={`Jenis pola untuk ${label}`}
                  className="grid grid-cols-4 gap-2"
                >
                  {kinds.map((kind) => {
                    const active = kind === activeKind;
                    const other = isOrdinal ? null : usedByOther(kind, cat.colorId);
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={active}
                        title={
                          other
                            ? `${PATTERN_KIND_LABELS[kind]} — sudah dipakai “${other}”`
                            : PATTERN_KIND_LABELS[kind]
                        }
                        onClick={() => handleUpdatePattern(cat.colorId, { kind })}
                        className={cn(
                          'group relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-1.5 text-xs font-medium transition-all focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default',
                          isOrdinal && 'flex-row gap-3 p-2 text-left text-xs',
                          active
                            ? 'border-primary bg-secondary text-foreground'
                            : 'border-transparent bg-muted/60 text-muted-foreground hover:border-border hover:text-foreground',
                        )}
                      >
                        <PatternSwatch
                          kind={kind}
                          gapPx={Math.max(4, Math.round(cfg.spacingPx / 1.5))}
                          color={hex}
                          className={cn(
                            'w-full rounded-lg text-black/60 ring-1 ring-black/10 ring-inset',
                            isOrdinal ? 'size-10 w-10 shrink-0' : 'h-11',
                          )}
                        />
                        <span className="leading-tight">
                          {isOrdinal
                            ? `${PATTERN_KIND_LABELS[kind]} (satu jenis untuk semua tingkat)`
                            : PATTERN_KIND_LABELS[kind].split(' (')[0]}
                        </span>
                        {other && !active && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1 right-1 size-2 rounded-full bg-amber-500 ring-2 ring-card"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <label
                    htmlFor={`spacing-${cat.colorId}`}
                    className="w-16 shrink-0 text-xs font-medium text-muted-foreground"
                  >
                    Jarak {cfg.spacingPx}px
                  </label>
                  <span className="text-xs text-muted-foreground" aria-hidden="true">
                    Rapat
                  </span>
                  <input
                    id={`spacing-${cat.colorId}`}
                    type="range"
                    min={MIN_SPACING_PX}
                    max={MAX_SPACING_PX}
                    step={1}
                    value={cfg.spacingPx}
                    onChange={(e) =>
                      handleUpdatePattern(cat.colorId, {
                        spacingPx: Number(e.target.value),
                      })
                    }
                    className="h-2 flex-1 cursor-pointer accent-primary"
                  />
                  <span className="text-xs text-muted-foreground" aria-hidden="true">
                    Renggang
                  </span>
                </div>
              </Card>
            );
          })}

          {validation.errors.length > 0 && (
            <Alert variant="destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <MessageList items={validation.errors} />
            </Alert>
          )}

          {/* README modul 3: result.warnings sudah memuat pesan dari validatePatternConfigs */}
          {repairWarnings.length > 0 && (
            <Alert variant="warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <MessageList items={repairWarnings} />
            </Alert>
          )}

          {unpatterned.length > 0 && validation.errors.length === 0 && (
            <Alert variant="warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Belum berpola: {unpatterned.map((c) => c.label ?? c.colorId).join(', ')}.
              </span>
            </Alert>
          )}
        </div>

        {/* Preview */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="p-4 sm:p-5">
            {repairResult ? (
              <BeforeAfterComparison
                sourceImage={sourceImage.image}
                repairedImage={repairResult.image}
              />
            ) : (
              <div className="flex min-h-[300px] items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Merender pola…
              </div>
            )}
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-sm" aria-live="polite">
              {isRendering ? (
                <>
                  <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
                  Merender ulang…
                </>
              ) : repairResult ? (
                <>
                  {isCleanSuccess ? (
                    <CheckCircle2 className="size-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
                  )}
                  <span className="font-medium">
                    {repairResult.appliedColorIds.length}/{includedCategories.length} kategori
                    berpola
                  </span>
                  {!isCleanSuccess && (
                    <span className="text-muted-foreground">· cek peringatan</span>
                  )}
                </>
              ) : null}
            </p>
            <Button
              size="lg"
              disabled={!repairResult || validation.errors.length > 0}
              onClick={onNext}
            >
              Lanjut: Uji &amp; Unduh
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
