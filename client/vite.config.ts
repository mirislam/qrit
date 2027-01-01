import { sitePlugin } from './site/plugin';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, import.meta.dirname, ['VITE_', 'SITE_']);
  if (/^(true|1)$/i.test(env.VITE_DEV_AUTH_BYPASS?.trim()) &&
      (command === 'build' || isPreview || mode !== 'development' || process.env.NODE_ENV === 'production')) {
    throw new Error('VITE_DEV_AUTH_BYPASS is restricted to the development server.');
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      sitePlugin(env.SITE_ORIGIN || 'https://qrit.snjent.com', env.VITE_FIREBASE_AUTH_DOMAIN),
      {
        name: 'search-verification',
        transformIndexHtml() {
          return [
            ['google-site-verification', env.SITE_GOOGLE_VERIFICATION],
            ['msvalidate.01', env.SITE_BING_VERIFICATION],
          ].filter(([, value]) => value).map(([name, content]) => {
            if (!/^[a-zA-Z0-9_=-]+$/.test(content)) throw new Error('Invalid site verification value.');
            return { tag: 'meta', attrs: { name, content } };
          });
        },
      },
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:4000',
          changeOrigin: true,
        },
      },
    },
  };
});
