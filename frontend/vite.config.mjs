import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { GenerateSpringFrames } from 'spring-easing';
import { backendOrigin, securityHeaders } from './config/security.mjs';
import { productionBuildGuard } from './config/production-build.mjs';

const VENDOR_MODULES = { 'preact': 'preact', 'preact/hooks': 'hooks', 'preact/compat': 'compat', 'preact/jsx-runtime': 'jsx',
  'preact/jsx-dev-runtime': 'jsx', antlr4: 'antlr4', yaml: 'yaml', 'oidc-client-ts': 'oidc' };

const [spring] = GenerateSpringFrames({ easing: 'spring(1, 270, 24, 0)', numPoints: 24 });
const springCurve = `linear(${[0, ...spring.slice(1, -1).map((point) => Number(point.toFixed(3))), 1].join(', ')})`;

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'HUB_');
  const issuer = process.env.HUB_OIDC_TOKEN_ISSUER || env.HUB_OIDC_TOKEN_ISSUER || process.env.HUB_OIDC_ISSUER || env.HUB_OIDC_ISSUER;
  return {
    plugins: [productionBuildGuard()],
    define: { __HUB_SPRING_CURVE__: JSON.stringify(springCurve) },
    resolve: { alias: command === 'build' ? Object.entries(VENDOR_MODULES).map(([name, target]) => ({
      find: new RegExp('^' + name.replaceAll('/', '\\/') + '$'), replacement: fileURLToPath(new URL(`./config/vendor/${target}.mjs`, import.meta.url))
    })) : [] },
    worker: { format: 'iife', plugins: () => [productionBuildGuard()], rolldownOptions: {
      output: { entryFileNames: 'assets/[name]-[hash].worker.js' }
    } },
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true,
      allowedHosts: ['localhost'], cors: false,
      headers: securityHeaders(true, issuer),
      fs: { strict: true, allow: [fileURLToPath(new URL('.', import.meta.url))] },
      proxy: Object.fromEntries(['/v1/', '/auth/config'].map(path => [path, { target: backendOrigin(process.env.HUB_BACKEND_URL || env.HUB_BACKEND_URL), changeOrigin: true, secure: true, followRedirects: false }]))
    },
    build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 }
  };
});
