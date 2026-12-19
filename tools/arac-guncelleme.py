# -*- coding: utf-8 -*-
"""Ana sayfadaki arac kartlarina "son guncelleme" tarihi yazar.

NEDEN VAR: Kartlarda aracin ne zaman elden gectigi gorunmuyordu. Bir hesaplama
aracinda bu bilgi sustan daha degerli: ziyaretci "2026 parametreleri islendi
mi" sorusunun cevabini kartta gorebilmeli.

NEDEN HAM GIT TARIHI DEGIL: deponun son commit'ini kullanmak yanlis cevap
veriyor. 2026-09-11'de yapilan tipografi ve renk taramalari 97-124 dosyaya
birden dokundu; ham kural bu yuzden 18 aracin 18'ine ayni tarihi yaziyordu.
Ayni tarihi tasiyan 34 kart hem bilgi tasimaz hem de "otomatik uretilmis"
gorunur.

KURAL: bir aracin tarihi, o aracin klasorune dokunan VE site geneli tarama
OLMAYAN en son commit'tir. Tarama esigi asagida; 40 dosya alt ve ust kumeyi
temiz ayiriyor (gercek arac isi 1-26 dosya, taramalar 97-124). Esik bir
tahmin degil, olculmus bir bosluga oturuyor.

Tarih kaynagi git; dosya sisteminin mtime'i degil. Bir dosyaya dokunmak onu
"guncel" yapmamali.

IKI ADIMLI AKIS: tarihler commit edilmis gecmisten okunuyor, dolayisiyla bir
araci degistiren commit kendi kartini bayatlatir - commit atilmadan o
commit'in tarihi bilinemez. Bir aracta ozlu degisiklik yaptiktan sonra
commit'le, sonra bu scripti calistirip index.html'i ayri bir commit'le
ekle. Ikinci commit yalnizca index.html'e dokundugu icin hicbir aracin
tarihini degistirmez; akis tek adimda kapanir.

Kullanim:
    python tools/arac-guncelleme.py           # kartlari tazele
    python tools/arac-guncelleme.py --check   # kartlar guncel mi (CI)
    python tools/arac-guncelleme.py --liste   # hangi arac hangi tarih, neden
"""
import argparse
import io
import os
import re
import subprocess
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAYFA = os.path.join(KOK, "index.html")

AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
         "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]

KART = re.compile(
    r'(<li class="project-card(?![^"]*--(?:soon|grafik))[^"]*"[^>]*>.*?</li>)', re.S)
BAGLANTI = re.compile(r'<h3><a href="([^"#?]+)"')
MEVCUT = re.compile(r'\s*<p class="card-updated">.*?</p>', re.S)
# Kartin son paragrafi ile </div> arasindaki yer. SATIR SONU DESENLE
# YAKALANIYOR: duz "</p>\n            </div>" karsilastirmasi, deponun CRLF
# ile checkout edildigi bir Windows kopyasinda hicbir seye uymuyordu. Sonuc
# sessiz veri kaybiydi: eski tarih siliniyor, yenisi yazilamiyordu ve hata
# ancak CI'da (LF) goruluyordu. Satir sonu ve girinti artik dosyadan okunuyor.
GOVDE_SON = re.compile(r"</p>(\r?\n)([ \t]*)</div>")


def git(*a):
    r = subprocess.run(["git"] + list(a), cwd=KOK, capture_output=True,
                       text=True, encoding="utf-8", errors="replace")
    return r.stdout


DAMGA = re.compile(r"[?]v=[0-9a-f]+")

# Gecerlilik bildirimi (tools/gecerlilik.js) okuyucuya GORUNMEZ: sayfanin
# ne zaman gozden gecirilmesi gerektigini soyler, iceriginde ne yazdigini
# degil. Eklenmesini "sayfa guncellendi" diye sunmak lastmod'u sisirir --
# ve sisirilmis lastmod tazelik sinyalini guclendirmez, susturur.
GECERLILIK = re.compile(r'<meta\s+name="gecerlilik"')

# Arama motoru sahiplik dogrulama etiketi de okuyucuya GORUNMEZ. Ayni
# gerekce: eklenmesini "sayfa guncellendi" diye sunmak lastmod'u sisirir.
DOGRULAMA = re.compile(r'<meta\s+name="google-site-verification"')

# Robots etiketi de okuyucuya gorunmez. 28 Eylul 2026'da maas tutar
# sayfalari noindex yapildi; sekiz alt sayfanin robots satiri degisti ve
# ana maas aracinin karti, hesabi degismedigi halde bugune kaydi.
ROBOTS = re.compile(r'<meta\s+name="robots"')

# Meta aciklama da okuyucuya gorunmez: arama sonucundaki ozettir, sayfanin
# icerigi degil. 19 Aralik 2026'da 160 karakteri asan 28 aciklama kisaltildi;
# ozlu sayilsaydi iki aracin ve bordro sayfasinin tarihi bugune kayardi.
ACIKLAMA = re.compile(r'<meta\s+(?:name="(?:description|twitter:description)"|property="og:description")')

# Tarih alanlarinin KENDISI icerik degildir. 7 Ekim 2026'dan beri gorunen
# "Guncellendi"/"Guncelleme:" satirlari, JSON-LD dateModified ve sitemap/
# Atom tarihleri icerik manifestinden (content.json) YAZILIYOR. Yazilan
# tarih ozlu sayilirsa her senkron tarihi bugune iter ve dongu kurulur.
TARIH_SATIRI = re.compile(r'"dateModified"\s*:|class="card-updated"|<lastmod>|<updated>|<published>'
                          # Yasal metinlerin "Son guncelleme" satiri (scripts/sync-dates.mjs yazar).
                          # Eski elle yazilmis bicim (<time>'siz) de tarih satiridir: biri
                          # digerine cevrilince sayfa "degisti" sayilmasin.
                          r'|Son güncelleme: (?:<time datetime=|\d)')
# Akis baglantilari ve isaretleri (scripts/apply-shell.mjs) site kabugudur.
KABUK_SATIRI = re.compile(r'<link rel="alternate" type="application/atom\+xml"|<!-- (?:AKIS|ARAMA):(?:BASLANGIC|BITIS) -->'
                          r'|<script type="module" src="/arama\.js'
                          # Yazi kunyesindeki tarih ve ayirici satirlari (scripts/sync-dates.mjs
                          # yayin tarihini gorunur tutarken yazar): tek basina bir <time> ya da
                          # "·" ayiricisi. Ozlu sayilirsa senkron tarihi bugune iter.
                          r'|^\s*<time datetime="[\d-]+">[^<]*</time>\s*$'
                          r'|^\s*<span class="ed-sep" aria-hidden="true">·</span>\s*$')


# SITE KABUGU sayfanin icerigi degil. 26 Eylul 2026'da ust baslik 173
# sayfada tek standarda cekildi: menuye Araclar/Makaleler eklendi, marka
# adina sinif verildi, tema betigi eklendi. Tekrar esigi bunun cogunu
# yakaladi ama menusu tek satirda yazilmis ya da kendine ozgu ogeler tasiyan
# 18 aracin diff'i baska hicbir sayfaya benzemiyordu; kartlari "bugun
# guncellendi" oldu. Oysa okura sunulan icerik degismemisti. Ucuncu elek
# dosyanin once/sonra halini baslik, altbilgi ve site betikleri cikarilmis
# olarak karsilastirir; geriye fark kalmiyorsa degisiklik ozlu degildir.
KABUK_BAS = re.compile(r'<header class="site-header"[^>]*>.*?</header>', re.S)
KABUK_DIP = re.compile(r'<footer class="site-footer"[^>]*>.*?</footer>', re.S)
# "Bu sayfada" satiri (tools/menu.py) menuden tasinan sayfa ici atlamalardir:
# basligin parcasi gibi kabuktur, icerik degisikligi sayilmaz.
KABUK_YEREL = re.compile(r'<nav class="yerel-menu"[^>]*>.*?</nav>', re.S)
KABUK_BETIK = re.compile(
    r'<script src="[^"]*(?:tema-erken|script)[.]js(?:[?]v=[0-9a-f]+)?"(?: defer)?></script>')


# Konum izi (gorunur nav.breadcrumb ve JSON-LD BreadcrumbList) ve manifestten
# yazilan bloklar (akis baglantilari, arama modulu, ilgili icerik) da site
# kabugudur: 7 Ekim 2026'da iz hiyerarsisi butun sitede tek kurala cekildi
# (Arac > Metodoloji, Makaleler > Kategori > Yazi); okura sunulan icerik
# degismedi.
KABUK_IZ = re.compile(r'<nav class="breadcrumb[^"]*"[^>]*>.*?</nav>', re.S)
KABUK_BLOK = re.compile(r'<!-- (AKIS|ARAMA|ILGILI|DIL-DAGILIMI|ISARET|MODLAR):BASLANGIC -->.*?<!-- \1:BITIS -->', re.S)
LD = re.compile(r'(<script type="application/ld\+json"[^>]*>)(.*?)(</script>)', re.S)


def _izsiz_ld(m):
    """JSON-LD'den BreadcrumbList dugumlerini ve onlara verilen referanslari
    atar, kalanini kanonik (sirali, sikistirilmis) yazar."""
    import json
    try:
        veri = json.loads(m.group(2))
    except ValueError:
        return m.group(0)

    # Manifestten yazilan LD alanlari da kabuktur (scripts/sync-dates.mjs):
    # dateModified, DOI'li yazinin ScholarlyArticle turu ve doi.org sameAs'i.
    def temizle(o):
        if isinstance(o, dict):
            if o.get("@type") == "BreadcrumbList":
                return None
            out = {}
            for k, v in o.items():
                if k in ("breadcrumb", "dateModified"):
                    continue
                if k == "@type" and v == "ScholarlyArticle":
                    v = "Article"
                if k == "sameAs":
                    v = [x for x in (v if isinstance(v, list) else [v]) if "doi.org/" not in str(x)]
                    if not v:
                        continue
                    v = v[0] if len(v) == 1 else v
                out[k] = temizle(v)
            return out
        if isinstance(o, list):
            return [x for x in (temizle(v) for v in o) if x is not None]
        return o
    veri = temizle(veri)
    if veri is None or veri == {} or (isinstance(veri, dict) and set(veri) <= {"@context"}):
        return ""
    return "<ld>" + json.dumps(veri, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "</ld>"


def _kabuksuz(metin):
    metin = KABUK_BAS.sub("", metin)
    metin = KABUK_DIP.sub("", metin)
    metin = KABUK_YEREL.sub("", metin)
    metin = KABUK_BETIK.sub("", metin)
    metin = KABUK_IZ.sub("", metin)
    metin = KABUK_BLOK.sub("", metin)
    metin = DAMGA.sub("", metin)
    metin = LD.sub(_izsiz_ld, metin)
    # Etiketler arasi bosluk icerik degildir: kabuk blogu "</section></main>"
    # arasina eklenip cikarilinca geriye kalan tek bosluk sayfayi "degisti"
    # gostermesin (7 Ekim 2026, uc yazi).
    return re.sub(r">\s+<", "><", re.sub(r"\s+", " ", metin))


def yalniz_kabuk(h, yol):
    """Commit bu HTML dosyasinda yalnizca site kabugunu mu degistirdi?"""
    if not yol.endswith(".html"):
        return False
    once = git("show", h + "^:" + yol)
    sonra = git("show", h + ":" + yol)
    if not once or not sonra:          # yeni ya da silinmis dosya
        return False
    return _kabuksuz(once) == _kabuksuz(sonra)


# Ayni degisiklik kac dosyada tekrarlarsa "site geneli tarama" sayilir.
# Uc sayfayi ayni sekilde duzenlemek esgudumlu gercek bir istir; kirk sayfaya
# ayni satiri basmak taramadir. Eldeki dagilim bu araligi bos birakiyor.
TARAMA_TEKRARI = 10

_IMZA = {}

# Site ici gezinme bir icerik guncellemesi degildir. 27 Eylul 2026'da bes
# araca birer "ilgili" baglanti eklendi; KDV aracinin karti 12 Eylul'den 27
# Eylul'e kaydi, hesabi ise degismemisti. Google bunu acikca sayiyor:
# icerik esasli degismeden tarihi ilerletmek. Iki elek:
#   - yalnizca site ici baglanti tasiyan liste maddesi satiri tamamen elenir,
#   - kalan satirlarda site ici <a> ogeleri ve " · " ayraclari silinip
#     karsilastirilir (satir ici baglanti eklemek de gezinmedir).
# Dis baglanti (kaynak) eklemek elenmez: kaynak listesi icerigin parcasi.
IC_HREF = r'href="(?:\.\./|/|https://korayoner\.dev/)[^"]*"'
BAGLANTI_MADDESI = re.compile(r'^\s*<li><a ' + IC_HREF + r'>[^<]*</a>[^<]*</li>\s*$')
IC_BAGLANTI = re.compile(r'(?:\s*·\s*)?<a ' + IC_HREF + r'>[^<]*</a>')


# Sinif niteligi sunumdur: 29 Eylul 2026'da butonlara .btn/.secim ve sayi
# hucrelerine .sayi eklendi, 14 aracin karti metni degismeden bugune kaydi.
SINIF_NITELIGI = re.compile(r'\sclass="[^"]*"')


# Stil dosyasi baglantisi sunumdur. 30 Eylul 2026'da ortak panel stili
# yuzde-hesaplama/style.css'ten koke tasindi; 33 sayfanin <link> satiri
# degisti ve derinligi farkli sekiz aracin sitemap tarihi icerik degismeden
# ilerledi (tekrar elegi 10 esigini ancak ayni derinlikteki maas sayfalarinda
# gecebildi).
STIL_BAGLANTISI = re.compile(r'^\s*<link rel="stylesheet" href="[^"]*"\s*/?>\s*$')


# Adres durumu altyapisi hesap degildir. 20 Ekim 2026'da uc arac ve site
# aramasi girdiyi sorgu dizesinden (?kira=...) # sonrasina tasidi (durum.js,
# ayak izi kapisi). Hesap ve metin ayniydi; uc aracin karti yine de bugune
# kayiyordu. Elenen: durum.js betik satiri, durumu okuyan/yazan cagrilar ve
# yalnizca ? -> # farki olan site ici adres.
ADRES_DURUMU = re.compile(
    r'^\s*<script src="[^"]*durum[.]js(?:[?]v=[0-9a-f]+)?"(?: defer)?></script>\s*$'
    r'|Durum[.](?:oku|yaz)\('
    r'|new URLSearchParams\((?:window[.])?location[.]search\)'
    r'|history[.]replaceState\(null, "", location[.]pathname \+ \(s \? "[?]" \+ s'
    r'|^\s*var s = q[.]toString\(\);\s*$')
SITE_ICI_SORU = re.compile(r'(korayoner[.]dev/[a-z0-9-]+/)[?#]')
# Ayni gun ana sayfanin SearchAction isaretlemesi kaldirildi (?q= sablonu
# tasiyordu; Google site baglantilari arama kutusunu Kasim 2024'te kaldirdi).
# Okura gorunmeyen bu blok ve yalnizca JSON ayracindan olusan satirlar icerik
# degildir.
GORUNMEZ_ISARET = re.compile(
    r'^\s*(?:"potentialAction": \{|"@type": "(?:SearchAction|EntryPoint)",|"target": \{'
    r'|"urlTemplate": "[^"]*search_term_string[^"]*"|"query-input": "[^"]*"'
    r'|[{}\[\],]+)\s*$')


def _gezinmesiz(satir):
    """None: satir yalnizca gezinme ya da stil baglantisi; yoksa site ici
    baglantilari ve sinif nitelikleri silinmis hali."""
    if (BAGLANTI_MADDESI.match(satir) or STIL_BAGLANTISI.match(satir) or ADRES_DURUMU.search(satir)
            or GORUNMEZ_ISARET.match(satir)):
        return None
    return SINIF_NITELIGI.sub("", IC_BAGLANTI.sub("", SITE_ICI_SORU.sub(r"\1?", satir)))


# Tarih senkronunun (scripts/sync-dates.mjs) yazdigi parcalar: kunyedeki
# yayin/guncelleme zamani, "·" ayiricisi ve JSON-LD dateModified.
#
# 25 Ekim 2026: araç künyesindeki "Güncelleme: 5 Eylül 2026" ve parametre /
# yazı tarihi cümleleri elle yazılıydı; artık sync-dates ve metodoloji-blogu
# yazıyor. Eski düz biçim ile yeni <time> biçimi aynı tarih parçası sayılır,
# yoksa geçiş commit'i 70 sayfanın tarihini bugüne kaydırırdı.
_AY = "(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)"
TARIH_PARCASI = re.compile(
    r'Parametreler en son \d{1,2} ' + _AY + r' \d{4} tarihinde gözden geçirildi\.'
    r'|Hesap ve parametreler en son <time datetime="[\d-]+">[^<]*</time> tarihinde güncellendi\.'
    r'|Bu yazı en son (?:<strong>|<time datetime="[\d-]+">)?\d{1,2} ' + _AY + r' \d{4}(?:</strong>|</time>)? tarihinde (?:gözden geçirildi|güncellendi)\.'
    r'|<dt>(?:Son gözden geçirme|Hesap ve parametreler)</dt><dd>(?:<time datetime="[\d-]+">)?[^<]*(?:</time>)?</dd>'
    r'|(?<=Güncelleme: )\d{1,2} ' + _AY + r' \d{4}'
    r'|<span>Güncelleme: <time datetime="[\d-]+">[^<]*</time></span>'
    r'|<span(?: class="ed-sep")? aria-hidden="true">·</span>'   # sinif niteligi once siliniyor
    r'|<time datetime="[\d-]+">[^<]*</time>'
    r'|"dateModified":\s*"[^"]*",?'
    r'|\s·\s')


def _birlesik(satirlar):
    return re.sub(r"\s+", "", TARIH_PARCASI.sub("", "".join(satirlar)))


def _imzalar(h):
    """Commit'teki her dosyanin normalize edilmis diff imzasi.

    Tek 'git show' ile butun commit okunuyor; ayni commit birden cok sayfa
    icin sorulduguda tekrar cagrilmasin diye sonuc saklaniyor.
    """
    if h in _IMZA:
        return _IMZA[h]
    tablo, yol, ekli, silik = {}, None, [], []

    def kapat():
        if yol is not None:
            # Ucuncu ve dorduncu oge: tarih parcalari atilip bosluksuz
            # birlestirilmis metin. Tek satirlik bir kunye cok satira
            # bolundugunde satir kumeleri tutmaz ama metin ayni kalir.
            tablo[yol] = (tuple(sorted(ekli)), tuple(sorted(silik)),
                          _birlesik(ekli), _birlesik(silik))

    for satir in git("show", "--format=", "--unified=0", h).split("\n"):
        if satir.startswith("diff --git "):
            kapat()
            parca = satir.split(" b/", 1)
            yol = parca[1].strip() if len(parca) == 2 else None
            ekli, silik = [], []
            continue
        if yol is None:
            continue
        if satir.startswith("+++") or satir.startswith("---"):
            continue
        if GECERLILIK.search(satir) or DOGRULAMA.search(satir) or ROBOTS.search(satir) or ACIKLAMA.search(satir) or TARIH_SATIRI.search(satir) or KABUK_SATIRI.search(satir[1:] if satir[:1] in "+-" else satir):
            continue
        if satir.startswith(("+", "-")):
            # Ilk kez damga eklenmesi de yalnizca onbellek degisimidir.
            temiz = _gezinmesiz(DAMGA.sub("", satir[1:]))
            if temiz is not None:
                (ekli if satir.startswith("+") else silik).append(temiz)
    kapat()
    _IMZA[h] = tablo
    return tablo


# BEYAN EDILMIS TARIH-NOTR DUZELTME. Elekler ayni degisikligin kac sayfada
# tekrarlandigina bakar; sayfadan sayfaya farkli cumlelerle yapilan bir site
# geneli duzeltmeyi taniyamaz. 24 Kasim 2026'da araç sayfalarindan
# "ucretsiz / verileriniz cihazinizdan cikmaz" vaatleri kaldirildi: her
# sayfada baska bir cumle, hicbir hesap ya da bilgi degismedi; elek 60 aracin
# kartini bugune kaydirirdi. Commit mesajinda "Tarih-nötr: <gerekce>" satiri
# bu commit'i tarih kaydirmayan bir duzeltme olarak beyan eder. Gerekce zorunlu
# (en az 20 karakter). Yalniz icerigi degistirmeyen duzeltmelerde kullanilir;
# yeni bilgi, rakam ya da hesap tasiyan commit'te kullanilmaz (AGENTS.md).
TARIH_NOTR = re.compile(r"^Tarih-nötr:\s*\S.{19,}$", re.M)
_NOTR = {}


def tarih_notr(h):
    if h not in _NOTR:
        _NOTR[h] = bool(TARIH_NOTR.search(git("log", "-1", "--format=%B", h) or ""))
    return _NOTR[h]


def ozlu_degisim(h, yol):
    """Commit bu sayfaya GERCEK bir degisiklik getirdi mi?

    Iki elek var, ikisi de ayni soruyu soruyor: okuyucunun gordugu bir sey
    degisti mi?

    1. DAMGA VE BILDIRIM. "Keep asset cache stamps consistent" commit'i
       ondokuz dosyaya dokunuyor ama yaptigi tek sey ?v= damgalarini
       tazelemek. Damgalar normalize edilip once/sonra satirlari
       karsilastiriliyor; geriye bir sey kalmiyorsa degisiklik ozlu degildir.
       Gecerlilik bildirimi satirlari da ayni sebeple elenir.

    2. TEKRAR. Bir menu ogesini yuz on bes sayfaya eklemek her sayfada ozlu
       gorunur ama hicbirinin icerigi guncellenmemistir. Burada bakilan sey
       commit'in BOYUTU degil, bu sayfaya gelen degisikligin AYNISININ kac
       dosyada daha bulundugu.

       Onceki surum boyuta bakiyordu: kirk dosyadan buyuk commit toptan
       elenirdi. 20 Eylul 2026'da kirk bes dosyalik bir commit bu kurali
       curuttu -- sekiz maas sayfasi gercek icerik aldi, kirk kadar sayfa
       yalnizca stil damgasi. Sayiya bakan kural karisik commit'i ayirt
       edemez ve icerigi degisen sayfalari da eledi; lastmod eski tarihte
       kalinca sayfalarin yeniden taranmasi icin hicbir sinyal kalmadi.
       Sekle bakan kural ayni commit'in icinde ikisini ayirabiliyor.
    """
    if tarih_notr(h):
        return False
    tablo = _imzalar(h)
    # Cagiranlardan biri dosya yolu ("x/index.html"), digeri klasor ("x")
    # veriyor; ikisi de karsilanmali.
    kendi = [(k, v) for k, v in tablo.items()
             if k == yol or k.startswith(yol.rstrip("/") + "/")]
    if not kendi:
        return False
    for dosya, imza in kendi:
        if imza[0] == imza[1] or imza[2] == imza[3]:      # normalize sonrasi geriye bir sey yok
            continue
        # Stil dosyasi icerik degildir. 29 Eylul 2026'da form ve tablo
        # yazisi tek olcege baglandi; 23 aracin karti, hicbir hesabi ya da
        # metni degismedigi halde bugune kaydi.
        if dosya.endswith(".css"):
            continue
        tekrar = sum(1 for v in tablo.values() if v == imza)
        if tekrar < TARAMA_TEKRARI and not yalniz_kabuk(h, dosya):
            return True
    return False


def anlamli_tarih(yol):
    """Aracin klasorune dokunan, ozlu en son commit."""
    for h in git("log", "--format=%H", "--", yol).split():
        if not ozlu_degisim(h, yol):
            continue
        iso = git("log", "-1", "--format=%ad", "--date=short", h).strip()
        if iso:
            return iso, h
    return "", ""


def uzun_tarih(iso):
    y, a, g = iso.split("-")
    return "%d %s %s" % (int(g), AYLAR[int(a) - 1], y)


def sayfayi_uret(mevcut):
    kayit = []

    def degistir(m):
        kart = m.group(1)
        b = BAGLANTI.search(kart)
        if not b:
            return kart
        yol = b.group(1).strip("/")
        if not os.path.isdir(os.path.join(KOK, yol)):
            return kart
        iso, _ = anlamli_tarih(yol)
        if not iso:
            return kart
        kayit.append((yol, iso))
        temiz = MEVCUT.sub("", kart)

        # Kart govdesinin sonuna, baglanti satirindan sonra. Satir sonu ve
        # girinti eslesmeden aliniyor ki dosyanin kendi bicimi korunsun.
        def yerlestir(m):
            nl, girinti = m.group(1), m.group(2)
            return ("</p>" + nl + girinti + "  "
                    + '<p class="card-updated">Güncellendi: '
                    + '<time datetime="%s">%s</time></p>' % (iso, uzun_tarih(iso))
                    + nl + girinti + "</div>")

        yeni_kart, adet = GOVDE_SON.subn(yerlestir, temiz, 1)
        if not adet:
            raise SystemExit(
                "Kart govdesinin sonu bulunamadi: %s. index.html'in yapisi "
                "degistiyse GOVDE_SON deseni guncellenmeli." % yol)
        return yeni_kart

    return KART.sub(degistir, mevcut), kayit


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--liste", action="store_true")
    # Icerik manifesti (scripts/build-manifest.mjs) tarihleri buradan alir:
    # stdin'den satir satir yol ("x" klasor ya da "x/index.html"), stdout'a
    # {yol: {tarih: "YYYY-MM-DD", zaman: commit'in ISO zamani}}. Ozlu degisim kurali tek yerde kalsin diye.
    ap.add_argument("--tarih-json", action="store_true")
    args = ap.parse_args()

    if args.tarih_json:
        import json
        cikti = {}
        for satir in sys.stdin.read().splitlines():
            yol = satir.strip()
            if yol:
                iso, h = anlamli_tarih(yol)
                zaman = git("log", "-1", "--format=%aI", h).strip() if h else ""
                # Yeni git (2.55) UTC saatini "Z" ile yaziyor, eskisi
                # "+00:00" ile; manifest makineden bagimsiz kalsin.
                if zaman.endswith("Z"):
                    zaman = zaman[:-1] + "+00:00"
                cikti[yol] = {"tarih": iso, "zaman": zaman}
        sys.stdout.write(json.dumps(cikti, ensure_ascii=False))
        return 0

    mevcut = io.open(SAYFA, encoding="utf-8", newline="").read()
    ek_yol = os.path.join(KOK, "tools", "arac-kartlari.txt")
    ek = io.open(ek_yol, encoding="utf-8", newline="").read()
    yeni, kayit = sayfayi_uret(mevcut)
    ek_yeni, ek_kayit = sayfayi_uret(ek)
    kayit += ek_kayit

    if args.liste:
        for yol, iso in sorted(kayit, key=lambda k: k[1], reverse=True):
            print("%-40s %s" % (yol, uzun_tarih(iso)))
        print("\n%d arac kartina tarih yazilacak." % len(kayit))
        return 0

    if args.check:
        if yeni != mevcut or ek_yeni != ek:
            print("Arac kartlarindaki guncelleme tarihleri bayat. "
                  "Calistir: python tools/arac-guncelleme.py", file=sys.stderr)
            return 1
        print("Arac kartlari guncel.")
        return 0

    if yeni == mevcut and ek_yeni == ek:
        print("Arac kartlari zaten guncel.")
        return 0
    if yeni != mevcut:
        io.open(SAYFA, "w", encoding="utf-8", newline="").write(yeni)
    if ek_yeni != ek:
        io.open(ek_yol, "w", encoding="utf-8", newline="").write(ek_yeni)
    print("%d arac kartina guncelleme tarihi yazildi." % len(kayit))
    return 0


if __name__ == "__main__":
    sys.exit(main())
