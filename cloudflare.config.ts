import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  accountId: "35fb1fa78fd6e4b3fec59816541918fd",
  worker: {
    name: "lamateam-web",
    compatibilityDate: "2026-01-20",
    domains: ["lamateam.eu"],
    workersDev: true,
    previewUrls: true,
    placement: { mode: "smart" },
    observability: { logs: { enabled: true } },
    env: {
      PUBLIC_BASE_URL: bindings.text("https://lamateam.eu/"),
      TURSO_DATABASE_URL: bindings.text(
        "libsql://lama-musosoft.aws-eu-west-1.turso.io",
      ),
      STEAM_API_KEY: bindings.secret(),
      TURSO_AUTH_TOKEN: bindings.secret(),
      SESSION: bindings.kv({ id: "78ed4236838944ed86f5f0cedbac92c6" }),
      IMAGES: { type: "images" },
      // Approximate, per-colo burst protection; not a global usage or spend cap.
      DONATIONS_CHECKOUT_RATE_LIMITER: {
        type: "rate-limit",
        namespace: "1003",
        simple: { limit: 6, period: 60 },
      },
      CHECK_RATE_LIMITER: {
        type: "rate-limit",
        namespace: "1002",
        simple: { limit: 6, period: 60 },
      },
      TRANSLATION_RATE_LIMITER: {
        type: "rate-limit",
        namespace: "1001",
        simple: { limit: 6, period: 60 },
      },
    },
  },
});
