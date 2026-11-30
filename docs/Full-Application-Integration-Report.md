# Integrasi aplikasi WarnaAjar — empat modul

Pembaruan berikutnya: live E2E tiga fixture dan audit pra-deployment telah dijalankan.
Lihat [laporan final live](Final-Live-E2E-Report.md); status belum live di bawah bersifat historis.

Tanggal: 30 November 2026 (Asia/Jakarta). Branch: `feat/ai-analysis-verification`.
Scope: integrasi P0 sesuai PRD/CONTRACTS v1.1, tanpa request CosmosIn berbayar, push, atau deploy.

## Git dan merge

- Kondisi awal: HEAD `f6c652b`, dengan perubahan integrasi Nepa yang belum di-commit.
- Audit mencakup status, branch/remotes, diff working tree dan index, history, dependency, shared types,
  kontrak serta file source. Tidak ada upstream yang dikonfigurasi; pull fast-forward tidak dilakukan.
- Perubahan lama diamankan pada checkpoint lokal `0737ed5` setelah pemeriksaan file dan pola secret.
  Automatic approval review awal menolak commit karena tidak menerima izin lampiran; pengguna kemudian
  secara eksplisit mengizinkan checkpoint/merge lokal. Setelah itu commit dan merge berhasil.
- `git fetch origin` memperbarui source dari `981abaf` ke `ef7dca74a081458f950ee3d0618cfb671bfe67e3`.
- Merge lokal **`5c6db00`** memasukkan `origin/feat/color-analysis-decode` ke branch Steven.
  Commit Icul yang masuk: `981abaf`, `846b7d0`, `a877d7b`, `16f2bfd`, `5350d75`, `ef7dca7`.
- **Tidak ada merge conflict.** CONTRACTS pada kedua branch identik. Package/lockfile, shared types,
  PRD/CONTRACTS v1.1, route HTTP dan konfigurasi provider target dipertahankan.
- Merge Rico `7a3209f` dan Nepa `f6c652b` tetap menjadi ancestor. Tidak memakai reset, clean,
  rebase, force operation, merge ke main, push atau deployment.

## Implementasi dan kompatibilitas

| Modul | Implementasi aktual dan hasil integrasi |
|---|---|
| Icul | Decode PNG/JPEG dengan pemeriksaan MIME, signature/header, batas file/dimensi sebelum decode, Canvas RGBA. Median Cut pada histogram 5 bit, default 12 swatch, ID deterministik. Machado RGB linear untuk protan/deutan/tritan, luminans linear untuk grayscale. CIEDE2000 dengan Lab D65, pasangan unik dan threshold eksplisit. Picker koordinat sumber, alpha dan dimensi diuji. |
| Steven | Analyze, prepare dan evaluate tetap melalui route asli, SDK OpenAI, CosmosIn/deepseek-v4.1-flash, strict JSON Schema, instruksi/schema pada pesan user multimodal, max_tokens 2048, maxRetries 0, Zod dan scoring deterministik. Prompt penjawab bebas expectedAnswer/mapping. |
| Rico | Engine/rekomendasi/validasi/export asli. Satu repair normal dari sumber immutable, maksimal empat included, excluded tidak dihitung, categorical unik, ordinal satu keluarga dengan spacing menurun. Legenda memakai pola kategori yang sama. Warnings tetap ditampilkan. |
| Nepa | Desain dan wizard dipertahankan. Upload/picker/preview terhubung ke Icul; semantic/review kategori, editor, review kunci, empat evaluate, retry per mode, report dan download berjalan melalui implementasi anggota. Zustand tetap tanpa persist. |

Adapter warna kini hanya re-export API publik `@/modules/color-analysis`; blocker Modul 1 dihapus.
Tidak menghidupkan kembali algoritma sementara dan tidak mengubah algoritma produksi Icul/Rico.
ID warna dari ekstraksi digunakan sampai mapping, repair dan metadata API. Warna latar/teks tetap
tersedia sebagai swatch excluded, bukan dihitung sebagai kategori informasi.

Threshold awal UI **10** dipertahankan dari konfigurasi frontend sebelumnya dan dikirim eksplisit;
ini parameter integrasi yang masih memerlukan kalibrasi/kesepakatan tim. Konflik Icul hanya dihitung
pada protan/deutan/tritan. Grayscale tersedia untuk preview dan evaluasi, tanpa konflik ΔE grayscale.
Simulasi sumber/repair dibuat sesuai kebutuhan preview dan secara otomatis untuk keempat evaluate;
aplikasi tidak menyimpan delapan buffer penuh sekaligus.

## Bug yang ditemukan dan diperbaiki

1. **Evaluasi tidak pernah selesai:** status `running` menaikkan revisi sesi sehingga guard request
   sendiri langsung kedaluwarsa. Pembaruan status/hasil/error per mode kini tidak mengganti revisi
   input; token masih menolak respons lama pada mode yang sama. Regression test mereproduksi kegagalan
   sebelum perbaikan dan memeriksa penyelesaian dua mode independen.
2. **Upload dapat saling menimpa:** token upload terbaru kini menang, hasil decode/contoh lama diabaikan,
   dan sesi turunan direset sejak penggantian dimulai. Token juga dibatalkan ketika komponen dilepas.
3. **Kembali ke editor menghapus evaluasi:** efek render kini memakai repair valid yang sudah ada.
   Perubahan mode preview/navigasi tidak menghapus hasil; perubahan pola tetap menghapus repair/uji
   lalu merender ulang dari sumber asli. Konfigurasi pola invalid menampilkan petunjuk perbaikan,
   bukan indikator render yang tidak akan selesai.
4. **Overflow mobile:** navigasi membungkus tombol Mulai Ulang pada lebar 390 px.
5. **Label ordinal bertumpuk:** pilihan keluarga ordinal kini memakai susunan tombol kategori yang sama,
   dengan label singkat; aksi tetap mengganti keluarga untuk semua tingkat. Screenshot dan batas
   konten tombol diperiksa.
6. Pesan tanpa konflik tidak lagi menjamin semua warna cukup berbeda; menyebut ambang, mode yang
   dihitung, dan batas indikator. README scaffold/Gemini disinkronkan ke implementasi CosmosIn.

## Pengujian otomatis

| Pemeriksaan | Hasil |
|---|---|
| Baseline sebelum merge | Typecheck/lint PASS; 486 test / 17 file PASS |
| `npm.cmd run typecheck` | PASS |
| `npm.cmd run lint` | PASS |
| `npm.cmd test` | **623 test / 27 file PASS**, termasuk seluruh 486 existing, 136 test Icul dan satu regression store baru |
| `npm.cmd run build` | PASS; route statis serta `/api/analyze` dan `/api/verify` berhasil dibangun |
| `npm.cmd run test:e2e` | **11 test PASS / 50,8 detik** pada build produksi, Google Chrome, satu worker |
| `git diff --check`, unresolved index | Bersih; tidak ada unresolved conflict |

Empat suite browser Icul awalnya gagal karena Chromium unduhan belum terpasang. Hanya opsi launch
test disesuaikan ke `channel: 'chrome'`, sama dengan E2E dan Chrome yang tersedia; tidak ada test
dihapus/dilewati. Test smoke lama yang mengharapkan blocker diubah untuk mengharapkan upload aktual.
Kesalahan selector E2E (route announcer Next ikut berperan alert, nama tombol retry/reset, jumlah
badge vs ringkasan) diperbaiki tanpa mengurangi skenario.

Build memerlukan akses jaringan untuk font Google yang sudah digunakan proyek. Dev E2E awal memakai
fallback font dalam sandbox; validasi final menggunakan build produksi dengan font berhasil diambil.
Proses Chrome/server test final dijalankan dengan izin lingkungan agar lifecycle proses selesai.

### Batas mock

`tests/e2e/server.mjs` menjalankan Next produksi pada port 3100 dan provider fixture lokal pada 4319.
Preload `provider-transport.mjs` mengalihkan fetch hostname CosmosIn ke provider lokal dan membuang
header authorization; key test berupa nilai nonsecret. Tidak ada hook mock pada source produksi,
perubahan base URL/model produksi, interception route API browser, atau mock ekstraksi/simulasi/repair.

Alur sukses memeriksa **6 HTTP request dan 10 panggilan provider mock**, model/max_tokens/strict,
satu set pertanyaan identik dan tidak bocornya kunci pada delapan pesan penjawab. Delapan hash gambar
penjawab berbeda: sumber/repair dan keempat mode aktual. Skor di report berasal dari jawaban fixture
yang diproses scoring server; ini tidak mengukur kualitas AI atau aksesibilitas manusia.

### Skenario E2E dan bukti

| Skenario | Bukti PASS |
|---|---|
| Dua kategori, pipeline penuh | Upload → ekstraksi → analyze → koreksi label → konfirmasi → pola → edit → empat preview → prepare/review → empat evaluate → report → PNG |
| Empat kategori | Semua kategori dan legenda berpola; perubahan di luar area target nol; teks/alpha tetap; duplicate pattern membatalkan repair; reset identik dengan rekomendasi awal |
| Lima kategori | Seluruh lima included tetap ditampilkan, repair/tahap berikutnya diblok, tidak ada partial repair |
| Multi visual | Konfirmasi guru memblokir repair; pemeriksaan juga dilakukan dengan dua kategori yang memenuhi batas jumlah |
| Ordinal | Ground truth Rendah → Sedang → Tinggi → Sangat tinggi, spacing menurun, guru mengganti keluarga untuk semua tingkat; download tanpa evaluasi |
| Input invalid | MIME salah, PNG rusak, >5 MiB dan sisi 4097 px ditolak; tidak ada request AI |
| Picker | Warna cyan kecil di bawah batas ekstraksi diambil pada canvas terskala mobile; konflik dihitung ulang dan semantic lama hilang |
| Provider error/retry | Satu mode gagal, tiga sukses tetap ada, download tersedia; retry menambah hanya dua call penjawab untuk mode gagal |
| Ganti sumber saat request | Analyze ditahan di provider; gambar diganti; respons lama tidak mengisi mapping sesi baru |
| Ganti pola saat request | Dua call penjawab ditahan; pola diganti; antrean berhenti, hasil lama diabaikan, soal/kunci tetap tersedia |
| Ubah preview/kunci | Kembali ke editor dan mengganti preview mempertahankan evaluasi; perubahan kunci mereset empat hasil |
| Desktop/mobile dan keyboard | 1280×720 dan viewport 390×844, alur mobile hingga download; slider perbandingan bisa memakai ArrowRight; tanpa horizontal overflow pada permukaan yang diperiksa |
| Landing/panduan/contoh | Navigasi dan upload contoh asli berhasil; smoke tidak mengirim request AI |

PNG unduhan diperiksa signature, decode browser, ukuran 800×500 dan kesamaan setiap piksel dengan
repair normal terbaru, walaupun preview terakhir grayscale. Bukan screenshot UI atau gambar simulasi.
Ground truth fixture digambar dalam test: bar 72×200, legenda 48×48, warna kategori diketahui,
latar putih, teks/sumbu #222222 dan titik cyan kecil. Tidak ada fixture hasil palsu di jalur produksi.

## Browser visual QA

Screenshot desktop/mobile diperiksa secara visual untuk landing, analisis warna, konfirmasi,
editor categorical/ordinal, before/after, pertanyaan/kunci, report dan hasil PNG. Loading analyze
serta kegagalan satu mode juga direkam. Setelah perbaikan, label ordinal tidak bertumpuk dan
navigasi mobile tidak terpotong. Pola pada legenda konsisten dengan area kategori, warna sumber
tetap terlihat, latar/sumbu/teks di luar mask utuh. Batas teks anti-aliasing tetap mengikuti engine.

Happy path memeriksa pageerror, console error, request failed dan respons HTTP >=400: kosong.
HTTP error pada skenario provider failure sengaja dihasilkan dan ditampilkan sebagai gagal, bukan 0%.
Detector mekanis Impeccable pada tiga komponen UI berubah tidak menemukan temuan.
Artefak pilihan ada di [qa/full-application/](qa/full-application/), termasuk PNG yang benar-benar diunduh.

## File dan batas perubahan

- Source Icul masuk melalui merge: README, index, compat, decode, extract, simulate, conflicts,
  picker, sepuluh file test dan satu fixture. Algoritmanya dipertahankan.
- Integrasi: `src/lib/adapters/colorAnalysisAdapter.ts`, `StepPeriksa.tsx`, `StepPerbaiki.tsx`,
  `WarnaAjarApp.tsx`, `useSessionStore.ts` beserta regression test.
- QA: `playwright.config.ts`, smoke existing, `tests/e2e/application.spec.ts`, `helpers.ts`,
  `provider-transport.mjs`, `server.mjs`, empat opsi launch browser test Icul, screenshot/PNG QA.
- Dokumentasi: laporan ini, README root dan tiga README modul, serta penunjuk status terkini
  pada laporan/handoff Modul 2–4. PRD/CONTRACTS v1.1 tidak direvisi.
- Tidak ada dependency baru, tipe bersama baru, endpoint baru, secret client, atau fitur P1.

## Keterbatasan dan langkah berikutnya

- **Tidak ada blocker integrasi yang tersisa pada skenario otomatis yang diuji.** Live full application
  E2E CosmosIn belum dijalankan; hasil live Modul 2 sebelumnya tetap bukti historis terpisah.
- Threshold 10, maksimum 12 swatch, alpha minimum 128, ukuran sumber dan parameter masking tetap
  parameter awal yang memerlukan persetujuan/kalibrasi tim. Tidak ada klaim klinis dari ΔE.
- Ekstraksi dapat menggabungkan warna berdekatan, melewatkan warna <0,2% atau melampaui 12 swatch;
  guru perlu picker/review. Warna teks/latar yang tidak terdeteksi bisa mengurangi perlindungan mask.
- Garis tipis, legenda mini, teks sewarna fill/anti-aliasing berkontras rendah, JPEG dan transparansi
  memiliki keterbatasan di README Icul/Rico. E2E baru menggunakan fixture sintetis PNG warna datar;
  bukan pembuktian dukungan seluruh chart dunia nyata. JPEG/alpha diuji terpisah oleh suite modul.
- Preview dihitung sesuai kebutuhan, bukan delapan buffer penuh di memori. Grayscale belum ikut
  deteksi konflik. Pola tidak mengubah ΔE warna sumber.
- Validasi browser memakai Chrome desktop dan viewport mobile emulasi; belum perangkat mobile fisik,
  browser lain, audit WCAG menyeluruh atau uji relawan CVD. Scoring exact match bisa menilai sinonim salah.
- Siap untuk task **live full application E2E terpisah dengan izin biaya**. Sebelum deployment,
  jalankan itu, review contoh materi representatif dan parameter terbuka, lalu minta izin deployment.
  Tidak ada klaim live E2E PASS atau deployment siap tanpa tahap tersebut.

Audit akhir memastikan branch Icul/Rico/Nepa berada dalam history target, index tidak memiliki conflict,
PRD/shared types/dependency/provider tidak berubah. Scan pola secret menemukan satu literal key
fixture `e2e-not-a-secret` pada harness; nilai tersebut ditinjau sebagai nonsecret dan sengaja
menggantikan key lokal selama test. Tidak ada secret aktual ditambahkan. Hasil integrasi diamankan
dalam checkpoint lokal setelah validasi.
