import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { youtvPwaPlugin } from './pwaBuild';
import { visionLeanBuildPlugin, visionFeatureAliases } from './leanBuild';
export default defineConfig(({ mode }) => {
  const desktop = mode === 'desktop';
  return {
    base: desktop ? '/' : process.env.VITE_BASE_PATH || '/',
    publicDir: desktop
      ? '.desktop-public'
      : process.env.VISIONLAB_PAGES_BUILD === '1'
        ? '.pages-public'
        : 'public',
    server: desktop
      ? {
          headers: {
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Embedder-Policy': 'require-corp',
          },
        }
      : undefined,
    plugins: [
      react(),
      tailwindcss(),
      ...(desktop
        ? [
            {
              name: 'vision-desktop-html',
              transformIndexHtml: (html: string) =>
                html.replace(/<link rel="manifest"[^>]*\/>/, ''),
            },
          ]
        : [youtvPwaPlugin()]),
      visionLeanBuildPlugin(),
    ],
    build: {
      outDir: desktop ? 'dist-desktop' : 'dist',
      minify: 'esbuild',
      cssMinify: 'esbuild',
      cssCodeSplit: true,
      sourcemap: false,
      manifest: true,
    },
    resolve: {
      alias: [
        ...visionFeatureAliases(
          loadEnv(mode, process.cwd(), 'VITE_').VITE_TEMPLATE_FULL_FEATURES ===
            '1',
        ),
        {
          find: '@',
          replacement: fileURLToPath(new URL('./src/', import.meta.url)),
        },
      ],
    },
    test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
  };
});
