import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPrecautionaryStatements,
  tokenizeIngredientList,
} from '../src/services/textMatch.ts';

test('separates a standard may-contain warning from confirmed ingredients', () => {
  const label = 'Ingredients: wheat flour, salt. May contain peanuts.';
  assert.deepEqual(tokenizeIngredientList(label), ['wheat flour', 'salt']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['peanuts']);
});

test('accepts a colon after may-contain wording', () => {
  const label = 'Ingredients: oats, sugar. May contain: peanuts and tree nuts.';
  assert.deepEqual(tokenizeIngredientList(label), ['oats', 'sugar']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['peanuts and tree nuts']);
});

test('recognizes allergen-first wording after a sentence boundary', () => {
  const label = 'Ingredients: wheat flour. Milk may be present.';
  assert.deepEqual(tokenizeIngredientList(label), ['wheat flour']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['milk']);
});

test('recognizes facility-processing wording', () => {
  const label = 'Ingredients: rice flour. Made in a facility that also processes peanuts.';
  assert.deepEqual(tokenizeIngredientList(label), ['rice flour']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['peanuts']);
});

test('recognizes packed-facility handling wording', () => {
  const label = 'Ingredients: cocoa, sugar. Packed in a facility that also handles milk.';
  assert.deepEqual(tokenizeIngredientList(label), ['cocoa', 'sugar']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['milk']);
});

test('recognizes shared-equipment wording', () => {
  const label = 'Ingredients: corn, salt. Processed on shared equipment with soy.';
  assert.deepEqual(tokenizeIngredientList(label), ['corn', 'salt']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['soy']);
});

test('collects multiple precautionary clauses without adding them to ingredients', () => {
  const label = 'Ingredients: rice, salt. May contain peanuts. May be present: sesame.';
  assert.deepEqual(tokenizeIngredientList(label), ['rice', 'salt']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['peanuts', 'sesame']);
});

test('supports newline-separated allergen-first warnings', () => {
  const label = 'Ingredients: wheat flour, salt\nMilk may be present';
  assert.deepEqual(tokenizeIngredientList(label), ['wheat flour', 'salt']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['milk']);
});

test('stops ingredient parsing at the Nutrition Facts panel', () => {
  const label = 'Ingredients: oats, salt. May contain peanuts.\nNutrition Facts\nSodium 210mg';
  assert.deepEqual(tokenizeIngredientList(label), ['oats', 'salt']);
  assert.deepEqual(extractPrecautionaryStatements(label), ['peanuts']);
});
