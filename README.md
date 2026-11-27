# Valoric Redwood SDK

Redwood studio exports whole projects and folds existing codebases back in.

**Reviewed 2026-11-27** · 2026-08-14 → 2026-08-15 · 6 commits

- **What it is** — RedwoodJS app with studio pages, Golem chat, codegen, and an in-browser TypeScript kernel.
- **Focus** — Turns a prompt into a downloadable project instead of leaving the answer in a chat pane.
- **Learning outcome** — Export a generated app, import a brownfield codebase, and inspect the diff in one browser surface.
- **Innovation** — The browser kernel mirrors the WASM kernel's contract and caches a state stack for O(1) `state()` across 1000+ operations.
- **Build** — one-day build, 6 commits

## Screenshots / evidence

No captured visual surface — repo holds only favicons; no studio screenshot was captured.

## Run

```bash
yarn install
yarn redwood dev
yarn redwood --help
yarn verify
```
