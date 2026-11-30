# MergeClip — Color & Effects Studio

Apply this patch after `mergeclip-connected-layers.patch`. Existing projects are compatible: `Clip.effects` and `Layer.effects` are optional, and their contents are persisted by the existing IndexedDB structured-clone store. The new stack is nondestructive; media files are unchanged. There are no new runtime dependencies or network requests for effects or LUTs.

## Usage

1. Select a primary clip, or select an unlocked connected image/animation/video layer.
2. Open Effects in the Event Browser. Filter the library by category or search by name; thumbnails use the selected source's decoded media. Click a preset or effect to append it to the selected target.
3. In Color (primary clip) or Layers (connected media), expand the effect. Adjust its parameters, bypass, reorder, duplicate, reset or remove it. The intensity slider mixes original and processed pixels. For animated intensity, position the playhead and add at least two intensity keyframes; source time is used for primary clips and layer-relative time for connected clips. Split/trim preserve that time mapping.
4. Replace Color selects a hue range or an RGB neighborhood (including neutral colors), with a target color, feathering and optional preservation of relative brightness. Selective HSL modifies a selected range rather than replacing the rest of the frame. The existing shared color picker provides a screen eyedropper where supported.
5. Apply Chroma Key to a connected overlay to reveal the storyline below it. Luma Key similarly removes dark or bright pixels. On the primary storyline, keyed transparency reveals the existing black project canvas. These are color/luminance keys, not AI segmentation.
6. Custom LUT accepts one 3D `.cube` grid of size 2–65, optional DOMAIN_MIN/MAX or LUT_3D_INPUT_RANGE; 32 MiB file budget. Red index changes fastest; tetrahedral interpolation is used. 1D and combined 1D/3D LUTs are rejected. Reference: Adobe Cube LUT Specification 1.0, sections 7–8. All operations are SDR/sRGB, not a color-managed HDR/log pipeline.

## Architecture and limitations

- `effect-model.ts`: 30 effect types and 19 editable multieffect looks; parameter normalization, 3D LUT parsing and source-relative intensity keyframes.
- `effect-render.ts`: exact byte-domain point operations, linear-light exposure, 256-entry tone tables, selected-range color operations, spatial kernels, tetrahedral lookup and reusable scratch buffers. `VisualEffectSurface` processes connected visual media with real alpha.
- `render.ts`: effects run on the transformed primary image before the existing fade, titles and connected layers. The unmodified render path is retained when no effect is active. `compositor.ts` uses the same pixel engine on connected media.
- A conservative preflight blocks exporting spatial effects on source intervals with active privacy attachments; a spatial warp could otherwise move identifying pixels outside the tracked cover. Disable the conflicting effect or the privacy attachment. Never treat automated tracking as guaranteed anonymization.
- Cartoon, sketch and stylization are deterministic image processing, not a neural video-to-anime generator. Directional/radial blur are spatial, not motion-vector or optical-flow blur. Intensity can be keyframed; individual parameters are not independently animated yet. GPU/WebGL, HDR, temporal denoise, neural style transfer and segmentation are not implemented here.
- Preview resolution remains bounded by the existing 960-pixel maximum dimension. Preview and export use the same effect implementation at their respective resolutions; pixel kernels may differ visually by resolution. The effect pass is CPU-bound, especially on large frames with spatial effects. No real-time or export-throughput guarantee.

## Validation

- `node --experimental-strip-types --test apps/web/src/mergeclip/*.test.mts`: 53 tests passed (20 new tests, 33 prior).
- `node apps/web/scripts/test.mjs template`: 142 passed, including the no-visible-native-controls contract.
- Strict standalone TypeScript checks on effect-model, effect-render, render, project and layers passed.
- `python scripts/validate-mergeclip-effects-browser.py`: Chromium 144.0.7559.96, 9 Canvas2D assertions on main thread and the same 9 on a classic worker using the actual effect modules. The fixture runner transpiles modules without Vite, uses local deterministic swatches, and shims only fixture IDs on the non-secure opaque test origin. Production module-worker bundling, actual MP4/WebM encode and the full React interaction are not covered by this test.
- Full `tsc --noEmit -p apps/web/tsconfig.app.json` is blocked in the verification environment by missing `vite/client` and dependencies; npm registry DNS is unavailable, Bun is absent. Verify full build and app interactions locally.

Synthetic single-effect CPU microbenchmark in Node (five frames after warmup; includes input buffer copy, excludes decode, compositing, encoding, UI and browser readback):

| Effect | 960×540 ms/frame | 1920×1080 ms/frame |
|---|---:|---:|
| Primary grade (temperature adjustment) | 4.4 | 19.8 |
| Replace color | 20.6 | 78.6 |
| Cartoon | 52.7 | 215.4 |
| Blur | 29.9 | 110.0 |
| Grain | 9.6 | 27.8 |

These are observed sandbox microbenchmarks, not production performance figures.
