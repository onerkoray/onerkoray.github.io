#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Her sayfanın üst menüsünü tek, aynı menüye çeker.

NEDEN
-----
7 Ekim 2026'da site sahibi, makalelere girince Grafikler'in menüden
kaybolduğunu gördü. Ölçüldü: 170 sayfada ~90 farklı menü vardı. Ana
sayfada altı bölüm, makaleler sayfasında başka altı öğe; araçlarda sayfa
içi atlamalar (Hesapla, Nasıl hesaplanır, S.S.S.), yazılarda ilgili bir
araç. Okur sayfa değiştirdikçe menü değişiyor, aynı bölüme her yerden
ulaşamıyordu.

KURAL
-----
  * Genel menü her sayfada aynı yedi öğe, aynı sırada:
        Araçlar · Makaleler · Grafikler · Bordro Motoru · Araştırma · Hakkımda · Ara
    Ana sayfaya logo götürür; alt sayfalardaki konum izi "Ana Sayfa" ile
    başlar.
  * Sayfanın ait olduğu bölüm işaretlenir: sayfanın kendisiyse
    aria-current="page", bölümün içindeyse aria-current="true".
  * Sayfa içi atlamalar (#...) kaybolmaz: başlığın hemen altındaki
    "Bu sayfada" satırına taşınır (<nav class="yerel-menu">). Sayfa dışına
    giden eski menü öğeleri (ilgili araç, "Aracı aç") düşer; yazının
    gövdesi ve konum izi o bağlantıları zaten taşıyor.
  * 404.html her derinlikte sunulduğu için kök yolları kullanır.

Başlığın geri kalanı da buradan yazılır (19 Aralık 2026): arama kutusu,
renk paleti, dil bağlantısı, tema ve GitHub düğmeleri ile geniş ekrandaki
sol menünün "Konular" ve "Sık kullanılan" grupları. Eskiden script.js ve
arama.js bunları sayfa açıldıktan sonra ekliyordu; başlık her açılışta
yerinden oynuyor, içerik sola kayıyordu (masaüstünde CLS'nin bir kısmı).
Artık HTML'de duruyorlar; betikler yalnızca davranışı bağlıyor.

Menü ve "Bu sayfada" satırı site kabuğudur: kart tarihini ve sitemap
lastmod'unu ilerletmez (arac-guncelleme.py ikisini de kabuktan sayar).

Kullanım:
    python tools/menu.py            # yaz
    python tools/menu.py --check    # bütün sayfalar kanonik mi (CI)
"""

import io
import os
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLA = {".git", "node_modules", "_cekirdek", "_karsilastirma", "docs",
        "decorpalette", "dither-studio", "_kontak", "tools"}

# (etiket, kökten yol, bölüm anahtarı)
MENU = [
    # Araçlar kataloğu (/araclar/); ana sayfadaki #projects çapası da çalışır.
    ("Araçlar", "araclar/", "araclar"),
    ("Makaleler", "makaleler/", "makaleler"),
    ("Grafikler", "grafikler/", "grafikler"),
    ("Bordro Motoru", "bordro/", "bordro"),
    ("Araştırma", "yayinlar/", "yayinlar"),
    ("Hakkımda", "hakkimda/", "hakkimda"),
    # Ara: JS ile arama paletini açar (Ctrl/Cmd+K, "/"); JS yoksa /ara/.
    ("Ara", "ara/", "ara"),
]

# Bölüm eşlemesi: kök klasör -> menü anahtarı. Listede olmayan her klasör
# bir araçtır (alt sayfaları ve metodolojileri dahil).
BOLUM = {
    "makaleler": "makaleler",
    "grafikler": "grafikler", "diyagramlar": "grafikler",
    "bordro": "bordro",
    "yayinlar": "yayinlar",
    "hakkimda": "hakkimda", "koray-oner": "hakkimda", "iletisim": "hakkimda",
    "en": "hakkimda",          # /en/ hakkımda'nın İngilizce karşılığı
    "yayin-ilkeleri": "hakkimda", "gizlilik": "hakkimda", "kullanim-kosullari": "hakkimda",
    "ara": "ara",
}

# Sol menünün kısayol grupları (geniş ekran; style.css dar ekranda gizler).
YAN_GRUPLAR = [
    ("Konular", [("Maaş ve çalışma hayatı", "/rehber/#bordro"), ("SGK ve emeklilik", "/rehber/#sgk"),
                 ("Vergi ve mali takvim", "/rehber/#vergi"), ("Hane ve işletme finansı", "/rehber/#finans")]),
    ("Sık kullanılan", [("Brüt–net maaş", "/maas-hesaplama/"), ("Ne zaman emekli olurum?", "/ne-zaman-emekli-olurum/"),
                        ("İşten ayrılma paketi", "/isten-ayrilma-hesaplama/"), ("Kira artışı", "/ev-almak-mi-kiralamak-mi/#mod-kira"),
                        ("Mali takvim", "/mali-takvim/")]),
]
YAN_IMZA = ('<a href="https://veri.korayoner.dev/">Türkiye Verisi</a> · <a href="https://asof.korayoner.dev/">asof</a>'
            ' · <a href="https://translationum.korayoner.dev/">Translationum</a>')
# Renk paletleri: script.js'teki ACCENTS ile aynı sıra ve renk.
PALET = [("indigo", "#2b47b5", "İndigo", "Indigo"), ("grafit", "#3d4b5c", "Grafit", "Graphite"),
         ("yesil", "#0e7c66", "Yeşil", "Green"), ("bordo", "#8e2b3d", "Bordo", "Burgundy")]
GITHUB_IKON = ('<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 0a8 8 0 0 0-2.53 '
               '15.59c.4.07.55-.17.55-.38v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 '
               '1.23.83.72 1.22 1.87.87 2.33.67.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.88.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 '
               '0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 '
               '3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z"/></svg>')
ARA_IKON = ('<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" '
            'stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>')

NAV = re.compile(r'(?P<girinti>[ \t]*)<nav class="site-nav" aria-label="(?:Birincil|Primary)">.*?</nav>', re.S)
YEREL = re.compile(r'\n[ \t]*<nav class="yerel-menu" aria-label="(?:Bu sayfada|On this page)">.*?</nav>\n', re.S)
KONTROL = re.compile(r'(?P<nav></nav>)(?P<ic>.*?)(?P<son>\n?[ \t]*</div>\s*</header>)', re.S)
LINK = re.compile(r'<a\b([^>]*)>(.*?)</a>', re.S)


def sayfalar():
    for kok, dizinler, dosyalar in os.walk(KOK):
        dizinler[:] = sorted(d for d in dizinler if d not in ATLA and not d.startswith("."))
        for f in sorted(dosyalar):
            if f.endswith(".html"):
                yield os.path.join(kok, f)


def goreli(yol):
    return os.path.relpath(yol, KOK).replace(os.sep, "/")


def bolum(gyol):
    # Ana sayfa hiçbir bölüm değil: Araçlar artık kendi kataloğuna gidiyor.
    if gyol in ("index.html", "404.html"):
        return None
    ilk = gyol.split("/")[0]
    if gyol.count("/") == 0:
        return None            # kökteki diğer tekil sayfalar (doğrulama dosyaları vb.)
    return BOLUM.get(ilk, "araclar")


def onek(gyol):
    if gyol == "404.html":
        return "/"
    return "../" * gyol.count("/")


def menu_html(gyol, girinti):
    on, aktif = onek(gyol), bolum(gyol)
    ingilizce = gyol == "en/index.html"
    ad = "Primary" if ingilizce else "Birincil"
    satirlar = [girinti + '<nav class="site-nav" aria-label="%s">' % ad, girinti + "  <ul>"]
    en = ("Calculators", "Articles", "Charts", "Payroll engine", "Research", "Türkçe", "Search")
    for i, (etiket, yol, anahtar) in enumerate(MENU):
        if ingilizce:
            etiket = en[i]
        if yol.startswith("#"):
            href = yol if gyol == "index.html" else on + yol      # ../#projects, 404'te /#projects
        else:
            href = on + yol
        isaret = ""
        if ingilizce and anahtar == "hakkimda":
            isaret = ' lang="tr" hreflang="tr" aria-label="Türkçe sürüm"'
        elif anahtar == aktif:
            kendisi = gyol == yol + "index.html"
            isaret = ' aria-current="%s"' % ("page" if kendisi else "true")
        satirlar.append(girinti + '    <li><a href="%s"%s>%s</a></li>' % (href, isaret, etiket))
    satirlar.append(girinti + "  </ul>")
    if not ingilizce:
        burasi = "/" + re.sub(r"index\.html$", "", gyol)
        for baslik, ogeler in YAN_GRUPLAR:
            lis = "".join('<li><a href="%s"%s>%s</a></li>' % (h, ' aria-current="page"' if h == burasi else "", e)
                          for e, h in ogeler)
            satirlar.append(girinti + '  <div class="yan-ek"><h2>%s</h2><ul>%s</ul></div>' % (baslik, lis))
        satirlar.append(girinti + '  <p class="yan-imza">%s</p>' % YAN_IMZA)
    satirlar.append(girinti + "</nav>")
    return "\n".join(satirlar)


def kontroller_html(gyol, girinti):
    """Başlığın sağ tarafı: arama kutusu, palet, dil, tema, GitHub.
    Sıra, betiklerin eskiden eklediği sırayla aynı."""
    ingilizce = gyol == "en/index.html"
    g = "\n" + girinti
    parca = []
    if gyol != "ara/index.html":
        etiket = "Search tools and articles" if ingilizce else "Araç, makale ya da konu ara"
        aria = "Search the site" if ingilizce else "Sitede ara"
        parca.append('<a class="theme-toggle ara-dugme" href="/ara/" aria-label="%s" aria-haspopup="dialog" '
                     'aria-keyshortcuts="Control+K Meta+K /">%s<span class="theme-toggle-label">%s</span>'
                     '<kbd aria-hidden="true">Ctrl K</kbd></a>' % (aria, ARA_IKON, etiket))
    palet = "Choose a color palette" if ingilizce else "Renk paleti seç"
    renk = "Color" if ingilizce else "Renk"
    dugmeler = "".join('<button type="button" data-accent="%s" style="--sw:%s" aria-label="%s" title="%s"></button>'
                       % (k, c, en if ingilizce else tr, en if ingilizce else tr) for k, c, tr, en in PALET)
    parca.append('<div class="palette"><button class="theme-toggle palette-toggle" type="button" aria-expanded="false" '
                 'aria-label="%s" title="%s"><span class="palette-dot" aria-hidden="true"></span>'
                 '<span class="theme-toggle-label">%s</span></button><div class="palette-pop" hidden>%s</div></div>'
                 % (palet, palet, renk, dugmeler))
    parca.append('<a class="theme-toggle" href="/hakkimda/" hreflang="tr">TR</a>' if ingilizce
                 else '<a class="theme-toggle" href="/en/" hreflang="en" aria-label="EN · English">EN</a>')
    tema = ("Change theme", "System") if ingilizce else ("Temayı değiştir", "Sistem")
    parca.append('<button class="theme-toggle" type="button" id="themeToggle" aria-label="%s">'
                 '<span class="theme-toggle-icon" aria-hidden="true"></span>'
                 '<span class="theme-toggle-label">%s</span></button>' % tema)
    parca.append('<a class="theme-toggle ust-bag--git" href="https://github.com/onerkoray" aria-label="GitHub" title="GitHub">'
                 + GITHUB_IKON + "</a>")
    return g + g.join(parca)


def yerel_html(ogeler, gyol):
    if not ogeler:
        return ""
    lis = "".join('<li><a href="%s">%s</a></li>' % (h, e) for h, e in ogeler)
    etiket = "On this page" if gyol == "en/index.html" else "Bu sayfada"
    return ('\n  <nav class="yerel-menu" aria-label="%s">\n'
            '    <div class="wrap"><span class="yerel-menu__baslik">%s</span>'
            "<ul>%s</ul></div>\n"
            "  </nav>\n") % (etiket, etiket, lis)


def yerel_ogeler(html):
    """Sayfa içi atlamalar: önce mevcut "Bu sayfada" satırından, yoksa eski
    menünün # ile başlayan öğelerinden (genel menüdekiler hariç)."""
    m = YEREL.search(html)
    kaynak = m.group(0) if m else (NAV.search(html).group(0) if NAV.search(html) else "")
    ogeler = []
    for oz, ic in LINK.findall(kaynak):
        h = re.search(r'href="([^"]*)"', oz)
        if not h or not h.group(1).startswith("#") or h.group(1) == "#projects":
            continue
        etiket = re.sub(r"<[^>]+>", "", ic).strip()
        if (h.group(1), etiket) not in ogeler:
            ogeler.append((h.group(1), etiket))
    return ogeler


def donustur(html, gyol):
    m = NAV.search(html)
    if not m:
        return html
    yerel = yerel_ogeler(html)
    html = YEREL.sub("\n", html)
    html = NAV.sub(lambda x: menu_html(gyol, x.group("girinti")), html, count=1)
    n = NAV.search(html)
    k = KONTROL.search(html, n.end() - len("</nav>"))
    if not k or "themeToggle" not in k.group("ic"):
        raise SystemExit("Başlık kontrolleri bulunamadı: " + gyol)
    html = html[:k.start()] + "</nav>" + kontroller_html(gyol, n.group("girinti")) + k.group("son") + html[k.end():]
    footer = re.search(r'<ul class="footer-links"[^>]*>.*?</ul>', html, re.S)
    if footer and 'href="https://veri.korayoner.dev/"' not in footer.group(0):
        ad = "Türkiye Data Research" if gyol == "en/index.html" else "Türkiye Veri Araştırmaları"
        link = '<li><a href="https://veri.korayoner.dev/">%s</a></li>' % ad
        kapanis = footer.end() - len("</ul>")
        satir = html.rfind("\n", footer.start(), kapanis)
        if satir >= 0 and not html[satir + 1:kapanis].strip():
            html = html[:satir + 1] + "        " + link + "\n" + html[satir + 1:]
        else:
            html = html[:kapanis] + link + html[kapanis:]
    if yerel:
        i = html.find("</header>")
        if i < 0:
            raise SystemExit("Başlık sonu bulunamadı: " + gyol)
        j = i + len("</header>")
        if html.startswith("\n", j):          # çoğu sayfa: </header> satır sonuyla biter
            html = html[:j + 1] + yerel_html(yerel, gyol).lstrip("\n") + html[j + 1:]
        else:                                  # sıkışık yazılmış sayfa: </header><main>
            html = html[:j] + yerel_html(yerel, gyol).rstrip("\n") + "\n  " + html[j:]
    return html


def main():
    kontrol = "--check" in sys.argv
    bayat, yazilan = [], 0
    for yol in sayfalar():
        gyol = goreli(yol)
        eski = io.open(yol, encoding="utf-8", newline="").read()
        yeni = donustur(eski, gyol)
        if yeni != eski:
            if kontrol:
                bayat.append(gyol)
            else:
                io.open(yol, "w", encoding="utf-8", newline="").write(yeni)
                yazilan += 1
    if kontrol:
        if bayat:
            print("Menü kanonik değil (%d sayfa): %s" % (len(bayat), ", ".join(bayat[:8])))
            print("Çalıştır: python tools/menu.py")
            sys.exit(1)
        print("Bütün sayfalarda menü aynı.")
    else:
        print("%d sayfanın menüsü yazıldı." % yazilan)


if __name__ == "__main__":
    main()
