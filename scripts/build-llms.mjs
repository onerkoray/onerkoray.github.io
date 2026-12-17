#!/usr/bin/env node
/*
 * /llms.txt — sitenin dil modelleri için kısa özeti (llmstxt.org biçimi):
 * dizin sayfaları, ana sayfada öne çıkan araçlar (data-one), son yazılar ve
 * tam dizine yönlendirme. 47 KB'lık tek dosya bazı okuyucularda kesiliyordu.
 * /llms-full.txt — dizine açık her araç, yazı ve yöntem sayfası adı, adresi
 * ve tek cümlelik açıklamasıyla, kategori sırası manifestteki gibi; sonunda
 * bordro motorunun son yılı. İkisi de content.json'dan.
 *
 * Kullanım:
 *   node scripts/build-llms.mjs           # yaz
 *   node scripts/build-llms.mjs --check   # güncel mi (CI)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const KOK = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const B = createRequire(import.meta.url)("../bordro/motor.js");
const M = JSON.parse(readFileSync(join(KOK, "content.json"), "utf8"));

/* Sayfa adı: izdeki ad (BreadcrumbList'in son öğesi), yoksa başlık. */
function ad(s) {
  const h = readFileSync(join(KOK, s.dosya), "utf8");
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(m[1]); } catch { continue; }
    for (const n of Array.isArray(d) ? d : d["@graph"] || [d]) {
      if (n && n["@type"] === "BreadcrumbList") return n.itemListElement.at(-1).name;
    }
  }
  return s.title;
}
const tek = (x) => String(x || "").replace(/\s+/g, " ").trim();
const satir = (s) => "- [" + ad(s) + "](" + s.url + ")" + (s.description ? ": " + tek(s.description) : "");

function bas() {
  const n = M.sayaclar;
  return [
    "# Koray Öner — korayoner.dev",
    "",
    "> Türkiye'de maaş, vergi, SGK, emeklilik ve hane finansı için hesaplama araçları ve bu hesapların kuralını anlatan yazılar. " +
      n.arac + " araç, " + n.makale + " yazı. Hesaplar tarayıcıda yapılır; hesap içeren her yazının rakamları sitenin hesap motorlarından testle yeniden üretilir.",
    "",
    "Kaynaklar birincildir (Resmî Gazete, GİB, SGK, TÜİK, TCMB). Mevzuat değiştikçe sayfalar güncellenir; her sayfanın güncelleme tarihi site haritasında (" + M.site + "/sitemap.xml) ve akışlarda aynıdır. Yazar ve sorumlu: Koray Öner.",
    ""
  ];
}

/* Kısa özet. Öne çıkan araçlar elle listelenmez: ana sayfadaki data-one
   kartlarının sırası neyse o. */
const DIZINLER = ["/araclar/", "/makaleler/", "/bordro/", "/grafikler/", "/grafikler/emsaller/", "/diyagramlar/", "/yayinlar/",
  "/mali-takvim/", "/ocak-2027/", "/yayin-ilkeleri/", "/hakkimda/", "/en/"];
const SON_YAZI = 10;
export function llms() {
  const acik = M.sayfalar.filter((s) => !s.noindex);
  const byUrl = Object.fromEntries(acik.map((s) => [s.url, s]));
  const bul = (yol) => {
    const s = byUrl[M.site + yol];
    if (!s) throw new Error("llms.txt: dizine açık sayfa bulunamadı: " + yol);
    return s;
  };
  const ana = readFileSync(join(KOK, "index.html"), "utf8");
  const one = [...ana.matchAll(/<li class="project-card[^"]*" data-one[^>]*>[\s\S]*?<a [^>]*href="([^"]+)"/g)]
    .map((m) => "/" + m[1].replace(/^\.?\//, ""));
  if (one.length < 6) throw new Error("llms.txt: ana sayfada öne çıkan araç bulunamadı (" + one.length + ")");
  const yazilar = acik.filter((s) => s.type === "makale").sort((a, b) => (a.published < b.published ? 1 : -1));
  return bas().concat(
    "## Dizinler", "", ...DIZINLER.map((y) => satir(bul(y))), "",
    "## Öne çıkan araçlar", "", ...one.map((y) => satir(bul(y))), "",
    "## Son yazılar", "", ...yazilar.slice(0, SON_YAZI).map(satir), "",
    "## Tam dizin", "",
    "- [llms-full.txt](" + M.site + "/llms-full.txt): " + M.sayaclar.arac + " aracın ve " + M.sayaclar.makale +
      " yazının tamamı, kategoriye göre, açıklamalarıyla; bordro motorunun son yılındaki asgari ücret ve SGK tavanı.",
    "- [Site haritası](" + M.site + "/sitemap.xml)", "").join("\n");
}

function tamListe() {
  const acik = M.sayfalar.filter((s) => !s.noindex);
  const out = bas();
  for (const [k, adi] of Object.entries(M.kategoriler)) {
    const ar = acik.filter((s) => s.type === "arac" && !s.parent && s.category === k);
    if (ar.length) out.push("## Araçlar: " + adi, "", ...ar.map(satir), "");
  }
  for (const [k, adi] of Object.entries(M.kategoriler)) {
    const yz = acik.filter((s) => s.type === "makale" && s.category === k).sort((a, b) => (a.published < b.published ? 1 : -1));
    if (yz.length) out.push("## Yazılar: " + adi, "", ...yz.map(satir), "");
  }
  const yontem = acik.filter((s) => s.type === "metodoloji" || s.type === "grafik");
  out.push("## Yöntem, veri ve grafikler", "", ...yontem.map(satir),
    "- [Türkiye Veri Araştırmaları](https://veri.korayoner.dev/): Makroekonomi serileri, veri kataloğu ve açık API.",
    "- [hesap-cekirdegi](https://www.npmjs.com/package/hesap-cekirdegi): npm üzerindeki bordro ve finans hesaplama paketi.",
    "- [Ocak 2027 panosu](" + M.site + "/ocak-2027/): Açıklanan mevzuat, henüz açıklanmayan kalemler ve senaryo bağlantıları.",
    "- [RSS](" + M.site + "/feed.xml): Yayın ve içerik güncellemeleri.", "");
  const ops = acik.filter((s) => s.type === "sayfa" || (s.type === "arac" && s.parent));
  out.push("## Optional", "", ...ops.map(satir), "");
  return out.join("\n");
}

function llmsTam() {
  const yil = B.sonYil();
  const donemler = B.parametre(yil).donemler;
  const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
  const referans = [
    "## Bordro motorundaki son doğrulanmış yıl",
    "",
    "Bordro yılı: " + yil + ". Her satır ilgili ayda yürürlüğe giren dönemi gösterir.",
    "",
    "| Dönem başlangıcı | Aylık brüt asgari ücret | Aylık net asgari ücret | Aylık SGK tavanı |",
    "| --- | ---: | ---: | ---: |",
    ...donemler.map((d) => "| " + B.AY_ADLARI[d.ay - 1] + " | " + tl.format(d.asgariBrut) +
      " | " + tl.format(d.asgariNet) + " | " + tl.format(d.sgkTavan) + " |"),
    "",
    "- [Bordro motoru ve resmi dayanaklar](" + M.site + "/bordro/)",
    "- [Vergi dilimleri](" + M.site + "/bordro/#bm-parametreler)",
    "- [Kıdem tazminatı tavanı](" + M.site + "/kidem-tazminati-hesaplama/)",
    "- [Ocak 2027 durum panosu](" + M.site + "/ocak-2027/)",
    ""
  ];
  return tamListe() + "\n" + referans.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const kontrol = process.argv.includes("--check"), bayat = [];
  for (const [ad, yeni] of [["llms.txt", llms()], ["llms-full.txt", llmsTam()]]) {
    const yol = join(KOK, ad), eski = existsSync(yol) ? readFileSync(yol, "utf8") : "";
    if (yeni === eski) continue;
    if (kontrol) bayat.push(ad);
    else writeFileSync(yol, yeni);
  }
  if (bayat.length) {
    console.error(bayat.join(", ") + " güncel değil. node scripts/build-llms.mjs çalıştırın.");
    process.exit(1);
  }
  console.log("llms.txt ve llms-full.txt güncel.");
}
