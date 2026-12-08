import { defineConfig } from "vite";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self' ws://localhost:5173 ws://127.0.0.1:5173",
].join("; ");

export default defineConfig({
  build: {
    modulePreload: { polyfill: false },
  },
  server: {
    port: 5173,
    strictPort: true,
    headers: {
      "Content-Security-Policy": contentSecurityPolicy,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
    proxy: {
      "/api/comptoir": "http://127.0.0.1:4010",
      "/api/medecin": "http://127.0.0.1:4012",
    },
  },
  preview: {
    headers: {
      "Content-Security-Policy": contentSecurityPolicy,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  },
});
