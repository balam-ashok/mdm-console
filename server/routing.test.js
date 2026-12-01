import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveUpstream, deriveHosts, isValidPod, normalizeHost, buildUpstreamHeaders } from './routing.js';

const POD = 'dm1-us.informaticacloud.com';

test('derives the four hosts', () => {
  assert.deepEqual(deriveHosts(POD, 'usw1'), {
    loginHost: POD,
    apiHost: 'usw1-mdm.dm1-us.informaticacloud.com',
    saasHost: 'usw1.dm1-us.informaticacloud.com',
    caiHost: 'usw1-cai.dm1-us.informaticacloud.com',
  });
});

test('routes each prefix', () => {
  assert.deepEqual(resolveUpstream('/auth/identity-service/api/v1/Login', POD, 'usw1'),
    { host: POD, path: '/identity-service/api/v1/Login' });
  assert.deepEqual(resolveUpstream('/api/business-entity/public/api/v1/entity/x?a=1', POD, 'usw1'),
    { host: 'usw1-mdm.' + POD, path: '/business-entity/public/api/v1/entity/x?a=1' });
  assert.deepEqual(resolveUpstream('/saas/public/core/v3/users', POD, 'usw1'),
    { host: 'usw1.' + POD, path: '/saas/public/core/v3/users' });
  assert.deepEqual(resolveUpstream('/saas/cdiinsights-service/api/v1/current/Orgs', POD, 'usw1'),
    { host: 'usw1.' + POD, path: '/cdiinsights-service/api/v1/current/Orgs' });
  assert.deepEqual(resolveUpstream('/cai/active-bpel/restadmin/processes', POD, 'usw1'),
    { host: 'usw1-cai.' + POD, path: '/active-bpel/restadmin/processes' });
  assert.equal(resolveUpstream('/etc/passwd', POD, 'usw1'), null);
});

test('only allows informaticacloud.com pods', () => {
  assert.ok(isValidPod(POD));
  assert.ok(!isValidPod('evil.com'));
  assert.ok(!isValidPod('informaticacloud.com.evil.com'));
  assert.equal(normalizeHost('https://DM1-US.informaticacloud.com/path'), POD);
});

test('fans the session header out and drops cookies', () => {
  const h = buildUpstreamHeaders({ 'x-infa-session': 'abcDEF123456', cookie: 'x=1', 'content-type': 'application/json' });
  assert.equal(h['IDS-SESSION-ID'], 'abcDEF123456');
  assert.equal(h['INFA-SESSION-ID'], 'abcDEF123456');
  assert.equal(h.icSessionId, 'abcDEF123456');
  assert.equal(h.cookie, undefined);
  assert.equal(h['content-type'], 'application/json');
});
