import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    watch: {
      ignored: ["**/nssexample/**"],
    },
    proxy: {
      "/api": "http://127.0.0.1:8787",
    },
  },
});
