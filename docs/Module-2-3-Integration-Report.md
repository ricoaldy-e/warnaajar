# Laporan integrasi Modul 2–3

Pembaruan 30 November 2026: Icul juga sudah digabungkan; lihat
[laporan aplikasi penuh](Full-Application-Integration-Report.md) untuk status terkini.

Pembaruan berikutnya: frontend Nepa telah digabungkan. Status terbaru dan blocker Modul 1
ada di [laporan Modul 4](Module-4-Integration-Report.md). Isi di bawah mencatat tahap merge Modul 2–3.

Tanggal: 29 November 2026. Branch aktif `feat/ai-analysis-verification`; merge lokal `7a3209f` menggabungkan `origin/feat/modul-3` pada `1a05610`. Tidak ada conflict. Empat commit baru Rico adalah `6a93f51`, `1e0e7a3`, `bce382c`, dan `1a05610`; empat commit sebelumnya sudah berada di history melalui `5bb8ec7`. Versi PRD/CONTRACTS v1.1 pada branch aktif tetap dipertahankan, termasuk `CONTRACTS.md`. Tidak ada dependency atau shared type yang diubah.

## Perilaku dan batas bukti

- Guard Rico menolak 0 atau lebih dari 4 kategori included untuk categorical maupun ordinal tanpa repair parsial; excluded tidak dihitung. Konfigurasi tidak lengkap, jenis categorical duplikat, dan urutan kerapatan ordinal tidak valid membatalkan repair.
- Rekomendasi menggunakan `suggestedPattern` untuk categorical jika tersedia; `PatternConfig[]` yang diserahkan guru menentukan render. Validasi ordinal diperbaiki agar guru dapat memilih jenis pola seragam lain, sementara kerapatan tetap meningkat menurut urutan. Default rekomendasi tetap diagonal.
- Test lintas modul memvalidasi `ColorAnalysisResult` → `SemanticAnalysis` → mapping → rekomendasi dan repair aktual untuk dua/empat kategori, penolakan lima, excluded, konfigurasi guru, ordinal, regenerasi dari sumber dan area/legenda. Test renderer yang ada memeriksa fase pola identik, teks/latar, sumber dan alpha. Test export menggunakan mock Canvas; uji browser historis di README Rico dilakukan sebelum guard v1.1, bukan pengujian baru.
- Test API dengan CosmosIn mock menjalankan analyze, prepare, repair aktual atas fixture sintetis dan evaluate empat mode. PNG test dikodekan dari piksel sumber dan hasil repair dengan encoder fixture Node; gambar itu **tidak disimulasikan**. Test membuktikan penerimaan payload dan scoring/blind evaluation, bukan simulasi atau kualitas visual. Test modul sebelumnya memeriksa strict schema, max_tokens 2048, ID, limit payload, cancellation dan error. Tidak ada request AI berbayar baru.
- Typecheck, lint, 465 test Vitest dan build lulus. Build dalam sandbox gagal mengunduh font Google; build dengan akses jaringan lulus. Playwright melaporkan `No tests found`, sehingga E2E aplikasi belum lulus. Tidak ada klaim bahwa browser Canvas export baru atau keempat simulasi aktual telah diuji end-to-end dalam merge ini.

## Panduan Nepa dan Icul

Gunakan API [README Modul 3](../src/modules/image-repair/README.md) dari event handler/effect browser, bukan server atau render SSR. Setelah pengguna memeriksa satu visual dan mengonfirmasi mapping 1–4 kategori, panggil `recommendPatterns(categories, swatches, dataType)`, izinkan guru mengubah konfigurasi, dan periksa `validatePatternConfigs`. Panggil `repairImage(source, swatches, categories, dataType, configs)` dari sumber asli setiap perubahan; tampilkan semua warnings dan bandingkan `appliedColorIds` dengan included. Jangan anggap applied berarti terbaca. Export `result.image` normal melalui `exportImageDataToPng`, tanpa bergantung pada hasil evaluation.

Icul perlu memasok swatch dengan ID stabil, termasuk latar, teks dan garis yang relevan agar masking dapat melindunginya, serta simulasi before/after aktual. Nepa menghubungkan gambar yang telah disimulasikan pada mode sama ke `/api/verify` per mode, mengelola review kunci, invalidasi dan hasil/status empat mode. UI harus memblokir multi-visual dan lebih dari empat kategori informasi tanpa meminta pengecualian kategori relevan. Mapping AI hanyalah saran sampai dikonfirmasi. Ukuran AI, keterbatasan masking dan preview/warnings harus tetap ditangani sesuai handoff kedua modul.

Branch remote Icul dan Nepa tersedia setelah fetch tetapi tidak digabungkan pada tugas ini. UI aplikasi saat ini masih scaffold; integrasi produksi, E2E browser lengkap, hasil simulasi nyata, dan penilaian visual dengan fixture representatif masih terbuka. Masking teks berkontras rendah, garis tipis, legenda mini, gradien, dan warna identik memiliki keterbatasan yang dijelaskan README Rico. Parameter toleransi/spacing tetap perlu kesepakatan tim. Tidak ada push atau deploy.
