# Final live E2E dan audit pra-deployment

30 November 2026, Asia/Jakarta. Branch `feat/ai-analysis-verification`, baseline/HEAD `cf413e1`.
Audit ini terfokus pada alur aplikasi dan kesiapan operasional MVP, bukan pentest menyeluruh.

## Keputusan akhir

**Tiga alur aplikasi dengan CosmosIn asli selesai hingga PNG unduhan**, setelah satu retry analyze
empat kategori dan satu koreksi redaksi soal melalui mekanisme guru. Semua 12 evaluasi mode berhasil.
Tiap mode menghasilkan **3/3 sebelum dan 3/3 sesudah**; tidak ada peningkatan skor pada fixture ini.
Pola tetap terpasang pada gambar/legenda. Hasil tersebut bukan bukti aksesibilitas klinis.

**Siap untuk preview/demo terbatas setelah konfigurasi hosting diverifikasi. Belum direkomendasikan
dibuka publik sebelum mitigasi penyalahgunaan kuota/biaya diterapkan.** Tidak ada deploy, push, merge,
commit, penggantian provider/model, perubahan shared types/HTTP, dependency baru, atau fitur P1 pada task ini.

## Metode dan keaslian live test

- Aplikasi production build dijalankan di `127.0.0.1:3107` dengan env CosmosIn lokal yang valid.
  Semua aksi dilakukan di UI Chrome: upload, ekstraksi Icul, semantic, review guru, repair Rico,
  custom editor, empat preview, prepare, review kunci, empat evaluate, report, dan download.
- SDK OpenAI, endpoint `https://api.cosmosin.io/v1/chat/completions`, model `deepseek-v4.1-flash`,
  strict JSON Schema, max_tokens 2048, maxRetries 0 dan scoring Steven dipertahankan.
- Tidak ada `page.route`, URL rewrite, response fixture, key dummy, atau mock transport pada alur live.
  `scripts/final-live-observer.mjs` hanya meneruskan fetch asli dengan argumen identik, mencatat metadata
  dan respons fixture, serta menolak dispatch setelah budget 40. Unit test membuktikan forwarding,
  redaksi key, dan penolakan percobaan ke-41, termasuk setelah restart.
- Observer tidak menyimpan header/key/prompt/gambar request. Respons model diagnostik yang disimpan
  hanya berasal dari gambar sintetis QA; literal key disanitasi. Capture ini baru aktif mulai call 14.
  Hook tersebut tidak diimpor source aplikasi dan tidak aktif pada `npm start` biasa.
- Pencatat UI membaca respons API aktual, Content-Length, field review, dan canvas. ID swatch pada
  ringkasan mengikuti urutan deterministik Icul `c1..cN`, ditandai provenance; bukan capture multipart
  lengkap. `flow.json` menyimpan output AI aktual serta pertanyaan yang sudah ditinjau secara terpisah.
- Rehearsal harness dengan provider mock dilakukan terpisah di port 3100 dan output `.next/`, lalu
  dihentikan sebelum melanjutkan live. Regresi mock final dilakukan setelah server live dihentikan.

## Fixture, ground truth, dan hasil AI

Semua sumber dibuat melalui Canvas fixture sintetis, ukuran 800×500, latar #FFFFFF, teks/sumbu
#222222, batang dan legenda warna datar. Angka pada setiap batang adalah 10. Titik cyan 4×4 berada
di bawah batas pangsa ekstraksi. Urutan ordinal berasal dari label legenda, bukan angka atau hue.

| Fixture | Ground truth A / B / C / D | Swatch aktual | Semantic live yang diterima | Review |
|---|---|---|---|---|
| [Dua kategori](qa/final-live/two/source.png) | A Apel #45934F; B Jeruk #CD4949 | 4: dua kategori + putih/teks | bar, categorical; kedua label benar, latar/teks excluded | Tidak perlu koreksi kategori/kunci |
| [Empat kategori](qa/final-live/four/source.png) | A Apel #45934F; B Jeruk #CD4949; C Anggur #4169E1; D Pisang #E4C34D | 6: empat kategori + putih/teks | bar, categorical; empat label benar, excluded benar | Analyze awal invalid; retry valid. Redaksi soal 3 diperbaiki |
| [Ordinal](qa/final-live/ordinal/source.png) | A Rendah; B Sedang; C Tinggi; D Sangat tinggi; warna sama dengan fixture empat | 6 | bar, ordinal; label dan order 1–4 benar; excluded benar | Tidak perlu koreksi |

AI menghubungkan potensi konflik deutan merah/hijau dengan kategori yang tepat pada ketiga fixture.
Nilai ΔE UI sekitar 3,7 berasal dari Icul; bukan angka yang dibuat AI. Konflik warna tetap ditampilkan
setelah pola ditambahkan. Tidak ada kategori informasi yang dipotong agar lolos batas repair.

### Soal dan kunci yang benar-benar ditinjau

| Fixture | Pertanyaan aktual yang digunakan evaluate | Kunci |
|---|---|---|
| Dua | Batang A mewakili kategori apa? | Apel |
| Dua | Kategori apa yang diwakili oleh batang B? | Jeruk |
| Dua | Batang mana yang mewakili kategori Jeruk? | B |
| Empat | Batang manakah yang mewakili kategori Jeruk? | B |
| Empat | Kategori apa yang diwakili oleh batang C? | Anggur |
| Empat | Batang manakah yang mewakili kategori Apel? | A |
| Ordinal | Batang A mewakili kategori tingkat kepadatan apa? | Rendah |
| Ordinal | Batang mana yang mewakili kategori Tinggi? | C |
| Ordinal | Batang D mewakili kategori tingkat kepadatan apa? | Sangat tinggi |

Soal 3 fixture empat semula berbunyi **“Kategori apa yang diwakili oleh batang Apel?”** dengan
kunci **A**. Redaksi menanyakan kategori tetapi kunci berupa kode batang. Guru memperbaiki redaksi
menjadi pertanyaan pada tabel; kunci tetap A sesuai sumber. Output asli tetap ada di `questions`,
sedangkan `reviewedQuestions`, `corrections`, serta item respons evaluate menunjukkan revisi aktual.
Tidak mengubah jawaban model penjawab atau memaksakan peningkatan hasil.

### Evaluasi per mode dan PNG

| Fixture | Protan | Deutan | Tritan | Grayscale | PNG normal |
|---|---|---|---|---|---|
| Dua | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | [Valid](qa/final-live/two/repaired-normal.png) |
| Empat | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | [Valid](qa/final-live/four/repaired-normal.png) |
| Ordinal | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | 3/3 → 3/3 | [Valid](qa/final-live/ordinal/repaired-normal.png) |

Masing-masing alur sukses memakai **6 HTTP request aplikasi dan 10 call model**. Satu set tiga soal
dipakai ulang pada empat mode. Ke-24 request penjawab tidak memuat `expectedAnswer` menurut observer,
dan DTO produksi tetap hanya mengirim id/question serta satu gambar per call.
Pertanyaan tidak menguji seluruh kemungkinan informasi atau semua kategori secara menyeluruh.

Tiga unduhan memiliki signature PNG valid, dapat didekode Chrome, dimensi 800×500, dan setiap piksel
identik dengan repair normal terbaru walaupun preview terakhir grayscale. Canvas source/repair juga
diperiksa: 0 perubahan di luar area kategori/legenda, piksel teks/sumbu #222222 tetap, alpha tetap,
setiap batang dan kotak legenda benar-benar mendapat pola. Perubahan editor mengubah piksel hasil.

## Budget, token, dan latency

Ledger: [model-usage.jsonl](qa/final-live/model-usage.jsonl); agregat: [summary.json](qa/final-live/summary.json).
Jendela call provider: **11:27:43–11:40:55 WIB**. Waktu tersebut mencakup jeda review dan diagnosis;
bukan latency pemrosesan satu alur. Tidak ada call berbayar setelah percobaan 33.

| Kelompok | Call/percobaan | Prompt token | Completion token | Total token dilaporkan |
|---|---|---|---|---|
| Dua, sukses (3–12) | 10 | 14.325 | 872 | 15.197 |
| Empat, sukses (14–23) | 10 | 14.446 | 986 | 15.432 |
| Ordinal, sukses (24–33) | 10 | 14.457 | 1.115 | 15.572 |
| Analyze tambahan 2 dan 13 | 2 | 6.009 | 1.086 | 7.095 |
| Koneksi gagal 1 | 1 | Tidak tersedia | Tidak tersedia | Tidak diketahui |
| **Total** | **33 dari maksimum 40** | **49.237** | **4.059** | **53.296 + usage tak diketahui untuk call 1** |

Ada 32 respons provider HTTP 200; salah satunya ditolak validasi aplikasi. Angka token berasal dari
field usage provider, bukan pemeriksaan tagihan/saldo. Koneksi gagal tetap dihitung konservatif ke
budget. Tidak ada retry SDK otomatis, finish_reason length, atau timeout SDK 45 detik yang tercatat.
Provider latency respons selesai: min **1,025 s**, rata-rata **3,598 s**, max **8,920 s**.

| Tahap UI, detik | Dua | Empat | Ordinal |
|---|---|---|---|
| Upload + ekstraksi | 0,124 | 0,126 | 0,133 |
| Semantic | 7,152 | 8,159 | 6,191 |
| Konfirmasi + repair awal | 0,078 | 0,076 | 0,072 |
| Perubahan pola | 0,124 | 0,139 | 0,145 |
| Prepare soal | 4,462 | 8,499 | 9,510 |
| Evaluate empat mode | 11,116 | 19,290 | 9,652 |
| Download | 0,102 | 0,105 | 0,124 |

Tahap UI diukur oleh harness pada Chrome lokal, termasuk wait/render/screenshot terkait bila ada;
jeda review manual berada di luar pengukuran tahap. Latency masing-masing HTTP tersimpan di flow.json.
Angka ini bukan SLA atau ukuran kinerja perangkat guru pada gambar resolusi maksimum.

## Kegagalan, diagnosis, dan perubahan

1. **Call 1:** fetch keluar gagal sebagai TypeError setelah 10.565 ms; tanpa usage atau respons model.
   Kode jaringan detail tidak ditangkap saat itu. HEAD tanpa key dan fetch Node ke root provider
   kemudian berhasil. Retry dilakukan setelah pemeriksaan tersebut; tidak mengubah timeout/provider.
2. **Call 2:** analyze berhasil, tetapi harness QA berhenti sebelum konfirmasi karena membaca native
   checkbox memakai aria-checked lalu mencoba mengklik input tersembunyi. Diperbaiki menjadi
   isChecked dan klik label. Body multipart Playwright juga tidak lengkap untuk parser FormData;
   collector diganti menjadi observasi respons, header ukuran, dan field UI, tanpa intercept request.
   Bukti parsial disimpan pada [attempt-02-two-ui](qa/final-live/attempt-02-two-ui/flow.json).
   Rehearsal mock membuktikan perbaikan harness sebelum melanjutkan paid flow.
3. **Call 13:** provider HTTP 200 / finish stop, tetapi aplikasi mengembalikan 502 AI_INVALID_RESPONSE.
   UI menampilkan error aman. Respons mentah saat itu belum direkam, sehingga tahap JSON/wire/public
   validation spesifik **belum diketahui**. Jangan menyimpulkan root cause lebih rinci. Retry call 14
   valid tanpa perubahan aplikasi. [Bukti error](qa/final-live/attempt-13-four-invalid/failure.png).
4. Satu masalah semantik soal diperbaiki lewat review guru, sebagaimana dijelaskan di atas.
5. Typecheck pertama atas test QA baru menemukan ProcessEnv membutuhkan NODE_ENV; allowlist subprocess
   test diberi NODE_ENV=test dan seluruh pemeriksaan kemudian lulus.

Tidak ditemukan bug integrasi/runtime produk yang memerlukan perubahan source aplikasi pada tiga
alur sukses ini. Algoritma, UI Nepa, prompt/schema/scoring, parameter, shared types dan HTTP contract
tetap. Penambahan hanya harness live opt-in, dua regression test observer, artefak dan dokumentasi.
Satu ringkasan label excluded pada metadata harness dua kategori dikoreksi ke null sesuai input UI
yang tidak berubah; provenance dicatat. Output AI/API asli tidak diedit.

## Visual QA dan evaluasi parameter

Screenshot desktop 1280×720 dan report mobile 390×844 diperiksa, termasuk loading analyze, semantic,
editor, empat before/after, pertanyaan, report dan PNG asli. Tidak ada pageerror/console error/request
failed pada tiga alur sukses. Layout report mobile tidak memiliki horizontal overflow; input soal
panjang tetap satu baris sehingga sebagian teks membutuhkan fokus/scroll untuk dibaca penuh.

Categorical memakai pola unik dan legenda konsisten; editor spacing Apel berubah 10→12 px pada
dua fixture categorical. Ordinal berubah keluarga menjadi horizontal untuk semua tingkat dengan
spacing 24→18→12→6 px. Perbedaan kerapatan tampak di grayscale. Nomor 10, kode batang dan label legenda
tetap; tidak ada recoloring sumber. Teks anti-aliasing berkontras rendah tetap punya keterbatasan engine.

| Parameter | Bukti pada sampel ini | Keputusan |
|---|---|---|
| Threshold ΔE 10 | Pasangan merah/hijau ditandai deutan, tetapi penjawab tetap benar pada sumber | Pertahankan. Konflik adalah potensi, bukan prediksi gagal baca; tidak cukup bukti untuk kalibrasi baru |
| Maksimum 12 swatch | Empat/enam swatch yang relevan ditemukan; batas tidak tercapai | Pertahankan; belum menguji kualitas di dekat batas 12 melalui live |
| Minimum alpha 128 | Fixture opak; alpha dipertahankan | Tidak ada bukti untuk perubahan. Semi-transparansi belum dikalibrasi live; unit boundary existing tetap lulus |
| Toleransi mask OKLab 0,05 | Area target/legenda berpola; tidak ada perubahan di luar area ground truth | Pertahankan; tidak menggeneralisasi ke JPEG, gradien, teks sewarna fill atau legenda mini |
| Spacing 4–32, default 10; ordinal 24→6 | Editor dan legenda konsisten; pola tampak di grayscale | Pertahankan; uji manusia/ukuran cetak belum dilakukan |
| Konflik grayscale tidak dihitung | Preview dan evaluate grayscale nyata tersedia | Keputusan tim yang masih terbuka; jangan menambah konflik grayscale sepihak |

Ketiga fixture berbagi palet dan layout sederhana, dan baseline pertanyaannya sudah mencapai 3/3.
Sampel ini membuktikan integrasi, bukan akurasi umum, peningkatan keterbacaan manusia, atau kalibrasi
optimal. Dibutuhkan materi lebih bervariasi serta validasi relawan sebelum klaim aksesibilitas lebih jauh.

## Audit keamanan dan hosting

| Area | Bukti / status | Tindak lanjut sebelum publik |
|---|---|---|
| Secret | Key tersedia lokal; base URL/model valid. .env.local di-ignore, hanya .env.example tracked. Cosmos server-only; tidak ada NEXT_PUBLIC key. Scan key aktual pada bundle client menghasilkan 0 match | Isi env hosting dengan mekanisme Secret server; jangan menaruh observer/key di client |
| Dependency | npm audit produksi dan seluruh dependency: **0 advisory**, tanpa install/update. Next terpasang 16.4.6 | Snapshot advisory tidak membuktikan semua kode aman; ulang audit pada commit deployment |
| Runtime | Route App Router default Node.js sesuai docs versi terpasang; Buffer/server SDK kompatibel. Build menghasilkan dua route dinamis yang benar | Jangan memindahkan route AI ke Edge; verifikasi Node project Vercel |
| Payload | Server membatasi stream multipart 3,5 MiB, gambar 1,5 MiB, metadata total 64 KiB; field/MIME/signature/schema/ID divalidasi | Pertahankan. Request live maksimum 53.099 byte; batas atas diuji lewat unit, bukan paid fuzzing |
| Timeout | SDK 45 s/call; dua penjawab evaluate paralel. Tidak ada maxDuration eksplisit di source | Verifikasi pengaturan hosting memiliki waktu >45 s plus overhead; bila perlu tetapkan 60 s secara eksplisit setelah review konfigurasi |
| Error | Pesan aman, Zod menolak output invalid, retry eksplisit, download independen dari evaluasi. Call 13 menunjukkan rejection sebenarnya | Pantau tingkat AI_INVALID_RESPONSE dan provider failures setelah preview |
| Invalidation/cancellation | Revisi/token membuang respons lama dan menghentikan antrean berikutnya; regression source/pattern/key lulus | Browser fetch saat ini tidak meneruskan AbortSignal, sehingga call yang sudah berjalan dapat tetap memakai kuota meski UI mengabaikannya |
| Abuse/biaya | Tidak ada pembatas request/kuota/origin di source route AI; pemanggil anonim dapat memicu call berbayar dengan input valid. Batas 40 hanya milik harness QA | **Release gate publik:** verifikasi/terapkan pembatasan di edge/WAF dan kontrol pengeluaran provider yang tersedia. Jangan mengandalkan limit client atau counter memori serverless |
| Cloud state | Tidak melakukan deploy atau inspeksi dashboard project Vercel/provider | Env, plan, Fluid Compute, batas durasi, firewall, spend control dan logs cloud belum diverifikasi |

Vercel mendokumentasikan request body default 4,5 MB; cap aplikasi 3,5 MiB berada di bawahnya.
Fluid Compute saat ini mendokumentasikan default durasi 300 s, tetapi pengaturan project aktual
belum diperiksa. [Batas Functions](https://vercel.com/docs/functions/limitations),
[konfigurasi durasi](https://vercel.com/docs/functions/configuring-functions/duration).

Mitigasi MVP yang proporsional: rate limit dua endpoint AI di WAF, kontrol budget/alert provider
yang memang tersedia di akun, dan preview terbatas/protected sampai kontrol tersebut dibuktikan.
Pilih ambang yang tetap mengizinkan 1 analyze + 5 verify per alur dan mempertimbangkan IP sekolah
bersama; angka kebijakan belum ditentukan sepihak. Tidak menambahkan login, database atau Redis.
[WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting),
[Deployment Protection](https://vercel.com/docs/deployment-protection),
[Secret environment variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables).

Rilis keamanan Next 3 November menyebut patch 16.4.5; versi repo 16.4.6 melewati versi itu pada seri
yang sama. Audit npm tidak melaporkan advisory pada instalasi saat pemeriksaan; tidak mengklaim bebas
kerentanan. [Rilis keamanan resmi](https://nextjs.org/blog/november-2026-security-release).

## Regresi final dan readiness checklist

| Pemeriksaan | Hasil final |
|---|---|
| npm.cmd run typecheck | PASS |
| npm.cmd run lint | PASS |
| npm.cmd test | **625 PASS / 28 file**: seluruh 623 existing + 2 test observer |
| npm.cmd run build | PASS, Next 16.4.6, Node lokal v24.11.0 |
| npm.cmd run test:e2e | **11 existing PASS**, Chrome, sekitar 1 menit, CosmosIn mock |
| npm audit --omit=dev / npm audit | 0 vulnerability pada kedua audit |
| Live UI | 3 complete flows, 12 evaluate sukses, tiga PNG valid |

- [x] Source/hasil anggota aman di baseline; kontrak/provider/model/parameter tidak berubah.
- [x] Tiga fixture live, review ground truth/kunci, editor dan empat mode, report, PNG aktual.
- [x] Budget <40, token/latency/error tercatat; server live dihentikan setelah call 33.
- [x] Regresi existing dipertahankan dan lulus; test otomatis tetap mock.
- [x] Bukti screenshot/JSON/PNG tersedia; tidak ada secret aktual pada artefak atau bundle client.
- [ ] Verifikasi env server, Node runtime, durasi dan plan Vercel yang sebenarnya.
- [ ] Terapkan/verifikasi mitigasi abuse serta biaya sebelum endpoint dibuka umum.
- [ ] Setujui risiko model invalid response/redaksi keliru dan pertahankan review guru sebagai syarat.
- [ ] Persetujuan pemilik untuk deployment, kemudian smoke pada hosting aktual.

File task: tiga script/test `scripts/final-live-*`, laporan ini, indeks status dokumentasi, serta
`docs/qa/final-live/` (sumber, screenshot, PNG, output/API/usage dan audit dependency). HEAD tetap
`cf413e1`; perubahan QA/dokumentasi dibiarkan untuk review, tidak di-commit. PRD/CONTRACTS, source
aplikasi, package/lockfile dan shared types tidak berubah. Artefak: [indeks QA](qa/final-live/README.md).

Pekerjaan dihentikan setelah audit. **Belum ada izin atau tindakan deployment.**
