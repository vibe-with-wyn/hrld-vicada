import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('/three/') ||
            id.includes('\\three\\') ||
            id.includes('@react-three')
          ) {
            return 'vendor-three';
          }
          if (
            id.includes('framer-motion') ||
            id.includes('lenis') ||
            id.includes('lucide-react')
          ) {
            return 'vendor-motion';
          }
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('scheduler')
          ) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
