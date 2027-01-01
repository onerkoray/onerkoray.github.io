# -*- coding: utf-8 -*-
"""/en/ — sitenin ve Koray Öner'in çalışmalarının İngilizce tanıtımı.

NEDEN
-----
Site Türkçe; DOI'li çalışmalar, ORCID ve Zenodo ise uluslararası okura da
açık. "Koray Oner" diye İngilizce arayan birinin karşısına çıkacak bir sayfa
yoktu. /en/ bir çeviri değil, kısa bir tanıtım: kim, ne yapıyor, hesaplar
nasıl denetleniyor, nereden başlanır.

ARAMA BAĞLAMI
-------------
Türkçe ad sorgusunun sayfası /hakkimda/ (ProfilePage). /en/ onun İngilizce
karşılığı: iki sayfa hreflang ile birbirine bağlı (tr, en, x-default=tr), aynı
Person @id'sine işaret eder, yeni bir kimlik kaydı açmaz. Böylece iki dil
aynı sorguda yarışmaz.

NEDEN ÜRETİLİYOR
----------------
Sayılar (araç, yazı, otomatik kontrol), yayın listesi ve çekirdek paketin adı
elle yazılsaydı ilk yeni araçta eskirdi. Hepsi tools/hakkimda-rakamlar.py ile
aynı kaynaklardan (content.json, workflow, yayinlar/yayin.js) gelir.

Kullanım:
    python tools/en-sayfa.py           # yaz
    python tools/en-sayfa.py --check   # güncel mi (CI)
"""
import html
import importlib.util
import io
import json
import os
import re
import subprocess
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAYFA = os.path.join(KOK, "en", "index.html")
SITE = "https://korayoner.dev"
AYLAR = ["January", "February", "March", "April", "May", "June", "July", "August",
         "September", "October", "November", "December"]

# Başlangıç için seçilmiş araçlar: adres, İngilizce ad, tek cümle.
ARACLAR = [
    ("maas-hesaplama", "Gross-to-net salary", "Monthly payroll for every month of the year, with income tax brackets, the SGK ceiling and the minimum-wage exemption; payroll years 2020–2026."),
    ("bordro-denetim", "Payslip audit", "Enter your payslip lines and see which deduction differs from the expected amount, and why."),
    ("kidem-tazminati-hesaplama", "Severance and notice pay", "Severance (kıdem) and notice (ihbar) pay with the current statutory ceiling."),
    ("ne-zaman-emekli-olurum/#mod-aylik", "Retirement pension", "How contribution days and earnings turn into a monthly pension under the SSK and Bağ-Kur rules."),
    ("ne-zaman-emekli-olurum", "Retirement date", "Earliest retirement date from your first insurance date, age and contribution days."),
    ("dilim-kaymasi-hesaplama", "Tax bracket creep", "How much extra income tax your wage pays because the brackets rose less than wages."),
    ("beyanname-hesaplama", "Annual income tax return", "Income tax on rent, freelance and multiple-employer income, with the declaration thresholds."),
    ("maas-hesaplama/#mod-maliyet", "Employer cost", "What a gross or net salary costs the employer, including SGK and unemployment insurance shares."),
]


def modul(ad, dosya):
    spec = importlib.util.spec_from_file_location(ad, os.path.join(KOK, "tools", dosya))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


H = modul("hakkimda_rakamlar", "hakkimda-rakamlar.py")
D = modul("calisma_dizini", "calisma-dizini.py")  # açık kaynak proje listesi ve logolar


def oku(p):
    return io.open(os.path.join(KOK, p), encoding="utf-8").read()


def kacis(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def tarih_en(iso):
    y, a, g = iso.split("-")
    return "%d %s %s" % (int(g), AYLAR[int(a) - 1], y)


def yayinlar():
    r = subprocess.run(["node", "-e", "var Y=require('./yayinlar/yayin.js');console.log(JSON.stringify(Y.CALISMALAR))"],
                       cwd=KOK, capture_output=True, text=True, encoding="utf-8", check=True)
    return sorted(json.loads(r.stdout), key=lambda c: c["tarih"], reverse=True)


def cekirdek():
    return re.search(r'"name":\s*"([^"]+)"', oku(os.path.join("tools", "cekirdek.py"))).group(1)


def manifest():
    return json.loads(oku("content.json"))


def govde():
    M = manifest()
    adresler = {s["url"] for s in M["sayfalar"] if not s.get("noindex")}
    # "ev/#mod-x": araç bir ev aracının sekmesidir (modul/x/).
    for slug, _, _ in ARACLAR:
        if SITE + "/" + slug.split("/")[0] + "/" not in adresler:
            raise SystemExit("/en/ listesindeki araç sitede yok ya da dizine kapalı: " + slug)
    n_arac, n_yazi, n_ci = H.arac_sayisi(), H.makale_sayisi(), H.ci_komut_sayisi()
    # "Papers" listesi yalnız çalışma metinleri; yazılım kaydı çekirdek
    # kartında Zenodo arşivi olarak bağlanır.
    tum = yayinlar()
    yy = [c for c in tum if c.get("schemaTur", "ScholarlyArticle") == "ScholarlyArticle"]
    yazilim = [c for c in tum if c.get("schemaTur") == "SoftwareSourceCode"]
    paket = cekirdek()
    y0, y1 = H.parametre_yillari()
    n_gec = H.gecerlilik_sayisi()
    p = []
    p.append('''
    <section class="hero hk-hero" aria-labelledby="hero-title">
      <div class="wrap hk-hero__izgara">
        <div class="hk-hero__metin">
          <p class="eyebrow">In English</p>
          <h1 id="hero-title">Koray Öner</h1>
          <p class="lede">Koray Öner (also written Koray Oner) is a freelance software developer in Türkiye. He builds calculators for Turkish payroll, income tax, social security (SGK) and pensions that derive every figure from the legislation in force, and writes the articles that explain the rules behind them.</p>
          <p class="hk-tez">One question sits at the centre of the work: <strong>how do you know a calculation is right?</strong> On this site the answer is a system, not a promise. Every figure is computed from legal parameters, recomputed on every change and published only after it passes its tests. The site is in Turkish; this page is an overview in English.</p>
          <p><a class="btn btn-ghost" href="https://oss.korayoner.dev/">Explore developer tools and research projects →</a></p>
          <p class="kd-yonlendir">Türkçe: <a href="../hakkimda/" hreflang="tr" lang="tr">Hakkımda</a> · <a href="../koray-oner/" hreflang="tr" lang="tr">Çalışma dizini</a></p>
        </div>
        <figure class="portre hk-portre">
          <div class="portre-cerceve">
            <picture>
              <source srcset="../images/koray-oner-portre.webp" type="image/webp">
              <img src="../images/koray-oner-portre.jpg" width="320" height="320"
                   alt="Koray Öner, software developer" decoding="async">
            </picture>
          </div>
          <figcaption class="portre-etiket">
            <span class="portre-ad">Koray Öner</span>
            <span class="portre-rol">Software developer</span>
          </figcaption>
        </figure>
      </div>
      <div class="wrap">
        <dl class="kunye hk-kunye" aria-label="Profile">
          <div><dt>Work</dt><dd>Freelance software developer</dd></div>
          <div><dt>Field</dt><dd>Turkish payroll, tax, social security and pensions</dd></div>
          <div><dt>Open source</dt><dd><a href="https://www.npmjs.com/package/%s" rel="noopener">%s</a> · MIT licence</dd></div>
          <div><dt>Researcher ID</dt><dd><a href="https://orcid.org/0009-0005-8730-3577" rel="noopener me">ORCID 0009-0005-8730-3577</a></dd></div>
          <div><dt>Contact</dt><dd><a href="mailto:iletisim@korayoner.dev">iletisim@korayoner.dev</a></dd></div>
        </dl>
      </div>
    </section>''' % (paket, paket))

    p.append('''
    <section id="work" class="hk-bolum" aria-labelledby="work-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Work</p>
          <h2 id="work-title">What he does</h2>
          <p>Four kinds of work fed by one source: a single file of legal parameters and the calculation engines that use it. When a rate changes, the calculator, the article and the test change together.</p>
        </header>
        <div class="hk-isler">
          <div class="hk-is">
            <h3>Calculators</h3>
            <p>Gross-to-net salary, severance and notice pay, retirement date, social security contributions, vehicle taxes, rent increases. Each runs in the browser with the tariff of the year in question and shows the steps behind the result.</p>
            <p class="hk-is__bag"><a href="../araclar/" hreflang="tr" lang="tr">All %d calculators</a></p>
          </div>
          <div class="hk-is">
            <h3>Tested articles</h3>
            <p>Articles that take their subject from the legislative calendar: wage rounds, the tax return month, ceiling changes. Every amount in an article is recomputed by the site's engines; if it does not match the page, publication stops.</p>
            <p class="hk-is__bag"><a href="../makaleler/" hreflang="tr" lang="tr">All %d articles</a></p>
          </div>
          <div class="hk-is">
            <h3>Research</h3>
            <p>Papers that set out a method in full are deposited on Zenodo with a permanent DOI and linked to ORCID. Some methods, such as <a href="../dilim-kaymasi-hesaplama/" hreflang="tr">tax bracket creep</a>, become a calculator that applies them to an individual wage.</p>
            <p class="hk-is__bag"><a href="#research">%d papers with a DOI</a></p>
          </div>
          <div class="hk-is">
            <h3>Open calculation core</h3>
            <p>The core for payroll, severance, pensions, rental income, taxes and loans is published on npm as <code>%s</code>. It has no dependencies, runs the same in the browser and in Node.js, and is the code the calculators on this site use.</p>
            <p class="hk-is__bag"><a href="https://github.com/onerkoray/hesap-cekirdegi" rel="noopener">GitHub</a> · %s<a href="../bordro/" hreflang="tr" lang="tr">Payroll engine</a></p>
          </div>
        </div>
      </div>
    </section>''' % (n_arac, n_yazi, len(yy), paket,
                     "".join('<a href="https://doi.org/%s" rel="noopener">Zenodo archive</a> · ' % c["doi"] for c in yazilim)))

    p.append('''
    <section id="method" class="hk-bolum hk-bolum--zemin" aria-labelledby="method-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Method</p>
          <h2 id="method-title">How the numbers are checked</h2>
          <p>Most online calculators give you a number without saying where it came from. When the law changes, nobody tells you: the tool keeps working and simply gives the wrong answer. The site is built to rule out both problems structurally.</p>
        </header>
        <ul class="hk-yontem">
          <li>
            <h3>Legal parameters in one place</h3>
            <p>Income tax brackets, the minimum wage, the social security ceiling and the severance ceiling live in a single file. A check stops any calculator or article from carrying its own copy: a copy is what someone forgets to update.</p>
          </li>
          <li>
            <h3>Article figures are tested too</h3>
            <p>Every amount in an article is recomputed in a test and compared with the value on the page. Tables are parsed from the HTML and checked cell by cell; a single broken cell fails the build.</p>
          </li>
          <li>
            <h3>Dated claims expire</h3>
            <p>A sentence such as "not yet in force" writes its own recheck date into the page. When the date arrives the build turns red; the article does not wait to be noticed.</p>
          </li>
          <li>
            <h3>The tests are tested</h3>
            <p>After a new test is written, deliberate errors are planted in the code to measure whether the test really catches them. A test that does not is decoration.</p>
          </li>
          <li>
            <h3>Primary sources</h3>
            <p>The Official Gazette (Resmî Gazete), the Revenue Administration (GİB), the Social Security Institution (SGK), TurkStat (TÜİK) and the Central Bank (TCMB).</p>
          </li>
        </ul>
      </div>
    </section>''')

    p.append('''
    <section id="numbers" class="hk-bolum hk-rakamlar" aria-labelledby="numbers-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Measure</p>
          <h2 id="numbers-title">In numbers</h2>
        </header>
        <ul>
          <li><strong>%d</strong> free calculators</li>
          <li><strong>%d</strong> articles, every figure pinned by a test</li>
          <li><strong>%d</strong> automated checks on every change</li>
          <li><strong>%s–%s</strong> payroll parameters verified</li>
          <li><strong>%d</strong> pages that carry their own recheck date</li>
        </ul>
        <p class="legal-note">These numbers are not typed by hand; they are counted from the repository on every build.</p>
      </div>
    </section>''' % (n_arac, n_yazi, n_ci, y0, y1, n_gec))

    p.append('''
    <section id="experience" class="hk-bolum" aria-labelledby="experience-title">
      <div class="wrap hk-iki">
        <header class="hk-bas">
          <p class="hk-etiket">Experience</p>
          <h2 id="experience-title">From enterprise software to statutory calculations</h2>
          <p>Over his career Koray Öner has worked on many projects building professional tools for organisations, in Türkiye and abroad. The habit those projects leave behind: in enterprise software an error is usually silent. The screen opens, the table lines up, only the result is wrong.</p>
          <p>The verification system on this site is that habit applied to personal finance. He now works freelance and is open to project collaboration and open-source contributions.</p>
        </header>
        <dl class="hk-yetkinlik">
          <div>
            <dt>Interfaces and accessibility</dt>
            <dd>HTML, CSS and JavaScript with no framework or server dependency. Keyboard use, screen reader support and WCAG colour contrast are measured on every build.</dd>
          </div>
          <div>
            <dt>Calculation engines and testing</dt>
            <dd>Engines derived from the legislation that call one another; tests that read a figure off the page and recompute it; deliberate-error runs that test the tests.</dd>
          </div>
          <div>
            <dt>Data pipelines</dt>
            <dd>Automation that pulls TCMB, TÜİK and World Bank data every night, compares the sources with one another and turns them into charts.</dd>
          </div>
          <div>
            <dt>Technical SEO and performance</dt>
            <dd>Structured data, sitemaps and date consistency; page weight and loading behaviour. Each is pinned by a check.</dd>
          </div>
          <div>
            <dt>Other areas</dt>
            <dd>Backend and API design, DevOps and automation, artificial intelligence and machine learning.</dd>
          </div>
        </dl>
      </div>
    </section>''')

    p.append('''
    <section id="principles" class="hk-bolum hk-bolum--zemin" aria-labelledby="principles-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Principles</p>
          <h2 id="principles-title">Publishing principles, in brief</h2>
          <p>The full text and the corrections log are on the <a href="../yayin-ilkeleri/" hreflang="tr" lang="tr">publishing principles</a> page (in Turkish).</p>
        </header>
        <dl class="hk-ilkeler">
          <div>
            <dt>Independence</dt>
            <dd>Calculators and articles are free, ad-free and need no sign-up. No sponsored content, no link sales, no guest posts.</dd>
          </div>
          <div>
            <dt>Sources</dt>
            <dd>Every claim sits next to a primary source and a check date. <a href="../yayin-ilkeleri/#kaynaklar" hreflang="tr" lang="tr">Source rule</a></dd>
          </div>
          <div>
            <dt>Corrections</dt>
            <dd>An error that is found is logged with the date of the correction, never changed silently. <a href="../yayin-ilkeleri/#duzeltmeler" hreflang="tr" lang="tr">Corrections log</a></dd>
          </div>
          <div>
            <dt>Privacy</dt>
            <dd>Calculations run in your browser; the amounts you enter do not leave your device. An invoice archive or Financial Twin profile you choose to save stays in your own browser. <a href="../gizlilik/" hreflang="tr" lang="tr">Privacy</a></dd>
          </div>
          <div>
            <dt>AI</dt>
            <dd>AI agents help write code, drafts and charts. They are not a source of facts: the figures are recomputed by tests, and the responsibility is Koray Öner's. <a href="../yayin-ilkeleri/#yapay-zeka" hreflang="tr" lang="tr">Disclosure</a></dd>
          </div>
          <div>
            <dt>Open code</dt>
            <dd>The source of the site and of the calculation core is on <a href="https://github.com/onerkoray" rel="noopener">GitHub</a> under the MIT licence.</dd>
          </div>
        </dl>
        <p class="legal-note">The calculators are for general information only. They do not replace advice from a certified accountant, a lawyer or an official authority.</p>
      </div>
    </section>''')

    p.append('''
    <section id="start" class="hk-bolum" aria-labelledby="start-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Calculators</p>
          <h2 id="start-title">Where to start</h2>
          <p>Selected calculators. The pages are in Turkish; the numbers speak for themselves.</p>
        </header>
        <ul class="hk-yontem">%s
        </ul>
      </div>
    </section>''' % "".join('\n          <li><h3><a href="../%s" hreflang="tr">%s</a></h3><p>%s</p></li>' % (s if "#" in s else s + "/", kacis(a), kacis(d)) for s, a, d in ARACLAR))

    p.append('''
    <section id="research" class="hk-bolum hk-bolum--zemin" aria-labelledby="research-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Research</p>
          <h2 id="research-title">DOI records</h2>
          <p>%d research papers and %d software archive%s (%d DOI records). The software archive is linked in the Payroll engine section above.</p>
          <p>Deposited on Zenodo with a permanent DOI, all linked to ORCID 0009-0005-8730-3577. The papers are written in Turkish; titles are given as published.</p>
        </header>
        <ol class="kd-yayinlar">%s</ol>
      </div>
    </section>''' % (len(yy), len(yazilim), "" if len(yazilim) == 1 else "s", len(tum),  "".join(
        '<li><time datetime="%s">%s</time><a href="https://doi.org/%s" rel="noopener" lang="tr">%s</a></li>' % (
            c["tarih"], tarih_en(c["tarih"]), c["doi"], kacis(c["baslik"])) for c in yy)))

    p.append('''
    <section id="projects" class="hk-bolum" aria-labelledby="projects-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Open source</p>
          <h2 id="projects-title">Software projects</h2>
          <p>Each runs in the browser at its own address, with nothing sent off the page; the source is on GitHub.</p>
        </header>
        <ul class="kd-projeler">%s
        </ul>
      </div>
    </section>''' % "".join(
        '\n          <li><span class="kd-proje-logo" aria-hidden="true">%s</span><a href="%s" rel="noopener"><strong>%s</strong></a><span>%s <a href="https://github.com/%s" rel="noopener">Source</a></span></li>' % (
            D.logo(pr["isaret"]), pr["adres"], kacis(pr["ad"]), kacis(pr["en"]), pr["depo"]) for pr in D.PROJELER))

    p.append('''
    <section id="elsewhere" class="hk-bolum" aria-labelledby="elsewhere-title">
      <div class="wrap">
        <header class="hk-bas">
          <p class="hk-etiket">Profiles</p>
          <h2 id="elsewhere-title">Elsewhere and contact</h2>
          <p>Email: <a href="mailto:iletisim@korayoner.dev">iletisim@korayoner.dev</a>. Error reports and questions are welcome in English or Turkish.</p>
        </header>
        <div class="hk-profiller">
          <div>
            <h3>Academic profiles</h3>
            <ul>
              <li><a href="https://orcid.org/0009-0005-8730-3577" rel="noopener me">ORCID</a><span>permanent researcher ID and publication record</span></li>
              <li><a href="https://ssrn.com/author=13261728" rel="noopener me">SSRN</a><span>finance and economics preprints</span></li>
              <li><a href="https://ideas.repec.org/f/pko1242.html" rel="noopener me">IDEAS/RePEc</a><span>economics author profile</span></li>
              <li><a href="https://figshare.com/authors/Koray_ner/26062677" rel="noopener me">Figshare</a><span>research outputs archived with DOIs</span></li>
              <li><a href="https://independent.academia.edu/Koray%C3%96ner3" rel="noopener me">Academia.edu</a><span>paper archive</span></li>
            </ul>
          </div>
          <div>
            <h3>Open source</h3>
            <ul>
              <li><a href="https://github.com/onerkoray" rel="noopener me">GitHub</a><span>open-source software projects</span></li>
              <li><a href="https://www.npmjs.com/package/hesap-cekirdegi" rel="noopener">npm: hesap-cekirdegi</a><span>payroll, tax and finance calculation package</span></li>
            </ul>
          </div>
          <div>
            <h3>Other research profiles</h3>
            <ul>
              <li><a href="https://osf.io/7y3tn/" rel="noopener me">OSF</a><span>open science profile</span></li>
              <li><a href="https://www.webofscience.com/wos/author/record/RJD-0222-2026" rel="noopener me">Web of Science</a><span>researcher profile, RJD-0222-2026</span></li>
              <li><a href="https://growkudos.com/profile/Koray_%C3%96ner" rel="noopener me">Kudos</a><span>plain-language research summaries</span></li>
              <li><a href="https://www.scienceopen.com/user?vid=db6f9024-218f-4037-983c-3adfa915a742" rel="noopener me">ScienceOpen</a><span>researcher profile</span></li>
            </ul>
          </div>
          <div>
            <h3>Professional</h3>
            <ul>
              <li><a href="https://www.linkedin.com/in/koray-oner-software/" rel="noopener me">LinkedIn</a><span>professional profile</span></li>
              <li><a href="../yayinlar/">Research</a><span>papers with DOI, data and code (in Turkish)</span></li>
            </ul>
          </div>
        </div>
      </div>
    </section>''')

    return "\n".join(p), n_arac, n_yazi, len(yy)


def blok(s, ad, icerik):
    bas, bit = "<!-- %s:BASLANGIC -->" % ad, "<!-- %s:BITIS -->" % ad
    i, j = s.find(bas), s.find(bit)
    if i < 0 or j < 0:
        raise SystemExit("Blok işareti yok: " + ad)
    return s[:i + len(bas)] + icerik + s[j:]


def uret(s):
    g, n_arac, n_yazi, n_yayin = govde()
    acik = ("Koray Öner (Koray Oner) builds %d Turkish payroll, tax and pension calculators, "
            "open-source database tools and research projects in Türkiye." % n_arac)
    s = blok(s, "EN-GOVDE", g + "\n    ")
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
            print("/en/ bayat — 'python tools/en-sayfa.py' çalıştırın.")
            return 1
        print("/en/ güncel.")
        return 0
    if yeni != eski:
        io.open(SAYFA, "w", encoding="utf-8", newline="\n").write(yeni)
        print("/en/ yazıldı.")
    else:
        print("/en/ zaten güncel.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
