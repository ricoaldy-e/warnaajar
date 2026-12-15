<p align="center">
  <img src="public/logo.png" alt="WarnaAjar logo" width="96" />
</p>

<h1 align="center">WarnaAjar</h1>

<p align="center">
  Make color-coded teaching materials readable for students with color vision deficiency.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="SDG 4" src="https://img.shields.io/badge/SDG-4%20Quality%20Education-C5192D" />
</p>

---

## Overview

Bar charts, thematic maps and color-coded tables are everywhere in classrooms, and many of them
rely on color alone to separate categories. For roughly 1 in 12 men and 1 in 200 women, some of
those colors look the same.

WarnaAjar lets teachers and lecturers check a visual for colors that collide under color vision
deficiency (CVD) and fix it in a few minutes. The original colors stay untouched. WarnaAjar adds
patterns (diagonal lines, dots, horizontal lines, crosshatch) to the affected areas and to the
legend, so each category can be told apart without relying on color. The result is exported as
a PNG ready to drop back into slides or handouts.

The interface is in Bahasa Indonesia and is built for Indonesian educators. The project was
submitted under the **Quality Education (SDG 4)** category.

## Features

- **CVD simulation** for protanopia, deuteranopia and tritanopia, based on the Machado et al.
  (2009) model, plus a grayscale preview.
- **Conflict detection** that extracts the dominant flat colors and flags pairs whose
  CIEDE2000 difference falls below the threshold under each simulated mode.
- **Optional AI analysis** that reads the legend and proposes category names and data type
  (categorical or ordinal). Every suggestion has to be confirmed by the user.
- **Pattern repair** for up to four categories, with adjustable pattern type and density,
  a pattern-aware legend, and one-click reset to the recommended setup.
- **Side-by-side preview** across Normal, Protan, Deutan, Tritan and grayscale views. Simulation
  modes affect the preview only; the downloaded file is always the repaired original.
- **Works without AI.** Category names can be entered by hand, and the whole flow runs offline
  in the browser except for the optional AI call.

## How it works

The app walks through four steps:

1. **Pilih Gambar (Choose an image).** Upload a PNG or JPEG, or start from one of the bundled
   examples: a 3-category bar chart, a 4-level density map or a 4-category chart.
2. **Periksa & Konfirmasi (Check and confirm).** Review the CVD simulations and the colors that
   are likely to be confused. Run the AI analysis or name the categories yourself, then choose
   one to four categories to pattern. For ordinal data, set the order.
3. **Beri Pola (Apply patterns).** Adjust pattern type and spacing, review the legend and any
   warnings, or restore the recommended configuration.
4. **Preview & Download.** Compare the result across all viewing modes and download the PNG.

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| UI | Tailwind CSS 4, shadcn/ui, Base UI, Lucide icons |
| Image processing | Canvas API, Culori |
| State | Zustand |
| Validation | Zod |
| AI | OpenAI-compatible client pointed at the CosmosIn API |
| Testing | Vitest, Playwright |

There is no database, authentication layer or separate backend. Two Next.js route handlers
(`/api/analyze` and `/api/verify`) proxy AI requests so the API key never reaches the browser.

## Getting started

### Prerequisites

- Node.js 24.15+ (or 22.22.2+)
- npm
- Google Chrome, if you plan to run the end-to-end tests

### Installation

```bash
git clone https://github.com/ricoaldy-e/warnaajar.git
cd warnaajar
npm install
cp .env.example .env.local      # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open <http://localhost:3000>.

### Environment variables

These are read on the server only. Do not expose them through `NEXT_PUBLIC_*`.

| Variable | Description | Default in `.env.example` |
|---|---|---|
| `COSMOS_API_KEY` | CosmosIn API key. Required only for AI analysis. Never commit it. | — |
| `COSMOS_BASE_URL` | Base URL of the OpenAI-compatible endpoint | `https://api.cosmosin.io/v1` |
| `COSMOS_MODEL` | Model used for analysis | `deepseek-v4.1-flash` |

The API key is only needed for AI analysis. Every other step works without it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Generate route types and run `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit and integration tests (Vitest) |
| `npm run test:e2e` | Run end-to-end tests (Playwright). Build first. |

The Playwright suite uses the locally installed Chrome, serves the app on port 3100 and points
it at a fake AI provider on port 4319. It does not need an API key and does not spend credits.

## Project structure

```text
src/
├── app/                  # App Router pages, layout and API routes
│   └── api/              # /analyze and /verify (server-only AI proxies)
├── components/           # Application UI, step screens and shadcn/ui primitives
├── lib/                  # UI adapters and Canvas helpers
├── modules/
│   ├── color-analysis/   # Decoding, color extraction, CVD simulation, conflict detection
│   ├── ai-analysis/      # Prompting, schema validation and provider client
│   ├── verification/     # Readability question generation and scoring
│   └── image-repair/     # Category masks, pattern rendering and PNG export
├── stores/               # Zustand store for the workflow state
└── types/                # Shared types, the single contract between modules
tests/e2e/                # Playwright specs and the fake AI provider
public/examples/          # Sample images used in the app
```

## Privacy

Color analysis and image repair run entirely in the browser. An image leaves the device only
when the user starts the AI analysis, in which case it is sent to the app's server and forwarded
to CosmosIn. Nothing is stored: there are no accounts, no database and no persistent uploads.

## Limitations

- One PNG or JPEG per session, up to 5 MiB and 4096 px on the longest side.
- Patterns can be applied to at most four categories.
- Designed for flat-color visuals. Photos, gradients, heatmaps and detailed illustrations are not
  supported yet.
- Text that shares a color with a filled area, very thin lines and very small legends may not be
  fully covered by the pattern.
- CVD simulation is an approximation. WarnaAjar is not a diagnostic tool and cannot guarantee
  readability for every individual.

## Team

| Module | Path | Owner |
|---|---|---|
| Color analysis and simulation | `src/modules/color-analysis/` | Irsyad |
| AI semantic analysis | `src/modules/ai-analysis/`, `src/modules/verification/`, `src/app/api/` | Steven |
| Image repair and patterns | `src/modules/image-repair/` | Rico |
| Interface and integration | `src/app/`, `src/components/`, `src/stores/`, `tests/e2e/` | Naifah |
