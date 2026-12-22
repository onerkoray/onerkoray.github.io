"""2/4177 için son editoryal incelemeden farklı bir durum varsa tek öneri tut."""
import html
import json
import os
import re
import subprocess
import time
from urllib.request import Request, urlopen

URL = "https://www.tbmm.gov.tr/Yasama/KanunTeklifi/b2b058af-21c4-4b99-8f7d-01a2896deb43"
REVIEWED = "KOMİSYONDA"  # İki yazı birlikte incelenince resmî durumla güncelle.
MARK = "<!-- tbmm-2-4177 -->"
TITLE = "TBMM 2/4177 · İki emekli yazısının kaynak notlarını güncelle"
ROOT = "https://korayoner.dev/makaleler/"


def status(page):
    fields = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", page, re.I | re.S):
        cells = [" ".join(html.unescape(re.sub(r"<[^>]+>", " ", cell)).split())
                 for cell in re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.I | re.S)]
        if len(cells) == 2:
            fields.setdefault(cells[0], []).append(cells[1])
    values = fields.get("Son Durumu", [])
    if ([v.replace(" ", "") for v in fields.get("Esas Numarası", [])] != ["2/4177"]
            or len(values) != 1 or not re.fullmatch(r"[^\W\d_][\w .,/()’'–-]{1,119}", values[0])):
        raise ValueError("TBMM 2/4177 kaydı doğrulanamadı")
    return values[0].replace("i", "İ").upper()


def read():
    for attempt in range(3):
        try:
            req = Request(URL, headers={"User-Agent": "Mozilla/5.0 (compatible; korayoner.dev/1.0)"})
            with urlopen(req, timeout=20) as response:
                data = response.read(2_000_001)
                if response.url != URL or response.status != 200 or len(data) > 2_000_000:
                    raise ValueError("Beklenmeyen TBMM yanıtı")
                return status(data.decode("utf8"))
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def proposal(value):
    return f"""{MARK}
[TBMM 2/4177]({URL}) · Son inceleme **{REVIEWED}** → güncel kayıt **{value}**

- [ ] [Prim gününe göre emekli artışı]({ROOT}prim-gunune-gore-emekli-artisi/) — Kaynak notundaki aşamayı ve 7.200 gün örneğinin teklif metniyle ilişkisini kontrol et.
- [ ] [Ocak 2027 ilave iyileştirme]({ROOT}emekliye-ilave-iyilestirme-ocak-2027/) — Teklifin son aşamasını tarihli kaynakla belirt. Bakanlık açıklaması ve kesinleşmiş artıştan ayrı tut.

Yürürlük iddiası için Resmî Gazete metnini ve yürürlük tarihini doğrula. İki yazının üreticilerini güncelledikten sonra tools/panel_tbmm.py içindeki REVIEWED değerini yeni durumla eşitle."""


def api(method, path="", **fields):
    args = ["gh", "api", "--method", method, "repos/{owner}/{repo}/issues" + path]
    if method == "GET":
        args += ["--paginate", "--slurp"]
    for key, value in fields.items():
        args += ["-f", f"{key}={value}"]
    return json.loads(subprocess.check_output(args))


def sync(value, request=api):
    pages = request("GET", "?state=all&per_page=100&creator=github-actions%5Bbot%5D")
    rows = [i for page in pages for i in page if "pull_request" not in i
            and i["user"]["login"] == "github-actions[bot]" and (i["body"] or "").startswith(MARK)]
    if len(rows) > 1:
        raise ValueError("Birden fazla 2/4177 kaydı bulundu")
    issue = rows[0] if rows else None
    if value == REVIEWED:
        if issue and issue["state"] == "open":
            request("PATCH", f"/{issue['number']}", state="closed")
        return
    body = proposal(value)
    if not issue:
        request("POST", title=TITLE, body=body)
    else:
        changes = {}
        if issue["state"] != "open":
            changes["state"] = "open"
        if issue["body"].replace("[x]", "[ ]").strip() != body:
            changes["body"] = body
        if changes:
            request("PATCH", f"/{issue['number']}", **changes)


if __name__ == "__main__":
    current = read()
    print("TBMM 2/4177 ·", current)
    if os.getenv("GITHUB_REF") == "refs/heads/main" and os.getenv("GITHUB_ACTIONS") == "true":
        sync(current)
