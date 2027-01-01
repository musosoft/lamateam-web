import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import sharpService from "astro/assets/services/sharp";

const root = new URL("../", import.meta.url);
const maps = JSON.parse(
  await readFile(new URL("src/data/maps.generated.json", root), "utf8"),
);
const prefix = "/assets/motd-map-thumbnails/";
const placeholder = "/assets/map-placeholder.svg";
const output = new URL(`public${prefix}`, root);
const current = new Set();
const catalog = [];
await mkdir(output, { recursive: true });

for (const { map: name, image } of maps.items) {
  if (name === "min_players") continue;
  if (image === placeholder) {
    catalog.push({ name, src: image });
    continue;
  }
  if (
    !/^\/assets\/map-cache\/[A-Za-z0-9_$-]+\.(?:jpg|jpeg|png|webp|avif)$/.test(
      image,
    )
  ) {
    throw new Error(`Unexpected local map image: ${name}`);
  }
  const { data, format } = await sharpService.transform(
    await readFile(new URL(`public${image}`, root)),
    {
      src: image,
      width: 240,
      height: 180,
      fit: "cover",
      format: "webp",
      quality: 80,
    },
    { service: { config: {} } },
    console,
  );
  if (format !== "webp") throw new Error(`Expected a WebP thumbnail: ${name}`);
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 20);
  const filename = `${hash}.webp`;
  current.add(filename);
  await writeFile(new URL(filename, output), data);
  catalog.push({ name, src: `${prefix}${filename}` });
}

for (const filename of await readdir(output)) {
  if (/^[a-f0-9]{20}\.webp$/.test(filename) && !current.has(filename))
    await rm(new URL(filename, output));
}
await writeFile(
  new URL("src/data/motd-map-catalog.generated.json", root),
  `${JSON.stringify(catalog)}\n`,
);
console.log(
  `[motd] generated ${catalog.length} static thumbnail catalog entries`,
);
