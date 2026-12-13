#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TCMB Yeni Kiracı Kira Endeksi (YKKE, Türkiye, 2023=100) anlık görüntüsünü yazar:
makaleler/eski-kiraci-yeni-kiraci-kira-farki/ykke.js

Kaynak: TCMB EVDS, seri TP.YKKE.TR, herkese açık uç (anahtarsız).
Seri, TCMB'nin Merkezin Güncesi yazısında açıklanan endeksle aynı: 2023
ortalaması 100,0 ve Ocak 2026 yıllık değişimi %34,3 (yazıda %34,2).

Gece hattına bağlı DEĞİL: yazı belirli bir ayın verisiyle kurulur, yeni ay
gelince yazının metni de değişir. Elle koşulur; yazının gecerlilik bildirimi
ne zaman koşulacağını söyler.

Kullanım:
    python tools/ykke-guncelle.py           # çek ve yaz
    python tools/ykke-guncelle.py --check   # dosya kendi içinde tutarlı mı (ağ yok)
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(KOK, "makaleler", "eski-kiraci-yeni-kiraci-kira-farki", "ykke.js")
URL = "https://evds3.tcmb.gov.tr/igmevdsms-dis/fe"
SERI = "TP.YKKE.TR"
UA = "Mozilla/5.0 (compatible; korayoner.dev veri)"


def cek():
    govde = json.dumps({
        "type": "json", "series": SERI, "aggregationTypes": "avg", "formulas": "0",
        "startDate": "01-01-2020", "endDate": dt.date.today().strftime("%d-%m-%Y"),
        "frequency": "5", "decimalSeperator": ".", "decimal": "4", "dateFormat": "0",
        "lang": "tr", "yon": "0", "sira": "0", "ozelFormuller": [],
        "groupSeperator": False, "isRaporSayfasi": False}).encode("utf-8")
    istek = urllib.request.Request(URL, data=govde, method="POST", headers={
        "User-Agent": UA, "Content-Type": "application/json",
        "Origin": "https://evds3.tcmb.gov.tr", "Referer": "https://evds3.tcmb.gov.tr/"})
    with urllib.request.urlopen(istek, timeout=90) as y:
        veri = json.loads(y.read().decode("utf-8"))
    alan = SERI.replace(".", "_")
    return {x["Tarih"]: round(float(str(x[alan]).replace(",", "")), 4) for x in veri.get("items", [])
            if x.get("Tarih") and x.get(alan) not in (None, "", "ND")}


def denetle(seri):
    aylar = sorted(seri)
    hata = []
    if aylar[0] != "2020-01":
        hata.append("seri 2020-01'de başlamıyor: " + aylar[0])
    yil, ay = 2020, 1
    for a in aylar:
        if a != "%d-%02d" % (yil, ay):
            hata.append("ay atlanmış: %d-%02d" % (yil, ay))
            break
        ay += 1
        if ay > 12:
            yil, ay = yil + 1, 1
    ort23 = sum(seri["2023-%02d" % m] for m in range(1, 13)) / 12
    if abs(ort23 - 100) > 0.01:
        hata.append("2023 ortalaması 100 değil: %.4f" % ort23)
    return hata


def yaz(seri):
    satirlar = ",\n".join('    "%s": %s' % (a, ("%.4f" % seri[a]).rstrip("0").rstrip(".")) for a in sorted(seri))
    icerik = """/*!
 * TCMB Yeni Kiracı Kira Endeksi, Türkiye (2023=100) — ÜRETİLİR, ELLE DÜZENLENMEZ.
 *
 * Kaynak : TCMB EVDS, seri TP.YKKE.TR (https://evds3.tcmb.gov.tr/)
 * Yöntem : TCMB, "Kiralar İçin Yeni Bir Gösterge: Yeni Kiracı Kira Endeksi",
 *          Merkezin Güncesi, 17 Şubat 2026. Konut fiyat endeksi için alınan
 *          değerleme raporlarındaki kira değerleri; hedonik regresyonla kalite
 *          etkisi ayrılır, 19 bölge hane sayısı ve konut değeriyle ağırlıklanır.
 * Çekim  : %s
 * Üreteç : tools/ykke-guncelle.py
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var v = factory();
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.Ykke = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var aylar = /*VERI*/{
%s
  }/*VERI-SON*/;
  var anahtarlar = Object.keys(aylar).sort();
  return { seri: "TP.YKKE.TR", cekim: "%s", aylar: aylar, ilkAy: anahtarlar[0], sonAy: anahtarlar[anahtarlar.length - 1] };
});
""" % (dt.date.today().isoformat(), satirlar, dt.date.today().isoformat())
    with open(HEDEF, "w", encoding="utf-8", newline="\n") as f:
        f.write(icerik)


def dosyadan():
    s = open(HEDEF, encoding="utf-8").read()
    govde = s.split("/*VERI*/")[1].split("/*VERI-SON*/")[0]
    return {a: float(v) for a, v in re.findall(r'"(\d{4}-\d{2})": ([\d.]+)', govde)}


if __name__ == "__main__":
    if "--check" in sys.argv:
        h = denetle(dosyadan())
        if h:
            print("ykke.js tutarsız: " + "; ".join(h))
            sys.exit(1)
        print("ykke.js tutarlı.")
        sys.exit(0)
    seri = cek()
    h = denetle(seri)
    if h:
        print("EVDS verisi beklenen biçimde değil, yazılmadı: " + "; ".join(h))
        sys.exit(1)
    yaz(seri)
    print("ykke.js yazıldı: %s – %s" % (min(seri), max(seri)))
