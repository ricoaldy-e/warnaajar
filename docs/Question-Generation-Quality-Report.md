# Perbaikan kualitas soal Uji Terbaca

Tanggal: 30 November 2026. Branch: `feat/ai-analysis-verification`, basis `cf413e1`.

Prompt prepare sekarang meminta referensi kategori/data yang tetap bermakna setelah simulasi
dan repair. Ketiga fixture live menghasilkan masing-masing tiga soal dengan kunci yang benar
berdasarkan pemeriksaan gambar sumber. Hasil evaluasi demo bervariasi: dua mode tetap, satu
menurun, satu meningkat. Perubahan ini memperbaiki validitas soal, bukan menjamin skor after.
Tidak ada commit, push, atau deploy dalam tugas ini.

## 1. Audit dan perubahan

Prompt sebelumnya sudah meminta hubungan kategori dengan legenda/area, kategori included,
kunci singkat, serta melarang judul, pengetahuan luar, dan angka hipotetis. Namun prompt tidak
menjelaskan bahwa satu soal harus berlaku untuk before/after di empat mode, tidak melarang
warna/pola sebagai penunjuk area secara eksplisit, dan belum menjelaskan bahwa repair tidak
mengembalikan warna asli. Metadata `suggestedPattern` juga belum dibedakan dari bukti visual
yang boleh dipakai sebagai petunjuk. Zod hanya memvalidasi struktur dan keunikan soal.

Perubahan produksi terbatas pada [prepare.ts](../src/modules/verification/prepare.ts):

- Instruksi invariant untuk Protan, Deutan, Tritan, Grayscale, sebelum/sesudah repair.
- Referensi stabil: kategori, nilai, wilayah, label sumbu, atau posisi yang jelas. Prioritaskan
  hubungan kategori dengan data jika tersedia; jangan mengabaikan petunjuk alternatif supaya before gagal.
- Larangan petunjuk warna asli, hex/RGB, jenis pola, dan informasi yang hanya ada pada satu versi.
  `suggestedPattern` tidak boleh menjadi petunjuk soal.
- Pengecualian nama kategori seperti Tim Merah/Beras Merah; kunci tunggal, bentuk pertanyaan
  sesuai jenis jawabannya, dan contoh yang tidak boleh disalin tanpa bukti dari input.
- Guard deterministik kecil mendeteksi frasa eksplisit, misalnya `batang berwarna merah`,
  `batang hijau`, `pola silang`, hex, dan RGB. Penyebutan `kategori <label included>` dilindungi
  sebelum pemeriksaan, sehingga nama seperti `kategori Warna Merah` tidak dianggap petunjuk visual.

Jika satu soal melanggar guard, seluruh output ditolak melalui **502 AI_INVALID_RESPONSE**
yang sudah ada. Tidak ada filter parsial, rewrite, AI judge, ataupun retry otomatis. Status wire
`insufficient_evidence` dengan array kosong tetap menghasilkan **422 INSUFFICIENT_EVIDENCE**.
Strict JSON Schema, Zod, 2–3 soal unik, ID lokal q1–q3, dan satu model call per prepare tetap berlaku.
Evaluate, blind DTO, scoring/normalisasi, provider/model, schema/HTTP, shared types, simulasi CVD,
Delta E, dan Pattern Engine tidak diubah.

Contoh masalah dari pengujian manual: “Batang berwarna merah pada mata pelajaran IPA mewakili
kategori apa?” → `Belum Tuntas`. Bentuk ini sekarang ditolak guard. Contoh baru dari respons
live: “Berapa jumlah siswa Belum tuntas pada IPA?” → `16`. Referensi soal baru tetap bermakna
walaupun warna berubah. Kelengkapan jawaban manual lama tidak tersedia, sehingga penyebab
skor manual lama tidak dapat diatribusikan hanya kepada soal berbasis warna tersebut.

## 2. Metode dan ground truth

Uji memakai production build melalui Chrome/Playwright dan UI aplikasi nyata: upload → analisis
warna lokal Icul → konfirmasi mapping ground truth secara manual di UI → repair Rico → prepare
CosmosIn → review soal/kunci → evaluate empat mode untuk demo. Tidak memanggil AI analyze,
karena fokusnya kualitas prepare dan mapping sudah dikonfirmasi. Ini bukan pengujian ulang
kemampuan AI analyze. Rehearsal dengan provider mock selesai untuk ketiga fixture sebelum live.

Provider live tetap **CosmosIn / deepseek-v4.1-flash**. Observer hanya meneruskan request asli
dan mencatat usage/respons; tidak mengubah endpoint, prompt, gambar, jawaban, atau scoring.
Runner tidak memakai route interception. Semua sembilan soal live disetujui tanpa perubahan
teks atau kunci. Set demo yang sama dipakai untuk seluruh delapan jawaban model.

Sumber dipertahankan utuh; salinan dan SHA-256 dicatat di masing-masing `flow.json`.
Tidak ada perubahan gambar atau penyembunyian legenda/angka untuk membuat before gagal.

| Fixture | Ground truth yang diperiksa | Lingkup live |
|---|---|---|
| `01-grafik-dua-kategori.png` dari pengguna | Belum tuntas/Tuntas: Matematika 12/24, IPA 16/20, Bahasa Indonesia 10/26 | Prepare + empat evaluate |
| `scripts/fixtures/semantic-four.png` | A=Apel, B=Jeruk, C=Melon, D=Anggur; tidak ada skala numerik | Prepare + review |
| `scripts/fixtures/prepare-ordinal-map.png` | Risiko banjir: Utara=Rendah, Tengah=Sedang, Selatan=Tinggi | Prepare + review |

## 3. Soal dan pemeriksaan kunci live

| Fixture/ID | Pertanyaan aktual | Kunci | Review |
|---|---|---|---|
| Demo q1 | Berapa jumlah siswa Tuntas pada Matematika? | 24 | Sesuai angka di atas batang |
| Demo q2 | Pada Bahasa Indonesia, kategori apa yang memiliki 10 siswa? | Belum tuntas | Angka 10 unik dalam kelompok tersebut |
| Demo q3 | Berapa jumlah siswa Belum tuntas pada IPA? | 16 | Sesuai angka di atas batang |
| Empat q1 | Batang mana yang mewakili kategori Anggur? | D | Cocok dengan legenda dan batang |
| Empat q2 | Kategori apa yang diwakili oleh batang B? | Jeruk | Cocok dengan legenda dan batang |
| Empat q3 | Batang mana yang mewakili kategori Apel? | A | Cocok dengan legenda dan batang |
| Peta q1 | Wilayah mana yang memiliki tingkat risiko banjir Tinggi? | Selatan | Cocok dengan nama wilayah dan legenda |
| Peta q2 | Bagaimana tingkat risiko banjir wilayah Utara? | Rendah | Cocok dengan nama wilayah dan legenda |
| Peta q3 | Wilayah mana yang memiliki tingkat risiko banjir Sedang? | Tengah | Cocok dengan nama wilayah dan legenda |

Tidak ada petunjuk warna/pola, kunci yang dibocorkan dalam pertanyaan, kategori excluded,
angka yang dikarang, atau kebutuhan pengetahuan eksternal pada sembilan soal ini.
Pada grafik empat kategori, soal kode batang layak karena grafik tidak memiliki angka/skala
numerik. Peta menggunakan konteks risiko banjir dari gambar, bukan menyalin konteks kepadatan
penduduk dari contoh prompt.

## 4. Jawaban aktual demo: before dan after

Tabel memuat string jawaban asli; status berasal dari scoring server yang tidak diubah.

| Mode | Soal/kunci | Before | After |
|---|---|---|---|
| Protan | q1 / 24 | 24 — correct | 24 — correct |
| Protan | q2 / Belum tuntas | Belum tuntas — correct | Belum tuntas — correct |
| Protan | q3 / 16 | 20 — incorrect | 20 — incorrect |
| Deutan | q1 / 24 | 24 — correct | 24 — correct |
| Deutan | q2 / Belum tuntas | Belum tuntas — correct | Belum tuntas — correct |
| Deutan | q3 / 16 | 20 — incorrect | 20 — incorrect |
| Tritan | q1 / 24 | 24 — correct | 24 — correct |
| Tritan | q2 / Belum tuntas | Belum tuntas — correct | Belum tuntas — correct |
| Tritan | q3 / 16 | 16 — correct | 20 — incorrect |
| Grayscale | q1 / 24 | 24 — correct | 24 — correct |
| Grayscale | q2 / Belum tuntas | Belum tuntas — correct | Belum tuntas — correct |
| Grayscale | q3 / 16 | 20 — incorrect | 16 — correct |

| Mode | Before | After | Perubahan |
|---|---|---|---|
| Protan | 2/3 | 2/3 | Tetap |
| Deutan | 2/3 | 2/3 | Tetap |
| Tritan | 3/3 | 2/3 | Menurun satu jawaban |
| Grayscale | 2/3 | 3/3 | Meningkat satu jawaban |

Semua enam jawaban incorrect ada pada q3. Model menjawab `20`, yaitu nilai **Tuntas** di IPA,
padahal soal meminta **Belum tuntas**, yang bernilai `16`. Ini kesalahan hubungan kategori
dengan batang/data, bukan sinonim atau format yang ditolak exact matching. Tidak ada `null`
atau status uncertain pada run ini.

Inferensi yang didukung hasil: model tampaknya tertukar memilih kategori pada kelompok IPA.
Pola belum membantu jawaban q3 pada Protan/Deutan, dan pada Tritan jawaban justru berubah dari
16 menjadi 20. Grayscale berubah sebaliknya. Respons pendek tidak mengungkap proses internal
model, sehingga penyebab spesifik—misalnya pembacaan legenda, perhatian pada pola, atau variasi
model vision—tidak dapat dipastikan hanya dari run ini. Screenshot repair memperlihatkan pola
pada batang dan legenda, serta angka tetap ada. Ini tidak membuktikan model memanfaatkan pola.

q1/q2 sudah benar pada before. Angka, posisi batang, dan urutan legenda merupakan petunjuk
alternatif yang tetap dipertahankan. Tidak ada pengulangan untuk memperoleh kenaikan skor.
Soal baru berbeda dari set manual lama, sehingga skor antar-set bukan eksperimen terkontrol
untuk mengukur dampak perubahan prompt. Perbandingan before/after di atas memakai set identik.

## 5. Budget, gangguan jaringan, dan integritas

Ledger tugas ini terpisah dari ledger final-live sebelumnya (33 percobaan, tetap utuh).
Batas 16 berlaku kumulatif lintas restart server dan dicek sebelum dispatch.

| Operasi | Percobaan | Respons model selesai |
|---|---|---|
| Prepare demo | 2 | 1 |
| Prepare empat kategori | 1 | 1 |
| Prepare peta | 1 | 1 |
| Jawab before/after demo, empat mode | 8 | 8 |
| **Total** | **12/16** | **11** |

Percobaan #1 gagal sebelum memperoleh respons, `TypeError / EACCES` dalam 21 ms akibat akses
jaringan sandbox. Tetap dihitung konservatif terhadap batas 16. Server kemudian dijalankan
dengan akses jaringan yang disetujui dan prepare diulang **secara eksplisit oleh QA**, satu kali.
Tidak ada retry otomatis dalam aplikasi. Tidak ada usage provider untuk kegagalan tersebut.

Usage teramati pada 11 respons: **22.519 prompt + 527 completion = 23.046 token**.
Tidak mengestimasi biaya uang. Empat slot anggaran tersisa tidak dipakai. Semua respons model
yang selesai HTTP 200, strict schema aktif, model tetap sama; kedelapan request answer tercatat
`answerKeyExposed=false`. Server live dan browser QA telah dihentikan.

## 6. Regression dan artefak

| Pemeriksaan | Hasil |
|---|---|
| `npm.cmd run typecheck` | PASS |
| `npm.cmd run lint` | PASS |
| `npm.cmd test` | **647 PASS**, 28 file |
| `npm.cmd run build` | PASS |
| `npm.cmd run test:e2e` | **11 PASS**, exit 0 |

Semua 623 test basis tetap ada, ditambah dua test observer dari tugas QA sebelumnya, 21 test
prepare baru, dan satu test batas anggaran 16. E2E tetap memakai provider mock, tanpa biaya API.
Sebelas test selesai; teardown Windows sempat tertahan pada child server Next. Hanya child
server QA yang PID/command line/parent-nya diverifikasi yang dihentikan; runner kemudian
mengeluarkan `11 passed (2.3m)` dengan exit 0. Tidak mengubah konfigurasi/produk demi teardown.

Regression baru mencakup instruksi invariant di kedua pesan prompt, larangan warna/hex/RGB/pola,
frasa masalah manual, nama kategori berwarna/berpola yang sah, label sumbu horizontal yang sah,
ordinal dengan nama wilayah, dan satu call tanpa retry. Test lama tetap menutup schema strict,
duplikat, kontrak HTTP, insufficient evidence, provider errors, timeout, blind evaluation, dan scoring.

Artefak:

- [Ringkasan mesin](qa/question-quality/summary.json) dan [ledger usage](qa/question-quality/model-usage.jsonl).
- [Demo: soal, jawaban aktual, review, ground truth, hash](qa/question-quality/demo/flow.json),
  [repair](qa/question-quality/demo/02-repair.png), [hasil empat mode](qa/question-quality/demo/04-four-mode-results.png).
- [Empat kategori](qa/question-quality/four/flow.json) dan [peta ordinal](qa/question-quality/map/flow.json).
- Respons mentah provider tersanitasi: `docs/qa/question-quality/model-response-2.json` sampai
  `model-response-12.json`; #1 tidak memiliki respons.
- Runner opt-in: [question-quality.live.mjs](../scripts/question-quality.live.mjs).
  Observer dan pengujian batasnya: `scripts/final-live-observer.mjs` dan `.test.ts`.

Audit artefak dengan assertion memverifikasi hash sumber/salinan, review tanpa edit, tiga ID lokal,
empat mode dengan soal identik, kecocokan scoring terhadap jawaban, 12 percobaan maksimal 16,
11 respons, strict/model/blind-key flag, serta ledger historis 33 percobaan yang tetap utuh.

## 7. Keterbatasan

Guard hanya menangkap frasa eksplisit, bukan memahami seluruh bahasa atau memverifikasi
kebenaran visual/kunci. Parafrasa, bahasa lain, nama warna lain, atau rujukan implisit masih
dapat lolos. Nama kategori yang menyerupai frasa petunjuk, seperti `Pola Diagonal` atau
`Kelompok Berwarna`, perlu disebut eksplisit sebagai `kategori <nama>` agar guard membedakannya;
kalimat tanpa konteks itu dapat ditolak konservatif. Review guru tetap diperlukan.

Satu set per fixture merupakan bukti smoke test, bukan benchmark statistik. Empat kategori dan
peta hanya diuji prepare/review dalam tugas ini. Jawaban rinci dari pengujian manual lama tidak
tersedia. AI vision masih dapat salah walau soal valid dan kunci benar; uji ini tidak mengukur
persepsi aktual siswa CVD atau menjamin manfaat repair. Exact matching tetap memiliki batas
sinonim/satuan. Context7 tidak tersedia; referensi API menggunakan docs/types lokal, termasuk
guide Vitest dari distribusi Next yang terpasang. Tidak ada dependency baru.
