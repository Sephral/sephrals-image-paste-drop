import assert from "node:assert/strict";
import test from "node:test";

import { modulePath } from "./helpers/test-helpers.mjs";

const { looksLikeMap, gridSizeCandidates, clearWinner, __test__ } = await import(modulePath("scripts/grid-sizes.js"));

const sizes = (width, height) => gridSizeCandidates(width, height).map(entry => entry.size);

test("looksLikeMap accepts battle map sizes and refuses screens, icons and strips", () => {
  assert.equal(looksLikeMap(2800, 2000), true);
  assert.equal(looksLikeMap(1000, 1500), true);
  assert.equal(looksLikeMap(4096, 4096), true);
  assert.equal(looksLikeMap(1920, 1080), false);
  assert.equal(looksLikeMap(1080, 1920), false);
  assert.equal(looksLikeMap(3840, 2160), false);
  assert.equal(looksLikeMap(512, 512), false);
  assert.equal(looksLikeMap(800, 600), false);
  assert.equal(looksLikeMap(6000, 900), false);
  assert.equal(looksLikeMap(0, 0), false);
  assert.equal(looksLikeMap(undefined, 2000), false);
});

test("2800 x 2000 offers 100 first, then 50 and 200, and the sizes that fit the width only", () => {
  const list = gridSizeCandidates(2800, 2000);
  assert.deepEqual(list.slice(0, 3).map(entry => [entry.size, entry.columns, entry.rows, entry.fit]),
    [[100, 28, 20, "full"], [50, 56, 40, "full"], [200, 14, 10, "full"]]);
  const seventy = list.find(entry => entry.size === 70);
  assert.deepEqual([seventy.columns, seventy.rows, seventy.fit], [40, 28.6, "partial"]);
  const hundredForty = list.find(entry => entry.size === 140);
  assert.deepEqual([hundredForty.columns, hundredForty.rows, hundredForty.fit], [20, 14.3, "partial"]);
  // Full fits stay ahead of partial ones
  assert.ok(list.findIndex(entry => entry.fit === "partial") > list.findIndex(entry => entry.size === 200));
  assert.equal(clearWinner(list), null);
});

test("3000 x 2100 offers 100, 50 and 150", () => {
  assert.deepEqual(sizes(3000, 2100).slice(0, 3), [100, 50, 150]);
  assert.ok(sizes(3000, 2100).includes(70));
});

test("a square 4096 map offers 128 and 256, exact other sizes follow", () => {
  const list = sizes(4096, 4096);
  assert.deepEqual(list.slice(0, 2), [128, 256]);
  assert.ok(list.includes(64));
  // 4096 / 39 is 105.03, off by one pixel: not an exact fit for an uncommon size
  assert.ok(!list.includes(105));
});

test("1920 x 1080 is no map and gets no choices", () => {
  assert.deepEqual(gridSizeCandidates(1920, 1080), []);
});

test("a tolerance of two pixels is allowed for common sizes only", () => {
  assert.deepEqual(sizes(2802, 1999).slice(0, 1), [100]);
  assert.equal(gridSizeCandidates(2805, 2000).find(entry => entry.size === 100).fit, "partial");
  assert.ok(!sizes(2805, 2005).includes(100));
});

test("odd sizes with no fitting size give an empty list", () => {
  assert.deepEqual(gridSizeCandidates(2731, 1893).map(entry => entry.fit), ["partial"]);
  assert.deepEqual(gridSizeCandidates(1013, 1011), []);
});

test("cells per side stay between 8 and 120", () => {
  for ( const [width, height] of [[2800, 2000], [3000, 2100], [4096, 4096], [8000, 6000], [1260, 840]] ) {
    for ( const entry of gridSizeCandidates(width, height) ) {
      assert.ok(entry.columns >= __test__.MIN_CELLS && entry.columns <= __test__.MAX_CELLS, `${width}x${height} ${entry.size}`);
      assert.ok(entry.rows >= __test__.MIN_CELLS && entry.rows <= __test__.MAX_CELLS, `${width}x${height} ${entry.size}`);
    }
  }
  // 300 px on 2400 x 1600 would be 8 x 5.3 cells
  assert.ok(!sizes(2400, 1600).includes(300));
});

test("at most six choices, common sizes before uncommon ones", () => {
  const list = gridSizeCandidates(5000, 3500);
  assert.ok(list.length <= 6);
  const firstOther = list.findIndex(entry => !entry.common);
  if ( firstOther >= 0 ) assert.ok(list.slice(firstOther).every(entry => !entry.common));
  assert.equal(gridSizeCandidates(2800, 2000, {max: 2}).length, 2);
});

test("clearWinner needs exactly one common size that fits both sides", () => {
  const list = gridSizeCandidates(1260, 840);
  assert.equal(clearWinner(list).size, 70);
  assert.equal(clearWinner(gridSizeCandidates(1400, 1000)), null);
  assert.equal(clearWinner([]), null);
  assert.equal(clearWinner(null), null);
  // Partial and uncommon sizes never win
  assert.equal(clearWinner([{size: 70, fit: "partial", common: true}, {size: 84, fit: "full", common: false}]), null);
});

test("wholeCells rounds to the nearest count inside the tolerance", () => {
  assert.equal(__test__.wholeCells(2800, 100, 2), 28);
  assert.equal(__test__.wholeCells(2803, 100, 2), 0);
  assert.equal(__test__.wholeCells(50, 100, 0), 0);
});
