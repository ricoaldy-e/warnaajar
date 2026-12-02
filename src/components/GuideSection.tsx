'use client';

import {
  Check,
  Eye,
  Layers,
  X,
} from 'lucide-react';
import type { PatternKind } from '@/types';
import { PatternSwatch, StepHeader } from '@/components/ui/visual';
import { PATTERN_KIND_LABELS } from '@/lib/constants';
import { cn } from 'cn';

const PATTERNS: readonly PatternKind[] = ['diagonal', 'dots', 'horizontal', 'crosshatch'];

const SUPPORTED = [
  'Diagram batang & lingkaran',
  'Peta tematik',
  'Tabel berwarna datar',
  '1 visual, maksimal 4 kategori',
];
const NOT_SUPPORTED = [
  'Foto, gradien, atau heatmap',
  'Garis sangat tipis',
  'Banyak grafik dalam 1 gambar',
  'Warna sebagai materi itu sendiri (mis. indikator pH)',
];

// Kartu interaktif: terangkat, sedikit membesar, dan warnanya berbalik saat disentuh kursor.
const CARD =
  'group rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:scale-[1.03] hover:shadow-xl';

export function GuideSection() {
  return (
    <section className="space-y-8">
      <StepHeader
        title="Panduan singkat"
        subtitle="Yang perlu diketahui sebelum memakai WarnaAjar."
      />
      <p className="max-w-3xl text-sm text-muted-foreground">Untuk guru dan dosen yang menyiapkan materi bagi siswa dan mahasiswa. Pilih Gambar → Periksa &amp; Konfirmasi → Beri Pola → Preview &amp; Download. Anda dapat memakai analisis AI atau mengisi kategori secara manual.</p>

      <div className="grid gap-5 md:grid-cols-2">
        <div className={cn(CARD, 'border-border/80 bg-card hover:border-foreground hover:bg-foreground hover:shadow-foreground/25')}>
          <Eye
            className="mb-3 size-6 text-brand-ink transition-colors group-hover:text-primary"
            aria-hidden="true"
          />
          <h2 className="mb-1.5 text-lg font-semibold transition-colors group-hover:text-background">
            Simulasi buta warna
          </h2>
          <p className="text-sm text-muted-foreground transition-colors group-hover:text-background/75">
            Kami menampilkan 4 mode:{' '}
            <strong className="text-foreground transition-colors group-hover:text-background">Protan</strong>,{' '}
            <strong className="text-foreground transition-colors group-hover:text-background">Deutan</strong>,{' '}
            <strong className="text-foreground transition-colors group-hover:text-background">Tritan</strong>, dan{' '}
            <strong className="text-foreground transition-colors group-hover:text-background">Hitam-putih</strong>.
            Ini perkiraan untuk membantu Anda, bukan alat diagnosis.
          </p>
        </div>

        <div className={cn(CARD, 'border-border/80 bg-card hover:border-foreground hover:bg-foreground hover:shadow-foreground/25')}>
          <Layers
            className="mb-3 size-6 text-brand-ink transition-colors group-hover:text-primary"
            aria-hidden="true"
          />
          <h2 className="mb-1.5 text-lg font-semibold transition-colors group-hover:text-background">
            Pola sebagai penanda
          </h2>
          <p className="mb-4 text-sm text-muted-foreground transition-colors group-hover:text-background/75">
            Setiap kategori mendapat pola berbeda. Data bertingkat memakai arsir yang makin rapat.
            Warna asli tetap dipertahankan.
          </p>
          <div className="flex flex-wrap gap-3">
            {PATTERNS.map((k) => (
              <div
                key={k}
                className="flex items-center gap-2 text-xs font-medium transition-colors group-hover:text-background"
              >
                <PatternSwatch
                  kind={k}
                  gapPx={6}
                  className="size-8 rounded-lg bg-secondary text-brand-ink ring-1 ring-border transition-colors group-hover:bg-background/10 group-hover:text-primary group-hover:ring-white/20"
                />
                {PATTERN_KIND_LABELS[k]}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className={cn(CARD, 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-900 hover:bg-emerald-900 hover:shadow-emerald-900/30')}>
          <h2 className="mb-3 font-semibold text-emerald-950 transition-colors group-hover:text-emerald-50">
            Cocok untuk
          </h2>
          <ul className="space-y-2 text-sm text-emerald-950 transition-colors group-hover:text-emerald-50">
            {SUPPORTED.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check
                  className="size-4 shrink-0 text-emerald-700 transition-colors group-hover:text-emerald-300"
                  aria-hidden="true"
                />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className={cn(CARD, 'border-amber-200 bg-amber-50/60 hover:border-amber-900 hover:bg-amber-900 hover:shadow-amber-900/30')}>
          <h2 className="mb-3 font-semibold text-amber-950 transition-colors group-hover:text-amber-50">
            Belum didukung
          </h2>
          <ul className="space-y-2 text-sm text-amber-950 transition-colors group-hover:text-amber-50">
            {NOT_SUPPORTED.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <X
                  className="size-4 shrink-0 text-amber-700 transition-colors group-hover:text-amber-300"
                  aria-hidden="true"
                />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
