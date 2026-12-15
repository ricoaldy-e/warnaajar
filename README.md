# WarnaAjar

WarnaAjar is a web app that helps teachers fix charts, maps and tables that students with color
blindness can't read. You upload an image, it shows which colors get confused, and it adds
patterns to those areas so they can be told apart without relying on color. The original colors
are kept. The result downloads as a PNG.

The interface is in Indonesian. The app was built for a competition in the Quality Education
(SDG 4) category.

## Why

A lot of classroom material uses color as the only way to separate categories: a bar chart with
a red and a green bar, or a map shaded from light to dark orange. Students with color vision
deficiency may see those as the same color, and most teachers don't have the time or tools to
check. WarnaAjar does the check and the fix in one place, in the browser, in a few minutes.

## How it works

1. Upload a PNG or JPEG, or pick one of the sample images.
2. WarnaAjar picks out the main colors and simulates how they look with protanopia,
   deuteranopia and tritanopia (Machado et al., 2009). Pairs that come out too similar
   (CIEDE2000 below 10) are flagged.
3. You name the categories. AI can read the legend and suggest names, but this is optional
   and every suggestion needs your confirmation. For ordered data such as density levels,
   you also set the order.
4. Choose up to four categories to pattern. Each gets diagonal lines, dots, horizontal lines or
   crosshatch, and you can adjust the spacing. The legend is patterned to match.
5. Compare the result in normal, protan, deutan, tritan and grayscale views, then download it.
   The simulated views are only for checking. The file you download is always the repaired
   image in its original colors.

Color analysis and repair run in the browser. The image is only sent out when you use the AI
step: it goes to this app's server, which forwards it to the AI provider. Nothing is saved.

## Getting started

You need Node.js 24.15+ or 22.22.2+.

```bash
git clone https://github.com/ricoaldy-e/warnaajar.git
cd warnaajar
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

The app runs at http://localhost:3000.

### Environment variables

These are only read on the server. You only need them for the AI step; the rest of the app
works without them.

| Variable | Value |
|---|---|
| `COSMOS_API_KEY` | Your CosmosIn API key. Don't commit it. |
| `COSMOS_BASE_URL` | `https://api.cosmosin.io/v1` |
| `COSMOS_MODEL` | `deepseek-v4.1-flash` |

## Development

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # Vitest unit and integration tests
npm run build
npm run test:e2e    # Playwright, run after build
```

The end-to-end tests use your installed Google Chrome. They start the app on port 3100 with a
fake AI provider on port 4319, so they don't need an API key.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, the Canvas
API, Culori, Zustand and Zod.

The code is split into modules under `src/modules/`, and they only share types through
`src/types/`:

| Module | What it does | Owner |
|---|---|---|
| `color-analysis/` | Image decoding, color extraction, color blindness simulation, conflict detection | Irsyad |
| `ai-analysis/`, `verification/`, `src/app/api/` | AI legend reading and the server routes that call the provider | Steven |
| `image-repair/` | Category masks, pattern drawing, PNG export | Rico |
| `src/app/`, `src/components/`, `src/stores/`, `tests/e2e/` | Interface, state and integration | Naifah |

## Known limitations

- One image per session, PNG or JPEG, up to 5 MiB and 4096 px on the longest side.
- Patterns for at most four categories.
- Works best on flat-color visuals. Photos, gradients, heatmaps and detailed illustrations
  aren't supported.
- Text in the same color as a filled area, thin lines and very small legends may not be fully
  covered by the pattern.
- The simulation is an approximation. WarnaAjar isn't a diagnostic tool and can't guarantee
  that an image will be readable for every person with color blindness.

## License

Released under the [MIT License](LICENSE).
