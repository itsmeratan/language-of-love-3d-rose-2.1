# Language of Love — 3D Rose

A self-contained, browser-based 3D artwork inspired by the supplied Instagram reel. A sculpted rose is layered with **22,186 individual multilingual text cards** using **117 language entries**. It runs in the browser with Three.js and is configured to build and publish automatically through GitHub Actions and GitHub Pages.

## What's included

- Procedural rose petals with curled edges, overlapping layers, soft lighting, and a central bud.
- 22,186 individually instanced text cards. Each card samples its own phrase from the multilingual atlas.
- 117 language entries in `src/languages.js` (including Hindi, Bengali, Odia, Tamil, Telugu, Kannada, Malayalam, and many more).
- Green curved stem and two shaped leaves, also decorated with text.
- Interactive rotation, scroll zoom, focus mode, pause/resume, and reset controls.
- Responsive layout for desktop and mobile.
- A GitHub Actions workflow that installs dependencies, builds the site, and publishes the `dist/` folder to GitHub Pages.

## Publish it without running anything locally

You do **not** need to install Node.js, use VS Code, or run terminal commands. GitHub Actions will compile the site for you.

1. Download the ZIP and extract it on your computer.
2. Sign in to [GitHub](https://github.com/) and create a **Public** repository named `language-of-love-3d-rose`.
3. Open the new, empty repository. Choose **Add file → Upload files**.
4. From the extracted project folder, upload the project contents. Make sure to include the `.github` folder (it contains the deployment workflow) and the `src` folder.
5. Commit the upload to the `main` branch.
6. Open the repository's **Actions** tab. The workflow named **Build and deploy to GitHub Pages** should start automatically. Wait until both the build and deploy jobs show green check marks.
7. Open **Settings → Pages**. Under **Build and deployment**, select **GitHub Actions** as the source if it is not already selected.
8. After the workflow succeeds, GitHub will show the published site URL in **Settings → Pages**. It will normally look like:

   `https://YOUR-GITHUB-USERNAME.github.io/language-of-love-3d-rose/`

   Replace `YOUR-GITHUB-USERNAME` with your GitHub username.

When you upload an updated version of the files and commit it to `main`, GitHub Actions automatically rebuilds and republishes the website.

## Controls

- **Drag** on the rose to rotate it.
- **Scroll** to zoom in and out.
- **Focus words** to zoom in; choose **Wide view** to return.
- **Pause rotation** to stop the automatic movement; choose **Resume rotation** to continue.
- **Reset view** to restore the default position.
- Move the pointer over a text card to show its language and phrase in the caption when the card is under the pointer.

## Project structure

```text
language-of-love-3d-rose/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── src/
│   ├── languages.js
│   ├── main.js
│   └── style.css
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```

## Translation note

The 117 short expressions are curated for this visual artwork. Some translations have gendered forms, dialect differences, or more natural alternatives depending on context. For formal or public-facing translation work, have a fluent speaker review the relevant entry in `src/languages.js`.

## Technical details

- Three.js `0.170.0`
- Vite `6.0.0`
- Node.js 20 in the GitHub Actions build
- No backend, API keys, database, or local server are required after deployment.
- The project uses generated geometry and an in-memory text atlas; it does not depend on external 3D model files or stock images.

## License

MIT. See `LICENSE`.


## Updated in version 2.1.0
- Brighter pink text and lighter petal underlay to prevent the flower from appearing black.
- Larger text cards and stronger text contrast for improved readability when zoomed in.
- Much wider zoom range (close-up to wide view).
- Two-finger pinch zoom on touch devices and dedicated Zoom + / Zoom − controls.
- Mouse-wheel zoom remains supported on desktop.
