import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

const devKeyPath = '/tmp/aa-dev-cert/key.pem';
const devCertPath = '/tmp/aa-dev-cert/cert.pem';
const useLocalHttps =
  process.env.VITE_DEV_HTTPS === 'true' &&
  fs.existsSync(devKeyPath) &&
  fs.existsSync(devCertPath);

export default defineConfig({
  plugins: [react()],
  server: useLocalHttps
    ? {
        https: {
          key: fs.readFileSync(devKeyPath),
          cert: fs.readFileSync(devCertPath),
        },
      }
    : undefined,
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          charts: ['recharts'],
          pdf: ['jspdf', 'jspdf-autotable'],
        },
      },
    },
  },
});
