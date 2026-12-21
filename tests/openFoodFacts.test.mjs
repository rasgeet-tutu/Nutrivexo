import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupProductByBarcode } from '../src/services/openFoodFacts.ts';

test('requests the scanned barcode with the Nutrivexo app identification header', async (t) => {
  let requestUrl = '';
  let requestHeaders;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requestUrl = String(url);
    requestHeaders = init.headers;
    return new Response(JSON.stringify({ code: '0123456789012', status: 0 }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const result = await lookupProductByBarcode('0123456789012');
  assert.deepEqual(result, { found: false });
  assert.match(requestUrl, /world\.openfoodfacts\.org\/api\/v2\/product\/0123456789012\.json$/);
  assert.match(requestHeaders['User-Agent'], /github\.com\/rasgeet-tutu\/Nutrivexo/);
});

test('maps per-100-gram nutrition values and converts sodium grams to milligrams', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({
        code: '12345678',
        status: 1,
        product: {
          product_name: '  Oat biscuits ',
          brands: ' Example Foods, Other Brand ',
          categories: ' Biscuits, Snacks ',
          ingredients_text_en: ' Oats, flour, salt ',
          nutriments: {
            'energy-kcal_100g': 450,
            fat_100g: 18,
            'saturated-fat_100g': 4,
            sodium_100g: 0.32,
            carbohydrates_100g: 65,
            sugars_100g: 12,
            proteins_100g: 8,
            fiber_100g: 6,
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );

  const result = await lookupProductByBarcode('12345678');
  assert.equal(result.found, true);
  assert.equal(result.productName, 'Oat biscuits');
  assert.equal(result.brand, 'Example Foods');
  assert.equal(result.category, 'Biscuits');
  assert.equal(result.ingredientsText, 'Oats, flour, salt');
  assert.deepEqual(result.nutritionFacts, {
    servingSize: 'Per 100 g',
    calories: 450,
    totalFat: 18,
    saturatedFat: 4,
    sodium: 320,
    totalCarbohydrates: 65,
    sugars: 12,
    addedSugars: undefined,
    protein: 8,
    fiber: 6,
  });
});

test('keeps nutrition values on a single per-serving basis', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({
        code: '12345678',
        status: 1,
        product: {
          product_name: 'Example',
          serving_size: '30 g',
          nutriments: {
            'energy-kcal_serving': 135,
            'energy-kcal_100g': 450,
            fat_100g: 18,
            sodium_serving: 0.09,
            sodium_100g: 0.3,
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );

  const result = await lookupProductByBarcode('12345678');
  assert.equal(result.nutritionFacts.servingSize, '30 g');
  assert.equal(result.nutritionFacts.calories, 135);
  assert.equal(result.nutritionFacts.totalFat, undefined);
  assert.equal(result.nutritionFacts.sodium, 90);
});

test('uses salt as an approximate sodium source when sodium is absent', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({
        code: '12345678',
        status: 1,
        product: { nutriments: { salt_100g: 1.5 } },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );

  const result = await lookupProductByBarcode('12345678');
  assert.equal(result.nutritionFacts.sodium, 600);
});

test('distinguishes a missing barcode from a product database service error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('unavailable', { status: 503 }));
  assert.deepEqual(await lookupProductByBarcode('12345678'), {
    found: false,
    networkError: true,
  });
});

test('treats malformed API JSON as a recoverable lookup failure', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response('{not-json', { status: 200, headers: { 'Content-Type': 'application/json' } })
  );
  assert.deepEqual(await lookupProductByBarcode('12345678'), {
    found: false,
    networkError: true,
  });
});
