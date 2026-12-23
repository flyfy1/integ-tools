# Integ Tools

Privacy-first browser utilities and practical calculators for
[tools.integ.life](https://tools.integ.life). The site is fully static, runs
tool inputs locally, and publishes 490 indexable pages in English, Chinese,
Spanish, Hindi, Arabic, Japanese, and Indonesian.

## Development

```bash
npm install
npm run dev
npm test
npm run lint
```

`npm run build` writes the GitHub Pages artifact to `dist/`, including localized
HTML, canonical and hreflang metadata, JSON-LD, sitemap, robots, CNAME, and the
404 fallback. Pushes to `main` deploy through `.github/workflows/pages.yml`.

## Page analytics

Production uses the **Integ Tools** GA4 property and the
`tools.integ.life — Production` web stream (`G-G9R5B7MNQX`). Enhanced
measurement is disabled in GA. Only public catalog/tool paths are reported;
query strings, fragments, referrers, tool inputs, results and arbitrary paths
are excluded. Pageviews cover initial loads and browser history navigation,
with duplicate paths suppressed. Local, preview and embedded pages do not load
the Google tag. Ad personalization and Google signals are disabled.

## LLM VRAM calculator

`/en/llm-vram-calculator/`, code in `src/llmVram/`. The maths (`calc.ts`), the config.json reader (`config.ts`), the
data and one language file are lazy chunks, loaded on that page only; `lazy.tsx` must not import them statically.
Settings live in the query string, which analytics never reports. `article.ts` renders the explanation, checks and
FAQ for both the app and the static pages.

Add a model:

1. Add an entry to `src/llmVram/data/model-list.json`: `id`, `name`, `repo` (Hugging Face repo with a public
   config.json), `gguf` (repo with published GGUF files), and `moe` such as `"35B total, 3B active"` if it applies.
   Use `mirror: true` when the original needs a login, `fixed` for models released only in their own low-bit format.
2. Run `npm run vram-models -- <id>` (Node 22.18+). It reads config.json, tensor headers and file sizes, never
   weights, and rewrites that model in `models.json`. Without an id it refreshes every model.
3. If it stops with a warning, the cache layout is not one `config.ts` understands: leave the model out, or add the
   rule there with a check against a llama.cpp log in `data/checks.json`.
4. Run `npm test`. `tests/render.test.mjs` expects "34 of 40" for the default card; update it when the list changes.

Cards and the default GPU share of Mac memory are in `data/hardware.json`, each with its source. Texts are in
`text/<locale>.ts`; model and quantization names are not translated. The calculator started as a standalone project;
this copy is the maintained one.

## Practice sheets

`/en/name-tracing-generator/` and `/en/cursive-worksheet-generator/`, code in `src/worksheets/`. The pages, the layout
and HarfBuzz are lazy chunks; the letter data in `public/worksheet-fonts/` loads on these pages only.

- `letters.ts` turns text into pen strokes. `layout.ts` makes rows and pages in points from them. The preview, the
  print view and `pdf.ts` all draw that one result, so a new sheet type only needs its own entries and settings.
- The letters are single lines, not outlines, so dashes are clean and the guides sit on the measured heights.
  `scripts/build-worksheet-fonts.py` derives them from Quicksand and Playwrite US Trad (SIL OFL 1.1). The licence files
  are next to the data and must stay there. The results may not be called Quicksand, which is a reserved name.
- In cursive, HarfBuzz applies the font's joining rules. `tests/worksheets.test.mjs` checks every pair of letters.
- Names are children's personal data: never put them in the address, storage, analytics or a file name.

## Component camera reader

Open `/zh/component-scanner/` or `/en/component-scanner/` on a phone over HTTPS.
Select the component type, allow the rear camera, and align a
single roughly horizontal component near the middle. A local color/geometry
detector searches the frame, follows the painted body and shows a magnified crop.
Resistor scanning detects 4 or 5 bands automatically without restarting the camera.
The reader samples the located body every 450 ms and requires three matching frames before
capturing a candidate. A stable, decodable reading closes the camera automatically
and opens a phone-friendly review: value, frozen component photo, color sequence,
and tolerance uncertainty. Detection alone does not stop scanning. Users can also
use the current frame before stability, confirm colors, correct them, or scan again.
Direction details and editing controls are collapsed until needed. Direction inference
checks valid digit/multiplier/tolerance positions and metallic end bands. Camera
readings also compare clear gaps between band edges: a distinctly isolated end
band favors that end as tolerance. The preferred candidate explains its evidence
and keeps another valid direction in an expandable section. Equal/uncertain gaps
retain both candidates; conflicting spacing and colors prompt verification.
Manual colors alone provide no spacing evidence. Dim tolerance colors stay unconfirmed. Camera tracks stop on pause, navigation, or
when the page becomes hidden. Frames stay in memory on this device; only
explicitly submitted Debug previews are uploaded.

This experimental reader supports 4/5-band resistors, 4-band EIA inductors and
5-band MIL inductors (with a wide silver identifier). It reads marked nominal
values and tolerance, not actual measurements or component type. It does not
scan SMD text, 6-band resistors or unmarked parts. Lighting, glare, body paint
and similar colors can cause incorrect candidates. Verify colors and use a
meter for critical values. Dim bands are marked for review; an uncertain tolerance
color does not produce a definite percentage in the camera result. Code tables follow the linked Vishay and Bourns
references on the tool page. Automated camera tests use controlled pixels and
mock media streams; real phone optics still need physical-component validation.

The optional **Debug / report a recognition problem** flow automatically previews the current scan
photo and submits it with explicit consent to shared Integ Feedback. It imports
the service-owned SDK from `https://discuss.integ.life/v1/feedback/client.js`.
Compression, validation, private storage, retention, receipts and operator export
are maintained in `integ-life/integ-feedback` for other projects to reuse.
Opening Debug or selecting an image does not upload it. Reports include the
selected type, band count, colors, candidate values, direction evidence and optional description.

The [color-code and measurement guide](https://tools.integ.life/zh/component-scanner/#component-guide)
below the reader explains resistance/inductance units, nominal values and tolerance,
reading direction, supported EIA/MIL layouts, a shared color table, and instrument
measurement. Five illustrated examples can be loaded into the manual reader.
Chinese and English guidance includes manufacturer and instrument references.

Localization runs on a reduced frame, while color sampling uses the source
resolution component region and checks nearby strips when glare obscures the
center. Live colors need three matching observations within five frames;
brightness warnings do not reset the vote. Pause re-reads the frozen frame
immediately. Debug uses that frame (component crop when located) without asking
for another file, with up to three optional extra photos. Changing previews
clears consent, and a successful receipt must confirm every attachment.

Review retains the exact captured frame after the camera track stops. New scans
clear the previous value and report draft; color corrections keep the photo and
require another confirmation. Phone capture preserves the video aspect ratio
inside a bounded viewport so localization boxes match the visible source.
