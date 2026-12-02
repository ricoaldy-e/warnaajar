'use client';

import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Download, Loader2, RotateCcw } from 'lucide-react';
import { BeforeAfterComparison } from '@/components/BeforeAfterComparison';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { MessageList, StepHeader } from '@/components/ui/visual';
import { PATTERN_KIND_LABELS } from '@/lib/constants';
import { exportImageDataToPng } from '@/modules/image-repair';
import { useSessionStore } from '@/stores/useSessionStore';

export function StepUjiHasil({ onEdit, onReset }: { onEdit: () => void; onReset: () => void }) {
  const source = useSessionStore((s) => s.sourceImage);
  const mapping = useSessionStore((s) => s.confirmedMapping);
  const repair = useSessionStore((s) => s.repairResult);
  const patterns = useSessionStore((s) => s.patterns);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  if (!source || !mapping || !repair) return <Alert variant="warning">Selesaikan tahap Beri Pola untuk melihat hasil terbaru.</Alert>;
  const categories = mapping.categories.filter((c) => c.included);
  const applied = new Set(repair.appliedColorIds);
  const appliedCount = categories.filter((c) => applied.has(c.colorId)).length;

  const download = async () => {
    setIsExporting(true); setError(null); setFilename(null);
    try {
      const output = await exportImageDataToPng(repair.image, source.name);
      const url = URL.createObjectURL(output.blob);
      try {
        const a = document.createElement('a'); a.href = url; a.download = output.filename;
        document.body.appendChild(a); a.click(); a.remove(); setFilename(output.filename);
      } finally { URL.revokeObjectURL(url); }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Gagal mengekspor PNG. Silakan coba lagi.');
    } finally { setIsExporting(false); }
  };

  return (
    <div className="space-y-6">
      <StepHeader icon={Download} title="Preview & Download" subtitle="Periksa area dan legenda sebelum menggunakan hasil sebagai materi pembelajaran." />
      <Card className="p-4 sm:p-6"><BeforeAfterComparison sourceImage={source.image} repairedImage={repair.image} /></Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Pola diterapkan pada {appliedCount} dari {categories.length} kategori.</h2>
        <ul className="space-y-2">
          {categories.map((c) => {
            const pattern = patterns.find((p) => p.colorId === c.colorId);
            return <li key={c.colorId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
              <span className="font-medium">{c.label}</span>
              <span>{applied.has(c.colorId) && pattern ? `${PATTERN_KIND_LABELS[pattern.kind]} · jarak ${pattern.spacingPx}px` : 'Belum diterapkan'}</span>
            </li>;
          })}
        </ul>
        {repair.warnings.length > 0 && <Alert variant="warning"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><MessageList items={repair.warnings} /></Alert>}
        <p className="text-sm text-muted-foreground">Pola menambah petunjuk selain warna. Hasil ini tidak menjamin keterbacaan untuk setiap individu.</p>
        <p className="text-sm text-muted-foreground">PNG menggunakan warna asli dengan pola, berukuran {repair.image.width}×{repair.image.height} px. Pilihan simulasi hanya mengubah preview.</p>
        {error && <Alert variant="destructive" role="alert">{error}</Alert>}
        {filename && <p className="break-all text-sm text-emerald-800" role="status">PNG disiapkan: {filename}</p>}
        <div className="flex flex-wrap gap-3">
          <Button size="lg" disabled={isExporting} onClick={() => void download()}>{isExporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}{isExporting ? 'Menyiapkan…' : 'Unduh PNG'}</Button>
          <Button variant="outline" onClick={onEdit}><ArrowLeft className="size-4" aria-hidden="true" />Kembali Edit Pola</Button>
          <Button variant="ghost" onClick={onReset}><RotateCcw className="size-4" aria-hidden="true" />Mulai Ulang</Button>
        </div>
      </Card>
    </div>
  );
}
