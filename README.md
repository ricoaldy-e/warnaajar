# WarnaAjar

Website untuk membantu pembuat materi menemukan dan memperbaiki hambatan penglihatan warna pada
visual pembelajaran (diagram, peta tematik, tabel berwarna) untuk guru dan dosen.
Alur: **Pilih Gambar → Periksa & Konfirmasi → Beri Pola → Preview & Download**.
Output PNG berwarna asli dengan penanda tambahan nonwarna. Kategori lomba: Quality Education (SDG 4).

Uji Terbaca tidak tersedia pada UI utama. Backend verification dan pengujiannya tetap disimpan
untuk pengembangan berikutnya. Alur dengan AI memakai satu analyze dan nol verify; jalur manual
dapat diselesaikan tanpa AI. [Laporan perbaikan produk dan QA](docs/Post-Integration-Improvement-Report.md).

> Keempat modul telah digabungkan pada branch integrasi. Hasil pengujian dan batas dukungan
> dicatat dalam [laporan integrasi aplikasi](docs/Full-Application-Integration-Report.md).
> Live E2E tiga fixture dan keputusan kesiapan hosting: [laporan final QA](docs/Final-Live-E2E-Report.md).

## Modul dan ownership

| Modul | Pemilik | Folder |
|---|---|---|
| 1. Image processing & color analysis | Icul | `src/modules/color-analysis/` |
| 2. AI semantic analysis & verification | Steven | `src/modules/ai-analysis/`, `src/modules/verification/`, `src/app/api/` |
| 3. Image repair & pattern engine | Rico | `src/modules/image-repair/` |
| 4. Frontend, UI/UX & integrasi | Nepa | `src/app/` (selain `api/`), `src/components/`, `src/stores/`, `public/`, `tests/e2e/` |

Bersama: `src/types/` (kontrak, `PRD.md` §8.1) dan `src/lib/`.
Detail: [PRD.md](PRD.md) dan folder [docs/](docs/).

## Setup lokal

Butuh Node.js **24.15+** (atau 22.22.2+).

```bash
npm install
cp .env.example .env.local      # PowerShell: Copy-Item .env.example .env.local
# Test browser memakai Google Chrome terpasang (channel chrome).
npm run dev                     # http://localhost:3000
```

Isi `.env.local`:

- `COSMOS_API_KEY`: API key CosmosIn, hanya di server dan tidak di-commit.
- `COSMOS_BASE_URL`: `https://api.cosmosin.io/v1`.
- `COSMOS_MODEL`: `deepseek-v4.1-flash`.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` / `npm start` | Build dan jalankan produksi |
| `npm run typecheck` | Generate tipe route, lalu `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit/integration Vitest dan test browser Modul 1 di Chrome |
| `npm run test:e2e` | Playwright pada build produksi; jalankan `npm run build` terlebih dahulu |

E2E menjalankan server terisolasi pada port 3100 dan provider mock lokal pada port 4319.
Transport CosmosIn dialihkan oleh preload test di `tests/e2e/provider-transport.mjs`; key test
bukan secret, tidak memakai saldo atau key lokal. API routes, SDK, strict schema, Zod, scoring,
Canvas, simulasi Icul, engine Rico, dan UI Nepa tetap nyata. Jangan menjalankan harness test
sebagai server produksi. `npm run dev` dan `npm start` biasa memakai provider asli.

## Scope dan keterbatasan MVP

- Satu visual PNG/JPEG per sesi, maksimal empat kategori informasi untuk repair otomatis;
  warna teks/latar tetap dapat diekstraksi. Tanpa login, database, atau penyimpanan permanen.
- Targetnya visual berwarna datar. Foto, gradien/heatmap, dan ilustrasi kompleks tidak didukung.
- Analisis warna dan perbaikan berjalan di browser; untuk analisis AI, gambar dikirim lewat server
  ke CosmosIn.
- Input di atas 5 MiB atau sisi terpanjang 4096 px ditolak tanpa downscale export diam-diam.
- Threshold konflik awal UI adalah 10 dan masih memerlukan kalibrasi tim. Icul menghitung
  konflik pada Protan/Deutan/Tritan; grayscale tersedia untuk preview dan evaluasi.
- Satu PNG normal dengan pola dapat diunduh tanpa evaluasi AI. Masking warna datar tidak
  menjamin teks sewarna fill, garis tipis, atau legenda mini terlindungi sempurna.
- Bukan alat diagnosis buta warna dan tidak menjamin aksesibilitas bagi semua orang.
- Simulasi CVD adalah aproksimasi, bukan pengalaman pasti setiap siswa/mahasiswa. Pola tidak
  menjamin keterbacaan semua individu. Verification backend merupakan heuristik AI dan berada
  di luar alur utama MVP saat ini.

## Cara menggunakan

1. **Pilih Gambar:** unggah PNG/JPEG atau pilih contoh batang 3 kategori, peta 4 tingkat, atau
   grafik 4 kategori pada Januari/Februari. Beberapa kelompok batang tetap satu visual.
2. **Periksa & Konfirmasi:** lihat simulasi dan konflik, gunakan analisis AI opsional atau isi manual.
   Periksa nama dan aktifkan Beri Pola pada 1–4 kategori informasi. Warna lain tetap dapat dipilih;
   picker tersedia untuk kategori terlewat. Nama excluded tidak wajib. Pilih kategori tanpa tingkatan
   atau bertingkat; isi urutan ordinal. Beberapa grafik independen harus diunggah terpisah.
3. **Beri Pola:** atur jenis/kerapatan, periksa legenda dan warning, gunakan reset bila diperlukan.
   Perubahan kategori harus dikonfirmasi ulang sebelum hasil berikutnya tersedia.
4. **Preview & Download:** bandingkan lima mode preview, lihat kategori yang benar-benar berpola,
   kembali edit jika diperlukan, lalu unduh PNG normal terbaru. Simulasi tidak mengubah PNG export.

Contoh dibuat ulang secara deterministik dengan `node scripts/generate-product-examples.mjs`.
Grafik lima kategori disimpan sebagai fixture negatif di `scripts/fixtures/`.
