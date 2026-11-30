# MergeClip — browser video studio

A static, client-side video editing application derived from the supplied VisionLab source. No application server, account, upload API, or cloud inference is required. The GitHub Pages build downloads and serves the detector runtime and model as static assets; user media is read from browser File/Blob objects. The original shared shadcn/Radix controls, header/sidebar layout, locale infrastructure, settings, theme/density providers, PWA and mobile navigation are retained. Legacy VisionLab source and shared packages remain in the repository for reuse; they are not exposed as MergeClip product routes. The inherited workspace package names are retained to keep the original Bun lockfile consistent.

## Run / verify

Requires Node.js 22 and Bun as pinned in the original package.json. From the repository root:

```sh
bun install --frozen-lockfile
bun run test
bun run test:template
bun run check
bun run models
bun run dev
```

`bun run models` installs EfficientDet-Lite0 CPU/GPU model files and the MediaPipe runtime into `apps/web/public/vision-assets`. It is not required to open the editing UI, but is required for AI operations. For a static build, run `VITE_BASE_PATH=/mergeclip/ bun run build`; the result is `apps/web/dist/`. The development server and static build do not need a media backend. The Pages workflow calculates the correct repository base path from GitHub, downloads and checks model assets, builds and deploys the static output. Enable **Settings → Pages → Source → GitHub Actions** in the new repository. Hash routing avoids deep-link 404s on Pages. A custom domain at the root uses `/` as the base.

## Editing workflow — Final Cut inspired workspace

1. Import files into the **Event Browser** (import no longer auto-appends). Select a source thumbnail to preview it, set source in/out points using I/O in the Viewer, then drag the source onto the timeline or use W (insert) / E (append). Media, Titles and Effects tabs offer searchable media, title presets and color presets. Source files are never modified.
2. The **Magnetic Timeline** has a proportional time ruler, clip filmstrips, waveform previews, connected title lanes, playhead and skimmer. A selects/moves; T trims (right edge between clips performs a roll, clip body slips); B cuts; R selects a range; H pans; the Retime tool exposes speed handles. Drag a clip edge for ripple trim; drag the body in Select for reorder; drag the title edges or body to trim/move its source-relative range. Drag the volume line to adjust gain. Toggle snapping/skimming and adjust zoom or Fit. Delete removes a selected range or clip; Ctrl/Cmd+B cuts at playhead; Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z undo/redo. Arrow keys step by one project frame, Space plays. Drag changes commit one history entry on release, not one per pointer move. Titles follow the owning primary clip; they cannot extend beyond its source interval or move to another clip via drag.
3. The **Viewer** switches between source and project. Direct Crop mode displays the unrotated source and exposes eight handles. Transform mode lets you change position and scale; the Video inspector has numeric/slider precision controls for position, scale, crop, rotation and flip. Drag the selected untracked/manual title anchor in the Viewer; manually animated titles update a keyframe at the displayed frame. AI-tracked anchors are read-only until tracking is cleared. Edits and preview use the same crop/transform projection as the export renderer.
4. The **Inspector** separates Video, Color, Audio, Speed, Text and AI. Color has an RGB histogram of the actual rendered frame and adjustable brightness/contrast/saturation/hue/grayscale. Effects Browser presets are real clip edits. Audio uses the existing source audio pipeline. Speed controls retime source footage, including changes to pitch. Fades are video-only. The text inspector retains editable content, size, color, background, time range and manual keyframes.
5. AI: select a clip and text layer, seek to the starting frame, detect objects, select a detection and track forward. The existing EfficientDet-Lite0 local detector samples every 200 ms; same-class spatial/scale matching links detections, stopping when lost. This is not identity recognition or an occlusion-proof tracker.
6. **Share** opens output settings in the shared dialog. Select MP4/WebM, resolution, FPS and bitrate. Export uses an independent worker, MediaBunny demux/mux and WebCodecs, with OffscreenCanvas rendering. Codec availability is browser/device-dependent. Output is buffered in memory and downloaded locally. Cancel terminates the worker.
7. The current project and File blobs autosave in IndexedDB. Existing saved projects remain readable (transform is optional with identity defaults). Clear project removes local media and edits.

Design reference: Apple's [workspace](https://support.apple.com/en-by/guide/final-cut-pro/ver2a27194eb/mac), [trim](https://support.apple.com/en-lamr/guide/final-cut-pro/ver9847ec25/mac), [range selection](https://support.apple.com/en-il/guide/final-cut-pro/ver28cca92/mac), [blade](https://support.apple.com/en-ae/guide/final-cut-pro/ver4e30479/mac) and [skimming](https://support.apple.com/en-nz/guide/final-cut-pro/vere9ba3609/mac) guides. This is a browser implementation inspired by that interaction model, not an exact reproduction of Apple software.

## Architecture

- `apps/web/src/mergeclip/project.ts`: edit-domain model, time mapping, validation, split, tracking match and keyframe interpolation.
- `edits.ts`: source-aware ripple, roll, slip, magnetic reorder, range removal, insert, retime, title and gain operations.
- `Timeline.tsx`: interactive ruler, pointer-captured editing gestures, snapping, skimming, title lanes and zoom.
- `Browser.tsx`, `EffectsBrowser.tsx`: source/event browser, source ranges, title/effects presets.
- `Filmstrip.tsx`, `filmstrip.ts`: real sampled thumbnails and audio peaks, separate bounded caches and serial queues.
- `CropOverlay.tsx`, `ViewerHandles.tsx`, `Scopes.tsx`: direct viewer controls and frame histogram.
- `render.ts`: shared Canvas 2D compositor and invertible image geometry for preview and export.
- `media.ts`, `Preview.tsx`: file inspection, local playback and seek lifecycle.
- `Studio.tsx`, `studio.css`, `copy.ts`: responsive editor built from the shared UI wrappers; complete English/Persian editor copy, partial Arabic, English fallback for other original shell languages.
- `ai.ts`: lazy local detector integration using the existing VisionLab runtime and worker.
- `export.worker.ts`: sequential clip composition, concurrent audio/video encode, mux, progress and cancellation via worker termination.
- `storage.ts`: IndexedDB persistence.
- `routes.ts`, `app/App.tsx`: MergeClip studio/settings routes on the original shell.
- `.github/workflows/deploy-pages.yml`: static-only build and Pages publishing.

MediaBunny API references: https://mediabunny.dev/guide/media-sources and https://mediabunny.dev/guide/media-sinks .

## Verification status (partial, not a production readiness claim)

Observed for this revision: 19 edit-domain and renderer tests passed (12 new and 7 existing); 142 template tests passed; strict TypeScript check passed for the dependency-free edit, project, renderer, storage and copy modules; syntax transpilation of 19 TS/TSX editor files produced no diagnostics. The full React typecheck stopped at missing `vite/client`; npm registry resolution failed with EAI_AGAIN and Bun is absent. React/Vite compilation, browser interaction, actual video export, model execution, visual fidelity, GitHub Actions, and performance benchmarks are **unverified**. The previous verification claims are not treated as browser evidence for this revision.

Before deployment, test with real MP4 and WebM files: import at least two different clips with audio, trim/split, reorder, apply crop and color, add text, track an object, reload the project, export both supported formats, and inspect output duration, sound, text position and frame content. Test mobile RTL and desktop LTR, all relevant themes, cancellation and unsupported codecs. Model files are not bundled in this source ZIP; the installer/workflow obtains them. This is a sequential clip editor, not a full nonlinear multi-track compositor. Independent connected video/audio tracks, overlapping transitions/crossfades, compound clips, multicam, full precision editor, speed ramps, full video-effect stack, speech recognition, background removal, generative AI, pitch-preserving time stretching, robust re-identification, direct-to-disk streaming export and measured device benchmarks are not implemented. Large outputs can exceed memory or storage quota. Container support in MediaBunny does not guarantee native HTML video preview support.
