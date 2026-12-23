"use strict";
const { tara, UYARI_GUN } = require("../tools/gecerlilik.js");
const mark = "<!-- gecerlilik-editor-v1 -->";

function report(items) {
  const lines = [mark, "### Geçerlilik denetimi · " + items.length + " sayfa", ""];
  if (!items.length) return lines.join("\n") + "Önümüzdeki " + UYARI_GUN + " gün için bekleyen kontrol yok.";
  lines.push("Resmî kaynağı inceleyin. Değişen bilgiyi ve atfını güncelleyin. Kontrol sonrasında yeni inceleme tarihini belirleyin.", "");
  let last;
  for (const item of items) {
    const heading = item.bozuk ? "Bildirim biçimini düzeltin" :
      item.tarih + " · " + (item.kalan <= 0 ? "Süre doldu" : item.kalan <= 3 ? "Öncelikli" : "Yaklaşıyor");
    if (heading !== last) lines.push("#### " + heading, "");
    last = heading;
    const path = item.yol.split("/").map(encodeURIComponent).join("/");
    const note = (item.not || "Tarihi ve kontrol notunu doğrulayın.")
      .replace(/@/g, "＠").replace(/[<>]/g, "").replace(/\x60/g, "’");
    lines.push("- [" + path.replace(/\/index\.html$/, "") + "](https://github.com/onerkoray/onerkoray.github.io/blob/main/" + path + ") — " + note);
  }
  const body = lines.join("\n");
  if (/(?:[a-z]:[\\/]|\/Users\/|\/home\/|localhost|127\.0\.0\.1|utm_)/i.test(body.replace(/https?:\/\//gi, "")))
    throw Error("Yorumdaki bağlantı ve yerel yolları inceleyin");
  if (body.length > 65000) throw Error("Editör yorumu uzunluk sınırını aşıyor");
  return body;
}

async function publish(github, repo, items = tara()) {
  const api = github.rest.issues;
  const target = {...repo, issue_number: 43};
  const {data} = await api.get(target);
  if (data.pull_request || data.title !== "Günlük editör özeti" || data.state !== "open")
    throw Error("Açık editör kaydı doğrulanamadı");
  const comments = await github.paginate(api.listComments, {...target, per_page: 100});
  const own = comments.filter(c => c.user.login === "github-actions[bot]" && c.body?.startsWith(mark));
  if (own.length > 1) throw Error("Birden fazla geçerlilik yorumu var");
  const body = report(items);
  if (!own.length && items.length) {
    await api.createComment({...target, body});
    return "Yorum oluşturuldu";
  }
  if (own.length && own[0].body.replace(/\r\n/g, "\n") !== body) {
    await api.updateComment({...repo, comment_id: own[0].id, body});
    return "Yorum güncellendi";
  }
  return "Değişiklik yok";
}
module.exports = { report, publish };
