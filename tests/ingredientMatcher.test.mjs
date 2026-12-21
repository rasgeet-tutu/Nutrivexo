import test from 'node:test';
import assert from 'node:assert/strict';
import { matchIngredients } from '../src/services/ingredientMatcher.ts';
import { isFuzzyMatch } from '../src/services/textMatch.ts';

test('matches common EU additive codes and regional aliases', () => {
  const result = matchIngredients('Ingredients: citric acid (E330), annatto extract, silica.');
  const ids = result.matched.map((item) => item.ingredient.id);
  assert.ok(ids.includes('citric-acid'));
  assert.ok(ids.includes('annatto'));
  assert.ok(ids.includes('silicon-dioxide'));
  assert.deepEqual(result.unmatchedTerms, []);
});

test('recovers a multi-word additive split by OCR whitespace', () => {
  const result = matchIngredients('Ingredients: sodium stearoyl, lactylate, salt.');
  assert.ok(result.matched.some((item) => item.ingredient.id === 'sodium-stearoyl-lactylate'));
});

test('uses conservative OCR glyph substitutions for fuzzy matching', () => {
  assert.equal(isFuzzyMatch('s0dium benzoate', 'sodium benzoate'), true);
  assert.equal(isFuzzyMatch('xy', 'zz'), false);
});

test('keeps unknown label terms visible as unmatched', () => {
  const result = matchIngredients('Ingredients: mystery botanical blend, salt.');
  assert.ok(result.unmatchedTerms.includes('mystery botanical blend'));
  assert.ok(result.matched.some((item) => item.ingredient.id === 'salt'));
});
