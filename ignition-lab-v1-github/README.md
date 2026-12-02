# Ignition Lab v0.2.0 Alpha

A static GitHub Pages prototype for the Ignition Lab interface.

## Files
- `index.html` — app structure and Three.js import map
- `style.css` — dark industrial UI
- `app.js` — tabs, local project settings, illustrative 2D/3D views

## Run locally
Because `app.js` uses JavaScript modules, do not open `index.html` directly as a `file://` URL.
Use VS Code Live Server, or run:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish with GitHub Pages
1. Open your GitHub repository.
2. Open **Add file → Upload files**.
3. Upload `index.html`, `style.css`, and `app.js` to the repository root (same level as each other).
4. If GitHub asks whether to replace existing files, choose replace/overwrite for these three files.
5. Scroll down, enter a commit message such as `Build Ignition Lab v0.2 interface`, and click **Commit changes**.
6. Open **Settings → Pages**.
7. Under **Build and deployment**, select **Deploy from a branch**.
8. Select branch `main` and folder `/ (root)`, then click **Save**.
9. Wait for the Pages deployment to finish. Open the published URL shown in Settings → Pages.

If Pages is already enabled for `main` and `/root`, you only need to upload and commit the files. A new deployment should start automatically.

## Notes
- Three.js is loaded from jsDelivr, so the 3D viewer needs an internet connection.
- Project settings are saved in the current browser using localStorage; this is not cloud sync.
- The 2D/3D geometry and sample charts are illustrative only. They are not dimensioned engineering drawings, validated physical models, or predictions of motor performance.
- The propellant tab is a source-record placeholder; it does not contain propellant recipes or motor-design calculations.
