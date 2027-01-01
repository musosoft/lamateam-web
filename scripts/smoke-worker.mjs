import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { issueSteamSession } from "../src/lib/steam-session.ts";

// No credentials, production mutations, redirects, or response bodies in logs.
const production = process.argv.includes("--production");
const port = 8789;
const base = production ? "https://lamateam.eu" : `http://127.0.0.1:${port}`;
const fixtureKey = "stable-render-offline-test-key";
const motdHeaders = {
  "User-Agent": "Valve Steam Client",
  "Accept-Language": "cs",
};
let worker;
async function probe(path, expected, locale, headers = {}) {
  const response = await fetch(new URL(path, base), {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    headers: { "Cache-Control": "no-cache", ...headers },
  });
  assert.equal(
    response.status,
    expected,
    `${path}: expected ${expected}, got ${response.status}`,
  );
  const html = await response.text();
  if (expected === 200) {
    assert.match(
      response.headers.get("content-type") || "",
      /text\/html/,
      path,
    );
    assert.match(html, /<\/body>\s*<\/html>/, path);
    assert.match(html, /id="community-nav"/, path);
    if (locale)
      assert.match(html, new RegExp(`<html[^>]*lang="${locale}"`), path);
  }
  return html;
}
try {
  if (!production) {
    worker = spawn(
      process.execPath,
      [
        "node_modules/astro/bin/astro.mjs",
        "preview",
        "--ignore-lock",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      {
        stdio: ["ignore", "inherit", "inherit"],
        env: {
          ...process.env,
          STEAM_API_KEY: fixtureKey,
        },
      },
    );
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (worker.exitCode !== null)
        throw new Error("Local Worker exited before readiness");
      try {
        await probe("/rules", 200, "en");
        ready = true;
        break;
      } catch {
        await delay(500);
      }
    }
    assert.ok(ready, "Local Worker did not become ready");
  }
  // Fail on the first bad response; intermittent 1102s are a regression too.
  for (let repeat = 0; repeat < 3; repeat++) {
    await probe("/", 200, "en");
    await probe("/rules", 200, "en");
    for (const path of ["/", "/cs/"]) {
      const motd = await probe(path, 200, "cs", motdHeaders);
      assert.equal((motd.match(/data-map-rating=/g) ?? []).length, 1, path);
    }
  }
  if (!production) {
    await probe("/de/", 200, "de");
    await probe("/en/", 404);
    const cookie = await issueSteamSession("76561198000000001", fixtureKey);
    const signed = await probe("/", 200, "en", {
      Cookie: `steam_auth=${cookie}`,
    });
    assert.match(
      signed,
      /data-authenticated="true"/,
      "local Steam secret binding",
    );
    const regressions = spawn(
      process.execPath,
      [
        "--test",
        "tests/shell-rendering.test.mjs",
        "tests/map-image-runtime.test.mjs",
        "tests/motd-map-ssr.test.mjs",
        "tests/stable-first-render.test.mjs",
        "src/lib/localization-ssr.test.mjs",
        "src/lib/motd-locale.test.mjs",
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          SSR_BASE_URL: base,
          STABLE_RENDER_URL: base,
          MAP_IMAGE_PREVIEW_URL: base,
        },
      },
    );
    const status = await new Promise((resolve, reject) => {
      regressions.once("error", reject);
      regressions.once("exit", resolve);
    });
    assert.equal(status, 0, "Worker rendering regressions failed");
  }
  console.log(`${production ? "Production" : "Local Worker"} SSR smoke passed`);
} finally {
  if (worker && worker.exitCode === null) {
    const stopped = new Promise((resolve) => worker.once("exit", resolve));
    worker.kill("SIGTERM");
    const timer = setTimeout(() => worker.kill("SIGKILL"), 5_000);
    await stopped;
    clearTimeout(timer);
  }
}
