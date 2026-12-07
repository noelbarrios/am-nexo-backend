import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRST_VISIT_SPLASH_MS,
  getSplashDurationMs,
  RETURNING_VISIT_SPLASH_MS,
} from './splash';

test('getSplashDurationMs returns 1500ms on first visit', () => {
  assert.equal(getSplashDurationMs('', false), FIRST_VISIT_SPLASH_MS);
  assert.equal(getSplashDurationMs('', false), 1500);
});

test('getSplashDurationMs returns 500ms for returning visitors', () => {
  assert.equal(getSplashDurationMs('', true), RETURNING_VISIT_SPLASH_MS);
  assert.equal(getSplashDurationMs('', true), 500);
});

test('getSplashDurationMs skips splash when autostart=1', () => {
  assert.equal(getSplashDurationMs('?autostart=1', false), 0);
  assert.equal(getSplashDurationMs('?autostart=1', true), 0);
});
