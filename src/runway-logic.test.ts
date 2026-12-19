import test from 'node:test';
import assert from 'node:assert/strict';
import { NATIVE_CATALOG } from './catalog';
import {
  addItemsToBag,
  buildVariantIndex,
  CLASSIC_PHONE,
  computeBagCount,
  computeBagSubtotal,
  computeClassicPose,
  computeFootOffset,
  computeModelHeight,
  computeRingBodyCount,
  computeRingPose,
  formatMoneyUSD,
  formatShortlistText,
  sanitizeBagEntries,
  shortestDelta,
  validateCatalog,
} from './runway-logic';

test('ring body count doubles 6 looks to 12 bodies', () => {
  assert.equal(computeRingBodyCount(6), 12);
});

test('shortestDelta picks shortest loop direction around 6 looks', () => {
  assert.equal(shortestDelta(1, 0, 6), 1);
  assert.equal(shortestDelta(5, 0, 6), -1);
  assert.equal(shortestDelta(0, 5, 6), 1);
  assert.equal(shortestDelta(3, 0, 6), 3);
  assert.equal(shortestDelta(4, 0, 6), -2);
});

test('ring pose matches exact slot table at desktop 1000x700', () => {
  const opts = {
    bodyCount: 12,
    cur: 0,
    W: 1000,
    H: 700,
    isMobile: false,
    still: true,
    fs: 1.08,
    useBlur: true,
  };
  const front = computeRingPose({ ...opts, bodyIndex: 0 });
  assert.equal(front.scale, 1.08);
  assert.equal(front.x, 500);
  assert.equal(front.blur, 0);
  assert.equal(front.opacity, 0); // hero shown at rest
  assert.equal(front.zIndex, 1080);

  const frontMoving = computeRingPose({ ...opts, bodyIndex: 0, still: false });
  assert.equal(frontMoving.opacity, 1);

  const s1 = computeRingPose({ ...opts, bodyIndex: 1 });
  assert.ok(Math.abs(s1.scale - 0.952) < 0.002);
  assert.ok(Math.abs(s1.x - 795) < 2);
  assert.ok(Math.abs(s1.blur - 1.8) < 0.01);
  assert.equal(s1.opacity, 1);

  const sMinus1 = computeRingPose({ ...opts, bodyIndex: 11 });
  assert.ok(Math.abs(sMinus1.x - 205) < 2);

  const s2 = computeRingPose({ ...opts, bodyIndex: 2 });
  assert.ok(Math.abs(s2.scale - 0.842) < 0.002);
  assert.ok(Math.abs(s2.blur - 3.8) < 0.01);

  const s4 = computeRingPose({ ...opts, bodyIndex: 4 });
  assert.ok(Math.abs(s4.opacity - 0.167) < 0.002);
  assert.equal(s4.blur, 6.5);

  const s5 = computeRingPose({ ...opts, bodyIndex: 5 });
  assert.equal(s5.opacity, 0);
});

test('classic phone pose places slots 0, 1, 2 cleanly', () => {
  const k0 = computeClassicPose({
    xPlace: 0,
    goal: 0,
    from: 0,
    onTrip: false,
    W: 390,
    params: CLASSIC_PHONE,
    still: true,
    useBlur: true,
  });
  assert.equal(k0.opacity, 0);
  assert.ok(Math.abs(k0.x - 117) < 0.5);

  const k1 = computeClassicPose({
    xPlace: 1,
    goal: 1,
    from: 1,
    onTrip: false,
    W: 390,
    params: CLASSIC_PHONE,
    still: true,
    useBlur: true,
  });
  assert.ok(Math.abs(k1.scale - 0.76) < 0.001);
  assert.ok(Math.abs(k1.opacity - 0.87) < 0.001);
  assert.ok(Math.abs(k1.blur - 0.9) < 0.01);
});

test('computeModelHeight respects ring and classic formulas', () => {
  assert.equal(computeModelHeight(700, 'ring', false), 600);
  assert.equal(computeModelHeight(500, 'classic', true), 458);
  assert.equal(computeModelHeight(100, 'ring', false), 200);
});

test('catalog validates and bag operations sanitize, add, subtotal and export', () => {
  const valid = validateCatalog(NATIVE_CATALOG);
  assert.equal(valid.items.length, 8);
  assert.throws(() => validateCatalog({ items: [{ id: 1 }] }));

  const sanitized = sanitizeBagEntries([
    { id: 57015167090993, quantity: 2 },
    { id: 123, quantity: 0 },
    { id: 123, quantity: 25 },
    { id: 'bad', quantity: 1 },
  ]);
  assert.deepEqual(sanitized, [{ id: 57015167090993, quantity: 2 }]);

  const index = buildVariantIndex(valid);
  const afterAdd = addItemsToBag(
    [],
    [
      { id: 57015167090993, quantity: 1 }, // Air Jordan 12 Retro size 42 ($149)
      { id: 56835911582001, quantity: 1 }, // Tshirt size S ($199)
    ],
    index
  );
  assert.equal(computeBagCount(afterAdd), 2);
  assert.throws(() => addItemsToBag(afterAdd, [{ id: 999999, quantity: 1 }], index));

  const resolved = afterAdd.map((entry) => {
    const found = index.get(entry.id)!;
    return { entry, item: found.item, variant: found.variant, size: found.variant.o[0] };
  });
  assert.equal(computeBagSubtotal(resolved), 348);
  assert.equal(formatMoneyUSD(348), '$348.00');
  const txt = formatShortlistText(resolved);
  assert.ok(txt.includes('RUNWAY — STYLING SHORTLIST'));
  assert.ok(txt.includes('Air Jordan 12 Retro · Size 42 · Quantity 1'));
  assert.ok(txt.includes('https://nike-makknzjs.myshopify.com/products/tatum-5-orbit-copy'));
});

test('computeFootOffset detects transparent padding at bottom', () => {
  const w = 4;
  const h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  // Put opaque pixel on row 7 (so 2 transparent rows below: 8, 9)
  data[(7 * w + 1) * 4 + 3] = 255;
  const offset = computeFootOffset(data, w, h, 40);
  assert.ok(Math.abs(offset - 0.2) < 0.001);
});
