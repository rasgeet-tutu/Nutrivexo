import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupCosmeticByBarcode } from '../src/services/openBeautyFacts.ts';

test('uses the Nutrivexo repository URL in the Open Beauty Facts user agent', async (t) => {
  let requestUrl = '';
  let requestHeaders;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requestUrl = String(url);
    requestHeaders = init.headers;
    return new Response(JSON.stringify({ code: '12345678', status: 0 }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  const result = await lookupCosmeticByBarcode('12345678');
  assert.equal(result.found, false);
  assert.equal(result.networkError, undefined);
  assert.match(requestUrl, /world\.openbeautyfacts\.org\/api\/v2\/product\/12345678\.json$/);
  assert.match(requestHeaders['User-Agent'], /github\.com\/rasgeet-tutu\/Nutrivexo/);
});

test('distinguishes service errors from products not found', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response('temporarily unavailable', { status: 503 })
  );

  const result = await lookupCosmeticByBarcode('12345678');
  assert.deepEqual(result, { found: false, networkError: true });
});

test('maps and trims product details from a successful lookup', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(
      JSON.stringify({
        code: '12345678',
        status: 1,
        product: {
          product_name: '  Gentle cleanser  ',
          brands: ' Example Brand, Another Brand ',
          categories: ' Face cleansers, Skin care ',
          ingredients_text_en: ' Aqua, Glycerin ',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );

  const result = await lookupCosmeticByBarcode('12345678');
  assert.deepEqual(result, {
    found: true,
    productName: 'Gentle cleanser',
    brand: 'Example Brand',
    category: 'Face cleansers',
    ingredientsText: 'Aqua, Glycerin',
  });
});
