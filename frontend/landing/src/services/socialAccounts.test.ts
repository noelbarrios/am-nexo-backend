import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNT_AGE_OPTIONS,
  formatAllowedActionsEs,
} from '../types/socialAccounts';
import { sandboxStore } from '../../server/sandboxStore';

test('ACCOUNT_AGE_OPTIONS matches FastAPI security_levels configuration', () => {
  assert.equal(ACCOUNT_AGE_OPTIONS.length, 4);
  const byAge = Object.fromEntries(ACCOUNT_AGE_OPTIONS.map((o) => [o.value, o.previewLevel]));
  assert.equal(byAge.lt_1m.color, 'red');
  assert.equal(byAge.lt_1m.daily_total_max, 10);
  assert.equal(byAge.m1_3.color, 'yellow');
  assert.equal(byAge.m1_3.daily_total_max, 25);
  assert.equal(byAge.m3_6.color, 'green');
  assert.equal(byAge.m3_6.daily_total_max, 50);
  assert.equal(byAge.gt_6m.color, 'blue');
  assert.equal(byAge.gt_6m.daily_total_max, 100);
});

test('formatAllowedActionsEs translates all backend action identifiers', () => {
  const translated = formatAllowedActionsEs([
    'view',
    'like',
    'follow',
    'page_like',
    'subscribe',
    'connection',
    'comment',
  ]);
  assert.deepEqual(translated, [
    'Ver contenido',
    'Dar like',
    'Seguir cuenta',
    'Like a página',
    'Suscribirse',
    'Conectar',
    'Comentar',
  ]);
});

test('sandboxStore enforces max 2 accounts per platform, pause/resume, and 48h cooldown', () => {
  // Register and verify a fresh test user
  const email = `social.test.${Date.now()}@impulsa.app`;
  const reg = sandboxStore.handleRequest('POST', '/auth/register', {
    email,
    password: 'Clave#2026!Segura',
    invitation_code: 'IMPULSA2026',
    display_name: 'Tester',
    country: 'CO',
    timezone: 'America/Bogota',
  });
  assert.equal(reg.status, 201);

  const ver = sandboxStore.handleRequest('POST', '/auth/verify-email', {
    email,
    code: '123456',
  });
  assert.equal(ver.status, 200);
  const setupToken = (ver.body as { setup_token: string }).setup_token;

  const setup = sandboxStore.handleRequest('POST', '/auth/setup-2fa', {
    setup_token: setupToken,
    pin: '8492',
    pin_confirm: '8492',
    device: { fingerprint: 'test-device-123456' },
  });
  assert.equal(setup.status, 201);
  const token = (setup.body as { access_token: string }).access_token;

  // User starts with 1 Instagram account; connecting 2nd succeeds
  const ig2 = sandboxStore.handleRequest(
    'POST',
    '/social-accounts/connect',
    { platform: 'instagram', username: 'second_ig_account', declared_age: 'gt_6m' },
    token,
  );
  assert.equal(ig2.status, 201);
  const ig2Id = (ig2.body as { id: string }).id;

  // Connecting 3rd Instagram account fails with max_cuentas_por_red
  const ig3 = sandboxStore.handleRequest(
    'POST',
    '/social-accounts/connect',
    { platform: 'instagram', username: 'third_ig_account', declared_age: 'lt_1m' },
    token,
  );
  assert.equal(ig3.status, 400);
  assert.equal((ig3.body as { error: { code: string } }).error.code, 'max_cuentas_por_red');

  // Pause and resume
  const paused = sandboxStore.handleRequest(
    'POST',
    `/social-accounts/${ig2Id}/pause`,
    { hours: 24, reason: 'Descanso' },
    token,
  );
  assert.equal(paused.status, 200);
  assert.equal((paused.body as { status: string }).status, 'paused');

  const resumed = sandboxStore.handleRequest(
    'POST',
    `/social-accounts/${ig2Id}/resume`,
    {},
    token,
  );
  assert.equal(resumed.status, 200);
  assert.equal((resumed.body as { status: string }).status, 'active');

  // Unlink then attempt immediate re-link -> cooldown_revinculacion
  const unlinked = sandboxStore.handleRequest(
    'DELETE',
    `/social-accounts/${ig2Id}`,
    {},
    token,
  );
  assert.equal(unlinked.status, 200);

  const relink = sandboxStore.handleRequest(
    'POST',
    '/social-accounts/connect',
    { platform: 'instagram', username: 'second_ig_account', declared_age: 'gt_6m' },
    token,
  );
  assert.equal(relink.status, 400);
  assert.equal((relink.body as { error: { code: string } }).error.code, 'cooldown_revinculacion');
});
