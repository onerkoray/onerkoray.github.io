#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Grafikler sayfasının dış verisini çek, doğrula, finans/grafik-verisi.js'e yaz.

ÜÇ KAYNAK, ÜÇ DOĞRULAMA
-----------------------
1. DOLAR/TL, AY SONU — TCMB günlük kur arşivi (kurlar/YYYYMM/DDMMYYYY.xml,
   döviz satış). Her ayın son iş günü bülteni. 2005-01'den başlar: Aralık
   2004 bülteni eski TL cinsindendir (1 YTL = 1.000.000 TL), taban
   karışmasın diye alınmaz. Doğrulama: doviz-kurlari/seri.json aynı
   bültenleri gece gece tutuyor; iki yol aynı günde aynı kuru vermeli.

2. POLİTİKA FAİZİ — TCMB "1 Hafta Repo" tablosu (yalnızca DEĞİŞİKLİK
   tarihlerini listeler; faizin sabit tutulduğu toplantılar tabloda yoktur).
   2010-05-20'den önce politika faizi bir hafta vadeli repo değildi, seri
   oradan başlar. Doğrulama: bilinen dört karar tabloda aynen bulunmalı.

3. DÜNYADA ENFLASYON — Dünya Bankası WDI, FP.CPI.TOTL.ZG (tüketici
   fiyatları, yıllık ortalama % değişim). Doğrulama: Türkiye satırı,
   sitenin kendi TÜFE serisinden (finans/tufe-serisi.js) hesaplanan yıllık
   ortalama değişimle 2006'dan bu yana her yıl 0,05 puan içinde tutmalı.
   2026-09-26'da ölçüldü: 20 yılın en büyük farkı 0,022 puan.

4. DÜNYADA AYLIK ENFLASYON VE POLİTİKA FAİZİ — BIS (Uluslararası Ödemeler
   Bankası) WS_LONG_CPI (yıllık % değişim) ve WS_CBPOL (ay sonu politika
   faizi), G20'nin 16 ülkesi ve euro bölgesi. Doğrulama: BIS'in Türkiye
   satırları sitenin kendi serileriyle tutmalı — faiz, TCMB tablosundan
   türetilen ay sonu faiziyle her ay AYNI; enflasyon, TÜİK yıllık TÜFE'siyle
   her ay 0,10 puan içinde (BIS baz değişiminde seriyi yeniden kurdu, 2026-11-04).

5. ALTIN — Dünya Bankası emtia fiyatları (Pink Sheet), aylık ortalama ons
   fiyatı (ABD doları). Dosyanın adresi her ay değişir; emtia sayfasından
   bulunur. Doğrulama: son altı ay dışındaki aylar %1'den fazla değişemez,
   aylık değişim makul aralıkta, seri üç aydan eski olamaz.

6. BÜYÜME VE GELİR — Dünya Bankası WDI: kişi başı GSYH (cari $), reel
   GSYH büyümesi, işsizlik (ILO modeli), cari denge (% GSYH). Doğrulama:
   Türkiye satırı en az 18 yıl ve makul aralıkta. Aynı kaynağın Türkiye
   enflasyonu TÜİK ile tutuyor (3. madde); bu, kaynağın Türkiye hattının
   güvenilirliğinin ölçüsü.

7. KİRA ARTIŞ ORANI — TÜFE'nin 12 aylık ortalamalara göre değişimi (TBK
   m.344). Aylık değişimlerin yuvarlanmış hâlinden zincirlemek eski
   aylarda 0,01 puan sapıyordu (Ağustos 2024 resmî %65,93, zincir 65,92).
   Bu yüzden TÜFE ENDEKSİ kullanılır: TCMB EVDS'den, Aralık 2025'e kadar
   2003=100 (TP.FE.OKTG01), sonrası 2025=100 (TP.TUKFIY2025.GENEL) ile
   zincirlenir. Doğrulama: endeksten türeyen aylık ve yıllık değişim TÜİK'le
   HER ay aynı; açıklanmış beş kira oranı çapa olarak tutmalı. Çıktı:
   finans/kira-tufe.js.
   Ekim 2026'ya kadar kaynak BIS WS_LONG_CPI idi. BIS, TÜİK'in baz yılı
   değişiminden sonra seriyi yeniden kurdu: aylık değişim TÜİK'ten 0,07
   puana kadar ayrıldı, kira oranları 0,01 kaydı ve gece işi 28 Ekim'den
   itibaren reddetti. Reddetmesi doğruydu; eşik gevşetilmedi, kaynak değişti.

8. TL MEVDUAT FAİZİ — TCMB, "Mevduat Faiz Oranları (Akım)", 1 aya kadar
   vadeli TL mevduat (TP.TRY.MT01), haftalık verinin aylık ortalaması.
   EVDS3'ün herkese açık ucundan (anahtarsız) çekilir. Yalnızca BİTMİŞ aylar
   yazılır: içinde bulunulan ayın ortalaması birkaç haftadan oluşur ve ay
   bitince değişir. Denetim: 2005'ten her ay var, değerler 0-100 arasında,
   2010'dan beri politika faizinden en çok 25 puan uzakta (yanlış seri ya da
   birim karışmasını yakalar), yazılmış bir ay 0,05 puandan fazla
   değişmemiş. IMF'nin MFS_IR "Deposit Rate" satırı DENENDİ ve REDDEDİLDİ:
   2013'te ay ay 14 -> 16 -> 12,5 -> 16,9, Mart 2024'te %80,5; ağırlıklı
   ortalama böyle davranmaz. Çıktı: finans/mevduat-faizi.js.

REDDEDİLEN VERİ (dosya YAZILMAZ, çıkış kodu 1)
----------------------------------------------
- Depodaki geçmiş bir ayın kuru, geçmiş bir faiz kararı değişirse
  (bülten ve karar geriye dönük değişmez; değişim ayrıştırma hatasıdır).
- Aylık kur değişimi ±%40 dışında, faiz 0–100 dışında.
- Dünya Bankası Türkiye satırı TÜFE serisiyle tutmazsa.
  (Dünya Bankası son iki yılı revize edebilir; o yıllar üzerine yazılır.)

  python tools/grafik-verisi.py           # çek, doğrula, değiştiyse yaz
  python tools/grafik-verisi.py --check   # dosya ile kaynak kuralları tutarlı mı (ağsız)
"""
import calendar
import datetime as dt
import io
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from http.client import IncompleteRead
import xml.etree.ElementTree as ET

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(KOK, "finans", "grafik-verisi.js")
KIRA_HEDEF = os.path.join(KOK, "finans", "kira-tufe.js")
MEVDUAT_HEDEF = os.path.join(KOK, "finans", "mevduat-faizi.js")
MEVDUAT_SERI = "TP.TRY.MT01"
MEVDUAT_ILK = "2005-01"
MEVDUAT_URL = "https://evds3.tcmb.gov.tr/igmevdsms-dis/fe"
KIRA_GECICI_EN_COK = 2       # EVDS gecikirse TCMB ile en çok bu kadar ay uzatılır
KIRA_SERI_ESKI = "TP.FE.OKTG01"          # TÜFE 2003=100, Aralık 2025'te biter
KIRA_SERI_YENI = "TP.TUKFIY2025.GENEL"   # TÜFE 2025=100
KIRA_BAZ_AYI = "2025-12"
KIRA_ILK = "2008-12"          # 2010'da başlayan bir sözleşmenin yenilemesine yeter
# Açıklanmış resmî oranlar (veri ayı → 12 aylık ortalama % değişim).
KIRA_CAPA = {"2022-12": 72.31, "2024-06": 65.07, "2024-07": 65.93, "2025-12": 34.88, "2026-08": 31.79}
SERI_JSON = os.path.join(KOK, "doviz-kurlari", "seri.json")
UA = "Mozilla/5.0 (korayoner.dev veri guncelleme; +https://korayoner.dev/)"

KUR_ILK = "2005-01"
REPO_URL = ("https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/"
            "Temel+Faaliyetler/Para+Politikasi/Merkez+Bankasi+Faiz+Oranlari/1+Hafta+Repo")
REPO_CAPA = [("2010-05-20", 7.0), ("2018-09-14", 24.0), ("2023-08-25", 25.0), ("2024-03-22", 50.0)]

WB_GOSTERGE = "FP.CPI.TOTL.ZG"
WB_ILK = 2000
# G20 üyeleri; Avrupa Birliği yerine euro bölgesi (EMU) — para politikası
# tek olan ekonomi o. Sıra: kod, Türkçe ad.
ULKELER = [
    ("TUR", "Türkiye"), ("ARG", "Arjantin"), ("RUS", "Rusya"), ("BRA", "Brezilya"),
    ("MEX", "Meksika"), ("ZAF", "Güney Afrika"), ("IND", "Hindistan"), ("IDN", "Endonezya"),
    ("SAU", "Suudi Arabistan"), ("CHN", "Çin"), ("KOR", "Güney Kore"), ("JPN", "Japonya"),
    ("USA", "ABD"), ("GBR", "Birleşik Krallık"), ("DEU", "Almanya"), ("FRA", "Fransa"),
    ("ITA", "İtalya"), ("CAN", "Kanada"), ("AUS", "Avustralya"), ("EMU", "Euro bölgesi"),
]


# BIS alan kodları (euro bölgesi XM). Dünya Bankası listesindeki G20'nin
# Almanya, Fransa, İtalya'sı BIS'te euro bölgesi olarak tek satırdır.
BIS_ALANLAR = [
    ("TR", "Türkiye"), ("AR", "Arjantin"), ("RU", "Rusya"), ("BR", "Brezilya"),
    ("MX", "Meksika"), ("ZA", "Güney Afrika"), ("IN", "Hindistan"), ("ID", "Endonezya"),
    ("SA", "Suudi Arabistan"), ("CN", "Çin"), ("KR", "Güney Kore"), ("JP", "Japonya"),
    ("US", "ABD"), ("GB", "Birleşik Krallık"), ("XM", "Euro bölgesi"), ("CA", "Kanada"),
    ("AU", "Avustralya"),
]
BIS_ILK = "2005-01"
# Türkiye satırı karşılaştırma grafiği içindir, yasal oran taşımaz. BIS'in
# 2026'da yeniden kurduğu seri TÜİK'ten yıllıkta 0,06 puana kadar ayrılıyor.
BIS_TR_TUFE_ESIK = 0.10
BIS_URL = "https://stats.bis.org/api/v1/data/%s/M.%s%s?startPeriod=" + BIS_ILK + "&format=csv"

EMTIA_SAYFA = "https://www.worldbank.org/en/research/commodity-markets"
ALTIN_ILK = "2005-01"

MAKRO = [
    ("kisiBasi", "NY.GDP.PCAP.CD", 500, 200000),
    ("buyume", "NY.GDP.MKTP.KD.ZG", -25, 30),
    ("issizlik", "SL.UEM.TOTL.ZS", 0, 40),
    ("cari", "BN.CAB.XOKA.GD.ZS", -30, 30),
]
MAKRO_ILK = 2005


def al(url, zaman=30):
    istek = urllib.request.Request(url, headers={"User-Agent": UA})
    # Zaman aşımı bağlantı kurulurken veya yanıt okunurken oluşabilir.
    # Kısmi yanıtı bırakıp yalnızca bu GET isteğini baştan al.
    for deneme in range(3):
        bekle = 2 * 2**deneme
        try:
            with urllib.request.urlopen(istek, timeout=zaman) as y:
                return y.read()
        except urllib.error.HTTPError as hata:
            hata.close()
            if deneme == 2 or hata.code not in (408, 429, 500, 502, 503, 504):
                raise
            sure = hata.headers.get("Retry-After") if hata.headers else None
            if sure:
                # Uzun veya tarih biçimli bekleme isteğini erken tekrar etme.
                if not sure.isdecimal() or int(sure) > 60:
                    raise
                bekle = max(bekle, int(sure))
            neden = "HTTP %d" % hata.code
        except (urllib.error.URLError, TimeoutError, ConnectionError, IncompleteRead) as hata:
            sebep = getattr(hata, "reason", hata)
            if deneme == 2 or not isinstance(sebep, (TimeoutError, ConnectionError, IncompleteRead)):
                raise
            neden = type(sebep).__name__
        print("%s: %s, %d saniye sonra deneme %d/3" %
              (istek.host, neden, bekle, deneme + 2), file=sys.stderr, flush=True)
        time.sleep(bekle)


# ------------------------------------------------------------------ mevcut dosya
def oku():
    if not os.path.exists(HEDEF):
        return None
    metin = io.open(HEDEF, encoding="utf-8").read()
    m = re.search(r"/\*VERI\*/(.*?)/\*VERI-SON\*/", metin, re.S)
    return json.loads(m.group(1)) if m else None


def yaz(veri):
    govde = json.dumps(veri, ensure_ascii=False, indent=2, sort_keys=False)
    # Aylık sayı dizileri tek satır: yoksa dosya binlerce satıra yayılır.
    govde = re.sub(r"\[\s+((?:-?[\d.]+|null)(?:,\s+(?:-?[\d.]+|null))*)\s+\]",
                   lambda m: "[" + re.sub(r",\s+", ", ", m.group(1)) + "]", govde)
    metin = u'''/*!
 * Grafikler sayfasının dış verisi — ÜRETİLİR, ELLE DÜZENLENMEZ.
 *
 * Üreteç : tools/grafik-verisi.py (her iş günü, veri-guncelle.yml)
 * Kaynaklar ve doğrulama kuralları üretecin başındaki açıklamada.
 *
 *   kur          ay sonu TCMB döviz satış kuru, 1 birim = TL
 *   politikaFaizi  [tarih, yüzde] — yalnızca faizin DEĞİŞTİĞİ kararlar
 *   dunya        Dünya Bankası, tüketici fiyatları yıllık ortalama % değişim
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var v = factory();
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.GrafikVerisi = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return /*VERI*/__GOVDE__/*VERI-SON*/;
});
'''.replace("__GOVDE__", govde)
    io.open(HEDEF, "w", encoding="utf-8", newline="\n").write(metin)


# ------------------------------------------------------------------ 1) kur
def bulten(gun):
    url = "https://www.tcmb.gov.tr/kurlar/%s/%s.xml" % (gun.strftime("%Y%m"), gun.strftime("%d%m%Y"))
    try:
        kok = ET.fromstring(al(url, 20))
    except Exception:
        return None
    cikti = {}
    for c in kok.findall("Currency"):
        kod = c.get("CurrencyCode")
        if kod not in ("USD", "EUR"):
            continue
        try:
            cikti[kod] = round(float(c.findtext("ForexSelling").strip()) / float((c.findtext("Unit") or "1").strip()), 4)
        except (AttributeError, TypeError, ValueError):
            pass
    return cikti if len(cikti) == 2 else None


def ay_sonu(yil, ay):
    son = dt.date(yil, ay, calendar.monthrange(yil, ay)[1])
    for geri in range(10):
        g = son - dt.timedelta(days=geri)
        if g.weekday() >= 5:
            continue
        b = bulten(g)
        if b:
            b["tarih"] = g.isoformat()
            return b
        time.sleep(0.2)
    raise RuntimeError("%d-%02d için ay sonu bülteni bulunamadı" % (yil, ay))


def aylar(ilk, son):
    y, a = map(int, ilk.split("-"))
    sy, sa = map(int, son.split("-"))
    while (y, a) <= (sy, sa):
        yield y, a
        a += 1
        if a == 13:
            y, a = y + 1, 1


def kur_guncelle(eski):
    bugun = dt.date.today()
    onceki = (bugun.replace(day=1) - dt.timedelta(days=1))
    son = "%d-%02d" % (onceki.year, onceki.month)       # son TAMAMLANMIŞ ay
    kur = dict(eski or {})
    for y, a in aylar(KUR_ILK, son):
        anahtar = "%d-%02d" % (y, a)
        if anahtar in kur:
            continue
        kur[anahtar] = ay_sonu(y, a)
        sys.stdout.write(".")
        sys.stdout.flush()
    return kur


def kur_dogrula(kur, eski):
    hata = []
    anahtarlar = sorted(kur)
    if anahtarlar[0] != KUR_ILK:
        hata.append("kur serisi %s ile başlamalı" % KUR_ILK)
    beklenen = ["%d-%02d" % ya for ya in aylar(anahtarlar[0], anahtarlar[-1])]
    if beklenen != anahtarlar:
        hata.append("kur serisinde ay atlaması var")
    for k in eski or {}:
        if eski[k] != kur.get(k):
            hata.append("geçmiş ay değişti: %s" % k)
    for a, b in zip(anahtarlar, anahtarlar[1:]):
        for p in ("USD", "EUR"):
            oran = kur[b][p] / kur[a][p]
            if not 0.6 < oran < 1.4:
                hata.append("%s %s aylık değişim makul değil (%.2f)" % (b, p, oran))
    # İkinci yol: gece tutulan günlük seri aynı bültenleri içeriyor.
    try:
        gunluk = {r["tarih"]: r for r in json.load(io.open(SERI_JSON, encoding="utf-8"))["kayitlar"]}
    except (IOError, ValueError, KeyError):
        gunluk = {}
    eslesen = 0
    for k in anahtarlar:
        g = gunluk.get(kur[k]["tarih"])
        if g:
            eslesen += 1
            for p in ("USD", "EUR"):
                if abs(g[p] - kur[k][p]) > 0.00015:
                    hata.append("%s %s: arşiv %.4f, günlük seri %.4f" % (k, p, kur[k][p], g[p]))
    return hata, eslesen


# ------------------------------------------------------------------ 2) politika faizi
def repo_cek():
    ham = al(REPO_URL)
    for kodlama in ("utf-8", "cp1254", "iso-8859-9"):
        try:
            metin = ham.decode(kodlama)
            break
        except UnicodeDecodeError:
            continue
    kararlar = []
    for satir in re.findall(r"<tr[^>]*>(.*?)</tr>", metin, re.S):
        h = [re.sub(r"<[^>]+>|&nbsp;", "", x).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>", satir, re.S)]
        if len(h) >= 3 and re.match(r"\d\d\.\d\d\.\d{4}$", h[0]):
            g, a, y = h[0].split(".")
            kararlar.append(["%s-%s-%s" % (y, a, g), float(h[2].replace(",", "."))])
    kararlar.sort()
    return kararlar


def repo_dogrula(kararlar, eski):
    hata = []
    sozluk = dict((t, v) for t, v in kararlar)
    for t, v in REPO_CAPA:
        if sozluk.get(t) != v:
            hata.append("bilinen karar eksik ya da farklı: %s %%%s" % (t, v))
    for t, v in eski or []:
        if sozluk.get(t) != v:
            hata.append("geçmiş karar değişti: %s" % t)
    for t, v in kararlar:
        if not 0 < v < 100:
            hata.append("makul olmayan faiz: %s %s" % (t, v))
    if len(kararlar) < 50:
        hata.append("tablo kısa: %d karar" % len(kararlar))
    return hata


# ------------------------------------------------------------------ 3) Dünya Bankası
def wb_csv(gosterge, ilk):
    """Aynı WDI göstergesinin toplu dağıtımını bellekte oku."""
    import csv
    import zipfile

    url = "https://api.worldbank.org/v2/en/indicator/%s?downloadformat=csv" % gosterge
    with zipfile.ZipFile(io.BytesIO(al(url, 20))) as paket:
        dosya, = [f for f in paket.infolist()
                  if f.filename.startswith("API_%s_DS2_" % gosterge)
                  and f.filename.endswith(".csv") and f.file_size <= 8_000_000]
        with paket.open(dosya) as veri:
            satirlar = (r for r in csv.reader(io.TextIOWrapper(veri, encoding="utf-8-sig")) if r)
            kaynak, tarih, baslik = next(satirlar), next(satirlar), next(satirlar)
            if (kaynak[:2] != ["Data Source", "World Development Indicators"]
                    or tarih[0] != "Last Updated Date"
                    or baslik[:4] != ["Country Name", "Country Code", "Indicator Name", "Indicator Code"]):
                raise ValueError("WDI toplu dosyasının biçimi değişti")
            seri = {k: {} for k, _ in ULKELER}
            gorulen = set()
            for r in satirlar:
                kod = r[1]
                if kod not in seri:
                    continue
                if kod in gorulen or r[3] != gosterge or len(r) != len(baslik):
                    raise ValueError("Geçersiz WDI satırı: " + kod)
                gorulen.add(kod)
                for yil, v in zip(baslik[4:], r[4:]):
                    if v and yil.isdecimal() and ilk <= int(yil) <= dt.date.today().year:
                        seri[kod][yil] = round(float(v), 2)
    return seri, tarih[1]


def wb_seri(gosterge, ilk, onceki=None, en_erken=""):
    kodlar = ";".join(k for k, _ in ULKELER)
    url = ("https://api.worldbank.org/v2/country/%s/indicator/%s?format=json&date=%d:%d&per_page=%d"
           % (kodlar, gosterge, ilk, dt.date.today().year, 2000 if gosterge == WB_GOSTERGE else 4000))
    try:
        ust, satirlar = json.loads(al(url, 15))
    except (urllib.error.URLError, TimeoutError, ConnectionError, IncompleteRead) as hata:
        # HTTP 429, Retry-After ve kalıcı hatalarda ikinci istek yoluna geçme.
        if not isinstance(getattr(hata, "reason", hata), (TimeoutError, ConnectionError, IncompleteRead)):
            raise
        print("WDI %s: JSON erişilemedi, resmî CSV deneniyor." % gosterge)
        seri, tarih = wb_csv(gosterge, ilk)
    else:
        if str(ust["sourceid"]) != "2" or ust["pages"] != 1 or len(satirlar) != ust["total"]:
            raise ValueError("WDI yanıtı eksik veya kaynak farklı: " + gosterge)
        tarih = ust["lastupdated"]
        seri = {k: {} for k, _ in ULKELER}
        for r in satirlar:
            k = r["countryiso3code"]
            if r["indicator"]["id"] != gosterge:
                raise ValueError("Farklı WDI göstergesi")
            if k in seri and r["value"] is not None:
                seri[k][r["date"]] = round(r["value"], 2)
    if not en_erken <= dt.date.fromisoformat(tarih).isoformat() <= dt.date.today().isoformat():
        raise ValueError("WDI tarihi geçersiz veya geriledi: " + tarih)
    for k, yillar in seri.items():
        # WDI, euro bölgesi cari dengesi için değer yayımlamıyor.
        bos_olabilir = (gosterge, k) == ("BN.CAB.XOKA.GD.ZS", "EMU")
        if ((not yillar and not bos_olabilir) or not set((onceki or {}).get(k, {})).issubset(yillar)
                or not all(math.isfinite(x) for x in yillar.values())):
            raise ValueError("Eksik veya geçersiz WDI serisi: %s %s" % (gosterge, k))
    return seri, tarih


def wb_cek(eski=None):
    eski = eski or {}
    return wb_seri(WB_GOSTERGE, WB_ILK, eski.get("dunya"), eski.get("kaynaklar", {}).get("dunyaGuncelleme", ""))


def tufe_yillik_ortalama():
    """finans/tufe-serisi.js'ten yıllık ortalama % değişim (node ile okunur)."""
    js = ("var T=require('./finans/tufe-serisi.js'),v=100,i={};"
          "Object.keys(T.aylar).sort().forEach(function(a){v*=1+T.aylar[a].aylik/100;i[a]=v;});"
          "var o={};for(var y=2005;y<=2100;y++){var s=0,n=0;for(var m=1;m<=12;m++){var k=y+'-'+(m<10?'0':'')+m;"
          "if(k in i){s+=i[k];n++;}}if(n===12)o[y]=s/12;}var r={};"
          "Object.keys(o).forEach(function(y){if(o[y-1])r[y]=100*(o[y]/o[y-1]-1);});"
          "console.log(JSON.stringify(r));")
    cikti = subprocess.run(["node", "-e", js], cwd=KOK, capture_output=True, text=True, check=True).stdout
    return json.loads(cikti)


def wb_dogrula(dunya):
    hata = []
    tufe = tufe_yillik_ortalama()
    sinanan = 0
    for yil, deger in dunya.get("TUR", {}).items():
        if yil in tufe:
            sinanan += 1
            if abs(tufe[yil] - deger) > 0.05:
                hata.append("Dünya Bankası TUR %s = %.2f, TÜFE serisi %.2f" % (yil, deger, tufe[yil]))
    if sinanan < 15:
        hata.append("Türkiye satırı TÜFE ile yalnızca %d yılda sınanabildi" % sinanan)
    # Arjantin'in 2007–2016 satırı Dünya Bankası'nda yok: resmî istatistik
    # (INDEC) o yıllarda güvenilirliğini yitirmişti. Eksik yıl hata değil;
    # hata, sıralama grafiğinin yılında bir ülkenin eksik olması.
    if karsilastirma_yili(dunya) is None:
        hata.append("bütün ülkelerin verisinin bulunduğu bir yıl yok")
    return hata, sinanan


def karsilastirma_yili(dunya):
    """Bütün ülkelerde verisi olan en son yıl (sıralama grafiği bu yılı çizer)."""
    ortak = None
    for k, _ in ULKELER:
        yillar = set(dunya.get(k, {}))
        ortak = yillar if ortak is None else ortak & yillar
    return max(ortak) if ortak else None


# ------------------------------------------------------------------ 4) BIS
def ay_listesi(ilk, son):
    return ["%d-%02d" % ya for ya in aylar(ilk, son)]


def bis_toplu(ham, akis, surum, siklik):
    """Resmî düz CSV arşivini diske açmadan, tam boyut anahtarına göre ayır."""
    import csv
    import io
    import zipfile

    gruplar = {}
    with zipfile.ZipFile(io.BytesIO(ham)) as arsiv:
        if len(arsiv.infolist()) != 1 or arsiv.infolist()[0].file_size > 550_000_000:
            raise ValueError("Beklenmeyen BIS arşivi")
        with arsiv.open(arsiv.infolist()[0]) as dosya:
            oku = csv.reader(io.TextIOWrapper(dosya, encoding="utf-8-sig", newline=""))
            adlar = [x.partition(":")[0] for x in next(oku, [])]
            if adlar[:4] != ["STRUCTURE", "STRUCTURE_ID", "ACTION", "FREQ"]:
                raise ValueError("Beklenmeyen BIS başlığı")
            t = adlar.index("TIME_PERIOD")
            v = adlar.index("OBS_VALUE")
            c = adlar.index("OBS_CONF")
            s = adlar.index("OBS_STATUS")
            for r in oku:
                if not r or r[3].partition(":")[0] != siklik:
                    continue
                if r[1].partition(": ")[0] != f"BIS:{akis}({surum})":
                    raise ValueError("BIS akışı veya sürümü değişti")
                if not r[t] or r[c].partition(":")[0] != "F":
                    continue
                kod = ".".join(x.partition(":")[0] for x in r[3:t])
                grup = gruplar.setdefault(kod, {})
                if r[t] in grup:
                    raise ValueError("Tekrarlanan BIS dönemi")
                grup[r[t]] = (r[v], r[s].partition(":")[0])
    return gruplar


def bis_seri(akis, ek):
    import csv
    kodlar = "+".join(k for k, _ in BIS_ALANLAR)
    seri = {k: {} for k, _ in BIS_ALANLAR}
    try:
        metin = al(BIS_URL % (akis, kodlar, ek), 120).decode("utf-8")
    except urllib.error.HTTPError as hata:
        if hata.code not in (500, 502, 503, 504):
            raise
        print(f"::warning::BIS API HTTP {hata.code}, {akis} için resmî toplu dosya kullanılıyor.")
        ham = al(f"https://data.bis.org/static/bulk/{akis}_csv_flat.zip", 120)
        gruplar = bis_toplu(ham, akis, "1.0", "M")
        for k in seri:
            for ay, (v, _) in gruplar["M." + k + ek].items():
                if ay >= BIS_ILK and v and v != "NaN":
                    seri[k][ay] = round(float(v), 2)
        return seri
    for r in csv.DictReader(io.StringIO(metin)):
        # "NaN" yayımlanmamış ay demek (ör. ABD'de hükümet kapanması yüzünden
        # Ekim 2025 TÜFE'si derlenmedi): boş bırakılır, sıfır sayılmaz.
        if r.get("OBS_VALUE") and r["OBS_VALUE"] != "NaN" and r["REF_AREA"] in seri:
            seri[r["REF_AREA"]][r["TIME_PERIOD"]] = round(float(r["OBS_VALUE"]), 2)
    return seri


def bis_cek():
    faiz = bis_seri("WS_CBPOL", "")
    tufe = bis_seri("WS_LONG_CPI", ".771")
    son = max(max(v) for v in list(faiz.values()) + list(tufe.values()) if v)
    liste = ay_listesi(BIS_ILK, son)
    return {
        "ilk": BIS_ILK,
        "alanlar": [[k, ad] for k, ad in BIS_ALANLAR],
        "faiz": {k: [faiz[k].get(a) for a in liste] for k, _ in BIS_ALANLAR},
        "tufe": {k: [tufe[k].get(a) for a in liste] for k, _ in BIS_ALANLAR},
    }


def tufe_yillik_aylik():
    js = "var T=require('./finans/tufe-serisi.js');var o={};Object.keys(T.aylar).forEach(function(a){o[a]=T.aylar[a].yillik});console.log(JSON.stringify(o));"
    return json.loads(subprocess.run(["node", "-e", js], cwd=KOK, capture_output=True, text=True, check=True).stdout)


def ay_sonu_faizi(kararlar, ay):
    faiz = None
    for t, v in kararlar:
        if t <= ay + "-31":
            faiz = v
    return faiz


def bis_dogrula(bis, kararlar):
    hata = []
    liste = ay_listesi(bis["ilk"], ay_listesi(bis["ilk"], "2100-12")[len(bis["faiz"]["TR"]) - 1])
    tufe = tufe_yillik_aylik()
    faiz_sinanan = tufe_sinanan = 0
    for i, ay in enumerate(liste):
        f = bis["faiz"]["TR"][i]
        if ay >= "2010-05" and f is not None and ay <= max(tufe):
            faiz_sinanan += 1
            if f != ay_sonu_faizi(kararlar, ay):
                hata.append("BIS TR faiz %s = %s, TCMB tablosu %s" % (ay, f, ay_sonu_faizi(kararlar, ay)))
        t = bis["tufe"]["TR"][i]
        if t is not None and ay in tufe:
            tufe_sinanan += 1
            if abs(t - tufe[ay]) > BIS_TR_TUFE_ESIK:
                hata.append("BIS TR TÜFE %s = %.2f, TÜİK %.2f" % (ay, t, tufe[ay]))
    if faiz_sinanan < 190 or tufe_sinanan < 250:
        hata.append("BIS Türkiye satırı az sınandı (faiz %d ay, TÜFE %d ay)" % (faiz_sinanan, tufe_sinanan))
    for k, ad in BIS_ALANLAR:
        for ad_seri, alt, ust in (("faiz", -2, 150), ("tufe", -15, 400)):
            degerler = [v for v in bis[ad_seri][k] if v is not None]
            if len(degerler) < 180:
                hata.append("BIS %s %s: %d ay" % (k, ad_seri, len(degerler)))
            if any(v != v or not alt <= v <= ust for v in degerler):   # v != v: NaN
                hata.append("BIS %s %s: makul aralık dışı değer" % (k, ad_seri))
    return hata, faiz_sinanan, tufe_sinanan


# ------------------------------------------------------------------ 5) altın
def xlsx_sutun(ham, sayfa_adi, baslik_parca):
    """Standart kütüphaneyle xlsx: sayfadaki başlığı baslik_parca içeren sütun."""
    import zipfile
    NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
          "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
    z = zipfile.ZipFile(io.BytesIO(ham))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    hedef = None
    for sh in wb.find("m:sheets", NS):
        if sh.get("name") == sayfa_adi:
            hedef = rels[sh.get("{%s}id" % NS["r"])]
    if not hedef:
        raise RuntimeError("xlsx içinde '%s' sayfası yok" % sayfa_adi)
    ss = ["".join(t.text or "" for t in si.iter("{%s}t" % NS["m"]))
          for si in ET.fromstring(z.read("xl/sharedStrings.xml"))]
    kok = ET.fromstring(z.read("xl/" + hedef.lstrip("/").replace("xl/", "")))
    satirlar = []
    for row in kok.iter("{%s}row" % NS["m"]):
        h = {}
        for c in row:
            v = c.find("m:v", NS)
            if v is None:
                continue
            h[re.match(r"[A-Z]+", c.get("r")).group(0)] = ss[int(v.text)] if c.get("t") == "s" else v.text
        satirlar.append(h)
    guncel = next((s_["A"] for s_ in satirlar[:6] if str(s_.get("A", "")).startswith("Updated")), "")
    sutun = None
    for s_ in satirlar[:8]:
        for k, v in s_.items():
            if v == baslik_parca:
                sutun = k
    if not sutun:
        raise RuntimeError("'%s' sütunu bulunamadı" % baslik_parca)
    seri = {}
    for s_ in satirlar:
        m = re.match(r"(\d{4})M(\d\d)$", str(s_.get("A", "")))
        if m and s_.get(sutun) not in (None, "", "…"):
            seri["%s-%s" % m.groups()] = round(float(s_[sutun]), 2)
    return seri, guncel


def altin_cek():
    sayfa = al(EMTIA_SAYFA, 60).decode("utf-8", "replace")
    m = re.search(r'https://[^"\']*CMO-Historical-Data-Monthly\.xlsx', sayfa)
    if not m:
        raise RuntimeError("emtia sayfasında aylık Pink Sheet bağlantısı bulunamadı")
    seri, guncel = xlsx_sutun(al(m.group(0), 120), "Monthly Prices", "Gold")
    seri = {a: v for a, v in seri.items() if a >= ALTIN_ILK}
    son = max(seri)
    return {"ilk": ALTIN_ILK, "usdOns": [seri.get(a) for a in ay_listesi(ALTIN_ILK, son)],
            "sonAy": son, "guncelleme": guncel.replace("Updated on ", ""), "url": m.group(0)}


def altin_dogrula(altin, eski):
    hata = []
    d_ = altin["usdOns"]
    if any(v is None or v <= 0 for v in d_):
        hata.append("altın serisinde boş ya da sıfır ay var")
    for i in range(1, len(d_)):
        if d_[i] and d_[i - 1] and not 0.7 < d_[i] / d_[i - 1] < 1.35:
            hata.append("altın %d. ay değişimi makul değil" % i)
    y, a = map(int, altin["sonAy"].split("-"))
    bugun = dt.date.today()
    if (bugun.year - y) * 12 + (bugun.month - a) > 4:
        hata.append("altın serisi eski: son ay %s" % altin["sonAy"])
    if eski:
        e = eski["usdOns"]
        for i in range(max(0, len(e) - 6)):
            if i < len(d_) and e[i] and abs(d_[i] / e[i] - 1) > 0.01:
                hata.append("altın geçmiş ayı değişti: %d. ay %s → %s" % (i, e[i], d_[i]))
    return hata


# ------------------------------------------------------------------ 6) büyüme ve gelir
def makro_cek(eski, tarih):
    cikti = {}
    for ad, gosterge, _alt, _ust in MAKRO:
        seri, _ = wb_seri(gosterge, MAKRO_ILK, eski.get("makro", {}).get(ad), tarih)
        cikti[ad] = {k: dict(sorted(v.items())) for k, v in seri.items()}
    return cikti


def makro_dogrula(makro):
    hata = []
    for ad, gosterge, alt, ust in MAKRO:
        tur = makro[ad]["TUR"]
        if len(tur) < 18:
            hata.append("%s (%s): Türkiye %d yıl" % (ad, gosterge, len(tur)))
        for k, seri in makro[ad].items():
            if any(not alt <= v <= ust for v in seri.values()):
                hata.append("%s %s: makul aralık dışı değer" % (ad, k))
    return hata


# ------------------------------------------------------------------ 7) kira
def evds_aylik(seri):
    govde = json.dumps({
        "type": "json", "series": seri, "aggregationTypes": "avg", "formulas": "0",
        "startDate": "01-01-2003", "endDate": dt.date.today().strftime("%d-%m-%Y"),
        "frequency": "5", "decimalSeperator": ".", "decimal": "4", "dateFormat": "0",
        "lang": "tr", "yon": "0", "sira": "0", "ozelFormuller": [],
        "groupSeperator": False, "isRaporSayfasi": False}).encode("utf-8")
    istek = urllib.request.Request(MEVDUAT_URL, data=govde, method="POST", headers={
        "User-Agent": UA, "Content-Type": "application/json",
        "Origin": "https://evds3.tcmb.gov.tr", "Referer": "https://evds3.tcmb.gov.tr/"})
    with urllib.request.urlopen(istek, timeout=90) as y:
        veri = json.loads(y.read().decode("utf-8"))
    alan = seri.replace(".", "_")
    return {x["Tarih"]: float(str(x[alan]).replace(",", "")) for x in veri.get("items", [])
            if x.get("Tarih") and x.get(alan) not in (None, "", "ND")}


def kira_endeks_cek():
    """2003=100 serisi Aralık 2025'te biter; sonrası 2025=100 serisinin oranıyla
    aynı tabana zincirlenir. 2025=100 serisinin eski yılları iki ondalıkta
    kaba kalır (2005 değerleri 3–4 düzeyinde), bu yüzden tek başına kullanılmaz."""
    eski = evds_aylik(KIRA_SERI_ESKI)
    yeni = evds_aylik(KIRA_SERI_YENI)
    endeks = {a: v for a, v in eski.items() if a <= KIRA_BAZ_AYI}
    for a, v in yeni.items():
        if a > KIRA_BAZ_AYI:
            endeks[a] = eski[KIRA_BAZ_AYI] * v / yeni[KIRA_BAZ_AYI]
    return endeks


def kira_tufe():
    return json.loads(subprocess.run(["node", "-e",
        "var T=require('./finans/tufe-serisi.js');console.log(JSON.stringify(T.aylar))"],
        cwd=KOK, capture_output=True, text=True, check=True).stdout)


def kira_uzat(endeks, tufe):
    """Endeks kaynağı, TÜİK'in ayın 3'ündeki açıklamasını gecikmeli
    yayımlayabilir; kira oranını arayan okur ise tam o gün geliyor. Endekste
    henüz olmayan aylar, sitenin TCMB'den aynı gün çektiği aylık değişimle
    (finans/tufe-serisi.js) zincirlenerek GEÇİCİ olarak eklenir. Aylık
    değişim iki basamağa yuvarlı olduğundan tek halkanın oran üzerindeki
    etkisi binde bir puanın altında; yine de bu aylar "gecici" diye
    işaretlenir ve endeks gelince sessizce onun değeriyle değiştirilir.
    Geriye dönük ölçüm (2026-09-27): son 1, 2 ya da 3 ay silinip uzatıldığında
    her ay endeksle birebir aynı; 6 ayda 0,01 sapıyor. Bu yüzden en çok
    KIRA_GECICI_EN_COK ay uzatılır; endeks daha geç kalırsa
    oran eskir ve tools/kira-sayfa.js --check bayatlığı söyler."""
    uzun = dict(endeks)
    gecici = []
    a = max(uzun)
    while True:
        y, m = int(a[:4]), int(a[5:7]) + 1
        if m == 13:
            y, m = y + 1, 1
        sonraki = "%d-%02d" % (y, m)
        if sonraki not in tufe or len(gecici) >= KIRA_GECICI_EN_COK:
            break
        uzun[sonraki] = uzun[a] * (1 + tufe[sonraki]["aylik"] / 100)
        gecici.append(sonraki)
        a = sonraki
    return uzun, gecici


def kira_oranlari(endeks):
    ay = sorted(endeks)
    oran = {}
    for i in range(23, len(ay)):
        if ay[i] < KIRA_ILK:
            continue
        son = sum(endeks[ay[j]] for j in range(i - 11, i + 1)) / 12
        onceki = sum(endeks[ay[j]] for j in range(i - 23, i - 11)) / 12
        oran[ay[i]] = round(100 * (son / onceki - 1) + 1e-9, 2)
    return oran


def kira_dogrula(endeks, oran, tufe):
    """endeks: yalnız kaynaktan gelen aylar (geçici uzatma sınanmaz)."""
    hata = []
    ay = sorted(endeks)
    aylik = yillik = 0
    for i, a in enumerate(ay):
        if a not in tufe:
            continue
        if i >= 1:
            aylik += 1
            if abs(round(100 * (endeks[a] / endeks[ay[i - 1]] - 1), 2) - tufe[a]["aylik"]) > 0.001:
                hata.append("TÜFE endeksi %s aylık değişimi TÜİK'ten farklı" % a)
        if i >= 12 and a >= "2007-01":
            yillik += 1
            if abs(round(100 * (endeks[a] / endeks[ay[i - 12]] - 1), 2) - tufe[a]["yillik"]) > 0.001:
                hata.append("TÜFE endeksi %s yıllık değişimi TÜİK'ten farklı" % a)
    if aylik < 250 or yillik < 220:
        hata.append("kira endeksi az sınandı (aylık %d, yıllık %d)" % (aylik, yillik))
    for a, v in KIRA_CAPA.items():
        if a in oran and oran[a] != v:
            hata.append("kira oranı %s = %.2f, açıklanan %.2f" % (a, oran[a], v))
    if sum(1 for a in KIRA_CAPA if a in oran) < 4:
        hata.append("kira çapalarının çoğu seride yok")
    return hata, aylik, yillik


def kira_yaz(oran, gecici):
    govde = json.dumps(dict(sorted(oran.items())), ensure_ascii=False)
    govde = govde.replace(", ", ",\n    ").replace("{", "{\n    ").replace("}", "\n  }")
    metin = u'''/*!
 * Kira artış oranı: TÜFE'nin 12 aylık ortalamalara göre değişimi — ÜRETİLİR.
 *
 * Anahtar VERİ AYI: "2026-08" → Eylül 2026'da yenilenen kiraya uygulanan oran.
 * Kaynak: TÜİK TÜFE endeksi, TCMB EVDS (2003=100 ve 2025=100 zinciri); üreteç
 * tools/grafik-verisi.py. Endeksin aylık değişimi TÜİK'le her ay aynı,
 * açıklanmış kira oranları çapa olarak sınanır.
 *
 * gecici: endekste henüz olmayan, TCMB'nin aylık değişimiyle zincirlenen
 * aylar. Endeks yayımlanınca onun değeriyle değişir.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var v = factory();
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.KiraTufe = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var oranlar = /*VERI*/__GOVDE__/*VERI-SON*/;
  var gecici = /*GECICI*/__GECICI__/*GECICI-SON*/;
  var aylar = Object.keys(oranlar).sort();
  return { oranlar: oranlar, gecici: gecici, ilkAy: aylar[0], sonAy: aylar[aylar.length - 1] };
});
'''.replace("__GOVDE__", govde).replace("__GECICI__", json.dumps(sorted(gecici)))
    eski = io.open(KIRA_HEDEF, encoding="utf-8").read() if os.path.exists(KIRA_HEDEF) else ""
    if eski != metin:
        io.open(KIRA_HEDEF, "w", encoding="utf-8", newline="\n").write(metin)
        return True
    return False


def kira_oku():
    if not os.path.exists(KIRA_HEDEF):
        return None
    m = re.search(r"/\*VERI\*/(.*?)/\*VERI-SON\*/", io.open(KIRA_HEDEF, encoding="utf-8").read(), re.S)
    return json.loads(m.group(1)) if m else None


def kira_gecici_oku():
    if not os.path.exists(KIRA_HEDEF):
        return []
    m = re.search(r"/\*GECICI\*/(.*?)/\*GECICI-SON\*/", io.open(KIRA_HEDEF, encoding="utf-8").read(), re.S)
    return json.loads(m.group(1)) if m else []


# ------------------------------------------------------------------ 8) mevduat
def mevduat_cek():
    govde = json.dumps({
        "type": "json", "series": MEVDUAT_SERI, "aggregationTypes": "avg", "formulas": "0",
        "startDate": "01-01-2004", "endDate": dt.date.today().strftime("%d-%m-%Y"),
        "frequency": "5", "decimalSeperator": ".", "decimal": "4", "dateFormat": "0",
        "lang": "tr", "yon": "0", "sira": "0", "ozelFormuller": [],
        "groupSeperator": True, "isRaporSayfasi": False}).encode("utf-8")
    istek = urllib.request.Request(MEVDUAT_URL, data=govde, method="POST", headers={
        "User-Agent": UA, "Content-Type": "application/json",
        "Origin": "https://evds3.tcmb.gov.tr", "Referer": "https://evds3.tcmb.gov.tr/"})
    with urllib.request.urlopen(istek, timeout=90) as y:
        veri = json.loads(y.read().decode("utf-8"))
    alan = MEVDUAT_SERI.replace(".", "_")
    bu_ay = dt.date.today().strftime("%Y-%m")
    oran = {}
    for x in veri.get("items", []):
        ay, v = x.get("Tarih"), x.get(alan)
        if not ay or v in (None, "", "ND") or ay < MEVDUAT_ILK or ay >= bu_ay:
            continue
        oran[ay] = round(float(v), 4)
    return oran


def mevduat_dogrula(oran, politika):
    hata = []
    aylar = sorted(oran)
    if not aylar or aylar[0] != MEVDUAT_ILK:
        return ["mevduat serisi %s ile başlamıyor" % MEVDUAT_ILK]
    y, m = int(aylar[0][:4]), int(aylar[0][5:])
    for a in aylar:
        if a != "%d-%02d" % (y, m):
            hata.append("mevduat serisinde ay eksik: %d-%02d" % (y, m))
            break
        m += 1
        if m == 13:
            y, m = y + 1, 1
    kotu = [a for a in aylar if not 0 < oran[a] < 100]
    if kotu:
        hata.append("mevduat oranı aralık dışı: " + ", ".join(kotu[:3]))
    # Politika faizi karar tarihli; her ayın sonunda geçerli olanı bul.
    kararlar = sorted((k[0], k[1]) for k in politika) if politika else []
    uzak = []
    for a in aylar:
        if a < "2010-06" or not kararlar:
            continue
        son_gun = "%s-%02d" % (a, calendar.monthrange(int(a[:4]), int(a[5:]))[1])
        gecerli = [o for t, o in kararlar if t <= son_gun]
        if gecerli and abs(oran[a] - gecerli[-1]) > 25:
            uzak.append("%s (mevduat %.2f, politika %.2f)" % (a, oran[a], gecerli[-1]))
    if uzak:
        hata.append("mevduat politika faizinden 25 puandan uzak: " + "; ".join(uzak[:3]))
    return hata


def mevduat_yaz(oran):
    govde = json.dumps(dict(sorted(oran.items())), ensure_ascii=False)
    govde = govde.replace(", ", ",\n    ").replace("{", "{\n    ").replace("}", "\n  }")
    metin = u'''/*!
 * TL mevduat faizi: 1 aya kadar vadeli, akım, ağırlıklı ortalama — ÜRETİLİR.
 *
 * Kaynak: TCMB, Mevduat Faiz Oranları (Akım), seri __SERI__, haftalık
 * verinin aylık ortalaması, yıllık %. Üreteç tools/grafik-verisi.py;
 * yalnızca bitmiş aylar yazılır.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var v = factory();
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.MevduatFaizi = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var oranlar = /*VERI*/__GOVDE__/*VERI-SON*/;
  var aylar = Object.keys(oranlar).sort();
  return {
    seri: "__SERI__",
    kaynak: "TCMB, Mevduat Faiz Oranları (Akım), 1 aya kadar vadeli TL mevduat",
    kaynakUrl: "https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Faiz+Istatistikleri/Haftalik/Mevduat+Faiz+Oranlari/",
    oranlar: oranlar, ilkAy: aylar[0], sonAy: aylar[aylar.length - 1]
  };
});
'''.replace("__GOVDE__", govde).replace("__SERI__", MEVDUAT_SERI)
    eski = io.open(MEVDUAT_HEDEF, encoding="utf-8").read() if os.path.exists(MEVDUAT_HEDEF) else ""
    if eski != metin:
        io.open(MEVDUAT_HEDEF, "w", encoding="utf-8", newline="\n").write(metin)
        return True
    return False


def mevduat_oku():
    if not os.path.exists(MEVDUAT_HEDEF):
        return None
    m = re.search(r"/\*VERI\*/(.*?)/\*VERI-SON\*/", io.open(MEVDUAT_HEDEF, encoding="utf-8").read(), re.S)
    return json.loads(m.group(1)) if m else None


# ------------------------------------------------------------------ ana akış
def main():
    eski = oku() or {}
    if "--check" in sys.argv:
        if not eski:
            print("finans/grafik-verisi.js yok")
            return 1
        h1, eslesen = kur_dogrula(eski["kur"], None)
        h2 = repo_dogrula(eski["politikaFaizi"], None)
        h3, sinanan = wb_dogrula(eski["dunya"])
        h4, bf, bt = bis_dogrula(eski["bis"], eski["politikaFaizi"])
        h5 = altin_dogrula(eski["altin"], None)
        h6 = makro_dogrula(eski["makro"])
        h7 = []
        kira = kira_oku()
        if not kira:
            h7.append("finans/kira-tufe.js yok")
        else:
            h7 = ["kira oranı %s = %.2f, açıklanan %.2f" % (a, kira[a], v)
                  for a, v in KIRA_CAPA.items() if a in kira and kira[a] != v]
        mevduat = mevduat_oku()
        h8 = ["finans/mevduat-faizi.js yok"] if not mevduat else mevduat_dogrula(mevduat, eski["politikaFaizi"])
        hata = h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8
        for x in hata:
            print("  HATA  " + x)
        print("Grafik verisi: %d ay kur (%d ay günlük seriyle eşleşti), %d faiz kararı, "
              "%d ülke (TUR %d yılda TÜFE ile tutuyor), BIS %d alan (TR faiz %d ay, TÜFE %d ay tutuyor), "
              "altın %s'e kadar." % (
                  len(eski["kur"]), eslesen, len(eski["politikaFaizi"]), len(eski["dunya"]), sinanan,
                  len(eski["bis"]["alanlar"]), bf, bt, eski["altin"]["sonAy"]))
        return 1 if hata else 0

    kur = kur_guncelle(eski.get("kur"))
    print()
    h1, eslesen = kur_dogrula(kur, eski.get("kur"))
    kararlar = repo_cek()
    h2 = repo_dogrula(kararlar, eski.get("politikaFaizi"))
    dunya, wb_tarih = wb_cek(eski)
    h3, sinanan = wb_dogrula(dunya)
    bis = bis_cek()
    h4, bf, bt = bis_dogrula(bis, kararlar)
    altin = altin_cek()
    h5 = altin_dogrula(altin, eski.get("altin"))
    makro = makro_cek(eski, wb_tarih)
    h6 = makro_dogrula(makro)
    endeks = kira_endeks_cek()
    tufe = kira_tufe()
    uzun, gecici = kira_uzat(endeks, tufe)
    kira = kira_oranlari(uzun)
    h7, _ka, _ky = kira_dogrula(endeks, kira, tufe)
    eski_kira = kira_oku() or {}
    eski_gecici = set(kira_gecici_oku())
    h7 += ["geçmiş kira oranı değişti: %s" % a for a in eski_kira
           if a in kira and kira[a] != eski_kira[a] and a not in eski_gecici]
    h7 += ["kira oranı geri gitti: %s artık yok" % a for a in eski_kira if a not in kira]
    if gecici:
        print("Kira: endeks %s'te; %s TCMB aylık değişimiyle geçici eklendi." % (max(endeks), ", ".join(gecici)))
    mevduat = mevduat_cek()
    h8 = mevduat_dogrula(mevduat, kararlar)
    eski_mevduat = mevduat_oku() or {}
    # Seri haftalık yayımlanır: ayın son haftaları gecikmeli gelir, en son kayıtlı
    # ay bu yüzden geçicidir ve tamamlanınca değişebilir (Ekim 2026: 42,74 -> 42,60;
    # bu yüzden gece işi 5-9 Kasım arasında düştü). Önceki aylar değişemez.
    son_mevduat = max(eski_mevduat) if eski_mevduat else None
    for a in eski_mevduat:
        if a == son_mevduat and a in mevduat and abs(mevduat[a] - eski_mevduat[a]) > 0.05:
            print("Mevduat: %s geçici değeri tamamlandı (%.4f -> %.4f)." % (a, eski_mevduat[a], mevduat[a]))
    h8 += ["geçmiş mevduat oranı değişti: %s (%.4f -> %.4f)" % (a, eski_mevduat[a], mevduat[a])
           for a in eski_mevduat if a != son_mevduat and a in mevduat and abs(mevduat[a] - eski_mevduat[a]) > 0.05]
    h8 += ["mevduat oranı geri gitti: %s artık yok" % a for a in eski_mevduat if a not in mevduat]
    hata = h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8
    if hata:
        for x in hata:
            print("  RED  " + x)
        print("Veri reddedildi; finans/grafik-verisi.js yazılmadı.")
        return 1
    yeni = {
        "kaynaklar": {
            "kur": "TCMB günlük kur bülteni arşivi, döviz satış, ayın son iş günü",
            "kurUrl": "https://www.tcmb.gov.tr/kurlar/kurlar_tr.html",
            "politikaFaizi": "TCMB, Merkez Bankası Faiz Oranları — 1 Hafta Repo",
            "politikaFaiziUrl": REPO_URL,
            "dunya": "Dünya Bankası, Dünya Kalkınma Göstergeleri — " + WB_GOSTERGE,
            "dunyaUrl": "https://data.worldbank.org/indicator/" + WB_GOSTERGE,
            "dunyaGuncelleme": wb_tarih,
            "bis": "BIS, Central bank policy rates (WS_CBPOL) ve Consumer prices (WS_LONG_CPI)",
            "bisUrl": "https://data.bis.org/topics/CBPOL",
            "altin": "Dünya Bankası, Commodity Price Data (Pink Sheet), altın $/ons, aylık ortalama",
            "altinUrl": EMTIA_SAYFA,
            "makro": "Dünya Bankası, Dünya Kalkınma Göstergeleri — " + ", ".join(g for _, g, _a, _u in MAKRO),
            "makroUrl": "https://data.worldbank.org/",
        },
        "ulkeler": [[k, ad] for k, ad in ULKELER],
        "kur": dict(sorted(kur.items())),
        "politikaFaizi": kararlar,
        "dunya": {k: dict(sorted(v.items())) for k, v in dunya.items()},
        "bis": bis,
        "altin": altin,
        "makro": makro,
    }
    karsilastir = dict(yeni)
    if eski and json.dumps(eski, sort_keys=True) == json.dumps(karsilastir, sort_keys=True):
        if kira_yaz(kira, gecici):
            print("Kira oranları yazıldı: %s–%s (%d ay)." % (min(kira), max(kira), len(kira)))
        if mevduat_yaz(mevduat):
            print("Mevduat faizi yazıldı: %s–%s (%d ay)." % (min(mevduat), max(mevduat), len(mevduat)))
        print("Grafik verisi güncel.")
        return 0
    if kira_yaz(kira, gecici):
        print("Kira oranları yazıldı: %s–%s (%d ay)." % (min(kira), max(kira), len(kira)))
    if mevduat_yaz(mevduat):
        print("Mevduat faizi yazıldı: %s–%s (%d ay)." % (min(mevduat), max(mevduat), len(mevduat)))
    yaz(yeni)
    print("Grafik verisi yazıldı: %d ay kur (%d ay günlük seriyle eşleşti), %d faiz kararı, "
          "%d ülke (TUR %d yılda TÜFE ile tutuyor)." % (len(kur), eslesen, len(kararlar), len(dunya), sinanan))
    return 0


if __name__ == "__main__":
    sys.exit(main())
