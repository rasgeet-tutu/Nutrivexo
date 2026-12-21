import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENT_DATABASE } from '../src/data/ingredients.ts';
import { isFuzzyMatch, tokenizeIngredientList } from '../src/services/textMatch.ts';

test('ingredient catalogue includes common regional E-number aliases', () => {
  const aliases = INGREDIENT_DATABASE.flatMap((ingredient) => ingredient.aliases.map((alias) => alias.toLowerCase()));
  for (const alias of ['e330', 'e331', 'e410', 'e466', 'e481', 'e551', 'e160b']) {
    assert.ok(aliases.includes(alias), `expected catalogue alias ${alias}`);
  }
});

test('tokenizes multi-word ingredient phrases and preserves unknown terms', () => {
  assert.deepEqual(
    tokenizeIngredientList('Ingredients: sodium stearoyl lactylate, mystery botanical blend, salt.'),
    ['sodium stearoyl lactylate', 'mystery botanical blend', 'salt']
  );
});

test('uses conservative OCR glyph substitutions for fuzzy matching', () => {
  assert.equal(isFuzzyMatch('s0dium benzoate', 'sodium benzoate'), true);
  assert.equal(isFuzzyMatch('xy', 'zz'), false);
});
