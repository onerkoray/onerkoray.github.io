#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Resmi kaynaklardan veri cekip statik sayfalari YENIDEN URETIR.

Neden derleme zamaninda? Veriyi tarayicida cekmek SEO acisindan degersizdir:
arama motoru bos bir kabuk gorur. Burada uretilen veri HTML'in icine gomulur,
boylece hem indekslenir hem de dateModified gercek bir tazelik sinyali verir.

Kullanim:
    python tools/update_data.py            # sayfalari uret
    python tools/update_data.py --check    # sadece kaynaklari test et, yazma

GitHub Actions bunu gunluk calistirir; icerik degistiyse commit atar.
"""

import argparse
import datetime as dt
import io
import json
import os
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://korayoner.dev"
UA = "Mozilla/5.0 (compatible; korayoner.dev/1.0; +https://korayoner.dev/)"

TCMB_URL = "https://www.tcmb.gov.tr/kurlar/today.xml"

# Sayfada gosterilecek para birimleri (TCMB kodu -> gorunen ad)
SHOW = [
    ("USD", "ABD Doları"),
    ("EUR", "Euro"),
    ("GBP", "İngiliz Sterlini"),
    ("CHF", "İsviçre Frangı"),
    ("JPY", "Japon Yeni"),
    ("CAD", "Kanada Doları"),
    ("AUD", "Avustralya Doları"),
    ("SAR", "Suudi Riyali"),
    ("RUB", "Rus Rublesi"),
    ("CNY", "Çin Yuanı"),
]

AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
         "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def tr_sayi(x, basamak=4):
    """1234.5678 -> '1.234,5678' (Turkce sayi bicimi)"""
    s = ("%%.%df" % basamak) % x
    tam, _, kesir = s.partition(".")
    neg = tam.startswith("-")
    tam = tam.lstrip("-")
    parcali = ""
    while len(tam) > 3:
        parcali = "." + tam[-3:] + parcali
        tam = tam[:-3]
    out = tam + parcali + ("," + kesir if kesir else "")
    return ("-" if neg else "") + out


def tcmb_kurlar():
    """TCMB gunluk bultenini cozer. Doner: (tarih_iso, tarih_metin, [kayitlar])"""
    root = ET.fromstring(fetch(TCMB_URL))
    tarih = root.attrib.get("Tarih", "")           # 04.09.2026
    g, a, y = tarih.split(".")
    tarih_iso = "%s-%s-%s" % (y, a, g)
    tarih_metin = "%d %s %s" % (int(g), AYLAR[int(a) - 1], y)

    bulunan = {}
    for cur in root.findall("Currency"):
        kod = cur.attrib.get("Kod")
        if kod not in dict(SHOW):
            continue

        def val(tag):
            el = cur.find(tag)
            if el is None or not (el.text or "").strip():
                return None
            return float(el.text.strip())

        birim = int((cur.findtext("Unit") or "1").strip())
        alis = val("ForexBuying") or val("BanknoteBuying")
        satis = val("ForexSelling") or val("BanknoteSelling")
        if alis is None or satis is None:
            continue
        # Birim 100 olan kurlari (JPY gibi) 1 birime normalize et
        bulunan[kod] = {"alis": alis / birim, "satis": satis / birim, "birim": birim}

    kayitlar = [(k, ad, bulunan[k]) for k, ad in SHOW if k in bulunan]
    if not kayitlar:
        raise RuntimeError("TCMB bulteninden hic kur cozulemedi")
    return tarih_iso, tarih_metin, kayitlar


# ---------------------------------------------------------------- gecmis seri
#
# NEDEN ARSIV BULTENI, EVDS DEGIL: TCMB'nin EVDS servisi API anahtari ister;
# anahtar derleme ortaminda bir sir olarak yasamak zorunda kalir ve anahtar
# donerse/suresi biterse sayfa sessizce eskir. Gunluk arsiv bultenleri
# (kurlar/YYYYMM/DDMMYYYY.xml) ayni resmi veriyi anahtarsiz veriyor.
# Hafta sonu ve resmi tatillerde 404 doner; bu hata degil, o gun bulten
# yayimlanmadigi anlamina gelir ve sessizce atlanir.
#
# Seri dosyaya YAZILIR ve commit edilir: boylece grafik derleme aninda
# HTML'e gomulu uretilir, ziyaretcinin tarayicisi hicbir gecmis veri
# cekmez ve arama motoru grafigi veriyle birlikte gorur.

SERI_YOL = os.path.join(ROOT, "doviz-kurlari", "seri.json")
SERI_GUN = 90          # kac takvim gunu geriye bakilir
SERI_PARA = ["USD", "EUR"]   # grafigi cizilen para birimleri


def _arsiv_gun(d):
    """Tek bir gunun bultenini cozer. Bulten yoksa None doner (hata degil)."""
    url = "https://www.tcmb.gov.tr/kurlar/%s/%s.xml" % (d.strftime("%Y%m"), d.strftime("%d%m%Y"))
    try:
        root = ET.fromstring(fetch(url, timeout=20))
    except Exception:
        return None
    cikti = {}
    for c in root.findall("Currency"):
        kod = c.get("CurrencyCode")
        if kod not in SERI_PARA:
            continue
        ham = (c.findtext("ForexSelling") or "").strip()
        birim = (c.findtext("Unit") or "1").strip()
        try:
            deger = float(ham) / float(birim or 1)
        except (TypeError, ValueError):
            continue
        cikti[kod] = round(deger, 4)
    return cikti or None


def seri_guncelle(bugun=None):
    """Eksik gunleri tamamlar ve seriyi dosyaya yazar. Doner: kayit listesi."""
    bugun = bugun or dt.date.today()
    try:
        with io.open(SERI_YOL, encoding="utf-8") as f:
            kayitlar = json.load(f).get("kayitlar", [])
    except (IOError, OSError, ValueError):
        kayitlar = []

    var_olan = set(k["tarih"] for k in kayitlar)
    baslangic = bugun - dt.timedelta(days=SERI_GUN)
    eklenen = 0
    d = baslangic
    while d <= bugun:
        iso = d.isoformat()
        # Hafta sonu bulten yok; bos istek atmayalim.
        if d.weekday() >= 5 or iso in var_olan:
            d += dt.timedelta(days=1)
            continue
        veri = _arsiv_gun(d)
        if veri and all(k in veri for k in SERI_PARA):
            kayitlar.append(dict(tarih=iso, **veri))
            eklenen += 1
            time.sleep(0.15)   # TCMB'ye karsi nazik ol
        d += dt.timedelta(days=1)

    # Pencere disina dusenleri at, sirala
    kayitlar = [k for k in kayitlar if k["tarih"] >= baslangic.isoformat()]
    kayitlar.sort(key=lambda k: k["tarih"])

    with io.open(SERI_YOL, "w", encoding="utf-8") as f:
        json.dump({"guncelleme": bugun.isoformat(), "kaynak": "TCMB gunluk bulten",
                   "aciklama": "Doviz satis kuru, 1 birim karsiligi TL.",
                   "kayitlar": kayitlar}, f, ensure_ascii=False, indent=1)
    return kayitlar, eklenen


# -------------------------------------------------------------------- altin
#
# TCMB altin YAYIMLAMIYOR: gunluk bultende yalnizca doviz var (22 para birimi
# + XDR). Gram altin serbest piyasa fiyatidir, resmi bir kur degildir; bu
# yuzden sayfada ayri bir bolumde ve "serbest piyasa" etiketiyle duruyor.
#
# Kaynak ucuncu taraf ve CORS'a acik (Access-Control-Allow-Origin: *), yani
# ayni veri hem derlemede hem tarayicida kullanilabiliyor. Hibrit kurulum
# bundan cikiyor: derlemede HTML'e gomuluyor (indekslenir), tarayicida
# tazeleniyor (gun ici hareket gorunur).
#
# HATA TOLERANSI: bu kaynak bizim degil. Cekilemezse derleme KIRILMAZ; son
# bilinen degerler dosyadan okunup kullanilir ve tazelik damgasi eski kalir.
# Aksi halde ucuncu tarafin kesintisi bizim gunluk veri akisimizi durdururdu
# - 9-11 Eylul'de yasanan sessiz durusun aynisi.

ALTIN_URL = "https://finans.truncgil.com/v4/today.json"
ALTIN_YOL = os.path.join(ROOT, "doviz-kurlari", "altin.json")
ALTIN_GOSTER = [
    ("GRA", "Gram altın"),
    ("CEYREKALTIN", "Çeyrek altın"),
    ("YARIMALTIN", "Yarım altın"),
    ("TAMALTIN", "Tam altın"),
    ("CUMHURIYETALTINI", "Cumhuriyet altını"),
    ("GUMUS", "Gümüş (gram)"),
]


def altin_verisi():
    """Serbest piyasa altin fiyatlarini ceker. Basarisiz olursa son bilinen
    veriyi dosyadan doner. Doner: (sozluk, tazelik_metni, taze_mi)."""
    try:
        ham = json.loads(fetch(ALTIN_URL, timeout=20).decode("utf-8"))
        cikti = {}
        for kod, ad in ALTIN_GOSTER:
            v = ham.get(kod) or {}
            satis = v.get("Selling")
            if not isinstance(satis, (int, float)) or satis <= 0:
                continue
            cikti[kod] = {
                "ad": ad,
                "alis": v.get("Buying") if isinstance(v.get("Buying"), (int, float)) else None,
                "satis": float(satis),
                "degisim": v.get("Change") if isinstance(v.get("Change"), (int, float)) else None,
            }
        if not cikti:
            raise RuntimeError("altin kalemi cozulemedi")
        paket = {"guncelleme": ham.get("Update_Date") or "",
                 "cekildi": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
                 "kaynak": ALTIN_URL, "kalemler": cikti}
        with io.open(ALTIN_YOL, "w", encoding="utf-8") as f:
            json.dump(paket, f, ensure_ascii=False, indent=1)
        return cikti, paket["guncelleme"], True
    except Exception as e:
        print("UYARI: altin verisi cekilemedi (%s); son bilinen deger kullanilacak" % e,
              file=sys.stderr)
        try:
            with io.open(ALTIN_YOL, encoding="utf-8") as f:
                paket = json.load(f)
            return paket.get("kalemler", {}), paket.get("guncelleme", ""), False
        except (IOError, OSError, ValueError):
            return {}, "", False


# ------------------------------------------------------------------- grafik
#
# Satir ici SVG, renkleri CSS degiskeninden aliyor: tek dosyada iki tema.
# Tek serili cizgi oldugu icin lejant yok - baslik zaten seriyi adlandiriyor
# (dataviz: ">=2 seri icin lejant, tek seride yok"). Cizgi 2px, izgara
# geri planda, etiketler SECICI: ilk, son, en dusuk ve en yuksek nokta.
# Her noktaya sayi yazmak grafigi tabloya cevirir.
#
# Olcek sifirdan BASLAMIYOR ve bu bilincli: kur serisinde sifir anlamsiz bir
# taban, %5'lik hareketi gorunmez yapardi. Bunu gizlememek icin y ekseninin
# alt ve ust degeri her zaman yaziliyor ve altyazida belirtiliyor.

CIZIM = dict(g=620, y=190, sol=52, sag=64, ust=18, alt=26)


# Döviz kurları sayfası 19 Aralık 2026'da kaldırıldı (adresi 404). Seri ve
# altın verisi alt hesaplar (modul/kur/) ve grafikler için yazılmaya devam
# ediyor; sayfa şablonu arsiv/araclar-2026-12 etiketinde.


# sitemap.xml artik icerik manifestinden uretiliyor (scripts/build-feeds.mjs):
# lastmod, sayfanin ozlu son commit'inin tarihi. Gece akisi once icerigi
# commit'liyor, sonra manifest/sitemap/akislari ikinci commit'le tazeliyor.
# Burada elle lastmod basmak o kuralla carpisirdi.


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="sadece kaynaklari test et, dosya yazma")
    args = ap.parse_args()

    if args.check:
        tarih_iso, tarih_metin, kayitlar = tcmb_kurlar()
        print("TCMB erisimi TAMAM — bulten %s, %d para birimi cozuldu" % (tarih_metin, len(kayitlar)))
        for kod, ad, v in kayitlar[:5]:
            print("   %-4s %-22s alis %s  satis %s" % (kod, ad, tr_sayi(v["alis"]), tr_sayi(v["satis"])))
        return 0

    try:
        seri, eklenen = seri_guncelle()
        _, altin_guncelleme, _ = altin_verisi()
    except Exception as e:
        print("HATA: doviz verisi guncellenemedi: %s" % e, file=sys.stderr)
        return 1
    print("Bitti. Kur serisi %d gun (%d yeni), altin %s." % (len(seri), eklenen, altin_guncelleme or "bilinmiyor"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
