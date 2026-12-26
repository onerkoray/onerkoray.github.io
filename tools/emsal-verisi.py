#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Türkiye ve emsalleri sayfasının verisini çek, doğrula, grafikler/emsal-verisi.js'e yaz.

KAYNAK
------
veri.korayoner.dev'in açık API'si (Türkiye Veri Araştırmaları):
  /api/v1/manifest.json        her yayın dosyasının bayt sayısı ve SHA-256'sı
  /api/v1/karsilastirma.json   Türkiye ve emsal ülkeler, gösterge başına özet
Değerler kaynak kurumundur (Dünya Bankası, BIS, ILO, Eurostat, OECD); API
yalnız toplar ve sıralar. Veri sayfaya YALNIZ BU ÜREÇTE girer: okurun
tarayıcısı veri.korayoner.dev'e istek atmaz (ayak izi kuralı).

DOĞRULAMA (yazmadan önce; biri tutmazsa eski dosya yerinde kalır)
------------------------------------------------------------------
1. Bütünlük: indirilen karsilastirma.json'ın baytı ve SHA-256'sı manifestle aynı.
2. Kural: API'nin karşılaştırma kuralı (kapsama %60, en az 2 emsal, AB-27
   sıraya girmez, sıra yüksekten düşüğe) sayfanın anlattığı kuralla aynı.
   Kural değişirse sayfa yanlış anlatır: üreteç durur.
3. Yapı: en az 40 gösterge; her birinde Türkiye ve en az iki emsal değeri;
   sayfanın zaman grafiklerindeki dört serinin geçmişi var.
4. Sitenin kendi serileriyle:
   - BIS'in Türkiye politika faizi, TCMB tablosundan (finans/grafik-verisi.js)
     türetilen ay sonu faiziyle 2010-05'ten bu yana HER ay aynı.
   - BIS'in Türkiye yıllık TÜFE'si, TÜİK serisiyle (finans/tufe-serisi.js)
     her ay 0,10 puan içinde (grafik-verisi.py ile aynı eşik).
   - Dünya Bankası'nın Türkiye enflasyonu, TÜİK serisinden hesaplanan yıllık
     ortalamayla 0,05 puan içinde.

Kullanım:
  python tools/emsal-verisi.py                 # çek, doğrula, değiştiyse yaz
  python tools/emsal-verisi.py --kaynak DIZIN  # ağ yerine yerel api/v1 dizini
  python tools/emsal-verisi.py --check         # dosya kurallara uyuyor mu (ağsız)
"""
from __future__ import annotations

import hashlib
import importlib.util
import io
import json
import math
import os
import re
import subprocess
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(KOK, "grafikler", "emsal-verisi.js")
API = "https://veri.korayoner.dev/api/v1/"
KURAL = {"kapsama_orani": "0.6", "en_az_emsal": 2, "toplamlar": ["EUU"], "guncellik_yili": 2,
         "sira": "yuksekten_dusuge"}
EN_AZ_GOSTERGE = 40
BIS_TUFE_ESIK = 0.10
WB_TUFE_ESIK = 0.05


def _gv():
    """tools/grafik-verisi.py: ağ yardımcısı ve sitenin kendi serileri."""
    yol = os.path.join(KOK, "tools", "grafik-verisi.py")
    spec = importlib.util.spec_from_file_location("grafik_verisi", yol)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def paneller():
    js = "console.log(JSON.stringify(require('./grafikler/emsal.js').PANELLER.map(function(p){return p.id})))"
    return json.loads(subprocess.run(["node", "-e", js], cwd=KOK, capture_output=True, text=True,
                                     check=True).stdout)


def sayi(s):
    v = float(s)
    if not math.isfinite(v):
        raise ValueError("sonlu olmayan değer: %r" % s)
    return v


def getir(kaynak, ad, gv):
    if kaynak:
        with open(os.path.join(kaynak, ad), "rb") as f:
            return f.read()
    return gv.al(API + ad, 60)


def cek(kaynak, gv):
    manifest = json.loads(getir(kaynak, "manifest.json", gv))
    girdi = next((d for d in manifest.get("files", []) if d.get("path") == "karsilastirma.json"), None)
    ham = getir(kaynak, "karsilastirma.json", gv)
    hata = []
    if girdi is None:
        hata.append("manifestte karsilastirma.json yok")
    else:
        if girdi.get("bytes") != len(ham):
            hata.append("bayt %d, manifest %s" % (len(ham), girdi.get("bytes")))
        ozet = hashlib.sha256(ham).hexdigest()
        if girdi.get("sha256") != ozet:
            hata.append("SHA-256 manifestle tutmuyor")
    return json.loads(ham), hashlib.sha256(ham).hexdigest(), hata, manifest


def tarihce(api, manifest, ozet, kaynak, gv):
    """Her gösterge için aynı yayından ülke bazlı, seyrek dönem matrisi."""
    from concurrent.futures import ThreadPoolExecutor
    from statistics import median
    import re

    dosyalar = {d["path"]: d for d in manifest["files"]}

    def derle(s):
        kod = s["id"]
        if not re.fullmatch(r"[a-z0-9-]+", kod):
            raise ValueError(kod)
        ad = "emsal/" + kod + ".json"
        ham = getir(kaynak, ad, gv)
        meta = dosyalar[ad]
        if len(ham) != meta["bytes"] or hashlib.sha256(ham).hexdigest() != meta["sha256"]:
            raise ValueError("Emsal dosyası doğrulanamadı: " + ad)
        e = json.loads(ham)
        if any(e[k] != s[k] for k in ("id", "birim", "siklik", "kaynak_kod")):
            raise ValueError("Seri kimliği değişti: " + kod)
        kodlar = [k for k in s["emsal"] if k not in KURAL["toplamlar"]]
        veri = {}
        for k in kodlar:
            for x in e["ulkeler"].get(k, []):
                key = (k, x["donem"])
                if key in veri:
                    raise ValueError("Yinelenen gözlem: " + str(key))
                veri[key] = None if x["deger"] is None else sayi(x["deger"])
        satirlar = []
        for donem, tr, med, alt, ust, sira, n in s["seyir"]:
            vals = [veri.get((k, donem)) for k in kodlar]
            grup = [x for x in vals if x is not None]
            if (len(grup) + 1 != n or len(grup) < 2 or
                    not math.isclose(median(grup), sayi(med), abs_tol=1e-8)):
                raise ValueError("Emsal kapsamı uyuşmuyor: " + kod + " " + donem)
            satirlar.append([donem, sayi(tr), *vals])
        if not satirlar or satirlar[-1][0] != s["son"]["donem"]:
            raise ValueError("Son dönem uyuşmuyor: " + kod)
        return kod, {"id": kod, "surum": ozet, "sha256": meta["sha256"],
                     "kodlar": kodlar, "satirlar": satirlar}

    with ThreadPoolExecutor(max_workers=4) as havuz:
        return dict(havuz.map(derle, (s for s in api["seriler"] if s.get("son"))))


def tarihce_yaz(veri):
    dizin = os.path.join(KOK, "yayinlar", "donem")
    os.makedirs(dizin, exist_ok=True)
    for kod, belge in veri.items():
        metin = json.dumps(belge, ensure_ascii=False, separators=(",", ":")) + "\n"
        yol = os.path.join(dizin, kod + ".json")
        with io.open(yol, "w", encoding="utf-8", newline="\n") as f:
            f.write(metin)


def kirp(api, ozet, panel_idleri):
    """Sayfanın kullandığı alanlar; değerler sayıya çevrilir."""
    seriler = []
    for s in api["seriler"]:
        o = s.get("son")
        if not o:
            continue
        kayit = {
            "id": s["id"], "baslik": s["baslik"], "tema": s["tema"], "siklik": s["siklik"],
            "birim": s["birim"], "kaynak": s["kaynak"], "kaynakKod": s["kaynak_kod"],
            "lisans": s.get("lisans"), "api": s["seri_api"], "emsal": s["emsal"],
            "son": {
                "donem": o["donem"],
                "ulkeler": [{"kod": u["kod"], "deger": sayi(u["deger"])} for u in o["ulkeler"]],
                "eksik": o.get("eksik", []), "tarihsel": bool(o.get("tarihsel")),
                # API'nin kendi hesabı: emsal-test.js sitenin hesabını buna karşı sınar.
                "api": {"sira": o["sira"], "toplam": o["toplam"], "medyan": sayi(o["medyan"]),
                        "enDusuk": sayi(o["en_dusuk"]), "enYuksek": sayi(o["en_yuksek"])},
            },
        }
        if s["id"] in panel_idleri:
            kayit["seyir"] = [[r[0], sayi(r[1]), sayi(r[2]), sayi(r[3]), sayi(r[4]), r[5], r[6]]
                              for r in s["seyir"]]
        seriler.append(kayit)
    return {
        "kaynak": "Türkiye Veri Araştırmaları, açık API",
        "kaynakUrl": "https://veri.korayoner.dev/api/v1/karsilastirma.json",
        "sha256": ozet,
        "kural": api["kural"],
        "seriler": seriler,
    }


def ay_listesi_bis(s):
    return [r[0] for r in s.get("seyir", [])]


def dogrula(v, gv):
    hata = []
    if v.get("kural") != KURAL:
        hata.append("API kuralı değişti: %r" % (v.get("kural"),))
    seriler = v.get("seriler", [])
    if len(seriler) < EN_AZ_GOSTERGE:
        hata.append("%d gösterge (en az %d)" % (len(seriler), EN_AZ_GOSTERGE))
    idler = {s["id"]: s for s in seriler}
    for s in seriler:
        kodlar = [u["kod"] for u in s["son"]["ulkeler"]]
        if "TUR" not in kodlar or len(kodlar) < 3:
            hata.append("%s: Türkiye ya da emsal eksik" % s["id"])
    for pid in paneller():
        s = idler.get(pid)
        if not s or len(s.get("seyir", [])) < 20:
            hata.append("%s: zaman grafiği için geçmiş yok" % pid)

    # Sitenin kendi serileriyle
    G = gv.oku() or {}
    kararlar = G.get("politikaFaizi") or []
    tufe = gv.tufe_yillik_aylik()
    faiz_n = tufe_n = 0
    pf = idler.get("bis-politika-faizi-tr")
    if pf:
        for r in pf.get("seyir", []):
            ay = r[0]
            if ay >= "2010-05" and kararlar and ay <= kararlar[-1][0][:7] + "-99" and ay <= max(tufe):
                faiz_n += 1
                beklenen = gv.ay_sonu_faizi(kararlar, ay)
                if beklenen is None or abs(r[1] - beklenen) > 1e-9:
                    hata.append("BIS TR faiz %s = %s, TCMB tablosu %s" % (ay, r[1], beklenen))
    bt = idler.get("bis-tufe-yillik-tr")
    if bt:
        for r in bt.get("seyir", []):
            if r[0] in tufe and tufe[r[0]] is not None:
                tufe_n += 1
                if abs(r[1] - tufe[r[0]]) > BIS_TUFE_ESIK:
                    hata.append("BIS TR TÜFE %s = %.2f, TÜİK %.2f" % (r[0], r[1], tufe[r[0]]))
    if faiz_n < 100 or tufe_n < 100:
        hata.append("Türkiye satırı az sınandı (faiz %d ay, TÜFE %d ay)" % (faiz_n, tufe_n))
    wb = idler.get("wb-fp-cpi-totl-zg-tur")
    if wb:
        ort = gv.tufe_yillik_ortalama()
        yil = wb["son"]["donem"]
        tr = next(u["deger"] for u in wb["son"]["ulkeler"] if u["kod"] == "TUR")
        o = ort.get(yil) if isinstance(ort, dict) else None
        if o is None:
            o = ort.get(int(yil)) if isinstance(ort, dict) else None
        if o is not None and abs(tr - o) > WB_TUFE_ESIK:
            hata.append("Dünya Bankası TR enflasyonu %s = %.3f, TÜİK yıllık ortalama %.3f" % (yil, tr, o))
    else:
        hata.append("wb-fp-cpi-totl-zg-tur yok")
    return hata, faiz_n, tufe_n


def oku():
    if not os.path.exists(HEDEF):
        return None
    m = re.search(r"/\*VERI\*/(.*?)/\*VERI-SON\*/", io.open(HEDEF, encoding="utf-8").read(), re.S)
    return json.loads(m.group(1)) if m else None


def metin(v):
    govde = json.dumps(v, ensure_ascii=False, indent=1)
    # Seyir satırları ve ülke değerleri tek satır: dosya binlerce satıra yayılmasın.
    govde = re.sub(r"\[\s+(\"[^\"]+\",(?:\s+[-\d.eE+]+,){4}\s+\d+,\s+\d+)\s+\]",
                   lambda m: "[" + re.sub(r",\s+", ", ", m.group(1)) + "]", govde)
    govde = re.sub(r"\{\s+\"kod\": (\"[A-Z]+\"),\s+\"deger\": ([-\d.eE+]+)\s+\}",
                   r'{"kod": \1, "deger": \2}', govde)
    return u'''/*!
 * Türkiye ve emsalleri sayfasının verisi — ÜRETİLİR, ELLE DÜZENLENMEZ.
 *
 * Üreteç : tools/emsal-verisi.py (her iş günü, veri-guncelle.yml)
 * Kaynak : https://veri.korayoner.dev/api/v1/karsilastirma.json
 * Değerler kaynak kurumundur; lisansı her serinin "lisans" alanında.
 * Sıra ve medyan grafikler/emsal.js'te ülke değerlerinden yeniden hesaplanır.
 */
(function (root, factory) {
  "use strict";
  var v = factory();
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.EmsalVerisi = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return /*VERI*/__GOVDE__/*VERI-SON*/;
});
'''.replace("__GOVDE__", govde)


def main(argv):
    gv = _gv()
    if "--check" in argv:
        v = oku()
        if v is None:
            print("grafikler/emsal-verisi.js yok — 'python tools/emsal-verisi.py' çalıştırın.", file=sys.stderr)
            return 1
        hata, faiz_n, tufe_n = dogrula(v, gv)
        yeniden = metin(v)
        if io.open(HEDEF, encoding="utf-8").read() != yeniden:
            hata.append("dosya üretecin biçiminde değil (elle düzenlenmiş)")
        if hata:
            print("Emsal verisi kurallara uymuyor:\n  " + "\n  ".join(hata[:20]), file=sys.stderr)
            return 1
        print("Emsal verisi kurallara uyuyor: %d gösterge; Türkiye satırı faizde %d, TÜFE'de %d ay sınandı."
              % (len(v["seriler"]), faiz_n, tufe_n))
        return 0

    kaynak = None
    if "--kaynak" in argv:
        kaynak = argv[argv.index("--kaynak") + 1]
    api, ozet, hata, manifest = cek(kaynak, gv)
    v = kirp(api, ozet, set(paneller()))
    h2, faiz_n, tufe_n = dogrula(v, gv)
    hata += h2
    if hata:
        print("Emsal verisi yazılmadı, eski dosya yerinde:\n  " + "\n  ".join(hata[:20]), file=sys.stderr)
        return 1
    tarihce_yaz(tarihce(api, manifest, ozet, kaynak, gv))
    yeni = metin(v)
    if os.path.exists(HEDEF) and io.open(HEDEF, encoding="utf-8").read() == yeni:
        print("Emsal verisi zaten güncel (%d gösterge)." % len(v["seriler"]))
        return 0
    io.open(HEDEF, "w", encoding="utf-8", newline="\n").write(yeni)
    print("Emsal verisi yazıldı: %d gösterge; faiz %d, TÜFE %d ay sınandı." % (len(v["seriler"]), faiz_n, tufe_n))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
