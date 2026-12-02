# Integrasi frontend Modul 4

> **Revisi produk aktif - 30 November 2026:** Pilih Gambar -> Periksa & Konfirmasi -> Beri Pola -> Preview & Download. Uji Terbaca tidak tersedia pada UI utama, menu tambahan, atau CTA. Backend verification, scoring, schemas, types, API dan test-nya dipertahankan untuk pengembangan berikutnya. Happy path: satu analyze, nol verify; manual: nol call. Ketentuan UI verification di bagian baseline/historis berikut digantikan keputusan ini; bentuk kontrak teknis tetap. Lihat [laporan implementasi](Post-Integration-Improvement-Report.md).


Pembaruan 30 November 2026: Modul 1 kini sudah digabungkan; blocker dan hasil smoke di bawah
adalah catatan historis. Lihat [integrasi aplikasi penuh](Full-Application-Integration-Report.md).

Tanggal: 29 November 2026. Target tetap `feat/ai-analysis-verification`.

## Git

Tujuh file integrasi Modul 2–3 diperiksa dan diamankan pada checkpoint lokal `7d4db60` sebelum fetch. Fetch origin berhasil; source Nepa terbaru adalah `39d7e5e`. Merge lokal `f6c652b` memasukkan `origin/fitur/ui-integration-nepa` ke branch Steven tanpa conflict. Commit Nepa `e641c1d`, `dc69196`, dan `39d7e5e` kini berada di history target. Tidak ada upstream yang dikonfigurasi sehingga pull fast-forward dilewati. Branch Icul tidak digabungkan; main tidak diubah. Tidak ada push/deploy atau request AI berbayar.

Package/lockfile, PRD/CONTRACTS v1.1, route AI dan konfigurasi CosmosIn tidak berubah saat merge. Nepa menambahkan tipe `ConfirmedMapping`, `AnalysisContext`, `ApiErrorResponse`, `SourceImage` dan state sesi di satu sumber `src/types/index.ts`, sesuai bentuk kontrak; tipe inti tidak diganti. Shared wrapper sebelumnya masih berstatus usulan pada dokumen kontrak; merge ini mempertahankan bentuk implementasi Nepa tanpa mengubah kontrak HTTP.

## Audit dan perbaikan

| Area | Implementasi hasil integrasi | Batas bukti |
|---|---|---|
| Landing, panduan, navigasi, contoh | Desain dan aset Nepa dipertahankan; smoke browser desktop/mobile | Contoh belum dapat menjalankan pipeline karena Modul 1 belum ada |
| Upload, ekstraksi, picker, konflik, simulasi | Modul 1 masih absen pada branch hasil merge. Algoritma pengganti sementara di adapter Nepa dihapus; operasi memunculkan blocker eksplisit | Bukan implementasi Icul; full flow diblokir, tidak memakai hasil simulasi palsu |
| Semantic/prepare/evaluate | Adapter memakai route aktual, field multipart persis, respons langsung, Zod sesuai schema Modul 2 | Test fetch dimock; tidak ada panggilan CosmosIn baru |
| Error AI | Fallback palsu pada 404/405/network dihapus. Error tetap error dan dapat dicoba ulang | Provider/model/max_tokens/strict schema tetap |
| Mapping | Form label/included/order, pemeriksaan satu visual, guard 1–4 included dan unknown sudah ada | Perlu E2E setelah swatch Icul tersedia |
| Repair/editor | Engine Rico aktual, sumber asli setiap render, validasi sebelum render, warning dan applied IDs; jenis ordinal dapat dipilih seragam untuk semua tingkat | Engine regression tests lulus; UI hilir belum diuji end-to-end |
| State | Zustand tanpa persist; invalidasi sumber/mapping/pola/kunci, token per operasi/mode, hasil/status/error per mode | 14 test store Nepa lulus |
| Evaluasi | Satu set soal, review kunci, loop empat mode, retry mode gagal. Antrean berhenti jika sumber, repair atau pertanyaan berubah | Simulasi aktual masih terblokir Modul 1 |
| Loading | Sukses analyze/prepare sebelumnya menginvalidasi guard sebelum finally sehingga loading tidak selesai; kini loading diselesaikan sebelum store menginvalidasi guard | Perlu regresi UI hilir setelah Modul 1 tersedia |
| Report | Status belum diuji/gagal terpisah dari skor; jawaban correct/incorrect/uncertain dan persentase aktual; peringatan heuristik AI | Tidak mengklaim after meningkat atau bukti klinis |
| Export | Helper Rico mengekspor repair normal, terpisah dari evaluasi AI | Browser download alur penuh belum diuji |
| Payload | Salinan AI maksimal 1,5 MiB; jika kompresi/downscale belum cukup, client menolak daripada mengirim PNG besar | Batas body/metadata tetap divalidasi server |

## Validasi

- `npm.cmd run typecheck`: PASS.
- `npm.cmd run lint`: PASS (pemeriksaan akhir tanpa warning).
- `npm.cmd test`: 486 test PASS / 17 file, termasuk regresi Modul 2–3, store Nepa, serta 7 test adapter baru untuk tiga payload aktual, error tanpa fallback dan ID asing.
- `npm.cmd run build`: PASS dengan akses jaringan untuk font Google.
- `npm.cmd run test:e2e`: 1 smoke test PASS di Chrome lokal. Meliputi navigasi, blocker upload, tahap berikutnya terkunci, dan tidak ada horizontal overflow pada lebar 390 px. Screenshot desktop/mobile diperiksa.
- Smoke ini **bukan full MVP E2E PASS**. Browser awal dalam sandbox gagal dijalankan; rerun memakai Chrome terpasang dengan izin lingkungan berhasil. Konfigurasi Playwright memakai channel Chrome.
- Tidak menambahkan dependency. Context7 tidak tersedia; dokumentasi Next.js dan tipe library lokal digunakan.

## Handoff dan blocker

Integrasi Modul 1 adalah blocker utama: hubungkan decode, ekstraksi warna, konflik ΔE, picker dan simulasi dari implementasi Icul ke pemanggil frontend yang sekarang menolak operasi. Hapus guard ketersediaan hanya setelah implementasi aktual diimpor dan diuji; jangan mengaktifkan algoritma sementara. Sertakan swatch latar/teks/garis dan ID stabil untuk melindungi masking Rico.

Setelah itu jalankan E2E upload → analyze → konfirmasi → repair/editor → prepare/review → empat evaluate → download dengan mock CosmosIn, termasuk 2/4/5 kategori, multi-visual, retry satu mode, perubahan sumber/pola/kunci saat request berjalan, PNG decode dan keyboard. Keterbatasan masking/legenda mini tetap mengikuti README Rico. Branch ini siap menerima integrasi Icul berikutnya, belum siap dinyatakan MVP lengkap.
