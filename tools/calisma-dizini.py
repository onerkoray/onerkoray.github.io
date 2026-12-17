# -*- coding: utf-8 -*-
"""/koray-oner/ — Koray Öner'in çalışma dizinini depodan üretir.

NEDEN AYRI BİR SAYFA
--------------------
Hakkımda kim olduğunu, iletişim nasıl ulaşılacağını anlatıyor. Bu sayfa ise
yapılmış işin dizini: hangi araç, hangi yazı, hangi yayın, ne zaman ve hangi
alanda. Arama motoru açısından "Koray Öner" varlığını ürettiği somut işlere
bağlayan sayfa bu (CollectionPage + her işin author'u aynı Person @id).

NEDEN ÜRETİLİYOR
----------------
Liste ve rakamlar elle yazılsaydı ilk yeni araçta eskirdi. Araç sayısı,
yazı sayısı ve otomatik kontrol sayısı tools/hakkimda-rakamlar.py ile AYNI
fonksiyonlardan geliyor: iki sayfa farklı rakam gösteremez. Araç ve yazı
tarihleri git geçmişinden ve yazıların datePublished alanından okunuyor.

Kullanım:
    python tools/calisma-dizini.py           # sayfayı yaz
    python tools/calisma-dizini.py --check   # güncel mi (CI)
"""
import datetime as dt
import html
import importlib.util
import io
import json
import os
import re
import subprocess
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAYFA = os.path.join(KOK, "koray-oner", "index.html")
SITE = "https://korayoner.dev"
ADRES = SITE + "/koray-oner/"
KISI = "https://korayoner.dev/#oner-koray"
AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos",
         "Eylül", "Ekim", "Kasım", "Aralık"]
ALANLAR = [
    ("maas-tazminat", "Maaş, tazminat ve emeklilik", "Brütten nete maaş, kıdem ve ihbar, işsizlik maaşı, emekli aylığı ve zamları, SGK primleri.",
     ("maas-tazminat", "emeklilik-sosyal-guvenlik")),
    ("vergi-belge", "Vergi ve belge", "Gelir vergisi beyannamesi, KDV ve tevkifat, stopaj, kira geliri, veraset, MTV ve ÖTV, fatura.",
     ("vergi-belge", "mevzuat")),
    ("kredi-finans", "Kredi ve hane finansı", "Kredi maliyeti, mevduat, enflasyon, kira artışı, birikim ve finansal karar araçları.",
     ("kredi-finans",)),
]


# Açık kaynak projeler: *.korayoner.dev sayfaları. Logolar ve adresler
# onerkoray/onerkoray site-kit/kit.mjs FAMILY listesiyle aynıdır; orada
# değişince burada da değiştir.
def logo(isaret):
    return '<svg viewBox="0 0 32 32" width="22" height="22"><rect width="32" height="32" rx="7" fill="#14171d"/>%s</svg>' % isaret

LOGO_CEKIRDEK = logo('<g transform="translate(4 3)" fill="none" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.3 20V6" stroke="#8b919a"/><path d="M10.6 13.2 18 6" stroke="#7d93f0"/><path d="M14.6 16.8 18 20" stroke="#c88626"/></g>')  # sitenin K işareti

PROJELER = [
    {"ad": "asof", "en": "Effective-dated rules, as they were known.", "adres": "https://asof.korayoner.dev/", "depo": "onerkoray/asof-contract",
     "aciklama": "Geçerlilik ve bilgi tarihli kural tabloları: bir gün hangi değer geçerliydi, başka bir gün bilindiği hâliyle.",
     "isaret": '<path d="M7 25V7M7 25h18" stroke="#8b919a" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="11" y="15" width="7" height="6" rx="1.5" fill="#7d93f0"/><rect x="18" y="10" width="6" height="5" rx="1.5" fill="#c88626"/>'},
    {"ad": "blastmap", "en": "Which popular sites fail when a DNS, CDN or hosting provider does; measured weekly.", "adres": "https://blastmap.korayoner.dev/", "depo": "onerkoray/blastmap",
     "aciklama": "Bir DNS, CDN ya da barındırma sağlayıcısı çökerse en popüler sitelerden hangilerinin düştüğü; her hafta ölçülür.",
     "isaret": '<circle cx="16" cy="16" r="10" fill="none" stroke="#8b919a" stroke-width="2"/><circle cx="16" cy="16" r="5.5" fill="none" stroke="#c88626" stroke-width="2"/><circle cx="16" cy="16" r="2" fill="#7d93f0"/>'},
    {"ad": "ClaimTrace", "en": "Links published numbers to their data and flags the ones that went stale.", "adres": "https://claimtrace.korayoner.dev/", "depo": "onerkoray/claimtrace",
     "aciklama": "Yayımlanmış metindeki rakamları verisine bağlar, verisiyle artık uyuşmayanları bulur.",
     "isaret": '<path d="M7 10h11M7 16h8M7 22h11" stroke="#8b919a" stroke-width="2.2" stroke-linecap="round" fill="none"/><circle cx="23" cy="16" r="4" fill="none" stroke="#c88626" stroke-width="2.2"/><path d="M15 16h4" stroke="#c88626" stroke-width="2.2"/>'},
    {"ad": "CloakDB", "en": "Masked, foreign-key-consistent test data for PostgreSQL, MySQL, MariaDB and SQL Server.", "adres": "https://cloakdb.korayoner.dev/", "depo": "onerkoray/cloakdb",
     "aciklama": "Test ortamı için maskelenmiş, yabancı anahtarları tutarlı veri; PostgreSQL, MySQL, MariaDB ve SQL Server.",
     "isaret": '<circle cx="16" cy="16" r="9" fill="none" stroke="#7d93f0" stroke-width="3"/><circle cx="16" cy="16" r="3" fill="#c88626"/>'},
    {"ad": "Config Replay", "en": "What an upgrade changes in the defaults when your configuration does not.", "adres": "https://config-replay.korayoner.dev/", "depo": "onerkoray/config-replay",
     "aciklama": "Ayarlarınız aynı kalırken bir sürüm yükseltmesinin varsayılanlarda değiştirdikleri.",
     "isaret": '<rect x="6" y="8" width="9" height="16" rx="2" fill="#7d93f0"/><rect x="17" y="8" width="9" height="16" rx="2" fill="none" stroke="#c88626" stroke-width="2"/>'},
    {"ad": "Locale Cases", "en": "Portable test cases for Turkish search, case mapping, Unicode and UTF-8 CSV.", "adres": "https://locale-cases.korayoner.dev/", "depo": "onerkoray/locale-cases",
     "aciklama": "Türkçe arama, büyük-küçük harf, Unicode ve UTF-8 CSV için taşınabilir test vakaları.",
     "isaret": '<circle cx="11" cy="8.6" r="1.9" fill="#e7e9ee"/><rect x="9.5" y="12" width="3" height="12" rx="1.2" fill="#e7e9ee"/><rect x="19.5" y="14" width="3" height="10" rx="1.2" fill="#c88626"/>'},
    {"ad": "Stunt", "en": "Production-shaped data without production data: a masked, certified slice.", "adres": "https://stunt.korayoner.dev/", "depo": "onerkoray/stuntdb",
     "aciklama": "Üretim verisi olmadan üretim biçimli veri: maskelenmiş, sertifikalı bir kesit.",
     "isaret": '<rect x="6" y="7" width="13" height="15" rx="2.5" fill="#e7e9ee"/><rect x="13" y="11" width="13" height="15" rx="2.5" fill="none" stroke="#7d93f0" stroke-width="2" stroke-dasharray="3 2.4"/>'},
    {"ad": "Translationum", "en": "Who translated which book, from which language, from open national-library catalogues.", "adres": "https://translationum.korayoner.dev/", "depo": "onerkoray/translationum",
     "aciklama": "Hangi kitabı kim, hangi dilden çevirdi: ulusal kütüphanelerin açık kataloglarından.",
     "isaret": '<clipPath id="kd-tr"><rect x="7" y="7" width="18" height="18" rx="4"/></clipPath><g clip-path="url(#kd-tr)"><path d="M7 7h18L7 25z" fill="#7d93f0"/><path d="M25 7v18H7z" fill="#c88626"/></g><rect x="13" y="13" width="6" height="6" rx="1.5" fill="#14171d"/>'},
    {"ad": "trueup", "en": "Compares two databases row by row and plans the fixes you choose as SQL.", "adres": "https://trueup.korayoner.dev/", "depo": "onerkoray/trueup",
     "aciklama": "İki veritabanını satır satır karşılaştırır; seçtiğiniz düzeltmeleri SQL olarak hazırlar.",
     "isaret": '<path d="M7 9.5h6.5M7 14h9M7 18.5h6M7 23h9" stroke="#8b919a" stroke-width="2" stroke-linecap="round" fill="none"/><path d="m16.5 17.5 3.5 3.5 6-8" stroke="#c88626" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'},
    {"ad": "wordtrail", "en": "Where words come from and how they travelled, from Wiktionary.", "adres": "https://wordtrail.korayoner.dev/", "depo": "onerkoray/wordtrail",
     "aciklama": "Sözcüklerin kökeni ve diller arası yolculuğu, Vikisözlük'ten çıkarılmış bir köken ağında.",
     "isaret": '<path d="M8 24C10 16 15 18 16 12S22 7 24 8" fill="none" stroke="#7d93f0" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="24" r="2.6" fill="#c88626"/><circle cx="24" cy="8" r="2.6" fill="#e7e9ee"/>'},
]


def modul(ad, dosya):
    spec = importlib.util.spec_from_file_location(ad, os.path.join(KOK, "tools", dosya))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


H = modul("hakkimda_rakamlar", "hakkimda-rakamlar.py")


def oku(p):
    return io.open(os.path.join(KOK, p), encoding="utf-8").read()


def kacis(s):
    """Yalnız &, <, > ve çift tırnak; kesme işareti düz kalır (diğer sayfalar gibi)."""
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def uzun_tarih(iso):
    y, a, g = iso.split("-")
    return "%d %s %s" % (int(g), AYLAR[int(a) - 1], y)


def ilk_ekleme(yol):
    r = subprocess.run(["git", "log", "--diff-filter=A", "--format=%ad", "--date=short", "--", yol],
                       cwd=KOK, capture_output=True, text=True)
    t = r.stdout.split()
    return t[-1] if t else None


def manifest():
    return json.load(io.open(os.path.join(KOK, "content.json"), encoding="utf-8"))


M = manifest()


def araclar():
    """Ana sayfada kartı olan araçlar; ad ve kısa açıklama karttan, alan ve
    tarih content.json'dan (kategori anahtarı, ilk yayın günü)."""
    s = oku("index.html") + oku("tools/diger-arac-kartlari.txt")
    kart = {}
    for g in re.findall(r'<li class="project-card(?![^"]*--(?:soon|grafik))[^"]*"[^>]*>([\s\S]*?)</li>', s):
        m = re.search(r'<h3><a href="([^"#]+)">([^<]+)</a></h3>', g)
        if m:
            acik = re.findall(r"<p>([\s\S]*?)</p>", g)
            kart[m.group(1).strip("./").rstrip("/") + "/"] = (
                html.unescape(m.group(2)).strip(),
                re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", acik[0]))).strip() if acik else "")
    liste = []
    for x in M["sayfalar"]:
        yol = x["url"].replace(SITE + "/", "")
        if x["type"] != "arac" or x.get("parent") or x.get("noindex") or yol not in kart:
            continue
        liste.append({"alan": x["category"], "yol": yol, "ad": kart[yol][0], "aciklama": kart[yol][1],
                      "tarih": x["published"][:10]})
    return liste


def yazilar():
    liste = []
    for x in M["sayfalar"]:
        if x["type"] != "makale":
            continue
        t = oku(x["dosya"])
        h1 = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", t)
        liste.append({"yol": x["url"].replace(SITE + "/", ""), "kategori": x["category"],
                      "baslik": re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h1.group(1)))).strip(),
                      "tarih": x["published"][:10], "konu": M["kategoriler"][x["category"]]})
    return sorted(liste, key=lambda x: (x["tarih"], x["yol"]), reverse=True)


def yayinlar():
    r = subprocess.run(["node", "-e", "var Y=require('./yayinlar/yayin.js');console.log(JSON.stringify(Y.CALISMALAR))"],
                       cwd=KOK, capture_output=True, text=True, encoding="utf-8", check=True)
    return sorted(json.loads(r.stdout), key=lambda c: c["tarih"], reverse=True)


def cekirdek():
    # Paket adı depoda izlenen üreteçten okunur. _cekirdek/ .gitignore'da,
    # CI'da yok. Sürüm bilerek yazılmıyor: yerel sürüm npm'dekinden ileride
    # olabilir (yayımlamak ayrı adım), sayfa yayında olmayanı söylememeli.
    return re.search(r'"name":\s*"([^"]+)"', oku(os.path.join(KOK, "tools", "cekirdek.py"))).group(1)


# ---------------------------------------------------------------- büyüme çizgisi
def buyume_svg(ar, yz):
    """Yayındaki araç ve yazı sayısı, haftalık birikimli. Git tarihi olmayan
    araç sayılmaz (henüz commit'lenmemiş)."""
    olaylar = [(a["tarih"], "a") for a in ar if a["tarih"]] + [(y["tarih"], "y") for y in yz]
    if not olaylar:
        return ""
    bas = dt.date.fromisoformat(min(o[0] for o in olaylar))
    bas -= dt.timedelta(days=bas.weekday())
    son = dt.date.fromisoformat(max(o[0] for o in olaylar))
    haftalar = []
    h = bas
    while h <= son:
        haftalar.append(h)
        h += dt.timedelta(days=7)
    def say(tur, gun):
        return sum(1 for t, k in olaylar if k == tur and dt.date.fromisoformat(t) <= gun)
    noktalar = [(h + dt.timedelta(days=6), say("a", h + dt.timedelta(days=6)), say("y", h + dt.timedelta(days=6))) for h in haftalar]
    W, Hh, sol, sag, ust, alt = 960, 280, 44, 150, 16, 34
    enbuyuk = max(max(n[1], n[2]) for n in noktalar)
    tavan = ((enbuyuk + 19) // 20) * 20
    def x(i):
        return sol + (W - sol - sag) * (i / max(1, len(noktalar) - 1))
    def y(v):
        return ust + (Hh - ust - alt) * (1 - v / tavan)
    p = ['<svg class="kd-buyume" viewBox="0 0 %d %d" role="img" aria-label="%s">' % (W, Hh, kacis(
        "Yayındaki araç ve yazı sayısı, haftalık: %s'dan %s'e araç %d'den %d'ye, yazı %d'den %d'ye." % (
            uzun_tarih(noktalar[0][0].isoformat()), uzun_tarih(noktalar[-1][0].isoformat()),
            noktalar[0][1], noktalar[-1][1], noktalar[0][2], noktalar[-1][2])))]
    for v in range(0, tavan + 1, 20):
        p.append('<line class="kd-izgara" x1="%d" x2="%d" y1="%.1f" y2="%.1f"/><text class="kd-eksen kd-eksen-y" x="%d" y="%.1f">%d</text>'
                 % (sol, W - sag, y(v), y(v), sol - 8, y(v) + 4, v))
    ay_once = None
    for i, n in enumerate(noktalar):
        ay = n[0].strftime("%Y-%m")
        if ay != ay_once:
            p.append('<text class="kd-eksen kd-eksen-x" x="%.1f" y="%d">%s</text>' % (x(i), Hh - 10, AYLAR[n[0].month - 1][:3] + " " + str(n[0].year)))
            ay_once = ay
    for ind, sinif, ad in ((1, "kd-arac", "araç"), (2, "kd-yazi", "yazı")):
        d = "M" + " L".join("%.1f %.1f" % (x(i), y(n[ind])) for i, n in enumerate(noktalar))
        alan = d + " L%.1f %.1f L%.1f %.1f Z" % (x(len(noktalar) - 1), y(0), x(0), y(0))
        p.append('<path class="kd-dolgu %s" d="%s"/><path class="kd-cizgi %s" d="%s"/>' % (sinif, alan, sinif, d))
    son_n = noktalar[-1]
    ya, yy = y(son_n[1]), y(son_n[2])
    if abs(ya - yy) < 30:
        orta = (ya + yy) / 2
        ya, yy = (orta - 15, orta + 15) if son_n[1] >= son_n[2] else (orta + 15, orta - 15)
    for deger, yk, sinif, ad in ((son_n[1], ya, "kd-arac", "araç"), (son_n[2], yy, "kd-yazi", "yazı")):
        p.append('<text class="kd-son %s" x="%.1f" y="%.1f">%d %s</text>' % (sinif, W - sag + 10, yk + 5, deger, ad))
    p.append("</svg>")
    return "".join(p)


# ---------------------------------------------------------------- sayfa gövdesi
def secki(yayinlar):
    makale = next(y for y in yayinlar if y["doi"] == "10.5281/zenodo.24446986")
    secimler = [
        ("Hesaplama", "Bordro Motoru", "../bordro/",
         "Brütten nete hesap adımlarını ve seçtiğiniz tarihte geçerli yasal parametreleri inceleyin."),
        ("Ekonomi verileri", "Türkiye Veri Araştırmaları", "https://veri.korayoner.dev/",
         "Enflasyon ve politika faizini aynı grafikte karşılaştırın, aylık verileri indirin."),
        ("Veri arşivi", "GIRD · Küresel gösterge revizyonları", "https://gird.korayoner.dev/",
         "Bir göstergenin ilk açıklanan değeriyle sonraki sürümlerini ülke ve yıla göre karşılaştırın."),
        ("Araştırma", "Faiz oranı riski ve banka kırılganlığı", "../" + makale["sayfa"] + "/",
         "Faiz yükselirken mevduat çıkışı bankanın özkaynağını nasıl etkiler? Yazıyı okuyun veya ön baskıya geçin."),
    ]
    return "".join(
        '<li><a href="%s"><span class="kd-tur">%s</span>'
        '<strong>%s</strong><span class="kd-not">%s</span>'
        '<span class="kd-ok" aria-hidden="true">→</span></a></li>' %
        tuple(kacis(x) for x in (adres, tur, ad, not_))
        for tur, ad, adres, not_ in secimler)


def govde():
    ar, yz, yy = araclar(), yazilar(), yayinlar()
    ad_c = cekirdek()
    n_arac, n_yazi, n_ci = H.arac_sayisi(), H.makale_sayisi(), H.ci_komut_sayisi()
    n_yayin = len(yy)
    n_makale = sum(c.get("schemaTur", "ScholarlyArticle") == "ScholarlyArticle" for c in yy)
    n_yazilim = sum(c.get("schemaTur") == "SoftwareSourceCode" for c in yy)
    son_ar = sorted([a for a in ar if a["tarih"]], key=lambda a: (a["tarih"], a["ad"]), reverse=True)[:6]

    p = []
    p.append('''
    <section class="hero kd-hero" aria-labelledby="hero-title">
      <div class="wrap hero-inner">
        <p class="eyebrow">Koray Öner</p>
        <h1 id="hero-title">Çalışma dizini</h1>
        <p class="kd-yonlendir"><a href="../hakkimda/">Hakkımda</a> · <a href="../iletisim/">İletişim</a></p>
        <section class="kd-secki" aria-labelledby="secki-title">
          <h2 id="secki-title">Seçili çalışmalar</h2>
          <ul>%s</ul>
        </section>
        <dl class="kd-sayilar">
          <div><dt>Hesaplama aracı</dt><dd>%d</dd></div>
          <div><dt>Testli yazı</dt><dd>%d</dd></div>
          <div><dt>DOI'li çalışma</dt><dd>%d</dd></div>
          <div><dt>Otomatik kontrol</dt><dd>%d</dd></div>
        </dl>
        <p class="kd-yonlendir">%d araştırma makalesi ve %d yazılım arşivi.</p>
      </div>
    </section>''' % (secki(yy), n_arac, n_yazi, n_yayin, n_ci, n_makale, n_yazilim))

    p.append('''
    <section class="content kd-bolum" id="buyume" aria-labelledby="buyume-title">
      <div class="wrap">
        <h2 id="buyume-title">Nasıl büyüdü</h2>
        <p class="kd-aciklama">Sitedeki araç ve yazı sayısı, hafta hafta. Tarihler aracın siteye eklendiği commit'ten ve yazının yayın tarihinden okunuyor.</p>
        <figure class="kd-grafik">%s
          <figcaption><span class="kd-lejant kd-arac">Araçlar</span> <span class="kd-lejant kd-yazi">Yazılar</span></figcaption>
        </figure>
      </div>
    </section>''' % buyume_svg(ar, yz))

    p.append('''
    <section class="content kd-bolum" id="alanlar" aria-labelledby="alanlar-title">
      <div class="wrap">
        <h2 id="alanlar-title">Alanlar</h2>
        <div class="kd-alanlar">''')
    for kod, baslik, acik, konular in ALANLAR:
        liste = [a for a in ar if a["alan"] == kod]
        if not liste:
            continue
        ilgili = [y for y in yz if y["kategori"] in konular]
        p.append('''
          <article class="kd-alan" aria-labelledby="alan-%s">
            <h3 id="alan-%s">%s</h3>
            <p class="kd-alan-sayi"><strong>%d</strong> araç%s</p>
            <p class="kd-alan-acik">%s</p>
            <ul class="kd-arac-listesi">%s</ul>%s
          </article>''' % (
            kod, kod, kacis(baslik), len(liste), (" · <strong>%d</strong> yazı" % len(ilgili)) if ilgili else "", kacis(acik),
            "".join('<li><a href="../%s">%s</a></li>' % (a["yol"], kacis(a["ad"])) for a in sorted(liste, key=lambda a: a["ad"])),
            ('\n            <p class="kd-alan-yazi">Son yazı: <a href="../%s">%s</a></p>' % (ilgili[0]["yol"], kacis(ilgili[0]["baslik"]))) if ilgili else ""))
    p.append('''
        </div>
      </div>
    </section>''')

    p.append('''
    <section class="content kd-bolum" id="son" aria-labelledby="son-title">
      <div class="wrap kd-iki">
        <div>
          <h2 id="son-title">Son yazılar</h2>
          <ol class="kd-akis">%s</ol>
          <p><a href="../makaleler/">Bütün yazılar (%d)</a></p>
        </div>
        <div>
          <h2 id="son-arac-title">Son eklenen araçlar</h2>
          <ol class="kd-akis">%s</ol>
          <p><a href="../araclar/">Bütün araçlar (%d)</a></p>
        </div>
      </div>
    </section>''' % (
        "".join('<li><time datetime="%s">%s</time><a href="../%s">%s</a><span>%s</span></li>' % (
            y["tarih"], uzun_tarih(y["tarih"]), y["yol"], kacis(y["baslik"]), kacis(y["konu"])) for y in yz[:8]),
        n_yazi,
        "".join('<li><time datetime="%s">%s</time><a href="../%s">%s</a><span>%s</span></li>' % (
            a["tarih"], uzun_tarih(a["tarih"]), a["yol"], kacis(a["ad"]), kacis(a["aciklama"][:110] + ("…" if len(a["aciklama"]) > 110 else ""))) for a in son_ar),
        n_arac))

    p.append('''
    <section class="content kd-bolum" id="yayinlar" aria-labelledby="yayin-title">
      <div class="wrap">
        <h2 id="yayin-title">DOI ile kayıtlı çalışmalar</h2>
        <p class="kd-aciklama">Zenodo'da kalıcı kaydı olan çalışmalar; hepsi ORCID <a href="https://orcid.org/0009-0005-8730-3577" rel="noopener me">0009-0005-8730-3577</a> kimliğine bağlı. Ayrıntı ve özetler <a href="../yayinlar/">Araştırma</a> sayfasında.</p>
        <ol class="kd-yayinlar">%s</ol>
      </div>
    </section>''' % "".join(
        '<li><time datetime="%s">%s</time><a href="https://doi.org/%s" rel="noopener"%s>%s</a>%s</li>' % (
            c["tarih"], uzun_tarih(c["tarih"]), c["doi"],
            (' lang="%s"' % c["dil"]) if c.get("dil", "tr") != "tr" else "", kacis(c["baslik"]),
            (' <span>Sitede anlatan yazı: <a href="../%s/">oku</a></span>' % c["sayfa"]) if c.get("sayfa") else "") for c in yy))

    p.append('''
    <section class="content kd-bolum" id="acik-kaynak" aria-labelledby="ak-title">
      <div class="wrap">
        <h2 id="ak-title">Açık kaynak</h2>
        <p class="kd-aciklama">Hesap çekirdeği bu sitenin araçlarını çalıştırır. Diğerleri İngilizce, uluslararası projelerdir: her biri kendi adresinde tarayıcıda çalışır, kaynağı GitHub'dadır.</p>
        <ul class="kd-projeler">
          <li><span class="kd-proje-logo" aria-hidden="true">%s</span><a href="https://github.com/onerkoray/hesap-cekirdegi" rel="noopener"><strong>%s</strong></a><span>Bordro ve finans hesaplama kütüphanesi. <a href="https://www.npmjs.com/package/%s" rel="noopener">npm</a></span></li>
%s
        </ul>
        <p class="kd-veri-hatti"><strong id="veri-title">Resmî veri hatları:</strong> <a href="../grafikler/">Ekonomi grafikleri ve kaynakları</a> · <a href="https://veri.korayoner.dev/">Veri kataloğu ve açık API</a></p>
      </div>
    </section>''' % (LOGO_CEKIRDEK, ad_c, ad_c, "\n".join(
        '          <li lang="en"><span class="kd-proje-logo" aria-hidden="true">%s</span><a href="%s" rel="noopener"><strong>%s</strong></a><span lang="tr">%s <a href="https://github.com/%s" rel="noopener">Kaynak</a></span></li>' % (
            logo(pr["isaret"]), pr["adres"], kacis(pr["ad"]), kacis(pr["aciklama"]), pr["depo"]) for pr in PROJELER)))

    p.append(harita())

    p.append('''
    <section class="content kd-bolum" id="kanallar" aria-labelledby="kanal-title">
      <div class="wrap">
        <h2 id="kanal-title">Yazar</h2>
        <p><a href="../hakkimda/#profiller">Koray Öner’in profilleri</a> · <a href="../iletisim/">İletişim</a></p>
      </div>
    </section>''')
    return "\n".join(p), ar, yz, yy, n_arac, n_yazi, n_yayin


def kisa_ad(x):
    """Sayfanın izdeki adı: BreadcrumbList'in son öğesi (scripts/build-pages.mjs
    görünür izle aynı tutar)."""
    for m in re.finditer(r'<script type="application/ld\+json">([\s\S]*?)</script>', oku(x["dosya"])):
        try:
            d = json.loads(m.group(1))
        except ValueError:
            continue
        for n in d if isinstance(d, list) else d.get("@graph", [d]):
            if isinstance(n, dict) and n.get("@type") == "BreadcrumbList":
                return n["itemListElement"][-1]["name"]
    return x["title"]


TR_SIRA = str.maketrans({"ç": "c~", "ğ": "g~", "ı": "h~", "i": "i", "ö": "o~", "ş": "s~", "ü": "u~",
                         "Ç": "c~", "Ğ": "g~", "I": "h~", "İ": "i", "Ö": "o~", "Ş": "s~", "Ü": "u~"})


def tr_anahtar(x):
    return kisa_ad(x).translate(TR_SIRA).lower()


def harita():
    """HTML site haritası: dizine açık her sayfa, manifestten. JS gerekmez;
    sitemap.xml'in okura açık karşılığı. Eksik sayfa olursa üretim durur."""
    acik = [x for x in M["sayfalar"] if not x.get("noindex") and x["url"] not in (SITE + "/", ADRES)]
    yazildi = set()

    def li(x, ic=""):
        yazildi.add(x["url"])
        return '<li><a href="../%s">%s</a>%s</li>' % (x["url"].replace(SITE + "/", ""), kacis(kisa_ad(x)), ic)

    def cocuklar(x):
        c = sorted((y for y in acik if y.get("parent") == x["url"]), key=lambda y: y["url"])
        return ("<ul>%s</ul>" % "".join(li(y) for y in c)) if c else ""

    gruplar = []
    for kod, baslik, _, _ in ALANLAR:
        ar = sorted((x for x in acik if x["type"] == "arac" and not x.get("parent") and x["category"] == kod), key=tr_anahtar)
        if ar:
            gruplar.append(("Araçlar · " + M["kategoriler"][kod], "".join(li(x, cocuklar(x)) for x in ar)))
    for kod, ad in M["kategoriler"].items():
        yz = sorted((x for x in acik if x["type"] == "makale" and x["category"] == kod), key=lambda x: x["published"], reverse=True)
        if yz:
            gruplar.append(("Yazılar · " + ad, "".join(li(x) for x in yz)))
    gr = [x for x in acik if x["type"] == "grafik"]
    gruplar.append(("Grafikler ve yöntem", "".join(li(x) for x in sorted(gr, key=lambda x: x["url"]))
                    + "".join(li(x, cocuklar(x)) for x in acik if x["type"] == "metodoloji" and not x.get("parent"))))
    gruplar.append(("Site", "".join(li(x) for x in acik if x["type"] == "sayfa")))
    eksik = [x["url"] for x in acik if x["url"] not in yazildi]
    if eksik:
        raise SystemExit("Site haritasında yeri olmayan sayfa: " + ", ".join(eksik))
    return '''
    <section class="content kd-bolum" id="harita" aria-labelledby="harita-title">
      <div class="wrap">
        <h2 id="harita-title">Bütün sayfalar</h2>
        <p class="kd-aciklama">Sitedeki dizine açık %d sayfanın tamamı (bu sayfa ve ana sayfa dışında), içerik manifestinden üretilir. Arama ya da JavaScript gerekmez.</p>
        <div class="kd-harita">%s
        </div>
      </div>
    </section>''' % (len(acik), "".join('''
          <div>
            <h3>%s</h3>
            <ul>%s</ul>
          </div>''' % (kacis(b), i) for b, i in gruplar))


def json_ld(ar, yz, yy):
    ogeler = []
    for a in sorted(ar, key=lambda a: a["ad"]):
        ogeler.append({"@type": "WebApplication", "name": a["ad"], "url": "https://korayoner.dev/" + a["yol"],
                       "applicationCategory": "FinanceApplication", "author": {"@id": KISI}})
    for y in yz:
        ogeler.append({"@type": "Article", "headline": y["baslik"], "url": "https://korayoner.dev/" + y["yol"],
                       "datePublished": y["tarih"], "author": {"@id": KISI}})
    for pr in PROJELER:
        ogeler.append({"@type": "SoftwareSourceCode", "name": pr["ad"], "url": pr["adres"],
                       "codeRepository": "https://github.com/" + pr["depo"], "inLanguage": "en", "author": {"@id": KISI}})
    for c in yy:
        ogeler.append({"@type": c.get("schemaTur", "ScholarlyArticle"), "headline": c["baslik"], "url": "https://doi.org/" + c["doi"],
                       "datePublished": c["tarih"], "author": {"@id": KISI}})
    veri = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": ADRES + "#sayfa", "url": ADRES, "name": "Çalışma dizini: araçlar, yazılar ve yayınlar",
         "inLanguage": "tr", "about": {"@id": KISI}, "author": {"@id": KISI},
         "primaryImageOfPage": "https://korayoner.dev/images/calisma-dizini-koray-oner.png",
         "isPartOf": {"@id": "https://korayoner.dev/#website"},
         "breadcrumb": {"@id": ADRES + "#breadcrumb"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(ogeler),
                        "itemListElement": [{"@type": "ListItem", "position": i + 1, "item": o} for i, o in enumerate(ogeler)]}},
        {"@type": "BreadcrumbList", "@id": ADRES + "#breadcrumb", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Ana Sayfa", "item": "https://korayoner.dev/"},
            {"@type": "ListItem", "position": 2, "name": "Çalışma dizini", "item": ADRES}]}]}
    return '<script type="application/ld+json">' + json.dumps(veri, ensure_ascii=False) + "</script>"


def blok(s, ad, icerik):
    bas, bit = "<!-- %s:BASLANGIC -->" % ad, "<!-- %s:BITIS -->" % ad
    i, j = s.find(bas), s.find(bit)
    if i < 0 or j < 0:
        raise SystemExit("Blok işareti yok: " + ad)
    return s[:i + len(bas)] + icerik + s[j:]


def uret(s):
    g, ar, yz, yy, n_arac, n_yazi, n_yayin = govde()
    acik = ("Koray Öner'in çalışmaları tek yerde: %d hesaplama aracı, %d testli yazı, %d DOI'li yayın ve açık kaynak hesap çekirdeği; alanlara ve tarihe göre."
            % (n_arac, n_yazi, n_yayin))
    s = blok(s, "DIZIN-GOVDE", g + "\n    ")
    s = blok(s, "DIZIN-LD", json_ld(ar, yz, yy))
    for kalip in (r'(<meta name="description" content=")[^"]*(")', r'(<meta property="og:description" content=")[^"]*(")',
                  r'(<meta name="twitter:description" content=")[^"]*(")'):
        s = re.sub(kalip, lambda m: m.group(1) + kacis(acik) + m.group(2), s)
    return s, acik


def main():
    eski = io.open(SAYFA, encoding="utf-8").read()
    yeni, acik = uret(eski)
    if len(acik) > 165:
        print("Açıklama 165 karakteri aşıyor (%d)." % len(acik))
        return 1
    if "--check" in sys.argv:
        if yeni != eski:
            print("Çalışma dizini bayat — 'python tools/calisma-dizini.py' çalıştırın.")
            return 1
        print("Çalışma dizini güncel.")
        return 0
    if yeni != eski:
        io.open(SAYFA, "w", encoding="utf-8", newline="\n").write(yeni)
        print("Çalışma dizini yazıldı.")
    else:
        print("Çalışma dizini zaten güncel.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
