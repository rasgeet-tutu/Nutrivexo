import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRecognizedText } from '../src/services/ocr.ts';

test('returns text when the recognizer returns a plain string', () => {
  assert.equal(extractRecognizedText('Ingredients: oats, salt'), 'Ingredients: oats, salt');
});

test('returns text when the recognizer returns a result object', () => {
  assert.equal(extractRecognizedText({ text: 'Ingredients: oats, salt' }), 'Ingredients: oats, salt');
});

test('returns an empty string for missing or unsupported result shapes', () => {
  assert.equal(extractRecognizedText(null), '');
  assert.equal(extractRecognizedText(undefined), '');
  assert.equal(extractRecognizedText({ blocks: [] }), '');
  assert.equal(extractRecognizedText({ text: 42 }), '');
});
