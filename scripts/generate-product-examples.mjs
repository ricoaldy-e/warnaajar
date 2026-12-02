// Static educational diagrams only; all selected examples still use the application's real pipeline.
import { chromium } from '@playwright/test';
import { writeFile, copyFile, access } from 'node:fs/promises';

try { await access('scripts/fixtures/grafik-5-kategori-batas.png'); }
catch { await copyFile('public/examples/grafik-5-kategori-batas.png', 'scripts/fixtures/grafik-5-kategori-batas.png'); }
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  for (const type of ['bar', 'map', 'grouped']) {
    const png = await page.evaluate((type) => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
      const g = c.getContext('2d');
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
      const colors = type === 'map' ? ['#D9F0A3', '#78C679', '#31A354', '#006837'] : ['#45934F', '#CD4949', '#4169E1', '#E4C34D'];
      const labels = type === 'map' ? ['Rendah', 'Sedang', 'Tinggi', 'Sangat Tinggi'] : type === 'bar' ? ['Hutan', 'Permukiman', 'Pertanian'] : ['Apel', 'Jeruk', 'Anggur', 'Pisang'];
      const text = (s, x, y, size = 24) => { g.fillStyle = '#1E293B'; g.font = `${size}px Arial`; g.fillText(s, x, y); };
      text(type === 'map' ? 'Kepadatan penduduk per wilayah' : type === 'bar' ? 'Penggunaan lahan Desa Makmur' : 'Hasil panen kebun sekolah', 55, 65, 34);
      text(type === 'map' ? 'Tingkat kepadatan — ilustrasi pembelajaran' : type === 'bar' ? 'Luas dalam hektare (ha)' : 'Jumlah panen dalam kilogram (kg)', 55, 105, 22);
      text(type === 'map' ? 'Legenda tingkat' : 'Legenda kategori', 865, 170, 24);
      labels.forEach((label, i) => { g.fillStyle = colors[i]; g.fillRect(865, 200 + i * 85, 48, 48); text(label, 930, 232 + i * 85, 23); });
      if (type === 'map') {
        ['Utara', 'Timur', 'Tengah', 'Selatan'].forEach((label, i) => {
          const x = 70 + (i % 2) * 335, y = 160 + Math.floor(i / 2) * 240;
          g.fillStyle = colors[i]; g.fillRect(x, y, 320, 225);
          g.strokeStyle = '#1E293B'; g.lineWidth = 3; g.strokeRect(x, y, 320, 225);
          text(label, x + 95, y + 120, 27);
        });
      } else {
        g.strokeStyle = '#1E293B'; g.lineWidth = 2;
        const max = type === 'bar' ? 60 : 40, baseline = 640, top = 180;
        for (let v = 0; v <= max; v += 10) {
          const y = baseline - v / max * (baseline - top);
          g.strokeStyle = '#D1D5DB'; g.beginPath(); g.moveTo(90, y); g.lineTo(805, y); g.stroke(); text(String(v), 48, y + 8, 20);
        }
        g.strokeStyle = '#1E293B'; g.beginPath(); g.moveTo(90, top); g.lineTo(90, baseline); g.lineTo(805, baseline); g.stroke();
        const groups = type === 'bar' ? [[50, 35, 40]] : [[24, 18, 30, 22], [28, 20, 34, 26]];
        groups.forEach((values, month) => values.forEach((v, i) => {
          const x = type === 'bar' ? 140 + i * 215 : 120 + month * 355 + i * 75;
          const w = type === 'bar' ? 100 : 54, h = v / max * (baseline - top);
          g.fillStyle = colors[i]; g.fillRect(x, baseline - h, w, h); text(String(v), x + 9, baseline - h - 12, 21);
          if (type === 'bar') text(labels[i], x - 12, baseline + 40, 22);
        }));
        if (type === 'grouped') { text('Januari', 220, 685); text('Februari', 565, 685); }
      }
      text('Contoh sintetis WarnaAjar untuk latihan adaptasi visual.', 55, 760, 20);
      return c.toDataURL('image/png').split(',')[1];
    }, type);
    const name = { bar: 'diagram-batang-3-kategori', map: 'peta-kepadatan-4-ordinal', grouped: 'grafik-4-kategori-dua-bulan' }[type];
    await writeFile(`public/examples/${name}.png`, Buffer.from(png, 'base64'));
  }
} finally { await browser.close(); }
