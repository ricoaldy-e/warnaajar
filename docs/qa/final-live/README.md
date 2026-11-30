# Bukti final live QA

30 November 2026. CosmosIn asli, `deepseek-v4.1-flash`, aplikasi production build baseline cf413e1.
Tiga alur sukses masing-masing 6 HTTP / 10 model calls; total task 33 percobaan dari budget 40.
32 respons provider melaporkan 53.296 token; satu koneksi gagal tidak memiliki usage.
Lihat [laporan lengkap](../../Final-Live-E2E-Report.md) dan [summary.json](summary.json).

| Fixture | Sumber | Respons/timing aktual | Report desktop / mobile | PNG normal unduhan |
|---|---|---|---|---|
| Dua kategori | [source](two/source.png) | [flow](two/flow.json) | [desktop](two/07-report-desktop.png) / [mobile](two/08-report-mobile.png) | [PNG](two/repaired-normal.png) |
| Empat kategori | [source](four/source.png) | [flow](four/flow.json) | [desktop](four/07-report-desktop.png) / [mobile](four/08-report-mobile.png) | [PNG](four/repaired-normal.png) |
| Ordinal | [source](ordinal/source.png) | [flow](ordinal/flow.json) | [desktop](ordinal/07-report-desktop.png) / [mobile](ordinal/08-report-mobile.png) | [PNG](ordinal/repaired-normal.png) |

Setiap folder menyimpan screenshot ekstraksi, loading analyze, semantic, editor normal, empat preview
before/after, pertanyaan dan report. PNG diunduh browser dan dibandingkan setiap pikselnya dengan
repair normal; bukan screenshot UI. Hasil seluruh mode adalah 3/3 sebelum dan 3/3 sesudah.

- [Ledger model](model-usage.jsonl): starts/finish/failure, model, strict, latency, usage, tanpa key/prompt.
- `model-response-14.json` sampai `model-response-33.json`: output model fixture asli yang disanitasi,
  mulai saat capture diagnostik diaktifkan. Respons call 13 yang invalid tidak tersimpan mentah.
- [Attempt 02](attempt-02-two-ui/flow.json): analyze berhasil, lalu harness berhenti pada selector switch.
- [Attempt 13](attempt-13-four-invalid/flow.json): AI_INVALID_RESPONSE aktual dan [screenshot error](attempt-13-four-invalid/failure.png).
- [Audit produksi](npm-audit-production.json) / [audit semua dependency](npm-audit-all.json): nol advisory.
- `playwright-last-run.json`: status regresi mock setelah seluruh live test selesai.

`questions` menyimpan soal AI asli; `reviewedQuestions` dan `corrections` menunjukkan perubahan guru.
Satu soal empat kategori dikoreksi redaksinya, tanpa mengubah kunci A. Tidak ada data pengguna/siswa,
key, atau gambar berhak cipta. Nilai token merupakan laporan provider, bukan verifikasi tagihan.
Script live memerlukan opt-in WARNA_FINAL_LIVE_APPROVED=1 dan ledger budget yang sama; jangan reset
ledger untuk mengulang call dalam task ini. Harness ini bukan bagian server produksi normal.
