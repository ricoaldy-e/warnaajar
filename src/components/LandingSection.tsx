'use client';

import {
  ArrowRight,
  Download,
  Layers,
  ScanEye,
} from 'lucide-react';
import type { PatternKind } from '@/types';
import { Button } from '@/components/ui/button';
import { PatternSwatch } from '@/components/ui/visual';

interface LandingSectionProps {
  onStartWorkspace: () => void;
}

// Warna dengan kecerahan mirip: pada hitam-putih nyaris tidak bisa dibedakan.
const DEMO_BARS: readonly { color: string; height: string; kind: PatternKind }[] = [
  { color: 'oklch(0.63 0.16 25)', height: '72%', kind: 'diagonal' },
  { color: 'oklch(0.63 0.14 145)', height: '48%', kind: 'dots' },
  { color: 'oklch(0.63 0.12 85)', height: '88%', kind: 'horizontal' },
];

function DemoChart({ patterned }: { patterned: boolean }) {
  return (
    <div className="flex h-36 items-end justify-center gap-3 rounded-xl bg-white px-4 pt-4 pb-0 ring-1 ring-border grayscale">
      {DEMO_BARS.map((bar, i) => (
        <span
          key={i}
          className="relative w-10 overflow-hidden rounded-t-md"
          style={{ height: bar.height, backgroundColor: bar.color }}
        >
          {patterned && (
            <PatternSwatch
              kind={bar.kind}
              gapPx={7}
              className="absolute inset-0 text-black/55"
            />
          )}
        </span>
      ))}
    </div>
  );
}

const STEPS = [
  { icon: ScanEye, title: 'Periksa', text: 'Lihat simulasi 4 mode penglihatan warna.' },
  { icon: Layers, title: 'Perbaiki', text: 'Tambah pola tanpa mengubah warna asli.' },
  { icon: Download, title: 'Unduh', text: 'Periksa preview, lalu unduh PNG berwarna asli dengan pola.' },
] as const;

export function LandingSection({
  onStartWorkspace,
}: LandingSectionProps) {
  return (
    <section className="flex flex-col gap-16 lg:h-full lg:gap-5">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-[2rem] border border-border/80 bg-card px-6 py-10 sm:px-10 sm:py-14 lg:flex lg:min-h-0 lg:flex-1 lg:items-center lg:py-6">
        <div aria-hidden="true" className="bg-grid-soft absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="relative grid w-full items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-6">
            <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight text-balance sm:text-5xl">
              Visual belajar yang tetap terbaca{' '}
              <span className="text-brand-gold">tanpa bergantung warna.</span>
            </h1>
            <p className="max-w-lg text-lg text-muted-foreground">
              Bantu guru dan dosen menambahkan pola pembeda pada grafik, peta, dan tabel
              untuk mendukung siswa dan mahasiswa dengan buta warna.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" onClick={onStartWorkspace}>
                Coba Sekarang
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <figure className="space-y-3">
            <div className="grid grid-cols-2 gap-3 rounded-3xl bg-muted/60 p-3 ring-1 ring-border">
              <div className="space-y-2">
                <DemoChart patterned={false} />
                <p className="text-center text-xs font-semibold text-muted-foreground">
                  Sebelum — sulit dibedakan
                </p>
              </div>
              <div className="space-y-2">
                <DemoChart patterned />
                <p className="text-center text-xs font-semibold text-brand-ink">
                  Sesudah — ada pola pembeda
                </p>
              </div>
            </div>
            <figcaption className="text-center text-xs text-muted-foreground">
              Ilustrasi tampilan hitam-putih
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Langkah */}
      <ol className="grid shrink-0 gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.title} className="flex items-start gap-4 rounded-2xl p-2">
              <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-brand-ink">
                <Icon className="size-5" aria-hidden="true" />
                <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {i + 1}
                </span>
              </span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

    </section>
  );
}
