'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ConfirmedMapping, DataType, SemanticCategory } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Input, Label } from '@/components/ui/form-controls';
import {
  ColorDot,
  MessageList,
  Segmented,
  StepHeader,
  Switch,
} from '@/components/ui/visual';
import { ImageDataCanvas } from '@/components/ImageDataCanvas';
import { analyzeWithAi } from '@/lib/adapters/aiApiAdapter';
import { DATA_TYPE_LABELS, VISUAL_TYPE_LABELS } from '@/lib/constants';
import { recommendPatterns, repairImage } from '@/modules/image-repair';
import { useSessionStore } from '@/stores/useSessionStore';
import { cn } from 'cn';

interface StepPahamiProps {
  onNext: () => void;
}

const MAX_CATEGORIES = 4;

const DATA_TYPE_OPTIONS: readonly { value: DataType; label: string; title: string }[] = [
  { value: 'categorical', label: 'Kategori', title: 'Kelompok berbeda, tanpa urutan (mis. jenis lahan)' },
  { value: 'ordinal', label: 'Bertingkat', title: 'Ada urutan rendah ke tinggi (mis. kepadatan)' },
  { value: 'unknown', label: 'Belum tahu', title: 'Jenis data belum diketahui' },
];

export function StepPahami({ onNext }: StepPahamiProps) {
  const sourceImage = useSessionStore((s) => s.sourceImage);
  const colorAnalysis = useSessionStore((s) => s.colorAnalysis);
  const semanticAnalysis = useSessionStore((s) => s.semanticAnalysis);
  const confirmedMapping = useSessionStore((s) => s.confirmedMapping);

  const beginOperation = useSessionStore((s) => s.beginOperation);
  const isGuardValid = useSessionStore((s) => s.isGuardValid);
  const setSemanticAnalysis = useSessionStore((s) => s.setSemanticAnalysis);
  const setConfirmedMapping = useSessionStore((s) => s.setConfirmedMapping);
  const setPatterns = useSessionStore((s) => s.setPatterns);
  const setRepairResult = useSessionStore((s) => s.setRepairResult);

  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [usedMockAi, setUsedMockAi] = useState(false);

  const [isMultiVisual, setIsMultiVisual] = useState(false);

  const baseDraft = useMemo((): {
    dataType: DataType;
    categories: SemanticCategory[];
  } => {
    if (!colorAnalysis) {
      return { dataType: 'categorical', categories: [] };
    }
    if (confirmedMapping) {
      return {
        dataType: confirmedMapping.dataType,
        categories: confirmedMapping.categories,
      };
    }
    if (semanticAnalysis) {
      const byId = new Map(
        semanticAnalysis.categories.map((c) => [c.colorId, c]),
      );
      return {
        dataType: semanticAnalysis.dataType,
        categories: colorAnalysis.colors.map((swatch) => {
          const found = byId.get(swatch.id);
          return found
            ? { ...found }
            : {
                colorId: swatch.id,
                label: null,
                included: false,
                order: null,
              };
        }),
      };
    }
    return {
      dataType: 'categorical',
      categories: colorAnalysis.colors.map((swatch) => ({
        colorId: swatch.id,
        label: null,
        included: false,
        order: null,
      })),
    };
  }, [colorAnalysis, confirmedMapping, semanticAnalysis]);

  const [editedDraft, setEditedDraft] = useState<{
    base: typeof baseDraft;
    dataType: DataType;
    categories: SemanticCategory[];
  } | null>(null);

  const activeDraft =
    editedDraft && editedDraft.base === baseDraft
      ? editedDraft
      : { base: baseDraft, ...baseDraft };
  const draftDataType = activeDraft.dataType;
  const draftCategories = activeDraft.categories;

  const setDraftDataType = (dataType: DataType) => {
    setEditedDraft({
      base: baseDraft,
      dataType,
      categories: activeDraft.categories,
    });
  };

  const setDraftCategories = (
    updater: (prev: SemanticCategory[]) => SemanticCategory[],
  ) => {
    setEditedDraft({
      base: baseDraft,
      dataType: activeDraft.dataType,
      categories: updater(activeDraft.categories),
    });
  };

  const handleAnalyze = async () => {
    if (!sourceImage || !colorAnalysis) return;
    const guard = beginOperation('semanticAnalysis');
    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const { data, isMock } = await analyzeWithAi(
        sourceImage.image,
        colorAnalysis,
        {
          subject: subject.trim() || undefined,
          grade: grade.trim() || undefined,
        },
      );
      if (!isGuardValid(guard)) return;
      setUsedMockAi(isMock);
      setSemanticAnalysis(data, guard);
    } catch (err) {
      if (!isGuardValid(guard)) return;
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan analisis AI. Silakan coba lagi.',
      );
    } finally {
      if (isGuardValid(guard)) {
        setIsAnalyzing(false);
      }
    }
  };

  const swatchHexMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of colorAnalysis?.colors ?? []) {
      m.set(s.id, s.hex);
    }
    return m;
  }, [colorAnalysis]);

  const includedCategories = useMemo(
    () => draftCategories.filter((c) => c.included),
    [draftCategories],
  );

  const validationErrors = useMemo(() => {
    const errors: string[] = [];
    if (isMultiVisual) {
      errors.push('Hanya 1 visual per gambar. Potong gambar menjadi 1 grafik/peta dulu.');
    }
    if (draftDataType === 'unknown') {
      errors.push('Pilih jenis data: Kategori atau Bertingkat.');
    }
    if (includedCategories.length === 0) {
      errors.push('Nyalakan minimal 1 warna untuk diberi pola.');
    } else if (includedCategories.length > MAX_CATEGORIES) {
      errors.push(
        `${includedCategories.length} kategori dipilih, maksimal ${MAX_CATEGORIES}. Jangan matikan kategori penting hanya untuk lolos batas.`,
      );
    }
    for (const cat of includedCategories) {
      if (!cat.label || cat.label.trim().length === 0) {
        errors.push(`Isi nama untuk warna ${swatchHexMap.get(cat.colorId) ?? cat.colorId}.`);
      }
    }
    if (draftDataType === 'ordinal' && includedCategories.length > 0) {
      const orders = includedCategories.map((c) => c.order);
      if (orders.some((o) => o === null || !Number.isInteger(o) || o < 1)) {
        errors.push('Isi urutan tingkat (1 = paling rendah) untuk semua kategori.');
      } else if (new Set(orders).size !== orders.length) {
        errors.push('Urutan tingkat tidak boleh sama.');
      }
    }
    return errors;
  }, [draftDataType, includedCategories, isMultiVisual, swatchHexMap]);

  const updateCategory = (
    colorId: string,
    patch: Partial<SemanticCategory>,
  ) => {
    setDraftCategories((prev) =>
      prev.map((c) => (c.colorId === colorId ? { ...c, ...patch } : c)),
    );
  };

  const handleConfirm = () => {
    if (
      !sourceImage ||
      !colorAnalysis ||
      draftDataType === 'unknown' ||
      validationErrors.length > 0
    ) {
      return;
    }

    const normalizedCategories: SemanticCategory[] = draftCategories.map((c) => ({
      colorId: c.colorId,
      label: c.label?.trim() || null,
      included: c.included,
      order: draftDataType === 'ordinal' && c.included ? c.order : null,
      suggestedPattern: c.suggestedPattern,
    }));

    const mapping: ConfirmedMapping = {
      dataType: draftDataType,
      categories: normalizedCategories,
    };

    setConfirmedMapping(mapping);

    // Jalankan rekomendasi awal & repair pertama via engine Rico (Modul 3).
    const { configs } = recommendPatterns(
      normalizedCategories,
      colorAnalysis.colors,
      draftDataType,
    );
    setPatterns(configs);
    if (configs.length > 0) {
      const result = repairImage(
        sourceImage.image,
        colorAnalysis.colors,
        normalizedCategories,
        draftDataType,
        configs,
      );
      setRepairResult(result);
    }

    onNext();
  };

  if (!sourceImage || !colorAnalysis) {
    return (
      <Alert variant="warning">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>Unggah gambar pada tahap Periksa terlebih dahulu.</span>
      </Alert>
    );
  }

  const isOrdinal = draftDataType === 'ordinal';
  const overLimit = includedCategories.length > MAX_CATEGORIES;

  const contextFields = (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        Tambah konteks (opsional)
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="context-subject">Mata pelajaran</Label>
          <Input
            id="context-subject"
            placeholder="Mis. Geografi"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="context-grade">Jenjang / kelas</Label>
          <Input
            id="context-grade"
            placeholder="Mis. SMP Kelas 8"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          />
        </div>
      </div>
    </details>
  );

  return (
    <div className="space-y-6">
      <StepHeader
        icon={Brain}
        title="Pahami makna warna"
        subtitle="AI membaca legenda, lalu Anda memastikan hasilnya."
        actions={
          usedMockAi && <Badge variant="warning">Mock AI (dev)</Badge>
        }
      />

      {/* Kartu AI */}
      {!semanticAnalysis ? (
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div aria-hidden="true" className="bg-grid-soft absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_60%)]" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/30">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">Biarkan AI membaca legenda</h2>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                  Salinan gambar dikirim ke layanan AI pihak ketiga (CosmosIn), tidak disimpan.
                </p>
              </div>
            </div>
            <Button size="lg" onClick={() => void handleAnalyze()} disabled={isAnalyzing}>
              {isAnalyzing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              {isAnalyzing ? 'Menganalisis…' : 'Analisis dengan AI'}
            </Button>
          </div>
          <div className="relative mt-5 border-t border-border/70 pt-4">{contextFields}</div>
        </Card>
      ) : (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="gap-1.5 px-3 py-1">
                <Sparkles className="size-3" aria-hidden="true" />
                Hasil AI
              </Badge>
              <Badge variant="outline" className="px-3 py-1">
                {VISUAL_TYPE_LABELS[semanticAnalysis.visualType]}
              </Badge>
              <Badge variant="outline" className="px-3 py-1">
                {DATA_TYPE_LABELS[semanticAnalysis.dataType]}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleAnalyze()}
              disabled={isAnalyzing}
              title="Kirim ulang gambar ke AI"
            >
              <RefreshCw
                className={cn('size-3.5', isAnalyzing && 'animate-spin')}
                aria-hidden="true"
              />
              {isAnalyzing ? 'Menganalisis…' : 'Analisis ulang'}
            </Button>
          </div>
          <p className="mt-3 leading-relaxed">{semanticAnalysis.explanation}</p>
          {semanticAnalysis.warnings.length > 0 && (
            <Alert variant="warning" className="mt-3">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <MessageList items={semanticAnalysis.warnings} />
            </Alert>
          )}
          <div className="mt-4">{contextFields}</div>
        </Card>
      )}

      {analyzeError && (
        <Alert variant="destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{analyzeError}</span>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Referensi gambar */}
        <div className="lg:col-span-5">
          <Card className="overflow-hidden lg:sticky lg:top-24">
            <div className="flex min-h-[260px] items-center justify-center bg-muted/40 p-4">
              <ImageDataCanvas
                image={sourceImage.image}
                alt={`Gambar asli ${sourceImage.name}`}
                maxHeight={600}
                className="mx-auto border-0 shadow-md"
              />
            </div>
            <p className="border-t border-border/70 px-4 py-2.5 text-xs text-muted-foreground">
              Gambar asli — cocokkan dengan legenda.
            </p>
          </Card>
        </div>

        {/* Konfirmasi pemetaan */}
        <Card className="p-5 sm:p-6 lg:col-span-7">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Konfirmasi kategori</h2>
                <p className="text-sm text-muted-foreground">
                  Nyalakan warna yang membawa informasi. Matikan latar, teks, dan garis.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 p-3">
              <span className="text-sm font-medium">Jenis data</span>
              <Segmented<DataType>
                ariaLabel="Jenis data"
                size="sm"
                value={draftDataType}
                options={DATA_TYPE_OPTIONS}
                onChange={setDraftDataType}
                className="bg-card"
              />
            </div>

            <ul className="space-y-2">
              {draftCategories.map((cat) => {
                const hex = swatchHexMap.get(cat.colorId) ?? '#000000';
                return (
                  <li
                    key={cat.colorId}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl border p-2.5 transition-colors',
                      cat.included
                        ? 'border-primary/30 bg-secondary/50'
                        : 'border-border/80 bg-background',
                    )}
                  >
                    <ColorDot hex={hex} className="size-10 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label={`Nama kategori untuk warna ${hex}`}
                        value={cat.label ?? ''}
                        placeholder={cat.included ? 'Nama kategori (wajib)' : `${hex} · mis. Latar / Teks`}
                        onChange={(e) =>
                          updateCategory(cat.colorId, { label: e.target.value })
                        }
                        className={cn(
                          'h-9 border-transparent bg-transparent shadow-none hover:border-input focus-visible:bg-card',
                          cat.included && cat.label?.trim() && 'font-medium',
                          !cat.included && 'text-muted-foreground',
                        )}
                      />
                    </div>
                    {isOrdinal && (
                      <Input
                        type="number"
                        min={1}
                        max={MAX_CATEGORIES}
                        step={1}
                        disabled={!cat.included}
                        aria-label={`Urutan tingkat untuk warna ${hex}`}
                        title="Urutan tingkat (1 = paling rendah)"
                        placeholder="#"
                        value={cat.order ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateCategory(cat.colorId, {
                            order: val === '' ? null : Number(val),
                          });
                        }}
                        className="h-9 w-16 text-center disabled:opacity-30"
                      />
                    )}
                    <Switch
                      label={`Beri pola pada warna ${hex}`}
                      checked={cat.included}
                      onChange={(checked) =>
                        updateCategory(cat.colorId, { included: checked })
                      }
                    />
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span
                className={cn(
                  'font-medium',
                  overLimit ? 'text-destructive' : 'text-muted-foreground',
                )}
              >
                {includedCategories.length}/{MAX_CATEGORIES} kategori dipilih
                {isOrdinal && ' · isi urutan 1 = terendah'}
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isMultiVisual}
                  onChange={(e) => setIsMultiVisual(e.target.checked)}
                  className="size-4 rounded border-input accent-primary"
                />
                Gambar berisi lebih dari 1 grafik
              </label>
            </div>

            {validationErrors.length > 0 ? (
              <Alert variant="warning">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <MessageList items={validationErrors} />
              </Alert>
            ) : (
              <Alert variant="success">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Siap — {includedCategories.length} kategori akan diberi pola.</span>
              </Alert>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={validationErrors.length > 0}
              onClick={handleConfirm}
            >
              Konfirmasi &amp; Terapkan Pola
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
