'use strict';
const assert = require('node:assert/strict');
const track = require('./panel-issue.cjs');

async function test(live) {
  const context = {ref:'refs/heads/main', eventName:'schedule', repo:{owner:'test',repo:'test'},
    serverUrl:'https://github.com', runId:1};
  const user = {login:'github-actions[bot]'};
  const records = [{number:1,user,body:live ? '<!-- panel-freshness-v1 -->' : '<!-- weekly-live-quality-v1 -->',state:'open'}];
  let writes = 0;
  const github = {
    paginate: async () => records,
    rest:{issues:{
      create: async data => { writes++; records.push({...data,user,number:2,state:'open'}); },
      update: async data => {
        assert.equal(data.issue_number,2);
        writes++;
        Object.assign(records[1],data);
      }
    }}
  };
  const run = result => track({github,context,result,live});
  await run('success');
  context.ref='refs/heads/test';
  await run('failure');
  assert.equal(writes,0);
  context.ref='refs/heads/main';
  if (live) {
    context.eventName='push';
    await run('failure');
    assert.equal(writes,0);
    context.eventName='schedule';
  }
  await run('failure');
  await run('failure');
  assert.equal(writes,1);
  const item=records[1];
  assert.equal(item.body.startsWith(live ? '<!-- weekly-live-quality-v1 -->' : '<!-- panel-freshness-v1 -->'),true);
  records.push({...item,number:3,user:{login:'other'}},{...item,number:4,pull_request:{}});
  context.runId++;
  await run('failure');
  assert.match(item.body,/runs\/2/);
  await run('cancelled');
  context.eventName='push';
  await run('success');
  assert.equal(writes,2);
  assert.equal(item.state,'open');
  context.eventName='workflow_dispatch';
  await run('success');
  await run('success');
  assert.equal(item.state,'closed');
  assert.equal(writes,3);
  context.runId++;
  await run('failure');
  assert.equal(item.state,'open');
  assert.equal(writes,4);
  assert.equal(records.length,4);
  console.log('Tek takip kaydı, tekrar, tam denetimle kapanış ve yeniden açılış geçti');
}
test(false).then(()=>test(true)).catch(error=>{console.error(error);process.exitCode=1;});
