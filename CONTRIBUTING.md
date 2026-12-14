# Contributing to Quoin

Thank you for helping. Bug reports, block type ideas, docs corrections and pull requests are all welcome. Questions go to [Discussions](https://github.com/AmineSeboui/quoin-editor/discussions). Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report a security problem privately as [SECURITY.md](SECURITY.md) explains, never in a public issue.

## Setup

You need Node 22 (the version CI runs) and npm.

```bash
git clone https://github.com/AmineSeboui/quoin-editor.git
cd quoin-editor
npm ci
npx playwright install chromium webkit firefox
```

The package lives at the root. `demo/` is the demo site, a separate package with its own `npm ci`.

## The documentation

The guide is written and served at [quoincloud.com/docs/editor](https://quoincloud.com/docs/editor), from a repository that is not public, and its tests hold every page to the package that site installs. To correct a page, open an issue here naming it. A change here that a reader would notice needs its page updated there, which the issue or pull request should say.

Two pages are made here: the engine and headless references are generated from the source into `demo/docs/` each time the demo site is built, and the site copies them in when it moves to a new release. Edit the declarations, never the generated pages.

## The demo site

`demo/` depends on the package at the root through `file:..`, so build the root first. `npm run build` in `demo/` builds the site into `demo/dist/`, each page's main content drawn at build time with `QuoinView` and every live editor mounted in the browser; `npm run dev` serves the same pages while you edit. `npm test` in `demo/` checks the built pages' titles, descriptions, canonical addresses, Open Graph tags and links, and `npm run test:e2e` runs axe and the live demos over every page in Chromium, Firefox and WebKit.

```bash
npm run build
cd demo && npm ci && npm run build && npm test && npm run test:e2e
```

The AI page's editor answers from a simulated model, so the site needs no key. To try it against a real one, put a key in `demo/.env.local`, which git ignores, `GEMINI_API_KEY=...` for Gemini or `ANTHROPIC_API_KEY=...` for Claude, and run `npm run dev:ai` in `demo/`. Only that dev server serves `api/ai`: it reads the key on your machine, asks the model with a low thinking level so answers start quickly, and streams them back. It answers from the latest Gemini Flash Lite, which a free Gemini key can call, when only a Gemini key is set and from Claude Opus 5.5 otherwise, and says which when it starts; `QUOIN_AI_PROVIDER` (`gemini` or `anthropic`) and `QUOIN_AI_MODEL` in the same file pick another. The built site never has the route or a key.

```bash
cd demo && npm run dev:ai
```

The README's animation, `demo/public/quoin-demo.gif`, and the social preview, `demo/public/og.png`, are committed files that you regenerate by hand, never in CI. `npm run record:demo` serves the built site from `demo/dist/`, plays a scripted writing session on the home page's editor in Chromium at 1280 by 720 in the light theme, with every request off the machine refused, and encodes the frames with `gifenc`; the script fails unless the site is built. `npm run render:og` screenshots `demo/og.html`, a page the site neither builds nor links, at 1280 by 640. Both use the system fonts of the machine that runs them, so rerun them on macOS to keep the look of the committed files, then look at the result before you commit it. `scripts/hero-assets.test.ts` holds both files to their size, dimensions and limits (under 3 MB and under 1 MB).

```bash
npm run build && (cd demo && npm run build)
npm run record:demo && npm run render:og
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run build` | Builds every entry into `dist/`, in ESM and CommonJS, and the stylesheet |
| `npm run lint` | ESLint, and a check of what the engine may import |
| `npm run typecheck` | TypeScript over the sources and the Playwright specs |
| `npm test` | The Vitest suite, in jsdom |
| `npm run test:coverage` | The same, with the coverage thresholds: 90 percent of lines on `src/engine`, 95 on `src/view`, 97 on `src/blocks`, 98 on `src/ui`, 98 on `src/hooks` (`useAutosave`), 98 on `src/context.tsx` (`useQuoin`), 98 on `src/i18n` (`useLabels`), 97 on `src/canvas` and 97 on `src/menus` |
| `npm run test:e2e` | The Playwright suite, against a harness served by Vite, bundled first where `CI` is set |
| `npm run test:e2e:dist` | A smoke set of the Playwright specs in Chromium, against the same harness over the built `dist/` (run `npm run build` first) |
| `npm run check:css` | Every rule of the built stylesheet is scoped to the editor, and no stylesheet or component sets a left or right inline side, such as `margin-left`, `right-0` or a style's `paddingLeft`, without a `physical:` reason on the line above |
| `npm run check:directives` | Client entries carry `'use client'`, server entries do not |
| `npm run check:size` | Each entry stays within its gzip budget |
| `npm run check:consumer` | Packs the package, installs it in a fresh project and typechecks every entry and every `ts` and `tsx` sample of the README and MIGRATION.md |
| `npm run record:demo` | Records the README's animation from the built site into `demo/public/quoin-demo.gif` |
| `npm run render:og` | Draws `demo/og.html` into the social preview, `demo/public/og.png` |

## Tests

Write the test first, see it fail, then make it pass, and keep it. Unit tests sit next to the code they test (`*.test.ts` or `*.test.tsx`); browser behaviour, such as typing, selection, the clipboard, drag and drop and axe scans, belongs in `e2e/tests`.

Playwright runs on Chromium, Firefox and WebKit in CI, split across six shards that each report a blob. The `e2e` job merges those into the one HTML report the run attaches, and carries the shards and the smoke set over the built package as its own result, so the branch policy has one check to require. Locally the harness is served by the Vite development server, so an edit to it needs no restart; where `CI` is set it is bundled first and served as static files, which spares every test the hundreds of module requests a navigation would otherwise make.

To run one browser locally:

```bash
npx playwright test --project=chromium
```

The harness imports the sources, so CI also runs a smoke set against the built package after `npm run build`: typing, formatting, the slash menu, drag and drop, undo, a table, an image, two collaborating pages and the emoji the build loads on demand. To run the whole suite against the build:

```bash
npm run build && npx playwright test -c playwright.dist.config.ts --project=chromium
```

Firefox, and the Linux builds of the other two, can be run in the Playwright image CI uses. From the repository root, with Docker running (use the image tag that matches the installed `@playwright/test`):

```bash
docker run --rm --ipc=host -v "$PWD":/src:ro \
  mcr.microsoft.com/playwright:v1.64.0-noble bash -lc '
    mkdir -p /work && cd /src &&
    tar --exclude=node_modules --exclude=dist --exclude=.git --exclude=demo \
      --exclude=playwright-report --exclude=test-results -cf - . | tar -xf - -C /work &&
    cd /work && npm ci --no-audit --no-fund && CI=true npx playwright test --project=firefox'
```

Add `--cpus=1` after `--ipc=host` to reproduce the timing of a CI runner. With `CI` set, the performance spec holds the large document to 16 ms scaled by a calibration measured on the runner (never below 1) and compares it with a small one rather than holding it to a fixed time, so it holds on a slow machine.

## Before you open a pull request

Run the gate CI runs:

```bash
npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run check:css && npm run check:directives && npm run check:size
npm run check:consumer
QUOIN_REACT=18 npm run check:consumer
```

`check:consumer` runs against React 19 by default, and `QUOIN_REACT=18` checks React 18. If you change what an entry exports, run `npm run sync:exports` and commit the updated `package.json`.

## Commits and pull requests

- Commit subjects follow [Conventional Commits](https://www.conventionalcommits.org/): `fix(view): keep the caret in place after a remote change`, `feat(table): ...`, `docs: ...`. A breaking change takes `!` after the type and says what breaks in the body.
- Keep a pull request to one change, and say in its description what it fixes and how you checked it.
- Add a line to [CHANGELOG.md](CHANGELOG.md) for anything a user of the package would notice, in the top section while it is unreleased, or under a new `## Unreleased` heading once it has a date.
- No AI attribution lines are required, or expected, in commits or pull requests: no `Co-Authored-By` trailer for a tool, no "generated with" footer. You are the author of what you submit.

## Code style

- Files stay small and do one thing, well under 300 lines.
- Comments are rare and explain why, never what the code already says, and name no ticket or issue.
- Every string the canvas shows or speaks comes from its labels, so a host can translate it.
- The engine (`src/engine`) has no runtime dependency and imports nothing from React or the rest of the package; `npm run lint` checks what it imports.
- Prose in docs, comments and messages avoids em and en dashes; typographic characters in code and tests are written as `\u` escapes.
- Prose is British English: `colour`, `licence`, `grey`. Code keeps the spelling of what it names, so a CSS property, a public key such as `textColor` and the label that mirrors it stay American.

## Licence

By contributing, you agree that your contribution is licensed under the [MIT licence](LICENSE) of the project.
