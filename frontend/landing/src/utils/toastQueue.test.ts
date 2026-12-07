import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dismissToastItem,
  enqueueToast,
  MAX_VISIBLE_TOASTS,
  TOAST_AUTO_DISMISS_MS,
  type ToastMessage,
} from './toastQueue';

test('TOAST_AUTO_DISMISS_MS is 4000ms', () => {
  assert.equal(TOAST_AUTO_DISMISS_MS, 4000);
});

test('enqueueToast stacks multiple toasts and caps at MAX_VISIBLE_TOASTS', () => {
  let list: ToastMessage[] = [];
  for (let i = 1; i <= 7; i += 1) {
    list = enqueueToast(list, {
      id: `t-${i}`,
      type: i % 2 === 0 ? 'warning' : 'success',
      message: `Mensaje ${i}`,
      createdAt: i * 100,
    });
  }
  assert.equal(list.length, MAX_VISIBLE_TOASTS);
  assert.equal(list[0].id, 't-7');
  assert.equal(list[4].id, 't-3');
});

test('dismissToastItem removes only the matching toast id', () => {
  const list: ToastMessage[] = [
    { id: 'a', type: 'info', message: 'Info', createdAt: 1 },
    { id: 'b', type: 'error', message: 'Error', createdAt: 2 },
  ];
  const next = dismissToastItem(list, 'a');
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 'b');
});
