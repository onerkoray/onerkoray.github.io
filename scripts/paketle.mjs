/* Kaynak dosyalar bağımsız kalır. Yalnızca dağıtım kopyasını paketle. */
import {createHash} from "node:crypto";
import {readdirSync, readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {join, posix} from "node:path";
import {transformSync} from "esbuild";

export function paketle(root) {
  const origin = "https://korayoner.dev";
  const cache = new Map();
  const read = path => readFileSync(join(root, path), "utf8");
  const write = (path, data) => writeFileSync(join(root, path), data);
  mkdirSync(join(root, "paket"), {recursive:true});
  function asset(path) {
    if (!cache.has(path)) {
      const loader = posix.extname(path).slice(1);
      const source = read(path);
      if (loader === "css" && /url\(\s*["']?(?!["'/#]|data:)[a-z.]/i.test(source.replace(/url\(["']?data:[^)]+\)/g, ""))) {
        throw new Error("Göreli CSS yolu: " + path);
      }
      const result = transformSync(source, {loader, minify:true, charset:"utf8",
        legalComments:"inline", target:["chrome110","firefox115","safari16"]});
      if (result.warnings.length) throw new Error(path + ": " + result.warnings[0].text);
      cache.set(path, result.code);
    }
    return cache.get(path);
  }
  function pack(paths, type) {
    const data = paths.map(asset).join(type === "js" ? "\n;\n" : "\n");
    const key = createHash("sha256").update(data).digest("hex").slice(0,16);
    const url = "/paket/" + key + "." + type;
    write(url, data);
    return url;
  }
  const mark = "data:image/svg+xml;base64," + Buffer.from(read("logo.svg")).toString("base64");
  function page(file) {
    const url = new URL(file, origin);
    let html = read(file);
    // Erken tema betiği ve arama modülü ayrı kalır. Defer betiklerinin kendi sırası korunur.
    const resolve = name => new URL(name,url).pathname;
    // Küçük marka işaretini HTML ile gönder. Manifest ve sayfa aynı SVG'yi kullansın.
    html = html.replace(/(<img class="brand-mark" src=")([^"]+)"/g, (tag, start, name) =>
      resolve(name) === "/logo.svg" ? start + mark + '"' : tag);
    const icon = /<link rel="icon" href="([^"]*favicon\.svg)(?:\?[^"]*)?"[^>]*>/;
    const ico = /<link rel="icon" href="[^"]*favicon\.ico(?:\?[^"]*)?"[^>]*>/g;
    html = html.replace(ico, icon.test(html) ? "" : '<link rel="icon" href="/favicon.svg" type="image/svg+xml">')
      .replace(icon, (tag, name) => resolve(name) === "/favicon.svg" ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : tag);
    const scripts = /<script src="([^"]+\.js(?:\?v=[\da-f]+)?)" defer><\/script>/g;
    const list = [...html.matchAll(scripts)].filter(m=>new URL(m[1],url).origin===origin);
    if (list.length) {
      const src = pack(list.map(m=>resolve(m[1])), "js");
      const indices = new Set(list.map(m=>m.index));
      html = html.replace(scripts, (tag, name, index) => !indices.has(index) ? tag :
        index === list[0].index ? '<script src="'+src+'" defer></script>' : "");
    }
    // Koşulsuz stiller kaynak sırasıyla tek dosyada. Satır içi stilleri aşma.
    html = html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head => {
      const links = /<link rel="stylesheet" href="([^"]+\.css(?:\?v=[a-f0-9]+)?)">/g;
      const sheets = [...head.matchAll(links)];
      if (!sheets.length || sheets.some(m=>new URL(m[1],url).origin!==origin)) return head;
      const between = head.slice(sheets[0].index,sheets.at(-1).index).replace(/<noscript>[\s\S]*?<\/noscript>/gi, "");
      if (/<style\b/i.test(between)) return head;
      const path = pack(sheets.map(m=>resolve(m[1])), "css");
      return head.replace(links, (tag, href, index) => index === sheets[0].index ? '<link rel="stylesheet" href="'+path+'">' : "");
    });
    if (file === "index.html" || file === "makaleler/index.html") {
      html = html.replace(/<img class="ed-cover" src="[^"]+"[^>]*>/g, tag =>
        tag.replace(' src=', ' data-cover=')+'<noscript>'+tag+'</noscript>');
    }
    write(file,html);
  }
  function walk(dir) {
    for (const entry of readdirSync(join(root,dir),{withFileTypes:true})) {
      const path=posix.join(dir,entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name==="index.html" || path==="404.html") page(path);
    }
  }
  walk("");
}
