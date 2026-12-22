"""Dört panelin resmî dönem tablolarını denetle. Ham belgeyi saklama."""
import argparse
import calendar
import concurrent.futures
import hashlib
import html
import io
import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import re
import time
import urllib.error
import urllib.parse as url
import urllib.request as http

from pypdf import PdfReader

LEDGER = Path(__file__).resolve().parents[1] / "scripts" / "panel-donemleri.json"
WAGE = "https://csgb.gov.tr/tr/poco-pages/asgari-ucret/"
SGK = "https://www.sgk.gov.tr/Content/Post/2e0c9e1a-2cfe-4456-af10-49d3de0c58ba/Prime-Esas-Kazanc-Miktarlari-2026-01-14-10-35-39"
GIB = ("https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey="
       "arsiv%2Fyardim-kaynaklar%2Fyararli-bilgiler%2Fgelir-vergisi-tarifeleri%2Fgelir-vergisi-tarifesi-{}.pdf")
HOSTS = {"csgb.gov.tr", "www.csgb.gov.tr", "www.sgk.gov.tr", "sgk.gov.tr", "cdn.gib.gov.tr"}
AMOUNT = r"([1-9]\d{0,2}(?:\.\d{3})*,\d{2})"
DAY = r"(\d{1,2}[./]\d{1,2}[./]20\d{2})"
LABEL = {"wage":"ÇSGB · Asgari ücret", "cap":"SGK · Özel sektör",
         "tax":"GİB · Ücret tarifesi", "severance":"ÇSGB · Kıdem tavanı"}


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def safe(link):
    u = url.urlsplit(link)
    check(u.scheme == "https" and u.netloc in HOSTS and not re.search(r'[\s<>()\\#]', link),
          "Kaynak adresi reddedildi")
    return link


class Redirect(http.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, safe(newurl))


def fetch(link, optional=False):
    for attempt in range(3):
        try:
            req = http.Request(safe(link), headers={"User-Agent":"Mozilla/5.0 (compatible; korayoner.dev/1.0)"})
            with http.build_opener(Redirect()).open(req, timeout=18) as r:
                raw = r.read(4_000_001)
                check(0 < len(raw) <= 4_000_000 and r.status == 200, "Belge boyutu veya HTTP durumu")
                return safe(r.url), raw
        except urllib.error.HTTPError as e:
            if optional and (e.code == 404 or (e.code == 400 and json.loads(e.read(4096)).get("errorCode") == "404")):
                return None
            if attempt == 2 or e.code < 500 and e.code != 429:
                raise
        except OSError:
            if attempt == 2:
                raise
        time.sleep(2**attempt)


def clean(s):
    return " ".join(html.unescape(s).replace("–", "-").replace("’", "'").split())


def document(source, pdf=False):
    raw = source[1]
    if pdf:
        check(raw.startswith(b"%PDF-"), "PDF bekleniyor")
        reader = PdfReader(io.BytesIO(raw))
        check(0 < len(reader.pages) <= 8, "PDF sayfa sayısı")
        return clean(" ".join(p.extract_text() for p in reader.pages))
    text = re.sub(r"<(script|style)\b.*?</\1>", " ", raw.decode(), flags=re.I|re.S)
    return clean(re.sub("<[^>]*>", " ", text))


def link_in(source, pattern):
    links = set()
    for s in re.findall(r'''href=["']([^"']+)["']''', source[1].decode(), re.I):
        path = html.unescape(s)
        if re.fullmatch(pattern, path, re.I):
            links.add(safe(url.urljoin(source[0], url.quote(path, safe="/%"))))
    check(len(links) == 1, "Tek resmî bağlantı bulunamadı")
    return links.pop()


def one(pattern, text):
    found = re.findall(pattern, text)
    check(len(found) == 1, "Tablo şeması değişti")
    return found[0]


def money(text):
    return int(text.replace(".", "").replace(",", ""))


def day(s):
    return datetime.strptime(s.replace(".", "/"), "%d/%m/%Y").date()


def period(a, b, **values):
    start, end = day(a), day(b)
    check(start.day == 1 and start.year == end.year and start <= end
          and end.day == calendar.monthrange(end.year, end.month)[1], "Dönem sınırları geçersiz")
    return {"from":str(start),"to":str(end),**values}


def wage(text):
    a,b,gross,net = one(DAY + " - " + DAY + r" ASGARİ ÜCRETİN NETİNİN HESABI \(TL / AY\) ASGARİ ÜCRET "
                        + AMOUNT + r" SGK PRİMİ .{1,170}?KESİNTİLER TOPLAMI [\d.,]+ NET ASGARİ ÜCRET " + AMOUNT, text)
    check(0 < money(net) <= money(gross), "Net/brüt sırası")
    return [period(a,b,gross=money(gross),net=money(net))]


def cap(text):
    part = one(r"1\.1- Bir işverene bağlı .{0,100}?a\) Özel sektörde: (.{1,1200}?) b\) Kamu sektöründe:", text)
    rows = re.findall(DAY+" ila "+DAY+r" tarihleri arasında sigorta primine esas; Günlük kazanç alt sınırı : [\d.,]+ TL Aylık kazanç alt sınırı : "
                      +AMOUNT+r" TL Günlük kazanç üst sınırı : [\d.,]+ TL Aylık kazanç üst sınırı : "+AMOUNT+" TL",part)
    check(len(rows) == part.count("Aylık kazanç üst sınırı") > 0, "SGK dönemleri")
    return [period(a,b,floor=money(lo),cap=money(hi)) for a,b,lo,hi in rows]


def severance(text):
    check("TAZMİNATI" in text and "TAVAN" in text, "Kıdem belgesi")
    rows = re.findall(DAY+" - "+DAY+r" (?:\(\*\*\) )?"+AMOUNT+r" ₺",text)
    check(rows, "Kıdem tablosu")
    return [period(a,b,severance=money(v)) for a,b,v in rows if day(a).year >= 2026]


def tax(text, year):
    check(text.startswith(f"Gelir Vergisi Tarifesi {year} ") and f"{year} takvim yılı" in text
          and "ücret gelirlerinde" in text, "GİB yıl veya kapsam uyuşmuyor")
    first = one(r" ([1-9]\d{0,2}(?:\.\d{3})+) TL'ye kadar % \d+", text)
    check(len(re.findall(r"% \d+",text)) == 5, "Tarife yapısı değişti")
    return [period(f"01/01/{year}",f"31/12/{year}",tax=int(first.replace(".",""))*100)]


def collect(kind, year=None, optional=False, wage_page=None):
    if kind == "tax":
        doc = fetch(GIB.format(year), optional)
        if not doc:
            return None
        rows = tax(document(doc,True), year)
    elif kind == "cap":
        doc = fetch(SGK)
        current = link_in(doc,r"/Content/Post/[\da-f-]+/Prime-Esas-Kazanc-Miktarlari-[\d-]+")
        if current != doc[0]:
            doc = fetch(current)
        rows = cap(document(doc))
    elif kind == "wage":
        doc = wage_page
        rows = wage(document(doc))
    else:
        index = fetch(link_in(wage_page,r"/tr/[^?#]+/kidem-tazminati-tavan-miktari/"))
        doc = fetch(link_in(index,r"/Media/\w+/kidem-tazminati-yillar-1980-\d{4}\.pdf"))
        rows = severance(document(doc,True))
    check(rows, "Kaynakta uygun dönem yok")
    return {"url":doc[0],"rows":rows}


def digest(obj):
    return hashlib.sha256(json.dumps(obj,sort_keys=True,separators=(",",":")).encode()).hexdigest()


def match(docs, start):
    """Sadece dört tablonun kesişimini kullan, eksik yarıyılı uzatma."""
    record = {"from":start, "to":f"{start[:4]}-12-31", "sources":{}}
    for k in LABEL:
        doc = docs[k]
        found = [v for v in doc["rows"] if v["from"] <= start <= v["to"]]
        check(len(found) == 1, LABEL[k]+" dönem eksik veya çakışıyor")
        v = found[0]
        record["to"] = min(record["to"],v["to"])
        record["sources"][k] = doc["url"]
        record.update({key:value for key,value in v.items() if key not in ("from","to")})
    check(record.pop("floor") == record["gross"] <= record["cap"], "SGK ve ÇSGB uyuşmuyor")
    return record


def tomorrow(end):
    return str(date.fromisoformat(end)+timedelta(days=1))


def assess(ledger, docs, today):
    end = ledger[-1]["to"]
    start = tomorrow(end)
    changes = []
    for k in LABEL:
        rows = docs[k]["rows"]
        for rec in ledger:
            for v in rows:
                if max(v["from"],rec["from"]) <= min(v["to"],rec["to"]):
                    for key,num in v.items():
                        if key in ("from","to"):
                            continue
                        old = rec["gross" if key=="floor" else key]
                        if num != old:
                            changes.append(f"{k} · {rec['from']} · {key} {old/100:.2f} → {num/100:.2f} TL")
        if not any(v["from"]<=end<=v["to"] or v["from"]<=start<=v["to"] for v in rows):
            changes.append(LABEL[k]+" son dönemi kapsamıyor")
    if changes:
        return "conflict", changes, None
    ready = [k for k in LABEL if any(v["from"]<=start<=v["to"] for v in docs[k]["rows"])]
    if len(ready)==len(LABEL):
        new = match(docs,start)
        return "ready", [f"{key} {ledger[-1][key]/100:.2f} → {new[key]/100:.2f} TL"
                          for key in ("gross","net","cap","severance","tax")], new
    if today >= start or any(any(v["from"]>=start for v in d["rows"]) for d in docs.values()):
        return "waiting", ["Eksik dönem · "+LABEL[k] for k in LABEL if k not in ready], None
    return "ok", [], None


def scan(ledger,today):
    year = int(ledger[-1]["to"][:4])
    docs = {}
    errors = []
    try:
        wage_page = fetch(WAGE)
    except Exception as e:
        return "error", ["ÇSGB · İstatistik sayfası · "+type(e).__name__], None, {}
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        tasks = {k:pool.submit(collect,k,year,False,wage_page) for k in LABEL}
        for k,f in tasks.items():
            try:
                docs[k] = f.result()
            except Exception as e:
                errors.append(LABEL[k]+" · "+type(e).__name__)
    if errors:
        return "error", errors, None, docs
    start = tomorrow(ledger[-1]["to"])
    if int(start[:4]) > year and (today >= f"{year}-12-01" or any(
            v["from"]>=start for d in docs.values() for v in d["rows"])):
        try:
            nxt = collect("tax",year+1,optional=True)
        except Exception as e:
            return "error", ["GİB · Yeni yıl · "+type(e).__name__], None, docs
        if nxt:
            docs["tax"]["rows"].extend(nxt["rows"])
            docs["tax"]["url"] = nxt["url"]
    state, messages, new = assess(ledger,docs,today)
    return state,messages,new,docs


EDITORIAL = {
    "tax": ("Ücret tarifesinin ilk dilim sınırı", "vergi-dilimleri-2027-asgari-ucret",
            ("ocak-2027", "araclar/vergi", "araclar/ucret")),
    "cap": ("Özel sektör aylık prime esas kazanç tavanı", "sgk-prim-tavani-9-kat",
            ("ocak-2027", "araclar/sgk", "araclar/ucret")),
    "severance": ("Kıdem tazminatı tavanı", "kidem-tazminati-tavani",
                  ("araclar/sgk",)),
}


def editorial(ledger, docs):
    """Yalnızca yeni döneme ait kaynakları editöre göster. Hesaplara veri yazma."""
    old = ledger[-1]
    start = tomorrow(old["to"])
    if start != "2027-01-01":
        return []
    hits = {k: [r for r in doc["rows"] if r["from"] <= start <= r["to"]]
            for k, doc in docs.items()}

    def tl(amount):
        return f"{amount//100:,}".replace(",", ".") + f",{amount%100:02d} TL"

    notes = []
    for k, (label, article, panels) in EDITORIAL.items():
        if len(hits[k]) != 1:
            continue
        row = hits[k][0]
        if row["from"] != start:
            continue
        if k == "cap" and (len(hits["wage"]) != 1 or
                           hits["wage"][0]["gross"] != row["floor"] or row["floor"] > row[k]):
            notes.append("SGK ve ÇSGB tabanlarını karşılaştırın. Tavan için öneri bekletildi.")
            continue
        targets = [f"[Yazı](https://korayoner.dev/makaleler/{article}/)"]
        targets.extend(f"[{p}](https://korayoner.dev/{p}/)" for p in panels)
        notes.extend([f"#### {label}", "",
                      f"{tl(old[k])} → **{tl(row[k])}** · {start} – {row['to']} · "
                      f"[{LABEL[k]}]({docs[k]['url']})", "", " · ".join(targets), ""])
    if not notes:
        return []
    return ["### 2027 yayın güncellemesi", "",
            "Bağlantılı yazı ve panolardaki bilgi notlarını kaynak ve geçerlilik dönemiyle güncelleyin. "
            "Hesaplar için tüm tabloların doğrulanması ve ayrı dönem onayı gerekir.", ""] + notes


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--apply")
    args=parser.parse_args()
    ledger=json.loads(LEDGER.read_text(encoding="utf8"))
    today=str(datetime.now(timezone(timedelta(hours=3))).date())
    try:
        state,messages,new,docs=scan(ledger,today)
    except Exception as e:
        state,messages,new,docs="error",[type(e).__name__],None,{}
    title={"ok":"Kayıtlar uyumlu","error":"Kaynak doğrulanamadı","conflict":"Mevcut dönemle çelişki",
           "waiting":"Yeni dönem eksik","ready":"Yeni dönem doğrulama bekliyor"}[state]
    report=["### "+title,"","Kayıt sonu "+ledger[-1]["to"],""]
    report.extend("- "+msg for msg in messages)
    report.append("")
    for k,doc in docs.items():
        latest=max(doc["rows"],key=lambda r:r["to"])
        report.append(f"- [{LABEL[k]}]({doc['url']}) · {latest['from']} – {latest['to']}")
    if state in ("waiting", "ready"):
        report.extend(editorial(ledger, docs))
    if new:
        key=digest([ledger,new])
        report+=["",f"Önerilen dönem {new['from']} – {new['to']}",
                 "Resmî belgeleri doğruladıktan sonra ana dalda Mevzuat denetimi işini bu özetle çalıştırın.",
                 "",f"~~~\n{key}\n~~~"]
    body="\n".join(report)+"\n"
    print(body)
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf8") as f:
            f.write(body)
        with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf8") as f:
            f.write("state="+state+"\n")
        (Path(os.environ["RUNNER_TEMP"])/"panel-status.md").write_text(body,encoding="utf8")
    if args.apply is not None:
        check(new and args.apply==digest([ledger,new]), "Özet uyuşmuyor veya kayıt hazır değil")
        LEDGER.write_text(json.dumps([*ledger,new],ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    if state in ("error","conflict"):
        raise SystemExit(1)


if __name__=="__main__":
    main()
