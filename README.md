# Portfolio

Interactive cyberpunk portfolio built with Vite + three.js (no other dependencies).

```
npm install
npm run dev       # local dev server
npm run build     # production build in dist/
npm run preview   # serve the build locally
```

## Things to fill in
- `index.html` — Projects scene: replace the three `[Project name]` rows (search `TODO`).
- `index.html` — Contact links (email, GitHub, LinkedIn) and `public/cv.pdf` for the Résumé button.
- `index.html` — `og:image` is `/og.png` (a screenshot). On a real domain make it an absolute URL.

## Things to play with
- **Grab the UFO** and drag it over the broken TV — the tractor beam lifts the TV into the air.
- **Press `` ` ``** (backtick) for an interactive console. Try `help`, `whoami`, `goto math`, `cat contact`, `strike`, `world utopia`, `singularity`.
- **Press `t`** to toggle the live telemetry readout.
- **Konami code** (↑ ↑ ↓ ↓ ← → ← → B A) triggers "singularity" mode — a time-warp storm.

## Handy URL flags
`?nopre` skip preloader · `?scene=0..5` open a scene · `?q=low|high` force quality · `?world=utopia` other world · `?console` open the console · `?holdstrike` freeze a lightning flash

## Deploy
`dist/` is static and uses relative paths (`base: './'`), so it works on GitHub Pages, Netlify, Vercel, S3, etc.
Example (GitHub Pages): push the repo, then publish the `dist/` folder (or use Netlify: build command `npm run build`, publish directory `dist`).
