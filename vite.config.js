import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function contentSecurityPolicy(dev) {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    // Vite injecte un petit script inline pour le rechargement React, uniquement en dev.
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self' ws://localhost:5173 ws://127.0.0.1:5173",
  ].join("; ");
}

export default defineConfig({
  plugins: [react()],
  build: {
    modulePreload: { polyfill: false },
  },
  server: {
    port: 5173,
    strictPort: true,
    headers: {
      "Content-Security-Policy": contentSecurityPolicy(true),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
    proxy: {
      "/api": "http://127.0.0.1:4010",
    },
  },
  preview: {
    headers: {
      "Content-Security-Policy": contentSecurityPolicy(false),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  },
});
