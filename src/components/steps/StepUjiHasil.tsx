'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock,
  Download,
  FlaskConical,
  HelpCircle,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  AnswerStatus,
  SimulatedMode,
  VerificationQuestion,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Input } from '@/components/ui/form-controls';
import { StepHeader } from '@/components/ui/visual';
import {
  evaluateVerificationWithAi,
  prepareVerificationWithAi,
} from '@/lib/adapters/aiApiAdapter';
import { simulateCvd } from '@/lib/adapters/colorAnalysisAdapter';
import { SIMULATED_MODE_LABELS } from '@/lib/constants';
import { exportImageDataToPng } from '@/modules/image-repair';
import type { EvaluateOperation } from '@/stores/useSessionStore';
import { useSessionStore } from '@/stores/useSessionStore';
import { cn } from 'cn';

const ALL_SIMULATED_MODES: readonly SimulatedMode[] = [
  'protan',
  'deutan',
  'tritan',
  'grayscale',
];

function statusLabel(status: AnswerStatus): string {
  if (status === 'correct') return 'Benar';
  if (status === 'incorrect') return 'Salah';
  return 'Tidak pasti';
}

function AnswerIcon({ status }: { status: AnswerStatus }) {
  if (status === 'correct')
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-700" aria-hidden="true" />;
  if (status === 'incorrect')
    return <XCircle className="size-3.5 shrink-0 text-destructive" aria-hidden="true" />;
  return <HelpCircle className="size-3.5 shrink-0 text-amber-600" aria-hidden="true" />;
}

function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
}) {
  return (
    <div className="card-hover rounded-2xl border border-foreground bg-foreground p-4 text-background">
      <p className="text-xs font-medium text-background/70">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-primary">{value}</p>
      <p className="mt-0.5 text-xs text-background/70">{hint}</p>
    </div>
  );
}

function StepDot({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
        done ? 'bg-emerald-600 text-white' : 'bg-secondary text-brand-ink',
      )}
    >
      {done ? <CheckCircle2 className="size-4" aria-hidden="true" /> : n}
    </span>
  );
}

export function StepUjiHasil() {
  const sourceImage = useSessionStore((s) => s.sourceImage);
  const colorAnalysis = useSessionStore((s) => s.colorAnalysis);
  const confirmedMapping = useSessionStore((s) => s.confirmedMapping);
  const repairResult = useSessionStore((s) => s.repairResult);
  const reviewedQuestions = useSessionStore((s) => s.reviewedQuestions);
  const verificationResults = useSessionStore((s) => s.verificationResults);
  const verificationStatus = useSessionStore((s) => s.verificationStatus);
  const verificationErrors = useSessionStore((s) => s.verificationErrors);

  const beginOperation = useSessionStore((s) => s.beginOperation);
  const isGuardValid = useSessionStore((s) => s.isGuardValid);
  const setReviewedQuestions = useSessionStore((s) => s.setReviewedQuestions);
  const setModeVerificationStatus = useSessionStore(
    (s) => s.setModeVerificationStatus,
  );
  const setModeVerificationResult = useSessionStore(
    (s) => s.setModeVerificationResult,
  );
  const setModeVerificationError = useSessionStore(
    (s) => s.setModeVerificationError,
  );

  const [isPreparing, setIsPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState<string | null>(null);
  const [isRunningEvaluate, setIsRunningEvaluate] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccessName, setExportSuccessName] = useState<string | null>(
    null,
  );

  if (!sourceImage || !colorAnalysis || !confirmedMapping || !repairResult) {
    return (
      <Alert variant="warning">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>Selesaikan tahap Perbaiki terlebih dahulu.</span>
      </Alert>
    );
  }

  const includedCategories = confirmedMapping.categories.filter(
    (c) => c.included,
  );
  const appliedSet = new Set(repairResult.appliedColorIds);
  const unhandledCategories = includedCategories.filter(
    (c) => !appliedSet.has(c.colorId),
  );

  const handlePrepare = async () => {
    const guard = beginOperation('verifyPrepare');
    setIsPreparing(true);
    setPrepareError(null);
    try {
      const { data } = await prepareVerificationWithAi(
        sourceImage.image,
        confirmedMapping,
      );
      if (!isGuardValid(guard)) return;
      setIsPreparing(false);
      setReviewedQuestions(data, guard);
    } catch (err) {
      if (!isGuardValid(guard)) return;
      setPrepareError(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan pertanyaan Uji Terbaca.',
      );
    } finally {
      if (isGuardValid(guard)) setIsPreparing(false);
    }
  };

  const updateQuestion = (
    id: string,
    patch: Partial<VerificationQuestion>,
  ) => {
    if (!reviewedQuestions) return;
    const next = reviewedQuestions.map((q) =>
      q.id === id ? { ...q, ...patch } : q,
    );
    setReviewedQuestions(next);
  };

  const runSingleModeEvaluate = async (
    mode: SimulatedMode,
    questions: VerificationQuestion[],
  ) => {
    const op: EvaluateOperation = `verifyEvaluate:${mode}`;
    const guard = beginOperation(op);
    setModeVerificationStatus(mode, 'running', guard);

    try {
      const beforeSim = simulateCvd(sourceImage.image, mode);
      const afterSim = simulateCvd(repairResult.image, mode);
      const { data } = await evaluateVerificationWithAi(
        beforeSim,
        afterSim,
        mode,
        questions,
      );
      if (!isGuardValid(guard)) return;
      setModeVerificationResult(mode, data, guard);
    } catch (err) {
      if (!isGuardValid(guard)) return;
      setModeVerificationError(
        mode,
        err instanceof Error ? err.message : 'Evaluasi mode gagal.',
        guard,
      );
    }
  };

  const handleRunAllModes = async () => {
    if (!reviewedQuestions || reviewedQuestions.length === 0) return;
    setIsRunningEvaluate(true);

    // Tandai seluruh mode pending sebelum dijalankan berurutan.
    for (const mode of ALL_SIMULATED_MODES) {
      setModeVerificationStatus(mode, 'pending');
    }

    try {
      for (const mode of ALL_SIMULATED_MODES) {
        const current = useSessionStore.getState();
        if (current.sourceImage !== sourceImage || current.repairResult !== repairResult || current.reviewedQuestions !== reviewedQuestions) break;
        await runSingleModeEvaluate(mode, reviewedQuestions);
      }
    } finally {
      setIsRunningEvaluate(false);
    }
  };

  const handleExportPng = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportSuccessName(null);
    try {
      // Wajib export repair normal (bukan simulasi CVD).
      const { blob, filename } = await exportImageDataToPng(
        repairResult.image,
        sourceImage.name,
      );
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setExportSuccessName(filename);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal mengekspor PNG.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const hasValidQuestions =
    Boolean(reviewedQuestions) &&
    reviewedQuestions!.every(
      (q) => q.question.trim().length > 0 && q.expectedAnswer.trim().length > 0,
    );

  const successModes = ALL_SIMULATED_MODES.filter(
    (m) => verificationStatus[m] === 'success',
  );
  const anyModeVerified = successModes.length > 0;
  const anyModeStarted = ALL_SIMULATED_MODES.some((m) => verificationStatus[m]);

  return (
    <div className="space-y-6">
      <StepHeader
        icon={FlaskConical}
        title="Uji & unduh"
        subtitle="Unduh kapan saja. Uji Terbaca bersifat opsional."
      />

      {/* Unduh */}
      <div className="relative overflow-hidden rounded-[1.75rem] bg-primary p-6 text-primary-foreground shadow-lg shadow-primary/25 sm:p-8">
        <div
          aria-hidden="true"
          className="pattern-diagonal absolute inset-y-0 right-0 w-1/2 text-black/10 [--pattern-gap:14px] [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <h2 className="text-xl font-bold sm:text-2xl">Gambar siap diunduh</h2>
            <p className="text-sm text-primary-foreground/80">
              PNG warna asli + pola · {sourceImage.image.width}×{sourceImage.image.height} px ·
              tanpa watermark
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-1 text-xs font-medium">
              {anyModeVerified ? (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Diuji AI pada {successModes.length}/4 mode
                </>
              ) : (
                <>
                  <CircleDashed className="size-3.5" aria-hidden="true" />
                  Belum diverifikasi AI
                </>
              )}
            </span>
          </div>
          <Button
            size="lg"
            onClick={() => void handleExportPng()}
            disabled={isExporting}
            className="h-12 bg-foreground px-6 text-background shadow-md hover:bg-foreground/90"
          >
            {isExporting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            {isExporting ? 'Menyiapkan…' : 'Unduh PNG'}
          </Button>
        </div>
      </div>

      {exportError && (
        <Alert variant="destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{exportError}</span>
        </Alert>
      )}
      {exportSuccessName && (
        <Alert variant="success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>{exportSuccessName}</strong> berhasil diunduh.
          </span>
        </Alert>
      )}

      {/* Ringkasan (FR-11) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Potensi konflik warna"
          value={colorAnalysis.conflicts.length}
          hint="Pasangan mirip (ΔE) — tidak berubah oleh pola"
        />
        <StatTile
          label="Kategori berpola"
          value={`${repairResult.appliedColorIds.length}/${includedCategories.length}`}
          hint={
            unhandledCategories.length > 0
              ? `Belum: ${unhandledCategories.map((c) => c.label ?? c.colorId).join(', ')}`
              : 'Semua kategori target mendapat pola'
          }
        />
        <StatTile
          label="Uji Terbaca"
          value={anyModeStarted ? `${successModes.length}/4` : '—'}
          hint={anyModeStarted ? 'Mode selesai diuji' : 'Belum diuji'}
        />
      </div>

      {/* Uji Terbaca */}
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Uji Terbaca</h2>
            <p className="text-sm text-muted-foreground">
              AI menjawab soal dari gambar sebelum & sesudah di 4 mode. Evaluasi ini bersifat heuristik, bukan bukti aksesibilitas klinis.
            </p>
          </div>
        </div>

        <ol className="space-y-5">
          {/* 1. Siapkan */}
          <li className="flex gap-3">
            <StepDot n={1} done={Boolean(reviewedQuestions)} />
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="pt-0.5 font-medium">Siapkan soal dari gambar asli</p>
                <Button
                  variant={reviewedQuestions ? 'ghost' : 'default'}
                  size="sm"
                  onClick={() => void handlePrepare()}
                  disabled={isPreparing || isRunningEvaluate}
                >
                  {isPreparing ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : reviewedQuestions ? (
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Sparkles className="size-3.5" aria-hidden="true" />
                  )}
                  {isPreparing ? 'Menyiapkan…' : reviewedQuestions ? 'Buat ulang' : 'Siapkan soal'}
                </Button>
              </div>
              {prepareError && (
                <Alert variant="destructive">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{prepareError}</span>
                </Alert>
              )}
            </div>
          </li>

          {/* 2. Tinjau */}
          <li className="flex gap-3">
            <StepDot n={2} done={Boolean(reviewedQuestions) && hasValidQuestions} />
            <div className="flex-1 space-y-3">
              <p className={cn('pt-0.5 font-medium', !reviewedQuestions && 'text-muted-foreground')}>
                Periksa soal & kunci jawaban
              </p>
              {reviewedQuestions && (
                <ul className="space-y-2">
                  {reviewedQuestions.map((q, idx) => (
                    <li
                      key={q.id}
                      className="grid gap-2 rounded-xl bg-muted/60 p-2.5 sm:grid-cols-[1fr_12rem]"
                    >
                      <Input
                        aria-label={`Pertanyaan ${idx + 1}`}
                        value={q.question}
                        onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                        className="bg-card"
                      />
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                          Kunci
                        </span>
                        <Input
                          aria-label={`Kunci jawaban pertanyaan ${idx + 1}`}
                          value={q.expectedAnswer}
                          onChange={(e) =>
                            updateQuestion(q.id, { expectedAnswer: e.target.value })
                          }
                          className="bg-card pl-12 font-medium"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>

          {/* 3. Jalankan */}
          <li className="flex gap-3">
            <StepDot n={3} done={successModes.length === ALL_SIMULATED_MODES.length} />
            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={cn('pt-0.5 font-medium', !reviewedQuestions && 'text-muted-foreground')}>
                  Jalankan uji di 4 mode
                </p>
                <Button
                  size="sm"
                  onClick={() => void handleRunAllModes()}
                  disabled={!reviewedQuestions || !hasValidQuestions || isRunningEvaluate}
                >
                  {isRunningEvaluate ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="size-3.5" aria-hidden="true" />
                  )}
                  {isRunningEvaluate ? 'Menguji…' : 'Jalankan uji'}
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {ALL_SIMULATED_MODES.map((mode) => {
                  const status = verificationStatus[mode];
                  const result = verificationResults[mode];
                  const errMsg = verificationErrors[mode];

                  const totalItems = result?.items.length ?? 0;
                  const beforeCorrect =
                    result?.items.filter((i) => i.before.status === 'correct').length ?? 0;
                  const afterCorrect =
                    result?.items.filter((i) => i.after.status === 'correct').length ?? 0;

                  return (
                    <div
                      key={mode}
                      className={cn(
                        'card-hover space-y-3 rounded-2xl border p-4',
                        status === 'error'
                          ? 'border-destructive/30 bg-destructive/5'
                          : 'border-border/80 bg-background',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{SIMULATED_MODE_LABELS[mode]}</span>
                        {!status && <Badge variant="outline">Belum diuji</Badge>}
                        {status === 'pending' && (
                          <Badge variant="secondary">
                            <Clock className="size-3" aria-hidden="true" />
                            Menunggu
                          </Badge>
                        )}
                        {status === 'running' && (
                          <Badge variant="secondary">
                            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                            Menguji…
                          </Badge>
                        )}
                        {status === 'success' && (
                          <Badge variant="success">
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                            Selesai
                          </Badge>
                        )}
                        {status === 'error' && (
                          <Badge variant="destructive">
                            <XCircle className="size-3" aria-hidden="true" />
                            Gagal
                          </Badge>
                        )}
                      </div>

                      {status === 'error' && (
                        <div className="space-y-2">
                          <p className="text-xs text-destructive">{errMsg ?? 'Evaluasi gagal.'}</p>
                          {reviewedQuestions && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isRunningEvaluate}
                              onClick={() => void runSingleModeEvaluate(mode, reviewedQuestions)}
                            >
                              <RefreshCw className="size-3.5" aria-hidden="true" />
                              Coba ulang
                            </Button>
                          )}
                        </div>
                      )}

                      {status === 'success' && result && (
                        <>
                          <div
                            className="flex items-center gap-3"
                            aria-label={`Sebelum ${beforeCorrect} dari ${totalItems} benar, sesudah ${afterCorrect} dari ${totalItems} benar`}
                          >
                            <div className="text-center">
                              <p className="text-xs text-muted-foreground">Sebelum</p>
                              <p className="text-xl font-bold text-muted-foreground">
                                {beforeCorrect}/{totalItems} ({totalItems ? Math.round(100 * beforeCorrect / totalItems) : 0}%)
                              </p>
                            </div>
                            <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                            <div className="text-center">
                              <p className="text-xs text-muted-foreground">Sesudah</p>
                              <p className="text-xl font-bold">
                                {afterCorrect}/{totalItems} ({totalItems ? Math.round(100 * afterCorrect / totalItems) : 0}%)
                              </p>
                            </div>
                            <span className="ml-auto text-xs text-muted-foreground">benar</span>
                          </div>
                          <details className="group">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-xs font-medium text-brand-ink focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                              Lihat jawaban
                              <ChevronDown className="size-3 transition-transform group-open:rotate-180" aria-hidden="true" />
                            </summary>
                            <ul className="mt-2 space-y-2 text-xs">
                              {result.items.map((item) => (
                                <li key={item.question.id} className="rounded-lg bg-muted/60 p-2">
                                  <p className="font-medium">{item.question.question}</p>
                                  <p className="mt-0.5 text-muted-foreground">
                                    Kunci: <strong className="text-foreground">{item.question.expectedAnswer}</strong>
                                  </p>
                                  <div className="mt-1 grid grid-cols-2 gap-2">
                                    {(['before', 'after'] as const).map((side) => (
                                      <span key={side} className="flex items-center gap-1">
                                        <AnswerIcon status={item[side].status} />
                                        <span className="text-muted-foreground">
                                          {side === 'before' ? 'Sebelum' : 'Sesudah'}:
                                        </span>
                                        <span className="truncate">
                                          {item[side].answer ?? '—'} ({statusLabel(item[side].status)})
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                </li>
                              ))}
                            </ul>
                            {result.warnings.length > 0 && (
                              <p className="mt-2 text-xs text-amber-800">{result.warnings.join(' ')}</p>
                            )}
                          </details>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </li>
        </ol>
      </Card>
    </div>
  );
}
