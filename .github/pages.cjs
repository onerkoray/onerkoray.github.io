'use strict';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Adı tarayarak arama yapma. Aynı çalıştırmanın önceki denemeleri de listelenir.
async function verify({github, context, core}, env = process.env, wait = sleep) {
  const id = Number(env.ARTIFACT_ID);
  const name = `github-pages-${context.runId}-${env.GITHUB_RUN_ATTEMPT}`;
  if (!Number.isSafeInteger(id) || id <= 0 || !/^[1-9]\d*$/.test(env.GITHUB_RUN_ATTEMPT)) {
    throw Error('Paket kimliği veya deneme numarası geçersiz');
  }
  const delays = [0, 1000, 2000, 4000, 8000, 16000, 20000];
  for (const delay of delays) {
    if (delay) await wait(delay);
    let item;
    try {
      const response = await github.rest.actions.getArtifact({
        ...context.repo, artifact_id: id, request: {timeout: 10000}
      });
      item = response.data;
    } catch (err) {
      if (![404, 408, 429, 500, 502, 503, 504].includes(err.status)) throw err;
      core.info(`Paket bekleniyor (${err.status}): ${id}`);
      continue;
    }
    if (item.id !== id || item.name !== name || item.workflow_run?.id !== context.runId ||
        item.workflow_run.head_sha !== context.sha || item.expired !== false) {
      throw Error('Paket bu denemeye ait değil veya süresi dolmuş');
    }
    if (item.size_in_bytes > 0) {
      core.info(`Doğrulandı: ${name} (#${id}, ${item.size_in_bytes} bayt)`);
      return id;
    }
  }
  throw Error(`Yüklenen paket hazır değil: ${name} (#${id})`);
}

async function deploy(api, env = process.env, wait = sleep) {
  const {github, context, core} = api;
  const id = await verify(api, env, wait);
  const base = '/repos/{owner}/{repo}/pages/deployments';
  const token = await core.getIDToken();
  let deployment;
  // POST yanıtı kaybolursa ikinci bir yayın oluşturma. Yalnızca okumalar tekrarlanır.
  try {
    const result = await github.request('POST ' + base, {
      ...context.repo, artifact_id: id, pages_build_version: context.sha,
      oidc_token: token, request: {timeout: 30000}
    });
    deployment = result.data;
  } catch (err) {
    // İstek gövdesi OIDC belirteci içerir.
    throw Error(`Pages dağıtımı başlatılamadı (HTTP ${err.status ?? 'ağ hatası'})`);
  }
  const deployment_id = deployment.id || deployment.status_url?.split('/').pop() || context.sha;
  const route = base + '/{deployment_id}';
  const params = {...context.repo, deployment_id, request:{timeout: 10000}};
  const deadline = Date.now() + 600000;
  for (let poll = 0; Date.now() < deadline; poll++) {
    await wait(Math.min(10000, 2000 * (poll + 1)));
    let status;
    try {
      const result = await github.request('GET ' + route, params);
      status = result.data.status;
    } catch (err) {
      if ([404, 408, 429, 500, 502, 503, 504].includes(err.status)) continue;
      throw err;
    }
    if (status === 'succeed') {
      core.setOutput('page_url', deployment.page_url);
      return;
    }
    if (['deployment_failed','deployment_content_failed','deployment_lost','cancelled','canceled','failed'].includes(status)) {
      throw Error(`Pages dağıtımı başarısız: ${status}`);
    }
  }
  await github.request('POST ' + route + '/cancel', params);
  throw Error('Pages dağıtımı zaman aşımına uğradı');
}

module.exports = {verify, deploy};
