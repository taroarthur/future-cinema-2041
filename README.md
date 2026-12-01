# Future Cinema 2041

A design fiction for IML 455 (USC School of Cinematic Arts, Fall 2026): cinema in 2041, shown through five artefacts brought back from one week in March.

Built with [Astro](https://astro.build). It's a static site, deployed to GitHub Pages by the included workflow.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:4321/future-cinema-2041/

## Deploy to GitHub Pages

1. Create a new **public** repository on GitHub. Any name works; the workflow reads it. `future-cinema-2041` keeps the URL tidy.
2. Push this folder to its `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Future Cinema 2041"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
4. The **Actions** tab shows the deploy running. When it finishes, the site is at
   `https://<your-username>.github.io/<repo-name>/`

Every push to `main` redeploys.

## Images

Drop files into `public/images/` with the names below. Any of `.jpg`, `.png`, `.webp` or `.avif` works. Until a file exists, its slot shows a placeholder: labelled with the slot name and brief in `npm run dev`, and a plain frame with no notes on the live site. A post in the X thread whose picture is missing goes without it on the live site. Pictures are cropped to fit, so the ratios are the shape each image is shown at.

| File name | Where it appears | Shown at | Prompt |
|---|---|---|---|
| `mj-07` | Review hero | 16:9 | MJ-07 |
| `mj-03` | X thread, post 2: The Globe | 16:9 | MJ-03 |
| `mj-04` | X thread, post 5: Apple TV | 16:9 | MJ-04 |
| `mj-05` | Stereorama, top band | 3:1 | MJ-05 |
| `mj-06` | IMAX blog hero | 1.90:1 | MJ-06 |
| `mj-08` | Review, "More reviews": Hamlet | 16:9 | MJ-08 |
| `mj-09` | Review, "More reviews": Genflix | 16:9 | MJ-09 |
| `mj-av` | Rei Castellanos avatar (X) | 1:1 | MJ-AV |
| `mj-av2` | Dale Ostrowski avatar (blog) | 1:1 | MJ-AV2 |
| `ditl-0730` | A day in 2041, 7:30am (mirror wall) | 4:5 | from your DITL draft |
| `ditl-0815` | 8:15am (ticket gate) | 4:5 | from your DITL draft |
| `ditl-0845` | 8:45am (Shibuya crossing, holograms) | 4:5 | MJ-01, re-cropped |
| `ditl-0901` | 9:01am (VR workstation or splat review) | 4:5 | from your DITL draft |
| `ditl-1200` | 12:00pm (robot konbini) | 4:5 | from your DITL draft |
| `ditl-1300` | 1:00–7:00pm (agent fleet) | 4:5 | from your DITL draft |
| `thumb-x-thread`, `thumb-ultraray`, `thumb-stereorama`, `thumb-imax-blog`, `thumb-sight-and-sound` | Landing reel | each artefact's own ratio | screenshots of the finished pages |

Export at roughly 2× the shown size (the 3:1 Stereorama band at 2880 × 960, for example) and compress to WebP or a quality-80 JPEG.

## Where things live

```
src/
  lib/site.js              artefact list and base-path helper
  lib/images.js            finds files in public/images/
  layouts/Base.astro       html shell, self-hosted fonts, entrance motion, lens backgrounds
  layouts/Artefact.astro   the frame around every artefact
  components/ImageSlot.astro
  styles/frame.css         tokens and frame styles
  scripts/gl/              shared WebGL2 engine, the four shaders and their presets
  scripts/landing.js       reel, cube panel, day picture, timeline lens
  scripts/cube.js          the glass cube (three.js), loaded when it nears the screen
  scripts/light-pleats.js  Stereorama band shaders (pleated rays and light arcs)
  scripts/ultraray-models.js   three.js line models for the Ultraray guide
  pages/index.astro        landing
  pages/artefacts/*.astro  the five artefacts, each with its own scoped styles
public/media/cube-stage.webp   the cube still, shown when WebGL2 is unavailable
.github/workflows/deploy.yml
```

Artefact pages carry `noindex` and a design-fiction line, so a search result can't pass them off as the real X, Apple or BFI pages. No real logos are used.
