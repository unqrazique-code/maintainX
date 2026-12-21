import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Requests to /api are forwarded to the Express server during development.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:4000" } },
});
