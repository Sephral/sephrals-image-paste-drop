// Audio files that are pasted or dropped: an ambient sound on the board or a sound in a playlist.
// The first part is pure (unit tests), the second part talks to Foundry. sipd.js hands in what it owns (texts, the
// upload, the usage counter, the settings) through configureAudio().

export const AUDIO_EXTENSIONS = Object.freeze(["mp3", "ogg", "oga", "opus", "wav", "flac", "m4a", "aac"]);
// Extensions that name audio even when the browser reports no type (flac and opus often come without one)
export const AUDIO_MIME_BY_EXTENSION = Object.freeze({
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  m4a: "audio/mp4",
  aac: "audio/aac",
  webm: "audio/webm"
});
export const AUDIO_TARGETS = Object.freeze({AMBIENT: "ambient", PLAYLIST: "playlist"});
export const DEFAULT_RADIUS_SQUARES = 6;
export const MIN_RADIUS_SQUARES = 1;
export const MAX_RADIUS_SQUARES = 100;
export const AMBIENT_VOLUME = 0.5;
const GENERIC_NAMES = /^(audio|sound|blob|clipboard-audio|clipboard-image|unknown|untitled|recording)(\s*\(\d+\))?$/i;

function baseType(type) {
  return String(type ?? "").split(";")[0].trim().toLowerCase();
}

function extensionOf(name) {
  const text = String(name ?? "").trim();
  const index = text.lastIndexOf(".");
  return index < 0 ? "" : text.slice(index + 1).toLowerCase();
}

/**
 * What a file may be: "audio" for a sure sound, "webm" for a WebM that is a sound only when it has no picture (the
 * caller looks into it), else "other". Images and videos stay with the picture flow.
 */
export function audioKind({name, type} = {}) {
  const mime = baseType(type);
  const extension = extensionOf(name);
  if ( mime.startsWith("audio/") ) return "audio";
  if ( (mime === "video/webm") || ((extension === "webm") && !mime) ) return "webm";
  // A sound without a type, or an Ogg sound a browser calls video/ogg ("ogv" stays a video)
  if ( !mime || (mime === "application/octet-stream") || (mime === "video/ogg") ) {
    if ( AUDIO_EXTENSIONS.includes(extension) ) return "audio";
  }
  return "other";
}

/** The type an upload gets: the file's own audio type, else the one its extension names. */
export function audioMimeType({name, type} = {}) {
  const mime = baseType(type);
  if ( mime.startsWith("audio/") ) return mime;
  return AUDIO_MIME_BY_EXTENSION[extensionOf(name)] ?? "audio/mpeg";
}

/** The extension of an uploaded sound: the file's own, else the one of its type. */
export function audioExtension({name, type} = {}) {
  const own = extensionOf(name);
  if ( own && (AUDIO_EXTENSIONS.includes(own) || (own === "webm")) ) return own;
  const mime = baseType(type);
  const byType = {"audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/ogg": "ogg", "audio/opus": "opus", "audio/wav": "wav",
    "audio/x-wav": "wav", "audio/wave": "wav", "audio/flac": "flac", "audio/x-flac": "flac", "audio/mp4": "m4a",
    "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/webm": "webm"};
  return byType[mime] ?? "mp3";
}

/** A name for the playlist sound: the file name without its extension, underscores and dashes as spaces. */
export function soundNameFromFile(fileName, fallback = "Sound") {
  let name = String(fileName ?? "").replace(/\.[^./\\]+$/, "");
  try {
    name = decodeURIComponent(name);
  } catch (_error) {
    // keep the raw text
  }
  name = name.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if ( !name || GENERIC_NAMES.test(name) ) return fallback;
  return name;
}

/** The squares of the ambient radius setting as a number inside the allowed range. */
export function normalizeRadiusSquares(value) {
  const number = Number(value);
  if ( !Number.isFinite(number) ) return DEFAULT_RADIUS_SQUARES;
  return Math.min(MAX_RADIUS_SQUARES, Math.max(MIN_RADIUS_SQUARES, Math.round(number * 100) / 100));
}

/** Radius of an ambient sound in scene distance units: some squares times the grid distance of the scene. */
export function radiusInDistance(squares, gridDistance) {
  const distance = Number(gridDistance);
  return normalizeRadiusSquares(squares) * ((Number.isFinite(distance) && distance > 0) ? distance : 1);
}

/** The data of the ambient sounds of several files around one point: side by side, two squares apart. */
export function ambientSoundData(paths, {point, squares, gridDistance, gridSize}) {
  const step = (Number(gridSize) > 0 ? Number(gridSize) : 100) * 2;
  return paths.map((path, index) => ({
    x: Math.round(point.x + ((index - ((paths.length - 1) / 2)) * step)),
    y: Math.round(point.y),
    radius: radiusInDistance(squares, gridDistance),
    path,
    repeat: true,
    volume: AMBIENT_VOLUME,
    walls: true,
    easing: true
  }));
}

/**
 * Which playlist takes a sound that was not dropped onto one: the expanded one, else the one used last, else the
 * playlist named "Pasted sounds". `usable` tells which of them the user may change. Null means a new "Pasted sounds".
 */
export function choosePlaylistId({expanded = [], last = null, named = null, usable = () => true} = {}) {
  for ( const id of [...expanded, last, named] ) {
    if ( id && usable(id) ) return id;
  }
  return null;
}

/** Where a sound goes: a drop on the board, a drop on a playlist, else the rule for pastes. */
export function chooseTarget({onBoard = false, onPlaylists = false, playlistsActive = false, pasteTarget = AUDIO_TARGETS.AMBIENT, sceneReady = true} = {}) {
  if ( onPlaylists ) return AUDIO_TARGETS.PLAYLIST;
  if ( onBoard && sceneReady ) return AUDIO_TARGETS.AMBIENT;
  if ( playlistsActive ) return AUDIO_TARGETS.PLAYLIST;
  if ( (pasteTarget === AUDIO_TARGETS.AMBIENT) && sceneReady ) return AUDIO_TARGETS.AMBIENT;
  return AUDIO_TARGETS.PLAYLIST;
}

/** Whether a WebM has no picture: its metadata is loaded and the video size is 0. Needs a browser. */
export function probeWebmAudioOnly(file) {
  return new Promise(resolve => {
    const element = document.createElement("video");
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = result => {
      if ( done ) return;
      done = true;
      clearTimeout(timer);
      element.onloadedmetadata = element.onerror = null;
      element.removeAttribute("src");
      element.load();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => finish(false), 5000);
    element.muted = true;
    element.preload = "metadata";
    element.onloadedmetadata = () => finish((element.videoWidth === 0) && (element.videoHeight === 0));
    element.onerror = () => finish(false);
    element.src = url;
  });
}

/* -------------------------------------------- */
/*  Foundry                                     */
/* -------------------------------------------- */

let DEPS = null;

/**
 * deps: localize(key, data), upload(file, {directory}) -> path, count(feature), getSetting(key), setSetting(key, value),
 * enabled() -> boolean, moduleId.
 */
export function configureAudio(deps) {
  DEPS = deps;
}

export const AUDIO_SETTINGS = Object.freeze({
  ENABLED: "audioImport",
  RADIUS: "audioRadius",
  PASTE_TARGET: "audioPasteTarget",
  LAST_PLAYLIST: "lastAudioPlaylist"
});

export function audioImportEnabled() {
  return Boolean(DEPS?.enabled());
}

/** Splits files into sounds and the rest. A WebM without a picture is a sound. */
export async function splitAudioFiles(files) {
  const audio = [];
  const rest = [];
  for ( const file of files ) {
    const kind = audioKind(file);
    if ( kind === "audio" ) audio.push(file);
    else if ( (kind === "webm") && await probeWebmAudioOnly(file) ) audio.push(file);
    else rest.push(file);
  }
  return {audio, rest};
}

/** Whether a file might be a sound (the caller then splits the files before it decides). */
export function mayBeAudio(file) {
  return audioKind(file) !== "other";
}

export function isPlaylistsTabActive() {
  const sidebar = globalThis.ui?.sidebar;
  if ( !sidebar || (sidebar.expanded === false) ) return false;
  // The tab shows when its element is the active one (the sidebar names the tab differently in v13 and v14)
  const element = globalThis.document?.getElementById("playlists");
  return Boolean(element?.classList.contains("active"));
}

function playlistsElement() {
  return globalThis.document?.getElementById("playlists") ?? null;
}

/** The playlist under an element of the Playlists sidebar, or the information that the element is in the sidebar. */
export function playlistAtElement(element) {
  if ( !(element instanceof HTMLElement) ) return {onPlaylists: false, playlist: null};
  const sidebar = element.closest("#playlists");
  if ( !sidebar ) return {onPlaylists: false, playlist: null};
  const entry = element.closest("[data-entry-id], [data-playlist-id], .playlist");
  const id = entry?.dataset?.entryId ?? entry?.dataset?.playlistId ?? null;
  return {onPlaylists: true, playlist: id ? (game.playlists.get(id) ?? null) : null};
}

function expandedPlaylistIds() {
  const root = playlistsElement();
  if ( !root ) return [];
  // A playlist with its sound list open carries the class "expanded" (v13 and v14)
  return Array.from(root.querySelectorAll("li.playlist.expanded[data-entry-id]"), entry => entry.dataset.entryId)
    .filter(id => game.playlists.has(id));
}

function localizeText(key, data) {
  return DEPS.localize(key, data);
}

function canModifyPlaylist(playlist) {
  return Boolean(playlist?.canUserModify?.(game.user, "update"));
}

function canCreatePlaylist() {
  return Boolean(CONFIG.Playlist?.documentClass?.canUserCreate?.(game.user));
}

function canCreateAmbient() {
  return Boolean(CONFIG.AmbientSound?.documentClass?.canUserCreate?.(game.user));
}

function sceneReady() {
  return Boolean(globalThis.canvas?.ready && canvas.scene);
}

/** The place of an ambient sound in canvas coordinates: where it was dropped, the mouse, or the middle of the view. */
function ambientPoint({dropPoint, clientPoint}) {
  if ( dropPoint ) return {x: dropPoint.x, y: dropPoint.y};
  const board = canvas.app?.view;
  if ( clientPoint && board ) {
    const hit = document.elementFromPoint(clientPoint.x, clientPoint.y);
    if ( hit === board ) {
      const point = canvas.canvasCoordinatesFromClient?.({x: clientPoint.x, y: clientPoint.y});
      if ( Number.isFinite(point?.x) && Number.isFinite(point?.y) ) return {x: point.x, y: point.y};
    }
  }
  const pivot = canvas.stage?.pivot;
  if ( Number.isFinite(pivot?.x) && Number.isFinite(pivot?.y) ) return {x: pivot.x, y: pivot.y};
  return {x: canvas.dimensions.width / 2, y: canvas.dimensions.height / 2};
}

/**
 * Imports sound files. `drop` = {element, dropPoint} for a drop, null for a paste; `clientPoint` is the mouse.
 * Returns what was made: {target, count, playlist?}, or null when nothing was done.
 */
export async function importAudio(files, {drop = null, clientPoint = null, directory = null} = {}) {
  if ( !files?.length ) return null;
  const settings = DEPS.getSetting;
  const user = game.user;
  const location = drop ? playlistAtElement(drop.element) : {onPlaylists: false, playlist: null};
  const dropPoint = drop?.dropPoint ?? null;
  const target = chooseTarget({
    onBoard: Boolean(dropPoint),
    onPlaylists: location.onPlaylists,
    playlistsActive: isPlaylistsTabActive(),
    pasteTarget: settings(AUDIO_SETTINGS.PASTE_TARGET),
    sceneReady: sceneReady()
  });

  // The rights come first, so nothing is uploaded that cannot be placed
  if ( !user.hasPermission("FILES_UPLOAD") ) throw new Error(localizeText("SIPD.Error.UploadPermission"));
  let playlist = null;
  let createPlaylist = false;
  if ( target === AUDIO_TARGETS.AMBIENT ) {
    if ( !canCreateAmbient() ) {
      ui.notifications.warn(localizeText("SIPD.Audio.NoAmbientRight"));
      return null;
    }
  } else {
    playlist = location.playlist;
    if ( playlist && !canModifyPlaylist(playlist) ) {
      ui.notifications.warn(localizeText("SIPD.Audio.NoPlaylistRight", {name: playlist.name}));
      return null;
    }
    if ( !playlist ) {
      const pastedName = localizeText("SIPD.Audio.PlaylistName");
      const named = game.playlists.find(entry => (entry.getFlag?.(DEPS.moduleId, "pasted") === true) || (entry.name === pastedName));
      const chosen = choosePlaylistId({
        expanded: expandedPlaylistIds(),
        last: settings(AUDIO_SETTINGS.LAST_PLAYLIST) || null,
        named: named?.id ?? null,
        usable: id => canModifyPlaylist(game.playlists.get(id))
      });
      playlist = chosen ? game.playlists.get(chosen) : null;
      if ( !playlist ) {
        if ( !canCreatePlaylist() ) {
          ui.notifications.warn(localizeText("SIPD.Audio.NoCreateRight"));
          return null;
        }
        createPlaylist = true;
      }
    }
  }

  if ( files.length > 1 ) ui.notifications.info(localizeText("SIPD.Audio.Uploading", {count: files.length}));
  const paths = [];
  for ( const file of files ) paths.push(await DEPS.upload(file, {directory}));

  let result;
  if ( target === AUDIO_TARGETS.AMBIENT ) {
    const scene = canvas.scene;
    const data = ambientSoundData(paths, {
      point: ambientPoint({dropPoint, clientPoint}),
      squares: settings(AUDIO_SETTINGS.RADIUS),
      gridDistance: scene.grid?.distance ?? canvas.scene.dimensions?.distance,
      gridSize: scene.grid?.size
    });
    const created = await scene.createEmbeddedDocuments("AmbientSound", data);
    result = {target, count: created.length};
    ui.notifications.info(localizeText(created.length === 1 ? "SIPD.Audio.AmbientCreated" : "SIPD.Audio.AmbientCreatedMany", {count: created.length}));
  } else {
    if ( createPlaylist ) {
      playlist = await CONFIG.Playlist.documentClass.create({
        name: localizeText("SIPD.Audio.PlaylistName"),
        flags: {[DEPS.moduleId]: {pasted: true}}
      });
    }
    const data = files.map((file, index) => ({
      name: soundNameFromFile(file.name, localizeText("SIPD.Audio.SoundFallback", {number: index + 1})),
      path: paths[index],
      repeat: false
    }));
    const created = await playlist.createEmbeddedDocuments("PlaylistSound", data);
    await DEPS.setSetting(AUDIO_SETTINGS.LAST_PLAYLIST, playlist.id);
    result = {target, count: created.length, playlist: playlist.id};
    ui.notifications.info(localizeText(created.length === 1 ? "SIPD.Audio.SoundAdded" : "SIPD.Audio.SoundsAdded", {count: created.length, playlist: playlist.name}));
  }
  return result;
}

export const __test__ = {baseType, extensionOf};
