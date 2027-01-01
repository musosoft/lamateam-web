import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const origin = process.env.SSR_BASE_URL;
const maps = JSON.parse(
  readFileSync(new URL("../src/data/maps.generated.json", import.meta.url)),
).items.filter(({ map }) => map !== "min_players");

async function getHtml(path, userAgent) {
  const response = await fetch(new URL(path, origin), {
    headers: { "User-Agent": userAgent },
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, 200, path);
  return response.text();
}

test(
  "compact MOTD renders one static thumbnail and no hidden gallery",
  { skip: !origin },
  async () => {
    for (const path of ["/", "/cs/"]) {
      const html = await getHtml(path, "Valve Steam Client");
      assert.equal((html.match(/data-map-rating=/g) ?? []).length, 1, path);
      assert.equal((html.match(/data-map-image/g) ?? []).length, 1, path);
      assert.match(html, /data-ssr-preview/);
      assert.match(html, /id="rated-map-grid"[^>]*hidden[^>]*>\s*<\/div>/);
      assert.doesNotMatch(html, /\/_image\?/);
      const catalog = JSON.parse(
        html.match(
          /<script[^>]*data-motd-map-catalog[^>]*>([\s\S]*?)<\/script>/,
        )[1],
      );
      assert.deepEqual(
        catalog.map(({ name }) => name),
        maps.map(({ map }) => map),
      );
      const webp = /^\/assets\/motd-map-thumbnails\/[a-f0-9]{20}\.webp$/;
      assert.ok(
        catalog.every(
          ({ src }) => webp.test(src) || src === "/assets/map-placeholder.svg",
        ),
      );
      const sample = catalog.find(({ src }) => webp.test(src));
      assert.ok(sample, "expected at least one real static image");
      const image = await fetch(new URL(sample.src, origin), {
        signal: AbortSignal.timeout(10_000),
      });
      assert.equal(image.status, 200, sample.src);
      assert.equal(image.headers.get("content-type"), "image/webp");
      const { imageMetadata } = await import("astro/assets/utils");
      const metadata = await imageMetadata(
        new Uint8Array(await image.arrayBuffer()),
        sample.src,
      );
      assert.equal(metadata.width, 240);
      assert.equal(metadata.height, 180);
      assert.ok(
        Buffer.byteLength(html) < 150_000,
        `${path}: full MOTD page exceeds budget`,
      );
      console.log(
        `Compact MOTD ${path}: ${Buffer.byteLength(html)} bytes, 1 map card and ${catalog.length} catalog entries`,
      );
    }
  },
);

test(
  "desktop gallery and unrated picker retain all rating cards",
  { skip: !origin },
  async () => {
    for (const path of ["/maps", "/"]) {
      const html = await getHtml(path, "Mozilla/5.0 Chromium");
      assert.equal(
        (html.match(/data-map-rating=/g) ?? []).length,
        maps.length,
        path,
      );
      assert.equal(
        (html.match(/data-rating-form/g) ?? []).length,
        maps.length,
        path,
      );
      assert.match(html, /\/_image\?/);
      assert.doesNotMatch(html, /data-motd-map-catalog/);
    }
  },
);
