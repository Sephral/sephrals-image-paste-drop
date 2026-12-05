// Cell sizes that fit the size of a map image. Battle maps are almost always made with a fixed number of pixels per
// cell, so the image size alone often tells the grid: 2800 x 2000 is 28 x 20 cells of 100 px. Pure helpers, the
// dialog shows the result as quick choices (see grid-fields in sipd.js).

// Pixels per cell that maps are made with, most used first
const COMMON_SIZES = Object.freeze([100, 70, 140, 50, 200, 150, 72, 128, 256, 300]);
// How far a side may be from a whole number of cells, in pixels. Other sizes must fit exactly, there are many of them.
const COMMON_TOLERANCE = 2;
const OTHER_TOLERANCE = 0;
// A map has between this many cells per side, fewer is a token or an icon, more is a texture
const MIN_CELLS = 8;
const MAX_CELLS = 120;
// Sizes tried besides the common ones
const OTHER_MIN = 24;
const OTHER_MAX = 400;
// The most choices offered
const MAX_CHOICES = 6;

// An image counts as a map from this size on, a smaller one is a token, an icon or a photo. A very long strip is no
// map either.
const MAP_MIN_LONG_SIDE = 1000;
const MAP_MIN_SHORT_SIDE = 700;
const MAP_MAX_RATIO = 3;
// Screen sizes: a screenshot or a wallpaper, not a battle map, although 120 px divides it too
const SCREEN_SIZES = Object.freeze(new Set([
  "1280x720", "1366x768", "1440x900", "1536x864", "1600x900", "1680x1050", "1920x1080", "1920x1200", "2048x1152",
  "2560x1080", "2560x1440", "2560x1600", "2880x1800", "3440x1440", "3840x1600", "3840x2160", "5120x2880"
]));

/**
 * Does the image look like a battle map? The printed grid search and the size choices only run for these.
 * @param {number} width
 * @param {number} height
 * @returns {boolean}
 */
function looksLikeMap(width, height) {
  const w = Number(width);
  const h = Number(height);
  if ( !(w > 0) || !(h > 0) ) return false;
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  if ( (long < MAP_MIN_LONG_SIDE) || (short < MAP_MIN_SHORT_SIDE) || ((long / short) > MAP_MAX_RATIO) ) return false;
  return !SCREEN_SIZES.has(`${w}x${h}`) && !SCREEN_SIZES.has(`${h}x${w}`);
}

// Whole number of cells of this size across a side, or 0 when the side is further off than the tolerance
function wholeCells(side, size, tolerance) {
  const count = Math.round(side / size);
  return ((count >= 1) && (Math.abs(side - (count * size)) <= tolerance)) ? count : 0;
}

const oneDecimal = value => Math.round(value * 10) / 10;
const inRange = count => (count >= MIN_CELLS) && (count <= MAX_CELLS);

/**
 * The cell sizes that fit an image, best first. `fit` is "full" when both sides hold a whole number of cells,
 * "partial" when only one does (the map may end in a part of a cell, common sizes only). Cells per side are
 * counted as columns and rows.
 * @param {number} width
 * @param {number} height
 * @param {{max?: number}} [options]
 * @returns {{size: number, columns: number, rows: number, fit: "full"|"partial", common: boolean}[]}
 */
function gridSizeCandidates(width, height, {max=MAX_CHOICES}={}) {
  const w = Number(width);
  const h = Number(height);
  if ( !looksLikeMap(w, h) ) return [];
  const full = [];
  const partial = [];
  for ( const size of COMMON_SIZES ) {
    const across = wholeCells(w, size, COMMON_TOLERANCE);
    const down = wholeCells(h, size, COMMON_TOLERANCE);
    if ( !across && !down ) continue;
    const columns = across || oneDecimal(w / size);
    const rows = down || oneDecimal(h / size);
    if ( !inRange(columns) || !inRange(rows) ) continue;
    (across && down ? full : partial).push({size, columns, rows, fit: (across && down) ? "full" : "partial", common: true});
  }
  const others = [];
  for ( let size = OTHER_MIN; size <= OTHER_MAX; size++ ) {
    if ( COMMON_SIZES.includes(size) ) continue;
    const columns = wholeCells(w, size, OTHER_TOLERANCE);
    const rows = wholeCells(h, size, OTHER_TOLERANCE);
    if ( !columns || !rows || !inRange(columns) || !inRange(rows) ) continue;
    others.push({size, columns, rows, fit: "full", common: false});
  }
  // Uncommon sizes come last, the ones nearest to 100 first
  others.sort((a, b) => (Math.abs(a.size - 100) - Math.abs(b.size - 100)) || (a.size - b.size));
  return [...full, ...partial, ...others].slice(0, Math.max(0, max));
}

/**
 * The choice to preselect: only when exactly one common cell size fits both sides. Several fitting sizes (100 and 50
 * and 200) are a real question, so nothing is preselected then.
 * @param {{size: number, fit: string, common: boolean}[]} candidates
 * @returns {object|null}
 */
function clearWinner(candidates) {
  const sure = (candidates ?? []).filter(entry => entry.common && (entry.fit === "full"));
  return (sure.length === 1) ? sure[0] : null;
}

const __test__ = {
  COMMON_SIZES, COMMON_TOLERANCE, OTHER_TOLERANCE, MIN_CELLS, MAX_CELLS, MAX_CHOICES, MAP_MIN_LONG_SIDE, MAP_MIN_SHORT_SIDE,
  MAP_MAX_RATIO, SCREEN_SIZES, wholeCells
};

export {looksLikeMap, gridSizeCandidates, clearWinner, __test__};
