import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["peanutpuq-logo.png"],
      manifest: {
        name: "PeanutPuq Panel",
        short_name: "PeanutPuq",
        start_url: "/",
        display: "standalone",
        background_color: "#fff6dc",
        theme_color: "#f6b26b",
        lang: "es-CL",
        icons: [
          {
            src: "/peanutpuq-logo.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/peanutpuq-logo.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
});
