# Step 01 — Scaffold, Tooling & Spatial Shell

**Goal:** Initialize a clean, strict TypeScript + Vite workspace with Three.js, `@mediapipe/tasks-vision`, and `temporal-polyfill`, plus a full-bleed obsidian canvas shell ready for WebGL rendering.

---

## Prerequisites
- Node.js 20+ and `npm` available in `c:\Users\USER\Desktop\2027`.
- Read [`../../docs/DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) before creating styles.

---

## Files to Create

1. **`package.json`**
   - Scripts:
     - `"dev": "vite"`
     - `"build": "tsc --noEmit && vite build"`
     - `"preview": "vite preview"`
     - `"typecheck": "tsc --noEmit"`
   - Runtime dependencies:
     - `three`
     - `@mediapipe/tasks-vision`
     - `temporal-polyfill`
   - Dev dependencies:
     - `vite`
     - `typescript`
     - `@types/three`

2. **`tsconfig.json`**
   - `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "bundler"`
   - `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"isolatedModules": true`
   - Include `src` directory.

3. **`vite.config.ts`**
   - Set `build.target: 'esnext'` so top-level `await` / dynamic ES imports work cleanly.
   - Configure clean alias `@` -> `./src`.

4. **`index.html`**
   - `<title>CHRONOS // 2027</title>`
   - `<meta name="theme-color" content="#030508">`
   - Load `Space Grotesk` (weights 400, 500, 700) and `JetBrains Mono` (weights 400, 600) with `display=swap` (plus system fallbacks in CSS so offline/blocked fonts never break layout).
   - Mount `<canvas id="particle-canvas"></canvas>` and `<div id="hud-root"></div>`.

5. **`src/styles/reset.css` & `src/styles/tokens.css`**
   - Full-viewport `100dvh` / `100vw`, `overflow: hidden`, `background: #030508`, `color-scheme: dark`.
   - Define CSS custom properties matching `docs/DESIGN_SYSTEM.md` (`--bg-void`, `--surface-glass`, `--border-hairline`, `--text-primary`, `--text-muted`, `--accent-cyan`, `--accent-gold`, `--accent-alert`).
   - Do **not** use a global `animation-duration: 0.01ms` reduced-motion hack.

6. **`src/main.ts`**
   - Minimal bootstrap verifying canvas mount, DPR sizing, and console readiness log (`[CHRONOS] Shell initialized`).

---

## Implementation Notes
- Keep `src/` modular from day one:
  ```text
  src/
  ├── main.ts
  ├── styles/
  │   ├── reset.css
  │   └── tokens.css
  ├── countdown/       # Step 02
  ├── particles/       # Steps 03 & 04
  ├── vision/          # Step 05
  ├── interaction/     # Step 06
  ├── personalization/ # Step 07
  └── hud/             # Step 08
  ```
- Do **not** copy MediaPipe WASM binaries manually out of `node_modules` unless Step 05 explicitly stages static assets into `public/wasm` via a clean build/copy script.

---

## Acceptance Criteria
- [ ] `npm install` succeeds cleanly without peer-dependency errors.
- [ ] `npm run typecheck` exits with code `0`.
- [ ] `npm run build` produces `dist/` with zero warnings/errors.
- [ ] Opening `npm run dev` renders a pure `#030508` full-screen void with zero scrollbars and zero console errors.

## Verification Commands
```powershell
npm install
npm run typecheck
npm run build
```

When verified, mark Step 01 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 02**.
