# MergeClip portable projects, frames and annotations

All user media is processed locally. The app shell, dependency manifest and GitHub Pages deployment remain unchanged.

## Workflows

- **Save .mc / Open .mc**: export or replace the current project with a versioned ZIP32 STORE archive. `manifest.json` describes the project, assets and fonts, while `media/` and `fonts/` contain original file bytes. Effects, LUTs, text, drawing and subtitle state are included. Undo history and transient UI state are not included. ZIP64 and archives above the ZIP32 size limit are not supported.
- **Extract frames**: choose periodic interval or scene difference, output image format, maximum dimension and quality. Scene detection uses normalized pixel difference against the previous sampled frame, with a threshold and minimum gap. Results are saved in a ZIP with `frames.json`. This is not semantic scene recognition.
- **Drawing**: pen, highlighter, arrow, line, rectangle, ellipse and timed text; adjust stroke, fill, opacity, font and start/end. Timeline handles move and trim items. Drawing and subtitle composition is shared by preview and export.
- **Subtitles**: import SRT, VTT or an ASS/SSA subset; edit selected text styling; export SRT/VTT/ASS. Follow edits maps cues through clip trims, cuts, reorder and retime, or disable to retain absolute timeline timing. ASS is not a full libass implementation.
- **Local speech recognition**: selected primary clip audio, browser on-device recognition only, requires local language availability; user can request installation of a language pack. No network recognition or microphone fallback. Timing is approximate. Browser support and actual recognition are unverified.
- **Export**: optional WSOLA pitch preservation for primary clip audio and block-motion frame interpolation. Interpolation is not dense optical flow, may introduce artifacts, and is incompatible with active privacy tracking. Preview does not simulate interpolated frames.
- **Looks**: 12 additional combinations of existing effects, for 31 total presets. Effect card dimensions are scoped to the editor.
- **Locales**: new primary labels are translated across the existing 30-language registry; specialized parameter labels and diagnostics still require translation.

## Validation

Run `bun run test`, `bun run test:template`, `bun run check` in the repository. In the delivery environment, 99 editor tests and 142 template tests passed with Node. Chromium Canvas fixtures verified drawing, subtitle composition, and motion rendering on the main thread and an isolated worker, and 30 CSS fixture geometries passed. ZIP interoperability was checked with unzip. Full React/Vite build was blocked by missing dependencies (`vite/client`), so full UI, speech recognition and actual media decode/encode/export remain unverified. No new npm dependencies were introduced.
