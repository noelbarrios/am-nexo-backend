import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePassword,
  formatCurrencyUSD,
  mapApiErrorMessage,
  validateEmail,
  validateOtpCode,
  validatePin,
} from './validation';

test('validateEmail validates standard email addresses', () => {
  assert.equal(validateEmail('noel13@impulsa.app'), true);
  assert.equal(validateEmail('usuario@dominio.co'), true);
  assert.equal(validateEmail('sin-arroba.com'), false);
  assert.equal(validateEmail('correo@'), false);
});

test('evaluatePassword enforces all 5 security rules', () => {
  const weak = evaluatePassword('abc123');
  assert.equal(weak.isValid, false);
  assert.equal(weak.minLength, false);
  assert.equal(weak.hasUpper, false);
  assert.equal(weak.hasSpecial, false);

  const strong = evaluatePassword('ClaveSegura#2026');
  assert.equal(strong.minLength, true);
  assert.equal(strong.hasUpper, true);
  assert.equal(strong.hasLower, true);
  assert.equal(strong.hasNumber, true);
  assert.equal(strong.hasSpecial, true);
  assert.equal(strong.isValid, true);
});

test('validatePin rejects weak sequences and non-4-digit PINs', () => {
  assert.equal(validatePin('1234').valid, false);
  assert.equal(validatePin('0000').valid, false);
  assert.equal(validatePin('1111').valid, false);
  assert.equal(validatePin('4321').valid, false);
  assert.equal(validatePin('123').valid, false);
  assert.equal(validatePin('12a4').valid, false);
  assert.equal(validatePin('7394').valid, true);
});

test('validateOtpCode requires exactly 6 digits', () => {
  assert.equal(validateOtpCode('123456'), true);
  assert.equal(validateOtpCode('12345'), false);
  assert.equal(validateOtpCode('12ab56'), false);
});

test('mapApiErrorMessage maps backend codes and 422 field errors cleanly', () => {
  const err401 = mapApiErrorMessage(401, {
    error: { code: 'pin_incorrecto', message: '' },
  });
  assert.equal(err401.code, 'pin_incorrecto');
  assert.match(err401.message, /PIN/);

  const err422 = mapApiErrorMessage(422, {
    error: {
      code: 'datos_invalidos',
      message: 'Revisa los campos',
      fields: [{ field: 'email', message: 'Correo inválido' }],
    },
  });
  assert.equal(err422.fields.length, 1);
  assert.equal(err422.fields[0].field, 'email');

  const fallback500 = mapApiErrorMessage(500, null);
  assert.match(fallback500.message, /servidor/i);
});

test('formatCurrencyUSD formats tabular dollar amounts', () => {
  assert.match(formatCurrencyUSD(0), /0[.,]00/);
  assert.match(formatCurrencyUSD(12.5), /12[.,]50/);
});
