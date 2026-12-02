# WarnaAjar

WarnaAjar membantu guru dan dosen menemukan serta memperbaiki bagian visual pembelajaran yang
sulit dibedakan oleh penyandang buta warna, misalnya diagram batang, peta tematik, atau tabel
berwarna. Warna asli tetap dipertahankan; WarnaAjar menambahkan pola sebagai penanda nonwarna,
lalu hasilnya dapat diunduh sebagai PNG.

Kategori lomba: Quality Education (SDG 4).

## Cara menggunakan

1. **Pilih Gambar.** Unggah PNG/JPEG atau pilih salah satu contoh: diagram batang 3 kategori,
   peta kepadatan 4 tingkat, atau grafik 4 kategori.
2. **Periksa & Konfirmasi.** Lihat simulasi buta warna dan warna yang berpotensi tertukar. Gunakan
   analisis AI (opsional) atau isi nama kategori secara manual, lalu pilih 1–4 kategori yang akan
   diberi pola. Untuk data bertingkat, tentukan urutannya.
3. **Beri Pola.** Atur jenis dan kerapatan pola, periksa legenda dan peringatan, atau kembalikan
   ke rekomendasi awal.
4. **Preview & Download.** Bandingkan hasil pada mode Normal, Protan, Deutan, Tritan, dan hitam-putih,
   lalu unduh PNG. Mode simulasi hanya untuk pratinjau dan tidak mengubah file yang diunduh.

Seluruh alur dapat diselesaikan tanpa AI.

## Teknologi

Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Canvas API, Culori, Zustand,
Zod, Vitest, dan Playwright. Analisis AI memakai model melalui API CosmosIn (kompatibel OpenAI).

## Struktur dan tim

| Modul | Folder | Penanggung jawab |
|---|---|---|
| Analisis warna & simulasi | `src/modules/color-analysis/` | Irsyad |
| Analisis semantik AI | `src/modules/ai-analysis/`, `src/modules/verification/`, `src/app/api/` | Steven |
| Perbaikan gambar & pola | `src/modules/image-repair/` | Rico |
| Antarmuka & integrasi | `src/app/`, `src/components/`, `src/stores/`, `tests/e2e/` | Naifah |

Tipe bersama antarmodul ada di `src/types/`; adapter UI dan helper Canvas di `src/lib/`.

## Menjalankan secara lokal

Butuh Node.js 24.15+ (atau 22.22.2+).

```bash
npm install
cp .env.example .env.local      # PowerShell: Copy-Item .env.example .env.local
npm run dev                     # http://localhost:3000
```

Variabel lingkungan (hanya dibaca di server):

| Nama | Keterangan |
|---|---|
| `COSMOS_API_KEY` | API key CosmosIn. Jangan di-commit. |
| `COSMOS_BASE_URL` | `https://api.cosmosin.io/v1` |
| `COSMOS_MODEL` | `deepseek-v4.1-flash` |

## Pengujian

| Perintah | Fungsi |
|---|---|
| `npm run typecheck` | Pemeriksaan tipe TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit dan integration test (Vitest) |
| `npm run test:e2e` | End-to-end test (Playwright); jalankan `npm run build` terlebih dahulu |

Test browser memakai Google Chrome yang terpasang. E2E berjalan pada port 3100 dengan provider AI
tiruan di port 4319, sehingga tidak memakai API key atau saldo CosmosIn.

## Batasan

- Satu gambar PNG/JPEG per sesi, maksimal 5 MiB dan sisi terpanjang 4096 px. Pola otomatis untuk
  maksimal empat kategori.
- Ditujukan untuk visual berwarna datar. Foto, gradien, heatmap, dan ilustrasi kompleks belum didukung.
- Analisis warna dan perbaikan berjalan di browser. Gambar hanya dikirim ke server (lalu ke CosmosIn)
  saat analisis AI digunakan. Tidak ada login, database, atau penyimpanan permanen.
- Teks yang sewarna dengan area isian, garis tipis, atau legenda yang sangat kecil belum tentu
  terlindungi sempurna oleh pola.
- Simulasi buta warna adalah aproksimasi. WarnaAjar bukan alat diagnosis dan tidak menjamin
  keterbacaan bagi setiap individu.
