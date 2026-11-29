import type { CvdMode, DataType, PatternKind, SimulatedMode, VisualType } from '@/types';

export const CVD_MODE_OPTIONS: readonly {
  value: CvdMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'normal',
    label: 'Normal',
    description: 'Tampilan warna asli tanpa simulasi.',
  },
  {
    value: 'protan',
    label: 'Protan',
    description: 'Simulasi kesulitan membedakan spektrum merah–hijau (protanopia).',
  },
  {
    value: 'deutan',
    label: 'Deutan',
    description: 'Simulasi kesulitan membedakan spektrum hijau–merah (deuteranopia).',
  },
  {
    value: 'tritan',
    label: 'Tritan',
    description: 'Simulasi kesulitan membedakan spektrum biru–kuning (tritanopia).',
  },
  {
    value: 'grayscale',
    label: 'Hitam-putih',
    description: 'Uji keterbacaan tanpa informasi warna sama sekali.',
  },
];

export const SIMULATED_MODE_LABELS: Record<SimulatedMode, string> = {
  protan: 'Protan',
  deutan: 'Deutan',
  tritan: 'Tritan',
  grayscale: 'Hitam-putih',
};

export const PATTERN_KIND_LABELS: Record<PatternKind, string> = {
  diagonal: 'Arsir Diagonal',
  dots: 'Titik-titik',
  horizontal: 'Garis Horizontal',
  crosshatch: 'Silang (Crosshatch)',
};

export const VISUAL_TYPE_LABELS: Record<VisualType, string> = {
  bar: 'Diagram Batang',
  pie: 'Diagram Lingkaran',
  line: 'Diagram Garis',
  map: 'Peta Tematik',
  table: 'Tabel Berwarna',
  unknown: 'Belum Teridentifikasi',
};

export const DATA_TYPE_LABELS: Record<DataType, string> = {
  categorical: 'Kategorikal (pembeda kelompok)',
  ordinal: 'Ordinal (bertingkat / berurutan)',
  unknown: 'Belum diketahui',
};

export interface ExamplePreset {
  id: string;
  title: string;
  description: string;
  filename: string;
  url: string;
  badge: string;
}

export const EXAMPLE_PRESETS: readonly ExamplePreset[] = [
  {
    id: 'bar-3',
    title: 'Diagram Batang 3 Kategori',
    description:
      'Hutan, Permukiman, dan Pertanian dengan kombinasi hijau–merah yang berisiko sulit dibedakan.',
    filename: 'diagram-batang-3-kategori.png',
    url: '/examples/diagram-batang-3-kategori.png',
    badge: '3 Kategori · Kategorikal',
  },
  {
    id: 'map-4-ordinal',
    title: 'Peta Tematik 4 Tingkat',
    description:
      'Empat tingkat kepadatan berurutan (Rendah hingga Sangat Tinggi) untuk arsir bertingkat.',
    filename: 'peta-kepadatan-4-ordinal.png',
    url: '/examples/peta-kepadatan-4-ordinal.png',
    badge: '4 Tingkat · Ordinal',
  },
  {
    id: 'bar-5-limit',
    title: 'Grafik 5 Kategori (Uji Batas MVP)',
    description:
      'Contoh di luar batas 4 kategori untuk melihat bagaimana sistem mendeteksi & menjelaskan batasan.',
    filename: 'grafik-5-kategori-batas.png',
    url: '/examples/grafik-5-kategori-batas.png',
    badge: '5 Kategori · Batas MVP',
  },
];
