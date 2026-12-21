import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds to one self-contained dist/index.html that opens by double-click (no server needed).
export default defineConfig({ plugins: [viteSingleFile()], build: { outDir: 'dist' } });
