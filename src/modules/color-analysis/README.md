# Modul 1: Image Processing & Color Analysis

> **Revisi produk aktif - 30 November 2026:** Pilih Gambar -> Periksa & Konfirmasi -> Beri Pola -> Preview & Download. Uji Terbaca tidak tersedia pada UI utama, menu tambahan, atau CTA. Backend verification, scoring, schemas, types, API dan test-nya dipertahankan untuk pengembangan berikutnya. Happy path: satu analyze, nol verify; manual: nol call. Ketentuan UI verification di bagian baseline/historis berikut digantikan keputusan ini; bentuk kontrak teknis tetap. Lihat [laporan implementasi](../../../docs/Post-Integration-Improvement-Report.md).


Owner: Icul. Acuan: `PRD.md` (FR-01–FR-04), `docs/PRD-01-Icul.md`, `CONTRACTS.md` §3, §4.1, §9.

Integrasi 30 November 2026: adapter frontend kini me-reexport API publik modul ini, threshold
awal UI diberikan eksplisit (10, belum final tim). Lihat [laporan aplikasi penuh](../../../docs/Full-Application-Integration-Report.md).
Test browser menggunakan Google Chrome terpasang (`channel: 'chrome'`) sesuai konfigurasi E2E.

Modul ini mendecode gambar sumber, mengekstrak warna dominan, menyimulasikan CVD, mendeteksi
potensi konflik warna (ΔE00), dan menyediakan helper color picker. Semua perhitungan dilakukan di
browser. Modul ini tidak memiliki UI, state global, atau API route, dan tidak memahami makna warna.
Hasil konflik adalah **potensi hambatan berbasis piksel**, bukan diagnosis atau skor aksesibilitas.

## Struktur file

| File | FR | Isi |
|---|---|---|
| `decode.ts` | FR-01 | `decodeImage`, `ImageDecodeError`, `DEFAULT_DECODE_LIMITS` |
| `extract.ts` | FR-02 | `extractColors` dan konstanta ekstraksi |
| `simulate.ts` | FR-02 | `simulateCvd` (Machado severity 1,0 + grayscale) |
| `conflicts.ts` | FR-03 | `analyzeColors` (ΔE00 pada warna hasil simulasi) |
| `picker.ts` | FR-04 | `pickColor`, `cssToSourcePixel` |
| `compat.ts` | — | Wrapper kompatibilitas Modul 4 (lihat [Kompatibilitas Modul 4](#kompatibilitas-modul-4)) |
| `index.ts` | — | Ekspor publik. Impor dari `@/modules/color-analysis`, bukan dari file internal. |

`CONFLICT_MODES` (mode yang dianalisis `analyzeColors`) diekspor lewat `index.ts`. Ekspor lain di file
internal (`simulateHex`, `CVD_MODES`, `MACHADO_MATRICES`, `SIMULATION_CACHE_CAPACITY`) dipakai di dalam
modul dan test, bukan API publik.

## API publik

Tipe `ColorSwatch`, `ColorAnalysisResult`, `ColorConflict`, `CvdMode` berasal dari `src/types/index.ts`.

| Fungsi | Input | Output | Error |
|---|---|---|---|
| `decodeImage(file, limits?)` | `Blob` PNG/JPEG, `DecodeLimits` opsional | `Promise<ImageData>` RGBA berdimensi asli | `ImageDecodeError` (validasi); error browser lain dapat lolos, lihat di bawah |
| `extractColors(source, options?)` | `ImageData`, `{ maxColors?: number }` | `ColorSwatch[]` urut dari pangsa piksel terbesar | `RangeError` |
| `simulateCvd(source, mode)` | `ImageData` sRGB, `CvdMode` | `ImageData` **baru**, dimensi dan alpha sama | `RangeError` |
| `analyzeColors(colors, threshold)` | `ColorSwatch[]`, `number` (wajib, tanpa default) | `ColorAnalysisResult` | `RangeError` |
| `pickColor(source, x, y)` | `ImageData` sRGB, koordinat piksel bilangan bulat | `string` `#RRGGBB` huruf besar | `RangeError` |
| `cssToSourcePixel(cssX, cssY, displayW, displayH, sourceW, sourceH)` | titik klik (CSS px) relatif ke elemen tampilan | `{ x, y }` piksel sumber | `RangeError` |

Semua fungsi tidak mengubah input. Hanya `decodeImage` yang asinkron.

### `decodeImage`

Urutan validasi, berhenti pada kegagalan pertama:

1. `file.type` harus `image/png` atau `image/jpeg`, kalau tidak `UNSUPPORTED_TYPE`. Blob tanpa `type` ikut ditolak.
2. File kosong menghasilkan `DECODE_FAILED`. File melebihi `limits.maxBytes` menghasilkan `FILE_TOO_LARGE`.
3. Signature dan header PNG (IHDR) atau JPEG (SOFn) dibaca. Kalau tidak valid, `DECODE_FAILED`.
   File berlabel PNG tetapi berisi JPEG valid (atau sebaliknya) tetap diterima.
4. Dimensi dari header melebihi `limits.maxSidePx` pada sisi terpanjang menghasilkan
   `DIMENSIONS_TOO_LARGE`. Dicek **sebelum** decode supaya gambar raksasa tidak dialokasikan ke memori.
5. `createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })`. Kegagalan
   menghasilkan `DECODE_FAILED`. Dimensi dicek ulang karena orientasi EXIF bisa menukar sisi.

Gambar yang terlalu besar **ditolak, tidak diperkecil**. `ImageDecodeError` punya `name`,
`code` (`ImageDecodeErrorCode`), dan `message` berbahasa Indonesia yang aman ditampilkan ke pengguna.
Selain itu, error browser di luar validasi tidak dibungkus: `file.arrayBuffer()`, pembuatan canvas,
`drawImage`, dan `getImageData` dapat melempar error aslinya (mis. `DOMException`), dan input yang bukan
`Blob` menghasilkan `TypeError`. Tangkap dengan `error instanceof Error` sebagai cadangan.
Fungsi ini butuh browser (`createImageBitmap` + Canvas). Panggil dari event handler atau effect, bukan saat
render/SSR. Profil warna ICC tidak diterapkan, jadi nilai RGBA sama dengan isi file. Karena itu, gambarlah
preview dari `ImageData` (canvas) agar warna yang terlihat sama dengan warna yang dianalisis.

### `extractColors`

Algoritmanya **Median Cut** yang berjalan di atas **histogram 5 bit per kanal** (32.768 sel):

1. Piksel dengan alpha < `MIN_OPAQUE_ALPHA` diabaikan. Piksel opak dihitung per sel, dan nilai
   min/maks asli per kanal disimpan.
2. Kotak sel dibelah pada median berbobot jumlah piksel di sumbu dengan rentang terlebar.
   Prioritasnya rentang × jumlah piksel. Kotak dengan rentang ≤ `MERGE_RGB_CHANNEL_DELTA` tidak dibelah.
   Batas keras 256 kotak.
3. Wakil tiap kotak adalah warna asli tersering di sel terpadatnya, sehingga hex warna datar persis sama dengan sumber.
4. Kandidat yang berjarak OKLab ≤ `MERGE_OKLAB_DISTANCE` **atau** selisih per kanal ≤ `MERGE_RGB_CHANNEL_DELTA`
   digabung ke kandidat yang lebih luas.
5. Kandidat dengan pangsa < `MIN_SWATCH_PIXEL_SHARE` dibuang, lalu daftar dipotong ke `maxColors`.

Hasilnya ID `c1..cN` berurut, stabil untuk input yang sama, dengan hex `#RRGGBB` huruf besar. Menaikkan
`maxColors` hanya menambah swatch di belakang. Gambar tanpa piksel opak menghasilkan `[]`.
**Tidak ada batas empat swatch.** Batas 1–4 kategori informasi (PRD v1.1) berlaku pada mapping/UI,
bukan pada ekstraksi. Warna dominan bukan otomatis kategori; latar, teks, dan grid juga muncul sebagai swatch.

### `simulateCvd`

- Protan, deutan, dan tritan memakai matriks Machado, Oliveira & Fernandes (2009) severity 1,0 pada RGB **linear**.
  Grayscale memakai luminans Rec. 709 pada RGB linear.
- Mode `normal` mengembalikan salinan identik di buffer baru.
- Alpha dan dimensi dipertahankan persis, dan RGB piksel transparan ikut ditransformasi.
- Hanya untuk `ImageData` sRGB. Butuh konstruktor `ImageData` global (browser).
- Fungsi yang sama dipakai untuk gambar sumber dan gambar repair. Jangan menyimulasikan gambar yang sudah disimulasikan.
- Simulasi ini aproksimasi tingkat maksimum, bukan persepsi aktual setiap individu.

### `analyzeColors`

- Setiap mode di `CONFLICT_MODES` (`protan`, `deutan`, `tritan`) menyimulasikan tiap hex sumber,
  mengonversinya ke CIELAB D65, lalu menghitung ΔE00 (Culori `differenceCiede2000`) untuk setiap pasangan unik i < j.
- Pasangan menjadi konflik jika `deltaE < threshold`. Nilai yang tepat sama dengan threshold bukan konflik.
- Urutan hasil: mode, lalu indeks swatch A, lalu indeks swatch B. `colorAId` selalu swatch yang lebih awal.
- `deltaE` berupa float penuh (tidak dibulatkan).
- `colors` di output adalah salinan `{ id, hex }` apa adanya. Hex huruf kecil diterima dan tidak dinormalkan.
- Validasi: `colors` harus array, `id` tidak kosong dan unik, `hex` cocok dengan `#[0-9a-fA-F]{6}`,
  `threshold` finite > 0.

### `pickColor` dan `cssToSourcePixel`

- `cssToSourcePixel` mengasumsikan gambar ditampilkan utuh dan diskalakan ke kotak tampilan, tanpa crop
  atau letterbox (`object-fit: contain/cover` yang menyisakan ruang kosong). Hasil dibulatkan ke bawah.
  Titik di luar gambar ditolak.
- `pickColor` membaca **satu piksel gambar asli** dan tidak membuat mask objek. Piksel dengan alpha < `MIN_OPAQUE_ALPHA`,
  koordinat bukan bilangan bulat, di luar batas, atau `ImageData` non-sRGB ditolak dengan `RangeError`.

## Konstanta dan batas yang berlaku

| Konstanta | Nilai | Status |
|---|---|---|
| `DEFAULT_DECODE_LIMITS.maxBytes` | 5 × 1024 × 1024 byte (pesan error: "5 MB") | Usulan PRD FR-01, belum final |
| `DEFAULT_DECODE_LIMITS.maxSidePx` | 4096 px sisi terpanjang | Usulan PRD FR-01, belum final |
| `DEFAULT_MAX_COLORS` | 12 | Nilai awal, belum disepakati (PRD §15) |
| `MIN_OPAQUE_ALPHA` | 128 | Dipakai bersama oleh ekstraksi dan picker |
| `MIN_SWATCH_PIXEL_SHARE` | 0,002 (0,2% piksel opak) | Parameter ekstraksi |
| `MERGE_OKLAB_DISTANCE` | 0,05 | Sama dengan `DEFAULT_MASK_TOLERANCE` Modul 3 |
| `MERGE_RGB_CHANNEL_DELTA` | 12 per kanal (0–255) | Peredam noise/kompresi |
| Threshold ΔE konflik | **tidak ada default** | Wajib diberikan pemanggil. Nilainya keputusan tim (CONTRACTS §9) |

Batas bisa di-override: `decodeImage(file, { maxBytes, maxSidePx })` dan `extractColors(img, { maxColors })`.

## Contoh penggunaan

```ts
import {
  ImageDecodeError,
  analyzeColors,
  cssToSourcePixel,
  decodeImage,
  extractColors,
  pickColor,
  simulateCvd,
} from '@/modules/color-analysis';
import type { ColorAnalysisResult, ColorSwatch, CvdMode } from '@/types';

// CONTOH saja. Threshold belum disepakati tim; jangan dianggap default.
const threshold = 10;

async function onFileSelected(file: File): Promise<{ image: ImageData; analysis: ColorAnalysisResult } | string> {
  try {
    const image = await decodeImage(file);
    const analysis = analyzeColors(extractColors(image), threshold);
    return { image, analysis };
  } catch (error) {
    if (error instanceof ImageDecodeError) return error.message; // code: UNSUPPORTED_TYPE | FILE_TOO_LARGE | ...
    throw error;
  }
}

// Preview before/after: fungsi yang sama untuk sumber dan repair, dengan mode yang sama.
function previewPair(source: ImageData, repaired: ImageData, mode: CvdMode): [ImageData, ImageData] {
  return [simulateCvd(source, mode), simulateCvd(repaired, mode)];
}

// Picker: klik di <canvas> yang menampilkan gambar asli, lalu tambahkan swatch dan hitung ulang konflik.
function onCanvasClick(event: MouseEvent, canvas: HTMLCanvasElement, source: ImageData, current: ColorSwatch[]) {
  const rect = canvas.getBoundingClientRect();
  try {
    const { x, y } = cssToSourcePixel(
      event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, source.width, source.height,
    );
    const hex = pickColor(source, x, y);
    // ID manual dibuat oleh UI: unik dalam daftar, bukan hex.
    const next: ColorSwatch[] = [...current, { id: `m${Date.now()}`, hex }];
    return analyzeColors(next, threshold); // lalu invalidasi semantic/mapping/pola/repair/verification
  } catch (error) {
    if (error instanceof RangeError) return error.message; // di luar gambar atau piksel transparan
    throw error;
  }
}
```

## Contoh output nyata

Fixture "empat kategori + latar + teks" dari `__tests__/extract.test.ts`: diagram batang sintetis 160×130,
batang `#1B9E77`, `#D95F02`, `#7570B3`, `#E7298A`, latar `#FFFFFF`, sumbu dan teks `#222222`.
Output di bawah dihasilkan dengan menjalankan modul ini (threshold 10 hanya contoh):

```json
{
  "colors": [
    { "id": "c1", "hex": "#FFFFFF" },
    { "id": "c2", "hex": "#1B9E77" },
    { "id": "c3", "hex": "#D95F02" },
    { "id": "c4", "hex": "#7570B3" },
    { "id": "c5", "hex": "#222222" },
    { "id": "c6", "hex": "#E7298A" }
  ],
  "conflicts": [
    { "colorAId": "c4", "colorBId": "c6", "mode": "protan", "deltaE": 9.248491890471128 },
    { "colorAId": "c2", "colorBId": "c6", "mode": "deutan", "deltaE": 4.90565449294805 },
    { "colorAId": "c3", "colorBId": "c6", "mode": "tritan", "deltaE": 5.841671810160681 }
  ],
  "threshold": 10
}
```

Urutan swatch mengikuti luas piksel: teks (`c5`, 630 px) lebih luas daripada batang terkecil (`c6`, 500 px).
Picker pada gambar yang sama ditampilkan 2× (320×260 CSS px): `cssToSourcePixel(30, 70, 320, 260, 160, 130)`
menghasilkan `{ "x": 15, "y": 35 }`, dan `pickColor` menghasilkan `"#1B9E77"`.

## Kompatibilitas Modul 4

Adapter sementara Modul 4 (`src/lib/adapters/colorAnalysisAdapter.ts` di branch Nepa) memakai nama dan
signature sendiri. Modul 1 menyediakan nama yang sama agar adapter dapat diganti dengan re-export.
Wrapper ini hanya meneruskan ke fungsi inti; perilaku inti tidak berubah.

| Nama kompatibilitas | Diteruskan ke | Perilaku |
|---|---|---|
| `decodeImageFile(file, limits?)` | `decodeImage` (alias langsung, fungsi yang sama) | Sama persis dengan `decodeImage` |
| `extractColorsFromImage(source, maxColors?)` | `extractColors(source, { maxColors })` | Tanpa `maxColors`: default inti `DEFAULT_MAX_COLORS` (12). `maxColors` tidak valid tetap `RangeError` |
| `pickColorFromImage(source, x, y): string \| null` | `pickColor(source, Math.floor(x), Math.floor(y))` | Koordinat dibulatkan ke bawah. `RangeError` (di luar gambar, transparan, `NaN`/`Infinity`, ImageData tidak valid atau non-sRGB) menjadi `null`. Error lain, mis. `TypeError`, tetap dilempar |
| `simulateCvd(source, mode)` | ekspor yang sama | Signature sudah sama; tidak perlu wrapper |
| `CONFLICT_MODES` | konstanta `analyzeColors` | `['protan', 'deutan', 'tritan']`, untuk menampilkan mode yang benar-benar dianalisis |

Contoh adapter setelah diganti (di sisi Modul 4):

```ts
export {
  decodeImageFile,
  extractColorsFromImage,
  pickColorFromImage,
  simulateCvd,
} from '@/modules/color-analysis';
```

**Tidak ada wrapper `analyzeColors`.** Adapter sementara memberi threshold default 10 dan ikut menghitung
konflik grayscale. Keduanya keputusan tim yang belum diambil (threshold dan konflik grayscale), jadi Modul 1
tetap mewajibkan `threshold` dan hanya menganalisis `CONFLICT_MODES`. Pemanggilan `analyzeColors(swatches)`
tanpa threshold akan gagal di typecheck.

Perbedaan perilaku setelah adapter diganti:

- **Decode menolak, tidak memperkecil.** Gambar dengan sisi > `maxSidePx` (4096) ditolak dengan
  `DIMENSIONS_TOO_LARGE`, sedangkan adapter sementara memperkecilnya diam-diam (FR-01 melarang menurunkan
  resolusi diam-diam). Decode juga memeriksa signature PNG/JPEG dan tidak menerapkan profil ICC. Pesan
  error berbeda teks, tetapi tetap `Error` dengan `message` siap tampil.
- **Default ekstraksi 12, bukan 8.** Adapter sementara memotong di 8 swatch. Pada fixture 8 kategori + latar +
  teks, batas 8 membuang dua kategori sah. Modul 1 memakai default intinya; berikan `maxColors` bila perlu.
- **Hex dan jumlah swatch dapat berbeda.** Adapter sementara mengambil sampel piksel dan membulatkan kanal
  ke kelipatan 8 (mis. `#18A078`), sedangkan Modul 1 memakai Median Cut pada seluruh piksel dan mengembalikan
  hex persis dari sumber (mis. `#1B9E77`). Daftar swatch, ID, dan konflik hasil gambar yang sama dapat
  berubah; mapping dan state turunan harus dibuat dari hasil baru.
- **Picker** mengembalikan `null` untuk `NaN` (adapter sementara menghasilkan string hex tidak valid) dan
  untuk ImageData non-sRGB. Hasil decode Modul 1 selalu sRGB.
- **Simulasi** melempar `RangeError` untuk ImageData tidak valid atau non-sRGB. Hasil decode dan keluaran
  `repairImage` Modul 3 selalu memenuhi syarat ini.

## Catatan integrasi

**Modul 2 (Steven).**
- `ColorAnalysisResult` dikirim apa adanya sebagai field `analysis` di `/api/analyze`.
- Bentuknya memenuhi schema Zod Modul 2: hex `#RRGGBB`, ID unik dan dirujuk, pasangan unik per mode,
  `deltaE` finite ≥ 0, `threshold` > 0.
- Saat ini tidak ada konflik bermode `grayscale` (lihat keterbatasan).

**Modul 3 (Rico).**
- `ColorSwatch[]` yang dikirim ke engine repair harus memuat warna latar dan teks dominan
  (`src/modules/image-repair/README.md`). Ekstraksi hanya menyertakannya jika pangsanya ≥ 0,2% dan masih
  masuk `maxColors`. Kalau tidak, tambahkan lewat picker.
- Ekstraksi menjamin swatch otomatis berjarak OKLab > 0,05, sama dengan toleransi masking default.
  Modul 3 tetap memperingatkan pasangan berjarak ≤ 0,10 yang melibatkan kategori target. Swatch artefak
  JPEG/anti-aliasing di rentang 0,05–0,10 dapat memicu peringatan itu.
- Warna yang dimask berasal dari mapping terkonfirmasi, bukan semua swatch.

**Modul 4 (Nepa).**
- Tangkap `ImageDecodeError` (decode) dan `RangeError` (picker, analisis) lalu tampilkan `message`.
- Berikan `threshold` secara eksplisit.
- Buat ID swatch manual yang unik.
- Setelah daftar swatch berubah, panggil ulang `analyzeColors` dan invalidasi state turunan (PRD §8.3).
- Empat simulasi sumber dan empat simulasi repair boleh dibuat bertahap. Simpan hasilnya hanya selama dibutuhkan:
  satu `ImageData` 4096×4096 sekitar 64 MiB.

## Keterbatasan yang diketahui

- **Threshold konflik belum punya default yang disepakati.** `analyzeColors` mewajibkan nilai dari pemanggil.
- **Konflik grayscale menunggu keputusan tim.** `CONFLICT_MODES` hanya protan/deutan/tritan.
  `simulateCvd` tetap mendukung grayscale untuk preview dan Uji Terbaca.
- **Ada batas minimum pangsa piksel.** Warna < 0,2% piksel opak (garis tipis, titik kecil, teks kecil)
  tidak diekstraksi. Lebih dari `DEFAULT_MAX_COLORS` warna akan memotong warna tersempit.
  Artefak JPEG atau anti-aliasing bisa muncul sebagai swatch tambahan; kecualikan saat konfirmasi.
  Dua warna sedekat batas merge (mis. `#FFFFFF` dan `#F0F0F0`) digabung.
- **Manual picker mengambil satu piksel dari gambar asli.** Pada JPEG atau tepi objek, hasilnya bisa
  sedikit berbeda dari warna area atau hampir sama dengan swatch yang sudah ada.
- **Test browser membutuhkan Google Chrome terpasang.** File `__tests__/*.browser.test.ts` ikut
  jalan di `npm test` dan menggunakan `channel: 'chrome'` lewat Playwright.
- **Batas ukuran dan dimensi gambar menunggu keputusan final** (5 MB / 4096 px adalah usulan).
- Hanya sRGB. `ImageData` dengan `colorSpace` lain ditolak oleh simulasi dan picker.

## Test

```sh
npx vitest run src/modules/color-analysis
```

| File | Cakupan |
|---|---|
| `decode.test.ts`, `decode.browser.test.ts` | MIME, file kosong/rusak/terpotong, batas ukuran dan dimensi, decode PNG/JPEG nyata, immutability blob |
| `extract.test.ts`, `extract.browser.test.ts` | Warna datar, noise, transparansi, merge, `maxColors`, regresi JPEG, 4 kategori + latar + teks, 8 kategori (tidak dipotong menjadi 4) |
| `simulate.test.ts`, `simulate.browser.test.ts` | Matriks Machado, fixture referensi, alpha/dimensi, cache, empat mode pada gambar sumber, repair sintetis, dan keluaran `repairImage` asli |
| `conflicts.test.ts` | Data uji CIEDE2000 Sharma et al., aturan threshold, pasangan unik, determinisme, validasi |
| `picker.test.ts`, `picker.browser.test.ts` | Piksel tepat, skala tampilan, luar batas, transparan, klik nyata di Chromium |
| `compat.test.ts` | Alias decode, default/penerusan `maxColors`, picker `null` (desimal, batas, alpha 127/128, `NaN`), error non-`RangeError` tidak ditelan, `CONFLICT_MODES` publik |

Simulasi pada gambar repair diuji dengan dua jenis input di `simulate.test.ts`, keduanya untuk protan,
deutan, tritan, dan grayscale:

- **Repair sintetis** (sumber + garis pola buatan test). Memeriksa dimensi, alpha, colorSpace, tidak ada
  mutasi, dan bahwa simulasi repair berbeda dari simulasi sumber tepat pada piksel pola.
- **Keluaran `repairImage` asli Modul 3**, dipanggil lewat API publiknya (`recommendPatterns` lalu
  `repairImage`) seperti di `picker.test.ts`. Sebelum simulasi, test memastikan pola benar-benar diterapkan:
  `appliedColorIds` berisi kedua kategori dan ada piksel yang berubah dari sumber, karena `repairImage`
  mengembalikan salinan tanpa perubahan bila konfigurasi ditolak. Setelah itu test memeriksa buffer baru,
  dimensi, alpha, colorSpace, tidak ada mutasi pada gambar repair, dan pola tetap terlihat setelah simulasi.

Ini test unit di Node dengan pengganti `ImageData` minimal, bukan bukti integrasi UI. Alur Modul 4
(upload, preview before/after, Uji Terbaca) masih memakai adapter sementara dan diuji saat integrasi atau E2E.
