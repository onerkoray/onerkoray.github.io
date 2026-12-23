"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { tara } = require("../tools/gecerlilik.js");
const { report, publish } = require("./gecerlilik.cjs");

test("UTC sınırları ve bozuk not", () => {
  const rows = [15,14,3,0,-1].map(n => ({yol:"a/index.html", zaman:n*86400000}));
  rows.push({yol:"b/index.html",bozuk:true});
  const result = tara(0,rows);
  assert.deepEqual(result.map(r=>r.kalan), [undefined,-1,0,3,14]);
  for (const label of ["Süre doldu","Öncelikli","Yaklaşıyor","Bildirim biçimini"])
    assert.ok(report(result).includes(label));
});

test("Aynı yorum güncellenir, diğer notlar ve ana kayıt korunur", async () => {
  const comments = [{user:{login:"onerkoray"}, body:"Editör notu"}];
  const calls = [];
  const api = {
    get: async x => {assert.equal(x.issue_number,43);return {data:{title:"Günlük editör özeti",state:"open"}}},
    createComment: async x => {
      assert.equal(x.issue_number,43);
      calls.push("create");
      comments.push({user:{login:"github-actions[bot]"},id:7,body:x.body});
    },
    updateComment: async x => {
      assert.equal(x.comment_id,7);
      calls.push("update");
      comments[1].body=x.body;
    }
  };
  const run = items => publish({rest:{issues:api},paginate:async()=>comments},{},items);
  const item = {yol:"a/index.html",tarih:"2027-01-01",kalan:14,not:"Kaynağı incele"};
  await run([]);
  await run([item]);
  await run([item]);
  await run([{...item,kalan:3}]);
  await run([]);
  await run([]);
  await run([item]);
  assert.deepEqual(calls,["create","update","update","update"]);
  assert.equal(comments[0].body,"Editör notu");
  comments.push(comments[1]);
  await assert.rejects(run([item]),/Birden fazla/);
});
