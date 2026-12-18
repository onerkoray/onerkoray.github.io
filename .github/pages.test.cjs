'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {verify, deploy} = require('./pages.cjs');
const env = {ARTIFACT_ID:'17235129471', GITHUB_RUN_ATTEMPT:'2'};
const context = {repo:{owner:'test',repo:'site'}, runId:50318919845, sha:'abcdef'};
const item = {id:Number(env.ARTIFACT_ID), name:'github-pages-50318919845-2',
  workflow_run:{id:context.runId,head_sha:context.sha}, expired:false, size_in_bytes:100};
const skip = async () => {};
const responseError = status => Object.assign(new Error('request'),{status});

function setup(data = item, states = ['succeed']) {
  const posts = [], outputs = [], reads = [];
  let tokens = 0;
  const api = {
    context,
    core:{info(){},getIDToken:async()=>{tokens++;return 'test-token'},setOutput:(...args)=>outputs.push(args)},
    github:{
      rest:{actions:{getArtifact:async ({artifact_id})=>{
        reads.push(artifact_id);
        const next = Array.isArray(data) ? data.shift() : data;
        if (next instanceof Error) throw next;
        return {data:next};
      }}},
      request:async (route,body)=>{
        if (route.startsWith('POST ')) {
          posts.push(body.artifact_id);
          if (states[0]==='reject') throw Error(body.oidc_token);
          return {data:{id:'d1',page_url:'https://example.org/'}};
        }
        assert.equal(body.deployment_id,'d1');
        assert.ok(states.length);
        const status = states.shift();
        if (status instanceof Error) throw status;
        return {data:{status}};
      }
    }
  };
  return {api,posts,outputs,reads,tokens:()=>tokens};
}

test('geç görünen paket, boş boyut ve geçici durum hatası tek yayına gider',async()=>{
  const t=setup([responseError(404),responseError(503),{...item,size_in_bytes:0},item],
    [responseError(502),'building','succeed']);
  await deploy(t.api,env,skip);
  assert.deepEqual(t.reads,Array(4).fill(item.id));
  assert.deepEqual(t.posts,[item.id]);
  assert.deepEqual(t.outputs,[['page_url','https://example.org/']]);
});

test('eski deneme, başka çalışma, farklı commit, bozuk veya silinmiş paket reddedilir',async()=>{
  for(const change of [{name:'github-pages-50318919845-1'},{id:item.id-1},{expired:true},
    {workflow_run:{id:1,head_sha:context.sha}},{workflow_run:{id:context.runId,head_sha:'old'}},{size_in_bytes:0}]){
    const t=setup({...item,...change});
    await assert.rejects(deploy(t.api,env,skip),/Paket|paket/);
    assert.equal(t.tokens(),0);
    assert.equal(t.posts.length,0);
  }
  for (const id of ['','0','invalid']) {
    await assert.rejects(verify(setup().api,{...env,ARTIFACT_ID:id},skip),/kimliği/);
  }
});

test('kalıcı hata ve görünmeyen paket sınırlı sayıda okunur',async()=>{
  for (const [status,count] of [[403,1],[404,7]]) {
    const t=setup(responseError(status));
    await assert.rejects(deploy(t.api,env,skip));
    assert.equal(t.reads.length,count);
    assert.equal(t.tokens(),0);
  }
});

test('başarısız bir yayın tekrarlanmaz, URL ve belirteç yazılmaz',async()=>{
  for (const state of ['reject','deployment_content_failed']) {
    const t=setup(item,[state]);
    await assert.rejects(deploy(t.api,env,skip),err=>/Pages/.test(err.message)&&!err.message.includes('test-token'));
    assert.deepEqual(t.posts,[item.id]);
    assert.equal(t.outputs.length,0);
  }
});
