import { mkdir, readFile, writeFile } from "node:fs/promises";

const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
const dataRoute = config.rewrites.find((route) => route.source === "/translationum/data/:path*");
const release = /^https:\/\/raw\.githubusercontent\.com\/onerkoray\/translationum\/([a-f0-9]{40})\/site\/data\/:path\*$/.exec(dataRoute?.destination ?? "");
if (!release) throw new Error("Translationum veri yolu yayımlanmış bir Git commit'ine sabitlenmeli.");

const upstream = new URL(dataRoute.destination.replace(/data\/:path\*$/, ""));
const target = new URL("../translationum/", import.meta.url);
const shellFiles = ["index.html", "style.css", "app.js", "lib.js"];
const downloads = await Promise.all(shellFiles.map(async (name) => {
  const response = await fetch(new URL(name, upstream), {
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("Translationum " + name + ": HTTP " + response.status);
  return [name, Buffer.from(await response.arrayBuffer())];
}));

await mkdir(target, { recursive: true });
await Promise.all(downloads.map(([name, content]) => writeFile(new URL(name, target), content)));
console.log("Translationum arayüzü hazır (" + release[1].slice(0, 8) + ").");
