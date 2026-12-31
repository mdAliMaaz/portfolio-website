import { defineConfig } from 'vite';

// base './' lets the built site work from any sub-path (GitHub Pages, S3, a folder on a server).
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 800 } });
