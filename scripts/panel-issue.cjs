'use strict';

const mark = '<!-- panel-freshness-v1 -->';
const title = 'Analiz panelleri · revizyon ve güncellik denetimi';

module.exports = async function track({github, context, result}) {
  if (context.ref !== 'refs/heads/main' || !['success','failure'].includes(result)) return;
  // A push checks the repository only. Recovery requires a full live check.
  if (result === 'success' && !['schedule','workflow_dispatch'].includes(context.eventName)) return;
  const repo = context.repo;
  const issues = github.rest.issues;
  const records = await github.paginate(issues.listForRepo, {
    ...repo, state: 'all', creator: 'github-actions[bot]', per_page: 100
  });
  const owned = records.filter(i => !i.pull_request && i.user?.login === 'github-actions[bot]'
    && i.body?.startsWith(mark));
  const open = owned.filter(i => i.state === 'open');
  if (open.length > 1) throw Error('Birden fazla açık panel takip kaydı var');
  const item = open[0] || owned[0];
  const url = context.serverUrl + '/' + repo.owner + '/' + repo.repo + '/actions/runs/' + context.runId;
  if (result === 'success') {
    if (open.length) await issues.update({...repo, issue_number: item.number, state: 'closed',
      state_reason: 'completed', body: item.body + '\n\n[Canlı denetim geçti](' + url + ')'});
    return;
  }
  const body = mark + '\nÜcret, SGK, vergi ve birikim panellerinin ortak denetimi tamamlanamadı. ' +
    'Başarısız adımı [çalıştırma kaydında](' + url + ') inceleyin.\n\n' +
    'Canlı denetim başarıyla tamamlandığında bu kayıt otomatik kapanır.';
  if (!item) await issues.create({...repo, title, body});
  else if (!open.length || item.body !== body) {
    await issues.update({...repo, issue_number: item.number, state: 'open', body});
  }
};
