import assert from "node:assert/strict";
import test from "node:test";

import { modulePath } from "./helpers/test-helpers.mjs";

const audio = await import(modulePath("scripts/audio-import.js"));

test("audioKind finds sounds by type and by extension, a WebM is looked into, pictures and videos stay out", () => {
  for ( const type of ["audio/mpeg", "audio/ogg", "audio/wav", "audio/flac", "audio/mp4", "audio/aac", "audio/x-m4a", "audio/webm", "audio/ogg; codecs=opus"] ) {
    assert.equal(audio.audioKind({ name: "x", type }), "audio", type);
  }
  for ( const name of ["a.mp3", "a.ogg", "a.oga", "a.opus", "a.wav", "a.flac", "a.m4a", "a.aac", "A.MP3"] ) {
    assert.equal(audio.audioKind({ name, type: "" }), "audio", name);
  }
  assert.equal(audio.audioKind({ name: "a.ogg", type: "video/ogg" }), "audio");
  assert.equal(audio.audioKind({ name: "a.flac", type: "application/octet-stream" }), "audio");
  assert.equal(audio.audioKind({ name: "a.webm", type: "video/webm" }), "webm");
  assert.equal(audio.audioKind({ name: "a.webm", type: "" }), "webm");
  assert.equal(audio.audioKind({ name: "a.ogv", type: "video/ogg" }), "other");
  assert.equal(audio.audioKind({ name: "a.mp4", type: "video/mp4" }), "other");
  assert.equal(audio.audioKind({ name: "a.png", type: "image/png" }), "other");
  assert.equal(audio.audioKind({ name: "a.mp3", type: "image/png" }), "other");
  assert.equal(audio.audioKind({}), "other");
});

test("audio types and extensions for the upload", () => {
  assert.equal(audio.audioMimeType({ name: "a.flac", type: "" }), "audio/flac");
  assert.equal(audio.audioMimeType({ name: "a", type: "audio/ogg; codecs=opus" }), "audio/ogg");
  assert.equal(audio.audioExtension({ name: "Song.MP3", type: "audio/mpeg" }), "mp3");
  assert.equal(audio.audioExtension({ name: "sound", type: "audio/x-wav" }), "wav");
  assert.equal(audio.audioExtension({ name: "sound", type: "audio/mp4" }), "m4a");
  assert.equal(audio.audioExtension({ name: "clip.webm", type: "audio/webm" }), "webm");
  assert.equal(audio.audioExtension({ name: "x.bin", type: "" }), "mp3");
});

test("soundNameFromFile cleans the file name for a playlist", () => {
  assert.equal(audio.soundNameFromFile("Tavern_Ambience.mp3"), "Tavern Ambience");
  assert.equal(audio.soundNameFromFile("battle-theme-2.ogg"), "battle theme 2");
  assert.equal(audio.soundNameFromFile("Boss%20Fight.wav"), "Boss Fight");
  assert.equal(audio.soundNameFromFile("  Rain   on  roof .flac"), "Rain on roof");
  assert.equal(audio.soundNameFromFile("sound.mp3", "Sound 3"), "Sound 3");
  assert.equal(audio.soundNameFromFile("blob", "Sound 1"), "Sound 1");
  assert.equal(audio.soundNameFromFile("", "Sound 1"), "Sound 1");
});

test("radius follows the grid distance and stays in range", () => {
  assert.equal(audio.radiusInDistance(6, 5), 30);
  assert.equal(audio.radiusInDistance(6, 0), 6);
  assert.equal(audio.normalizeRadiusSquares("abc"), 6);
  assert.equal(audio.normalizeRadiusSquares(0), 1);
  assert.equal(audio.normalizeRadiusSquares(5000), 100);
  assert.equal(audio.normalizeRadiusSquares(8), 8);
});

test("ambientSoundData uses the defaults and spreads several sounds around the point", () => {
  const [one] = audio.ambientSoundData(["a.mp3"], { point: { x: 500, y: 300 }, squares: 6, gridDistance: 5, gridSize: 100 });
  assert.deepEqual(one, { x: 500, y: 300, radius: 30, path: "a.mp3", repeat: true, volume: 0.5, walls: true, easing: true });
  const three = audio.ambientSoundData(["a", "b", "c"], { point: { x: 500, y: 300 }, squares: 2, gridDistance: 1, gridSize: 100 });
  assert.deepEqual(three.map(entry => entry.x), [300, 500, 700]);
  assert.ok(three.every(entry => entry.y === 300));
});

test("choosePlaylistId prefers the expanded playlist, then the last used, then Pasted sounds", () => {
  assert.equal(audio.choosePlaylistId({ expanded: ["e"], last: "l", named: "n" }), "e");
  assert.equal(audio.choosePlaylistId({ expanded: [], last: "l", named: "n" }), "l");
  assert.equal(audio.choosePlaylistId({ last: null, named: "n" }), "n");
  assert.equal(audio.choosePlaylistId({}), null);
  // A playlist the user may not change is skipped
  assert.equal(audio.choosePlaylistId({ expanded: ["e"], last: "l", named: "n", usable: id => id !== "e" }), "l");
});

test("chooseTarget: drops go where they land, pastes follow the tab and the setting", () => {
  const T = audio.AUDIO_TARGETS;
  assert.equal(audio.chooseTarget({ onBoard: true }), T.AMBIENT);
  assert.equal(audio.chooseTarget({ onBoard: true, pasteTarget: T.PLAYLIST }), T.AMBIENT);
  assert.equal(audio.chooseTarget({ onPlaylists: true }), T.PLAYLIST);
  assert.equal(audio.chooseTarget({ playlistsActive: true }), T.PLAYLIST);
  assert.equal(audio.chooseTarget({ pasteTarget: T.AMBIENT }), T.AMBIENT);
  assert.equal(audio.chooseTarget({ pasteTarget: T.PLAYLIST }), T.PLAYLIST);
  // Without a viewed scene there is no board
  assert.equal(audio.chooseTarget({ onBoard: true, sceneReady: false }), T.PLAYLIST);
  assert.equal(audio.chooseTarget({ pasteTarget: T.AMBIENT, sceneReady: false }), T.PLAYLIST);
});
