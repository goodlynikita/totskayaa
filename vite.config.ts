import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: 'web',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: ['index.html', 'program/index.html', 'practice/index.html', 'calculator/index.html', 'calculator/quote/index.html']
        .map((entry) => new URL('./web/' + entry, import.meta.url).pathname),
    },
  },
  plugins: [react(), tailwindcss()],
  server: { allowedHosts: true },
});
