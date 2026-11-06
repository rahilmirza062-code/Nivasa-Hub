import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

function getBackendTarget() {
  if (process.env.VITE_BACKEND_URL) {
    return process.env.VITE_BACKEND_URL;
  }
  const activePortFile = path.resolve(__dirname, '../backend/.active-port');
  if (fs.existsSync(activePortFile)) {
    try {
      const port = fs.readFileSync(activePortFile, 'utf8').trim();
      if (port && !isNaN(Number(port))) {
        return `http://localhost:${port}`;
      }
    } catch (_) {}
  }
  const backendEnvFile = path.resolve(__dirname, '../backend/.env');
  if (fs.existsSync(backendEnvFile)) {
    try {
      const content = fs.readFileSync(backendEnvFile, 'utf8');
      const match = content.match(/^PORT\s*=\s*(\d+)/m);
      if (match && match[1]) {
        return `http://localhost:${match[1]}`;
      }
    } catch (_) {}
  }
  return 'http://localhost:5001';
}

let devProxyInstance = null;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: getBackendTarget(),
        changeOrigin: true,
        configure: (proxy) => {
          devProxyInstance = proxy;
          proxy.on('error', (err, req) => {
            console.warn(`[Vite Proxy] Target (${proxy.options?.target || 'unknown'}) unreachable for ${req.url}: ${err.message}`);
          });
        },
        bypass: () => {
          const currentTarget = getBackendTarget();
          if (devProxyInstance && devProxyInstance.options && devProxyInstance.options.target !== currentTarget) {
            devProxyInstance.options.target = currentTarget;
          }
          return undefined;
        }
      },
      '/uploads': {
        target: getBackendTarget(),
        changeOrigin: true
      }
    }
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: getBackendTarget(),
        changeOrigin: true
      },
      '/uploads': {
        target: getBackendTarget(),
        changeOrigin: true
      }
    }
  }
});
