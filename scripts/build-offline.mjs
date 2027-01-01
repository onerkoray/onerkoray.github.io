import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const origin = "https://korayoner.dev";
const pages = ["/", "/maas-hesaplama/", "/kidem-tazminati-hesaplama/", "/kredi-hesaplama/",
  "/isten-ayrilma-hesaplama/", "/ne-zaman-emekli-olurum/"];
const urls = new Set();
const digest = createHash("sha256");

function add(value, base) {
  const url = new URL(value, base);
  if (url.origin !== origin || (url.search && !/^\?v=[a-f0-9]+$/.test(url.search))) return;
  const key = url.pathname + url.search;
  if (urls.has(key)) return;
  const file = join(root, decodeURIComponent(url.pathname) + (url.pathname.endsWith("/") ? "index.html" : ""));
  if (!existsSync(file)) throw new Error("Çevrimdışı dosya bulunamadı: " + key);
  // Metin dosyalarında Git'in Windows satır sonları sürümü değiştirmesin.
  // Görsel ve yazı tipi gibi ikili dosyalar özgün baytlarıyla işlenir.
  const data = /\.(?:html|css|js|json|webmanifest|svg)$/i.test(file)
    ? readFileSync(file, "utf8").replace(/\r\n/g, "\n")
    : readFileSync(file);
  urls.add(key);
  digest.update(key + "\0").update(data);
  if (url.pathname.endsWith(".css")) {
    for (const m of data.toString().matchAll(/url\(\s*["']?([^)"'\s]+)["']?\s*\)/g)) {
      if (!m[1].startsWith("#")) add(m[1], url);
    }
  }
}

for (const page of pages) {
  const base = origin + page;
  add(page, base);
  const html = readFileSync(join(root, page, "index.html"), "utf8");
  for (const [tag] of html.matchAll(/<(?:script|img|link)\b[^>]+>/gi)) {
    if (/^<link\b/i.test(tag) && !/\brel="(?:stylesheet|manifest|icon|apple-touch-icon)"/i.test(tag)) continue;
    const asset = tag.match(/\b(?:src|href)="([^"]+)"/i);
    if (asset) add(asset[1], base);
  }
}
for (const resource of ["/alim-gucu-pdf.js","/yazi/rapor.json"]) add(resource,origin);
const release = { version: digest.digest("hex").slice(0, 16), pages, assets: [...urls] };
const output = join(root, "offline-release.js");
const content = "/* scripts/build-offline.mjs */\nself.offlineRelease = " + JSON.stringify(release, null, 2) + ";\n";
const same = existsSync(output) && readFileSync(output, "utf8").replace(/\r\n/g, "\n") === content;
if (!same && process.argv.includes("--check")) {
  console.error("Çevrimdışı dosya listesi bayat. node scripts/build-offline.mjs çalıştırın.");
  process.exitCode = 1;
} else if (!same) writeFileSync(output, content);
console.log(release.assets.length + " çevrimdışı dosya · " + release.version);
