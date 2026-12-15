# Publish / update on GitHub

1. Download and extract the complete ZIP.
2. Open your existing GitHub repository.
3. Choose **Add file → Upload files**.
4. Upload all extracted files and folders, allowing GitHub to replace files with the same paths. Make sure hidden `.github/workflows/deploy.yml` is included.
5. Commit directly to `main`.
6. Open **Actions** and wait for the Pages deployment workflow to finish with a green check.
7. Open **Settings → Pages** to find the published URL.

No local build is required. GitHub Actions runs `npm install` and `npm run build` for you.

## New controls
- Desktop: mouse wheel to zoom; drag to rotate.
- Touchscreen: pinch with two fingers to zoom; drag with one finger to rotate.
- Use **ZOOM +** and **ZOOM −** for incremental zoom, **FOCUS WORDS** for a close-up, and **RESET VIEW** to return to the default camera.
