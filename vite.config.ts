import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'rewrite-admin-route',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url) {
              const cleanPath = req.url.split('?')[0].replace(/\/+$/, '');
              if (cleanPath === '/admin') {
                const queryIdx = req.url.indexOf('?');
                const suffix = queryIdx >= 0 ? req.url.slice(queryIdx) : '';
                req.url = '/admin.html' + suffix;
              }
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          admin: path.resolve(__dirname, 'admin.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      entries: [
        'index.html',
        'admin.html',
        'src/firebasePublicService.ts',
        'src/firebaseAcademyService.ts',
      ],
      include: [
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/firestore/lite',
      ],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/.git/**',
                '**/dist/**',
                '**/node_modules/**',
                '**/.aistudio/**',
                '**/public/**',
                '**/src/assets/**',
                '**/*.db*',
                '**/firestore.rules*',
              ],
            },
    },
  };
});
