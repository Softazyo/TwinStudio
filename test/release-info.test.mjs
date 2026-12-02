// The update check and the GitHub feedback link (release-info.mjs). GitHub is never called: fetch is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareVersions, githubRepo, isReleasePage, isRepo, isUpdateSetting, issueLink, issueLinkLimit, latestRelease, parseVersion } from '../release-info.mjs';

const repo = 'example/TwinStudio';
function answer(list, { status = 200, length } = {}) {
  const body = new TextEncoder().encode(JSON.stringify(list));
  return async (url, options) => {
    answer.last = { url, options };
    return new Response(body, { status, headers: length === undefined ? {} : { 'content-length': String(length) } });
  };
}

test('versions compare the semantic-version way, betas before their release', () => {
  assert.deepEqual(parseVersion('v1.2.3-beta.4'), { major: 1, minor: 2, patch: 3, pre: ['beta', '4'] });
  for (const bad of ['', '1.2', '1.2.3.4', 'v1.2.x', '1.2.3-', '1.2.3-be ta', '1.2.3-a..b', null]) assert.equal(parseVersion(bad), undefined, String(bad));
  const order = ['0.1.0-alpha', '0.1.0-alpha.1', '0.1.0-beta', '0.1.0-beta.2', '0.1.0-beta.10', '0.1.0', '0.1.1', '0.2.0', '1.0.0-rc.1', '1.0.0', '1.10.0'];
  for (let i = 0; i < order.length - 1; i++) {
    assert.equal(compareVersions(order[i], order[i + 1]), -1, order[i] + ' < ' + order[i + 1]);
    assert.equal(compareVersions(order[i + 1], order[i]), 1);
  }
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0);
});

test('the repository and setting checks refuse anything else', () => {
  assert.equal(isRepo('owner/TwinStudio'), true);
  for (const bad of ['', 'owner', 'owner/', '/name', 'own er/name', 'owner/na/me', 'owner/..', '-owner/name', 'owner/name?x', 'https://github.com/o/n']) assert.equal(isRepo(bad), false, bad);
  assert.equal(githubRepo === '' || isRepo(githubRepo), true, 'githubRepo is empty or a repository');
  assert.deepEqual(['ask', 'on', 'off', 'yes', undefined].map(isUpdateSetting), [true, true, true, false, false]);
});

test('the update check finds the newest newer release and builds its page itself', async () => {
  const list = [
    { tag_name: 'v0.3.0', draft: true, name: 'draft', body: '' },
    { tag_name: 'v0.2.0', draft: false, name: 'Second', body: 'Faster builds.\r\n‮Sneaky\u0007', html_url: 'https://evil.example/' },
    { tag_name: 'v0.1.5', draft: false, name: 'Older', body: '' },
    { tag_name: 'nonsense', draft: false },
    null,
  ];
  const found = await latestRelease({ repo, current: '0.1.0-beta.1', fetch: answer(list) });
  assert.deepEqual(found, { version: '0.2.0', url: 'https://github.com/example/TwinStudio/releases/tag/v0.2.0', name: 'Second', notes: 'Faster builds.\nSneaky' });
  assert.equal(answer.last.url, 'https://api.github.com/repos/example/TwinStudio/releases?per_page=10');
  assert.equal(answer.last.options.redirect, 'error');
  assert.equal(answer.last.options.credentials, 'omit');
  assert.equal(answer.last.options.headers['User-Agent'], 'TwinStudio-update-check', 'a generic client name, nothing about the owner');
  assert.equal(isReleasePage(repo, found.url), true);
  assert.equal(isReleasePage(repo, 'https://evil.example/'), false);
  assert.equal(isReleasePage(repo, 'https://github.com/other/TwinStudio/releases/tag/v1.0.0'), false);
});

test('pre-releases count only for beta copies, and nothing newer means no card', async () => {
  const list = [{ tag_name: 'v1.1.0-beta.1', draft: false }, { tag_name: 'v1.0.1', draft: false }];
  assert.equal((await latestRelease({ repo, current: '1.0.0', fetch: answer(list) })).version, '1.0.1');
  assert.equal((await latestRelease({ repo, current: '0.9.0', fetch: answer(list) })).version, '1.1.0-beta.1');
  assert.equal(await latestRelease({ repo, current: '1.0.1', fetch: answer(list) }), undefined);
  assert.equal(await latestRelease({ repo, current: '2.0.0', fetch: answer([]) }), undefined);
});

test('a refused, oversized or odd answer is a failure, not a release', async () => {
  await assert.rejects(latestRelease({ repo, current: '0.1.0', fetch: answer([], { status: 403 }) }));
  await assert.rejects(latestRelease({ repo, current: '0.1.0', fetch: answer([], { length: 5 * 1024 * 1024 }) }));
  await assert.rejects(latestRelease({ repo, current: '0.1.0', fetch: answer({ message: 'x' }) }));
  const big = [{ tag_name: 'v9.0.0', body: 'x'.repeat(2048) }];
  await assert.rejects(latestRelease({ repo, current: '0.1.0', fetch: answer(big), limits: { bytes: 1000, timeout: 1000, notes: 10, name: 10 } }));
  await assert.rejects(latestRelease({ repo: 'not a repo', current: '0.1.0', fetch: answer([]) }));
});

test('feedback opens GitHub\'s form with the fields filled in, and long details go to the clipboard instead', () => {
  const short = issueLink({ repo, type: 'bug', title: 'Play & stop', details: 'It "crashed"\nآسف', version: '0.1.0', system: 'Windows 10.0 (x64), language ar' });
  assert.equal(short.cut, false);
  const url = new URL(short.url);
  assert.equal(url.origin + url.pathname, 'https://github.com/example/TwinStudio/issues/new');
  assert.deepEqual(Object.fromEntries(url.searchParams), { template: 'bug_report.yml', title: 'Play & stop', version: '0.1.0', system: 'Windows 10.0 (x64), language ar', details: 'It "crashed"\nآسف' });
  assert.equal(new URL(issueLink({ repo, type: 'feature', title: 't', details: 'd' }).url).searchParams.get('template'), 'feature_request.yml');
  const long = issueLink({ repo, type: 'feature', title: 'Long', details: 'تفاصيل '.repeat(1000), version: '0.1.0' });
  assert.equal(long.cut, true);
  assert.ok(long.url.length <= issueLinkLimit);
  assert.equal(new URL(long.url).searchParams.has('details'), false);
  assert.throws(() => issueLink({ repo: '', type: 'bug', title: 't', details: 'd' }));
  assert.throws(() => issueLink({ repo, type: 'other', title: 't', details: 'd' }));
});
