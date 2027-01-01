// astro.config.mjs
import { defineConfig } from "astro/config";
import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import icon from "astro-icon";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: import.meta.env.PUBLIC_SITE_URL ?? process.env.PUBLIC_SITE_URL,
  output: "server",
  i18n: {
    locales: ["en", "cs", "sk", "pl", "hu", "de", "uk", "fr"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false },
  },
  adapter: cloudflare({
    // SSR thumbnails must transform inside the Worker, not through the
    // zone-level /cdn-cgi/image service (unavailable on our production domain).
    // `compile` alone would pass oversized originals through on SSR pages.
    imageService: "cloudflare-binding",
  }),
  integrations: [
    icon({
      // Avoid shipping the entire Material Design Icons catalog to every
      // Worker isolate. Include both literal and navigation-driven icons.
      include: {
        mdi: [
          "ban",
          "card-account-mail",
          "cash-multiple",
          "chart-bar",
          "chat-outline",
          "console",
          "content-copy",
          "crosshairs-gps",
          "discord",
          "download",
          "download-network",
          "email-outline",
          "gavel",
          "home",
          "map",
          "map-marker-outline",
          "play",
          "play-network",
          "run-fast",
          "shield-account",
          "shield-alert-outline",
          "star",
          "steam",
          "wrench-cog",
        ],
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        debug: fileURLToPath(new URL("./src/shims/debug.mjs", import.meta.url)),
        "node-fetch": fileURLToPath(
          new URL("./src/shims/node-fetch.mjs", import.meta.url),
        ),
      },
    },
    optimizeDeps: {
      exclude: ["debug", "node-fetch"],
    },
    ssr: {
      noExternal: true,
    },
  },
  prefetch: true,
  redirects: {
    "/faq": "/",
    "/tv": "/sourcetv",
    "/info": "/commands",
  },
});
