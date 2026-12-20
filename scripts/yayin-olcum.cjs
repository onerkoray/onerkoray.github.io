"use strict";

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { gzipSync } = require("node:zlib");
const mevzuat = require("../api/mevzuat/v1/parametreler.js");

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml",
  ".webmanifest": "application/manifest+json", ".ico": "image/x-icon"
};

function server(root) {
  const cache = new Map();
  return http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0]);
    if (url === "/api/mevzuat/v1/parametreler/") return mevzuat(req, res);
    const file = path.resolve(root, "." + url + (url.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    if (!cache.has(file)) {
      const headers = { "Content-Type": types[path.extname(file)] || "application/octet-stream" };
      let data;
      try { data = fs.readFileSync(file); }
      catch { return res.writeHead(404).end(); }
      if (/\.(html|css|js|svg|json)$/.test(file)) {
        headers["Content-Encoding"] = "gzip";
        data = gzipSync(data);
      }
      cache.set(file, { headers, data });
    }
    const { headers, data } = cache.get(file);
    res.writeHead(200, headers).end(data);
  });
}

// İlk görünümün aynı kökenden gelen sıkıştırılmış yanıt gövdeleri.
function measure() {
  const entries = ["navigation", "resource"].flatMap(t => performance.getEntriesByType(t))
    .filter(e => e.name.startsWith(location.origin + "/"));
  return [entries.length, entries.reduce((sum, e) => sum + e.encodedBodySize, 0)];
}

function within([requests, bytes]) {
  return requests > 1 && requests < 15 && bytes > 0 && bytes < 200000;
}

module.exports = { server, measure, within };
