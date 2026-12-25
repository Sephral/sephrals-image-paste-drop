import {
  BACKGROUND_TOLERANCE_DEFAULT,
  BACKGROUND_TOLERANCE_MAX,
  BACKGROUND_TOLERANCE_MIN,
  FRAME_COLOR_SOURCES,
  FRAME_STYLES,
  FRAME_STYLE_LIST,
  FRAME_THICKNESS_DEFAULT,
  FRAME_THICKNESS_MAX,
  FRAME_THICKNESS_MIN,
  createPixelPreview,
  normalizeFrameSource,
  normalizeFrameStyle,
  normalizeFrameThickness,
  normalizeHexColor,
  normalizeTolerance,
  processPictureFile,
  resolveFrameColor
} from "./pixel-tools.js";
import {
  cropImageToSquare,
  isAnimatedFile,
  describeOptimizationPlan,
  getImageOptimizationPlan,
  hasOptimizationOptions,
  optimizationLabelVariant,
  optimizeImageFile,
  canEstimateWebp,
  estimateWebpSize,
  formatFileSize,
  resolveOptimizationOptions,
  summarizeOptimizationPlans
} from "./image-optimize.js";
import {
  DEFAULT_GRID_SIZE,
  GRID_MIN_SIZE,
  countSquares,
  countCells,
  detectGridFromFileName,
  fitSceneToGrid,
  gridFamily,
  gridFromMeasure,
  gridOrigin,
  normalizeGridChoice,
  shiftForAnchor,
  sizeForColumns
} from "./scene-grid.js";
import {findGrid, fitGridAt} from "./grid-fit.js";
import {bindMeasure, describeGrid, drawGridOverlay, guessCellCount, isGridSource} from "./grid-tools.js";
import {clearWinner, gridSizeCandidates, looksLikeMap} from "./grid-sizes.js";
import {sha256Hex} from "./sha256.js";
import {openSampleDialog, sampleWindows} from "./sample-windows.js";
import {createUndoJournal, describeChange} from "./undo-journal.js";
import {FIRST_HINT_STATES, shouldShowFirstHint, stateAfterImport} from "./first-hint.js";
import {
  TOKEN_SCOPES,
  VIDEO_FILE_EXTENSIONS,
  normalizeTokenScope,
  batchItemName,
  buildChatImageContent,
  clampPointToRect,
  clampSpan,
  imagePostMode,
  isVideoPath,
  layoutTileGrid,
  normalizeRecipientIds,
  parseImageUrlList,
  parseUriList,
  pickDroppedUri,
  toLegacyRollMode,
  toMessageMode,
  withVersionQuery
} from "./target-helpers.js";
import {
  CONTEXT_KINDS,
  SHEET_KINDS,
  formatKeybinding,
  isLeavingWindow,
  pickCanvasHit,
  readDragInfo,
  toClientRect
} from "./drop-context.js";
import {DropIndicator} from "./drop-indicator.js";
import {
  AUDIO_SETTINGS,
  AUDIO_TARGETS,
  DEFAULT_RADIUS_SQUARES,
  MAX_RADIUS_SQUARES,
  MIN_RADIUS_SQUARES,
  audioImportEnabled,
  audioKind,
  audioExtension,
  audioMimeType,
  chooseTarget,
  configureAudio,
  importAudio,
  isPlaylistsTabActive,
  mayBeAudio,
  playlistAtElement,
  splitAudioFiles
} from "./audio-import.js";
import {countFeature, registerUsage} from "./usage.mjs";
import {registerDebugMenu, registerDebugProvider, saveDebugFile as saveSharedDebugFile} from "./debug-file.mjs";
import {partnerHint, registerHubModule} from "./hub.mjs";
import {registerTools} from "./menu.mjs";
import {registerTips, renderTip, tipListHtml, tipUsed} from "./tips.mjs";
import {
  LENS_ID,
  WARDROBE_ID,
  appendOutfit,
  buildOutfitEntry,
  hasApi,
  keepsFullSize,
  noteName,
  outfitLabel
} from "./bridges.js";

const MODULE_ID = "sephrals-image-paste-drop";
const STORAGE_ROOT = "clipboard-images";
const ENABLE_PASTE_SETTING = "enablePasteImport";
const ENABLE_DROP_SETTING = "enableDropImport";
const AUTO_GRID_SETTING = "autoGrid";

// "Did you know?" tips of the import dialog (tips.mjs), each tied to the usage counter of its feature
const IMPORT_TIPS = [
  {key: "gridFromSize", text: "SIPD.Tips.gridFromSize", highlight: "[data-grid-sizes]"},
  {key: "gridMeasured", text: "SIPD.Tips.gridMeasured", highlight: "[data-grid-measure]"},
  {key: "backgroundRemoved", text: "SIPD.Tips.backgroundRemoved", highlight: "[data-option-row='removeBackground']"},
  {key: "frameAdded", text: "SIPD.Tips.frameAdded", highlight: "[data-option-row='frame']"},
  {key: "webpChosen", text: "SIPD.Tips.webpChosen", highlight: "[data-option-row='webp']"},
  {key: "imageRestored", text: "SIPD.Tips.imageRestored"}
];
const ASK_TOKEN_SCOPE_SETTING = "askTokenScope";
const LAST_TOKEN_SCOPE_SETTING = "lastTokenScope";
const SQUARE_TOKEN_CROP_SETTING = "squareTokenCrop";
const TOKEN_FRAME_SETTING = "tokenFrame";
// The thumbnails of the frame picker: drawn at twice their size, the ring at least this thick in percent
const FRAME_THUMB_SIZE = 104;
const FRAME_THUMB_THICKNESS = 8;
const DEFAULT_ACTION_SETTING = "defaultAction";
const REMEMBER_LAST_ACTION_SETTING = "rememberLastAction";
const LAST_ACTION_SETTING = "lastAction";
const DEFAULT_SHARE_SETTING = "defaultShareToPlayers";
const DEFAULT_ACTIVATE_SCENE_SETTING = "defaultActivateScene";
const DEFAULT_NAVIGATION_SETTING = "defaultNavigation";
const DEFAULT_UPLOAD_DIRECTORY_SETTING = "defaultUploadDirectory";
const UPLOAD_DIRECTORY_HISTORY_SETTING = "uploadDirectoryHistory";
const ALLOW_PLAYER_TOOL_SETTING = "allowPlayerToolUse";
const PLAYER_ACTIONS_SETTING = "playerAllowedActions";
const STORAGE_FOLDER_SETTING = "storageFolder";
const UI_LANGUAGE_SETTING = "uiLanguage";
const UI_THEME_SETTING = "uiTheme";
const WINDOW_STATE_SETTING = "windowState";
const LAST_BATCH_ACTION_SETTING = "lastBatchAction";
const MAX_IMAGE_SIZE_SETTING = "maxImageSize";
const CONVERT_WEBP_SETTING = "convertToWebp";
const WEBP_QUALITY_SETTING = "webpQuality";
const ACKNOWLEDGED_VERSIONS_SETTING = "acknowledgedVersions";
const DROP_INDICATOR_SETTING = "dropIndicator";
const DROP_TIP_SETTING = "dropTipDismissed";
const FIRST_HINT_SETTING = "firstHint";
// The Foundry version the module was verified against (see the self-test).
const TESTED_VERSIONS = Object.freeze({core: "14.371"});
const MAX_IMAGE_SIZE_CHOICES = Object.freeze([0, 2048, 4096, 8192]);
const WORLD_STORAGE_ROOT = MODULE_ID;
const SUPPORTED_UI_LANGUAGES = Object.freeze(["en", "de"]);
const DEFAULT_UI_LANGUAGE = "en";
const UI_THEMES = {
  SIGNATURE: "signature",
  FOUNDRY: "foundry"
};
const WINDOW_KEYS = {
  IMPORT: "import",
  SETTINGS: "settings",
  PREVIEW: "preview",
  BATCH: "batch"
};
// The import dialogs fit their height to the content. Only their width is remembered.
const AUTO_HEIGHT_WINDOW_KEYS = Object.freeze([WINDOW_KEYS.IMPORT, WINDOW_KEYS.BATCH]);
const IMPORT_WINDOW_WIDTH = 860;
const BATCH_WINDOW_WIDTH = 900;
const ACTIONS = {
  SCENE_BACKGROUND: "scene-background",
  SCENE_BACKGROUND_CURRENT: "scene-background-current",
  SCENE_FOREGROUND_CURRENT: "scene-foreground-current",
  TILE_CENTERED: "tile-centered",
  TILE_FIT: "tile-fit",
  TILE_IMAGE: "tile-image",
  NOTE_IMAGE: "note-image",
  ADD_OUTFIT: "add-outfit",
  WEAR_OUTFIT: "wear-outfit",
  JOURNAL_IMAGE: "journal-image",
  JOURNAL_PAGE: "journal-page",
  MAP_PIN: "map-pin",
  TOKEN_IMAGE: "token-image",
  ACTOR_PORTRAIT: "actor-portrait",
  ITEM_IMAGE: "item-image",
  CHAT_IMAGE: "chat-image",
  UPLOAD_DIRECTORY: "upload-directory",
  SHARE_IMAGE: "share-image",
  PREVIEW_ONLY: "preview-only"
};
// Targets that change the tile, item or journal entry an image is dropped or pasted onto. The dialog only offers them
// for such a drop, and they cannot be the default target.
const CONTEXT_ACTIONS = Object.freeze([
  ACTIONS.TILE_IMAGE,
  ACTIONS.NOTE_IMAGE,
  ACTIONS.ITEM_IMAGE,
  ACTIONS.JOURNAL_PAGE
]);
// Targets that bridge to another Sephral module. They only exist while that module is active and offers what the bridge
// needs, and they stay GM-only. They are never a default target.
const BRIDGE_ACTIONS = Object.freeze({
  [ACTIONS.ADD_OUTFIT]: {module: WARDROBE_ID, api: ["outfits", "wear"]},
  [ACTIONS.WEAR_OUTFIT]: {module: WARDROBE_ID, api: ["outfits", "wear"]}
});
// Targets for several images at once that have no single-image counterpart
const BATCH_ACTIONS = {
  JOURNAL_PAGES: "batch-journal-pages",
  TILE_GRID: "batch-tile-grid"
};
const CHAT_MODES = {
  CURRENT: "current",
  PUBLIC: "public"
};
// Targets the GM can open up for players on top of the preview. Scene, tile and map pin targets stay GM-only,
// because Foundry requires the Assistant role to create scenes, tiles and notes.
// Token, portrait, item and journal page targets only touch documents the player owns.
const PLAYER_SELECTABLE_ACTIONS = Object.freeze([
  ACTIONS.JOURNAL_IMAGE,
  ACTIONS.JOURNAL_PAGE,
  ACTIONS.TOKEN_IMAGE,
  ACTIONS.ACTOR_PORTRAIT,
  ACTIONS.ITEM_IMAGE,
  ACTIONS.CHAT_IMAGE,
  ACTIONS.UPLOAD_DIRECTORY,
  ACTIONS.SHARE_IMAGE
]);
// Targets that can show a linked image the browser could not download. Foundry draws scene backgrounds,
// tiles and tokens with WebGL, which needs the same cross-origin access the download lacked, and uploads need a copy.
// Portraits, item images, chat posts and map pins show the image in HTML (a map pin draws only its icon on the canvas).
const REMOTE_URL_ACTIONS = Object.freeze([
  ACTIONS.JOURNAL_IMAGE,
  ACTIONS.JOURNAL_PAGE,
  ACTIONS.MAP_PIN,
  ACTIONS.ACTOR_PORTRAIT,
  ACTIONS.ITEM_IMAGE,
  ACTIONS.CHAT_IMAGE,
  ACTIONS.SHARE_IMAGE,
  ACTIONS.PREVIEW_ONLY
]);
// Targets that need a viewed scene
const SCENE_ACTIONS = Object.freeze([
  ACTIONS.SCENE_BACKGROUND_CURRENT,
  ACTIONS.SCENE_FOREGROUND_CURRENT,
  ACTIONS.TILE_CENTERED,
  ACTIONS.TILE_FIT,
  ACTIONS.MAP_PIN,
  BATCH_ACTIONS.TILE_GRID
]);
// Usage counter per import target. Upload only and preview create nothing in the world and are not counted.
const TARGET_USAGE_FEATURES = Object.freeze({
  [ACTIONS.SCENE_BACKGROUND]: "sceneImage",
  [ACTIONS.SCENE_BACKGROUND_CURRENT]: "sceneImage",
  [ACTIONS.SCENE_FOREGROUND_CURRENT]: "sceneImage",
  [ACTIONS.TILE_CENTERED]: "tileImage",
  [ACTIONS.TILE_FIT]: "tileImage",
  [ACTIONS.TILE_IMAGE]: "tileImage",
  [ACTIONS.NOTE_IMAGE]: "notePicture",
  [ACTIONS.ADD_OUTFIT]: "outfitAdded",
  [ACTIONS.WEAR_OUTFIT]: "outfitWorn",
  [BATCH_ACTIONS.TILE_GRID]: "tileImage",
  [ACTIONS.JOURNAL_IMAGE]: "journalImage",
  [ACTIONS.JOURNAL_PAGE]: "journalImage",
  [BATCH_ACTIONS.JOURNAL_PAGES]: "journalImage",
  [ACTIONS.MAP_PIN]: "journalImage",
  [ACTIONS.TOKEN_IMAGE]: "tokenImage",
  [ACTIONS.ACTOR_PORTRAIT]: "tokenImage",
  [ACTIONS.ITEM_IMAGE]: "itemImage",
  [ACTIONS.CHAT_IMAGE]: "showToPlayers",
  [ACTIONS.SHARE_IMAGE]: "showToPlayers"
});
// Portraits and item images only take images. Foundry draws scenes, tiles and tokens from a video as well.
// A map note draws its picture as an icon, which takes no video.
const IMAGE_ONLY_ACTIONS = Object.freeze([ACTIONS.ACTOR_PORTRAIT, ACTIONS.ITEM_IMAGE, ACTIONS.NOTE_IMAGE]);
const IMAGE_URL_EXTENSIONS = Object.freeze(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"]);
const MEDIA_URL_EXTENSIONS = Object.freeze([...IMAGE_URL_EXTENSIONS, ...VIDEO_FILE_EXTENSIONS]);
// The video formats Foundry plays, with the extension an upload gets
const VIDEO_MIME_TYPES = Object.freeze({
  "video/webm": "webm",
  "video/mp4": "mp4",
  "video/x-m4v": "m4v",
  "video/ogg": "ogv"
});
const MEDIA_TYPES_BY_EXTENSION = Object.freeze({
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
  png: "image/png",
  webm: "video/webm",
  mp4: "video/mp4",
  m4v: "video/mp4",
  ogv: "video/ogg"
});
// CONST.GRID_TYPES and the labels of Foundry's scene configuration
const GRID_TYPE_LABELS = Object.freeze({
  GRIDLESS: "SCENE.GridGridless",
  SQUARE: "SCENE.GridSquare",
  HEXODDR: "SCENE.GridHexOddR",
  HEXEVENR: "SCENE.GridHexEvenR",
  HEXODDQ: "SCENE.GridHexOddQ",
  HEXEVENQ: "SCENE.GridHexEvenQ"
});
const FALLBACK_GRID_TYPES = Object.freeze({GRIDLESS: 0, SQUARE: 1, HEXODDR: 2, HEXEVENR: 3, HEXODDQ: 4, HEXEVENQ: 5});
// Shortcuts that skip the dialog: the target the dialog would preselect, or showing the image to the players
const QUICK_TARGETS = Object.freeze({
  DEFAULT: "default",
  SHARE: "share"
});
// Without clipboard access a shortcut waits this long for the next paste or drop
const QUICK_ARM_DURATION = 10000;
let ARMED_QUICK_TARGET = null;
// Players cannot create directories, so their uploads go into folders a GM client prepares.
const PLAYER_UPLOAD_DIRECTORY = `${STORAGE_ROOT}/players`;
// Sounds go into their own folder, for players too
const AUDIO_UPLOAD_DIRECTORY = `${STORAGE_ROOT}/audio`;
const PLAYER_AUDIO_DIRECTORY = `${PLAYER_UPLOAD_DIRECTORY}/audio`;
const SHARED_UPLOAD_DIRECTORY = `${STORAGE_ROOT}/shared`;
const MODULE_TRANSLATION_CACHE = new Map();
let MODULE_TRANSLATION_LOAD = null;

function getAllActionChoices() {
  return [
    {value: ACTIONS.SCENE_BACKGROUND, label: localize("SIPD.Action.SceneBackground")},
    {value: ACTIONS.SCENE_BACKGROUND_CURRENT, label: localize("SIPD.Action.SceneBackgroundCurrent")},
    {value: ACTIONS.SCENE_FOREGROUND_CURRENT, label: localize("SIPD.Action.SceneForegroundCurrent")},
    {value: ACTIONS.TILE_CENTERED, label: localize("SIPD.Action.TileCentered")},
    {value: ACTIONS.TILE_FIT, label: localize("SIPD.Action.TileFit")},
    {value: ACTIONS.TILE_IMAGE, label: localize("SIPD.Action.TileImage")},
    {value: ACTIONS.NOTE_IMAGE, label: localize("SIPD.Action.NoteImage")},
    {value: ACTIONS.JOURNAL_IMAGE, label: localize("SIPD.Action.JournalImage")},
    {value: ACTIONS.JOURNAL_PAGE, label: localize("SIPD.Action.JournalPage")},
    {value: ACTIONS.MAP_PIN, label: localize("SIPD.Action.MapPin")},
    {value: ACTIONS.TOKEN_IMAGE, label: localize("SIPD.Action.TokenImage")},
    {value: ACTIONS.ACTOR_PORTRAIT, label: localize("SIPD.Action.ActorPortrait")},
    {value: ACTIONS.ADD_OUTFIT, label: localize("SIPD.Action.AddOutfit")},
    {value: ACTIONS.WEAR_OUTFIT, label: localize("SIPD.Action.WearOutfit")},
    {value: ACTIONS.ITEM_IMAGE, label: localize("SIPD.Action.ItemImage")},
    {value: ACTIONS.CHAT_IMAGE, label: localize("SIPD.Action.ChatImage")},
    {value: ACTIONS.UPLOAD_DIRECTORY, label: localize("SIPD.Action.UploadDirectory")},
    {value: ACTIONS.SHARE_IMAGE, label: localize("SIPD.Action.ShareImage")},
    {value: ACTIONS.PREVIEW_ONLY, label: localize("SIPD.Action.PreviewOnly")}
  ];
}

// Targets that only exist for a drop onto their document cannot be the default target
function getActionSettingChoices() {
  return Object.fromEntries(getAllActionChoices()
    .filter(choice => !CONTEXT_ACTIONS.includes(choice.value) && !BRIDGE_ACTIONS[choice.value])
    .map(choice => [choice.value, choice.label]));
}

function getPlayerActionSettingChoices() {
  return Object.fromEntries(getAllActionChoices()
    .filter(choice => PLAYER_SELECTABLE_ACTIONS.includes(choice.value))
    .map(choice => [choice.value, choice.label]));
}

function getThemeSettingChoices() {
  return Object.fromEntries(getThemeChoices().map(choice => [choice.value, choice.label]));
}

function interpolateTemplate(template, data = {}) {
  return String(template ?? "").replace(/\{([^}]+)\}/g, (_match, field) => {
    const replacement = data[field];
    return replacement === undefined || replacement === null ? `{${field}}` : String(replacement);
  });
}

function getRegisteredSettingValue(settingKey, fallback) {
  try {
    const value = game.settings.get(MODULE_ID, settingKey);
    return value === undefined ? fallback : value;
  } catch (_error) {
    return fallback;
  }
}

function normalizeUiLanguage(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if ( !normalized ) return DEFAULT_UI_LANGUAGE;
  if ( SUPPORTED_UI_LANGUAGES.includes(normalized) ) return normalized;

  const baseLanguage = normalized.split(/[-_.]/)[0];
  return SUPPORTED_UI_LANGUAGES.includes(baseLanguage) ? baseLanguage : DEFAULT_UI_LANGUAGE;
}

function getPreferredLanguage() {
  return getRegisteredSettingValue(UI_LANGUAGE_SETTING, "default");
}

function getModuleLanguage(preferredLanguage = getPreferredLanguage()) {
  if ( SUPPORTED_UI_LANGUAGES.includes(preferredLanguage) ) return preferredLanguage;
  return normalizeUiLanguage(game.i18n?.lang);
}

// Bundled translations only override Foundry's own when a language was picked explicitly,
// so "Follow Foundry" keeps community translations from game.i18n.
function getOverrideLanguage(preferredLanguage = getPreferredLanguage()) {
  return SUPPORTED_UI_LANGUAGES.includes(preferredLanguage) ? preferredLanguage : null;
}

async function loadModuleTranslations(language) {
  const normalized = normalizeUiLanguage(language);
  if ( MODULE_TRANSLATION_CACHE.has(normalized) ) return MODULE_TRANSLATION_CACHE.get(normalized);

  const response = await fetch(`modules/${MODULE_ID}/lang/${normalized}.json`);
  if ( !response.ok ) throw new Error(`Failed to load ${normalized} translations (${response.status})`);

  const translations = await response.json();
  MODULE_TRANSLATION_CACHE.set(normalized, translations);
  return translations;
}

async function ensureModuleTranslationsLoaded() {
  if ( !MODULE_TRANSLATION_LOAD ) {
    MODULE_TRANSLATION_LOAD = Promise.all(SUPPORTED_UI_LANGUAGES.map((language) => loadModuleTranslations(language)))
      .catch((error) => {
        console.warn(`${MODULE_ID} |`, error);
        return null;
      });
  }

  return MODULE_TRANSLATION_LOAD;
}

function refreshLocalizedUi() {
  for ( const app of Object.values(ui?.windows ?? {}) ) {
    const element = getApplicationElement(app);
    if ( !element?.classList?.contains?.("sipd-app") ) continue;
    if ( app.options?.window ) app.options.window.title = localize("SIPD.Dialog.Title");
    if ( typeof app.render === "function" ) app.render(true);
  }
}

function resetModuleTranslations() {
  MODULE_TRANSLATION_CACHE.clear();
  MODULE_TRANSLATION_LOAD = null;
}

Hooks.once("init", () => {
  registerHubModule({moduleId: MODULE_ID, tested: TESTED_VERSIONS});
  registerTools(MODULE_ID, {tools: [{id: "insert", title: "SIPD.Menu.Insert", icon: "fa-solid fa-paste", category: "scene", order: 25, visible: () => canCurrentUserUseTool(), open: () => insertFromMenu()}]});
  registerTips(MODULE_ID, IMPORT_TIPS);
  game.settings.register(MODULE_ID, UI_LANGUAGE_SETTING, {
    scope: "client",
    config: true,
    name: game.i18n.localize("SIPD.Settings.Language.Label"),
    hint: game.i18n.localize("SIPD.Settings.Language.Hint"),
    type: String,
    choices: {
      default: game.i18n.localize("SIPD.Language.Default"),
      de: game.i18n.localize("SIPD.Language.De"),
      en: game.i18n.localize("SIPD.Language.En")
    },
    default: "default",
    onChange: () => {
      void ensureModuleTranslationsLoaded().then(() => refreshLocalizedUi());
    }
  });

  game.settings.register(MODULE_ID, ENABLE_PASTE_SETTING, {
    name: localize("SIPD.Settings.EnablePaste.Label"),
    hint: localize("SIPD.Settings.EnablePaste.Hint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, ENABLE_DROP_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.EnableDrop.Label"),
    hint: localize("SIPD.Settings.EnableDrop.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, AUDIO_SETTINGS.ENABLED, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.AudioImport.Label"),
    hint: localize("SIPD.Settings.AudioImport.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, AUDIO_SETTINGS.RADIUS, {
    scope: "world",
    config: true,
    name: localize("SIPD.Settings.AudioRadius.Label"),
    hint: localize("SIPD.Settings.AudioRadius.Hint"),
    type: Number,
    range: {min: MIN_RADIUS_SQUARES, max: MAX_RADIUS_SQUARES, step: 1},
    default: DEFAULT_RADIUS_SQUARES
  });

  game.settings.register(MODULE_ID, AUDIO_SETTINGS.PASTE_TARGET, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.AudioPasteTarget.Label"),
    hint: localize("SIPD.Settings.AudioPasteTarget.Hint"),
    type: String,
    choices: {
      [AUDIO_TARGETS.AMBIENT]: localize("SIPD.Settings.AudioPasteTarget.Ambient"),
      [AUDIO_TARGETS.PLAYLIST]: localize("SIPD.Settings.AudioPasteTarget.Playlist")
    },
    default: AUDIO_TARGETS.AMBIENT
  });

  game.settings.register(MODULE_ID, AUDIO_SETTINGS.LAST_PLAYLIST, {
    scope: "client",
    config: false,
    type: String,
    default: ""
  });

  game.settings.register(MODULE_ID, AUTO_GRID_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.AutoGrid.Label"),
    hint: localize("SIPD.Settings.AutoGrid.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, ASK_TOKEN_SCOPE_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.AskTokenScope.Label"),
    hint: localize("SIPD.Settings.AskTokenScope.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, LAST_TOKEN_SCOPE_SETTING, {
    scope: "client",
    config: false,
    type: String,
    // Before the choice existed the prototype token changed by default, so a first drop keeps doing that
    default: TOKEN_SCOPES.ACTOR
  });

  game.settings.register(MODULE_ID, SQUARE_TOKEN_CROP_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.SquareTokenCrop.Label"),
    hint: localize("SIPD.Settings.SquareTokenCrop.Hint"),
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, TOKEN_FRAME_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.TokenFrame.Label"),
    hint: localize("SIPD.Settings.TokenFrame.Hint"),
    type: String,
    choices: Object.fromEntries(FRAME_STYLE_LIST.map(style => [style, frameStyleLabel(style)])),
    default: FRAME_STYLES.NONE
  });

  game.settings.register(MODULE_ID, DROP_INDICATOR_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.DropIndicator.Label"),
    hint: localize("SIPD.Settings.DropIndicator.Hint"),
    type: Boolean,
    default: true,
    onChange: value => {
      if ( !value ) DROP_INDICATOR?.hide();
    }
  });

  game.settings.register(MODULE_ID, DROP_TIP_SETTING, {
    scope: "client",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, DEFAULT_ACTION_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.DefaultAction.Label"),
    hint: localize("SIPD.Settings.DefaultAction.Hint"),
    type: String,
    choices: getActionSettingChoices(),
    default: ACTIONS.SCENE_BACKGROUND_CURRENT
  });

  game.settings.register(MODULE_ID, REMEMBER_LAST_ACTION_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.RememberAction.Label"),
    hint: localize("SIPD.Settings.RememberAction.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, LAST_ACTION_SETTING, {
    scope: "client",
    config: false,
    type: String,
    default: ACTIONS.SCENE_BACKGROUND_CURRENT
  });

  game.settings.register(MODULE_ID, DEFAULT_SHARE_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.DefaultShare.Label"),
    hint: localize("SIPD.Settings.DefaultShare.Hint"),
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, DEFAULT_ACTIVATE_SCENE_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.DefaultActivateScene.Label"),
    hint: localize("SIPD.Settings.DefaultActivateScene.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, DEFAULT_NAVIGATION_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.DefaultNavigation.Label"),
    hint: localize("SIPD.Settings.DefaultNavigation.Hint"),
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING, {
    scope: "client",
    config: false,
    type: String,
    default: defaultUploadDirectory()
  });

  game.settings.register(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING, {
    scope: "client",
    config: false,
    type: Object,
    default: []
  });

  game.settings.register(MODULE_ID, ALLOW_PLAYER_TOOL_SETTING, {
    scope: "world",
    config: true,
    name: localize("SIPD.Settings.AllowPlayerToolUse.Label"),
    hint: localize("SIPD.Settings.AllowPlayerToolUse.Hint"),
    type: Boolean,
    default: false,
    onChange: () => {
      void ensurePlayerStorageDirectories();
    }
  });

  const {SetField, StringField} = foundry.data.fields;
  game.settings.register(MODULE_ID, PLAYER_ACTIONS_SETTING, {
    scope: "world",
    config: true,
    name: localize("SIPD.Settings.PlayerActions.Label"),
    hint: localize("SIPD.Settings.PlayerActions.Hint"),
    type: new SetField(new StringField({required: true, blank: false, choices: getPlayerActionSettingChoices()})),
    default: [],
    onChange: () => {
      void ensurePlayerStorageDirectories();
    }
  });

  game.settings.register(MODULE_ID, STORAGE_FOLDER_SETTING, {
    scope: "world",
    config: true,
    name: localize("SIPD.Settings.StorageFolder.Label"),
    hint: localize("SIPD.Settings.StorageFolder.Hint"),
    type: String,
    default: "",
    onChange: () => {
      void ensurePlayerStorageDirectories();
    }
  });

  game.settings.register(MODULE_ID, UI_THEME_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.Theme.Label"),
    hint: localize("SIPD.Settings.Theme.Hint"),
    type: String,
    choices: getThemeSettingChoices(),
    default: UI_THEMES.SIGNATURE
  });

  game.settings.register(MODULE_ID, WINDOW_STATE_SETTING, {
    scope: "client",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(MODULE_ID, LAST_BATCH_ACTION_SETTING, {
    scope: "client",
    config: false,
    type: String,
    default: BATCH_ACTIONS.JOURNAL_PAGES
  });

  game.settings.register(MODULE_ID, MAX_IMAGE_SIZE_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.MaxImageSize.Label"),
    hint: localize("SIPD.Settings.MaxImageSize.Hint"),
    type: Number,
    choices: getMaxImageSizeChoices(),
    default: 0
  });

  game.settings.register(MODULE_ID, CONVERT_WEBP_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.ConvertWebp.Label"),
    hint: localize("SIPD.Settings.ConvertWebp.Hint"),
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, WEBP_QUALITY_SETTING, {
    scope: "client",
    config: true,
    name: localize("SIPD.Settings.WebpQuality.Label"),
    hint: localize("SIPD.Settings.WebpQuality.Hint"),
    type: Number,
    range: {min: 50, max: 100, step: 5},
    default: 85
  });

  // "", "shown" or "used": the quiet first hint for the GM comes once per world
  game.settings.register(MODULE_ID, FIRST_HINT_SETTING, {
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  game.settings.register(MODULE_ID, ACKNOWLEDGED_VERSIONS_SETTING, {
    scope: "client",
    config: false,
    type: String,
    default: ""
  });

  game.settings.registerMenu(MODULE_ID, "selfTest", {
    name: localize("SIPD.SelfTest.Title"),
    label: localize("SIPD.SelfTest.Run"),
    hint: localize("SIPD.SelfTest.Hint"),
    icon: "fa-solid fa-stethoscope",
    type: SelfTestMenu,
    restricted: true
  });

  registerDebugMenu(MODULE_ID, {
    name: localize("SIPD.Debug.Title"),
    label: localize("SIPD.Debug.Save"),
    hint: localize("SIPD.Debug.Hint")
  });
  registerDebugProvider({
    moduleId: MODULE_ID,
    label: () => localize("SIPD.Debug.Entry"),
    notice: file => localize("SIPD.Debug.Saved", {file}),
    applies: message => String(message?.content ?? "").includes("sipd-chat-images"),
    message: describeChatImages,
    recent: describeDebugState
  });

  registerUsage(MODULE_ID, {
    features: ["imagePaste", "imageDrop", "batchImport", "sceneImage", "tileImage", "journalImage", "tokenImage", "showToPlayers",
      "contextImport", "itemImage", "dropIndicator", "gridFound", "gridNotFound", "gridFromSize", "gridMeasured", "gridKept", "gridChanged", "gridFitted", "hexScene",
      "imageRestored", "webpChosen", "backgroundRemoved", "frameAdded",
      "notePicture", "outfitAdded", "outfitWorn", "lensShare", "audioPaste", "audioDrop"],
    settings: [UI_THEME_SETTING, ALLOW_PLAYER_TOOL_SETTING, CONVERT_WEBP_SETTING, DROP_INDICATOR_SETTING, AUTO_GRID_SETTING, AUDIO_SETTINGS.ENABLED]
  });

  registerQuickKeybindings();
  Hooks.on("renderChatMessageHTML", onRenderChatMessage);
});

// Both shortcuts can be changed under Configure Controls. Alt+Shift is left out, Windows switches the keyboard
// layout with it.
function registerQuickKeybindings() {
  const keybindings = game.keybindings;
  if ( typeof keybindings?.register !== "function" ) return;
  keybindings.register(MODULE_ID, "quickInsert", {
    name: localize("SIPD.Keybindings.QuickInsert.Name"),
    hint: localize("SIPD.Keybindings.QuickInsert.Hint"),
    editable: [{key: "KeyV", modifiers: ["Alt"]}],
    onDown: () => onQuickInsertKey(QUICK_TARGETS.DEFAULT)
  });
  keybindings.register(MODULE_ID, "quickShare", {
    name: localize("SIPD.Keybindings.QuickShare.Name"),
    hint: localize("SIPD.Keybindings.QuickShare.Hint"),
    editable: [{key: "KeyP", modifiers: ["Alt"]}],
    onDown: () => onQuickInsertKey(QUICK_TARGETS.SHARE)
  });
  // Without a default key, it can be set under Configure Controls
  keybindings.register(MODULE_ID, "previousPicture", {
    name: localize("SIPD.Keybindings.PreviousPicture.Name"),
    hint: localize("SIPD.Keybindings.PreviousPicture.Hint"),
    editable: [],
    onDown: () => {
      void restoreLastPicture();
      return true;
    }
  });
}

function getMaxImageSizeChoices() {
  return Object.fromEntries(MAX_IMAGE_SIZE_CHOICES.map(size => [
    size,
    size ? `${size} px` : localize("SIPD.Settings.MaxImageSize.Off")
  ]));
}

// Images posted to chat open in a popout on click, like images in journal pages.
function onRenderChatMessage(_message, html) {
  const element = html instanceof HTMLElement ? html : html?.[0];
  for ( const image of element?.querySelectorAll?.(".sipd-chat-images img, .sipd-chat-images video") ?? [] ) {
    const name = image.getAttribute("alt") || image.getAttribute("aria-label") || "";
    image.addEventListener("click", () => openImagePreview(image.getAttribute("src"), name));
  }
}

Hooks.once("ready", () => {
  void ensureModuleTranslationsLoaded().then(() => noticeNewVersions());
  const module = game.modules?.get?.(MODULE_ID);
  if ( module ) module.api = {
    runSelfTest,
    // The previous picture of a token, tile, actor or item (its uuid), without an uuid the last replacement of this session
    restorePreviousPicture: uuid => (uuid ? restorePictureOf(uuid) : restoreLastPicture()),
    hasPreviousPicture: uuid => Boolean(uuid ? UNDO_JOURNAL.latestFor(uuid) : UNDO_JOURNAL.latest()),
    // One file for all of Sephral's modules, without a message id about their latest picture
    saveDebugFile: messageId => saveSharedDebugFile(messageId ?? null, {moduleId: MODULE_ID}),
    // The windows of the module over made-up pictures, nothing saved (translators, testing; see samples.mjs)
    samples: () => sampleWindows(sampleInternals()),
    // Sound files (File objects) as an ambient sound on the board or sounds in a playlist, like a paste or a drop
    importAudio: (files, options={}) => importAudioFiles(Array.from(files ?? []), {paste: !options.drop, ...options})
  };
  configureAudio({
    moduleId: MODULE_ID,
    localize,
    enabled: () => Boolean(getRegisteredSettingValue(AUDIO_SETTINGS.ENABLED, true)),
    getSetting: key => getRegisteredSettingValue(key, null),
    setSetting: (key, value) => game.settings.set(MODULE_ID, key, value),
    upload: (file, {directory=null}={}) => uploadAudioFile(file, {directory})
  });
  migrateTokenFrameSetting();
  void ensurePlayerStorageDirectories();
  document.addEventListener("paste", onPaste, true);
  document.addEventListener("dragover", onDragOver, true);
  document.addEventListener("drop", onDrop, true);
  document.addEventListener("dragleave", onDragLeave, true);
  document.addEventListener("pointermove", trackPointer, {capture: true, passive: true});
  document.documentElement?.addEventListener?.("pointerleave", forgetPointer);
  globalThis.addEventListener?.("blur", () => DROP_INDICATOR?.hide());
  void ensureModuleTranslationsLoaded().then(() => {
    showDropTip();
    showFirstHint();
  });
});

Hooks.on("renderTokenHUD", (app, html) => addPreviousPictureHud(app, html));
Hooks.on("renderTileHUD", (app, html) => addPreviousPictureHud(app, html));
Hooks.on("getHeaderControlsApplicationV2", (app, controls) => addPreviousPictureControl(app, controls));

// Pastes and shortcuts have no position of their own, they go to what is under the mouse.
let LAST_POINTER = null;
let DROP_INDICATOR = null;

function trackPointer(event) {
  LAST_POINTER = {x: event.clientX, y: event.clientY};
}

function forgetPointer() {
  LAST_POINTER = null;
}

// The token, tile or open sheet under the mouse, for a paste. An empty spot on the board keeps the usual paste.
function getPointerContext(media=null) {
  if ( !LAST_POINTER ) return null;
  const context = resolveContextAt(LAST_POINTER, {media});
  return context?.kind === CONTEXT_KINDS.CANVAS ? null : context;
}

async function onPaste(event) {
  // A shortcut waiting for this paste works without the paste setting, it was pressed on purpose
  if ( !game.settings.get(MODULE_ID, ENABLE_PASTE_SETTING) && !hasArmedQuickTarget() ) return;
  if ( isEditableTarget(event.target) ) return;
  if ( !canCurrentUserUseTool() ) return;

  // Sound files go to an ambient sound or a playlist, pictures and videos in the same paste keep their flow
  if ( audioImportEnabled() ) {
    const files = collectImageFiles(event.clipboardData, {audio: true});
    if ( files.some(mayBeAudio) ) {
      event.preventDefault();
      event.stopPropagation();
      const quickTarget = takeArmedQuickTarget();
      try {
        await importMixedFiles(files, {paste: true, quickTarget, clientPoint: LAST_POINTER});
      } catch (error) {
        console.error(`${MODULE_ID} | Paste handling failed`, error);
        ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
      }
      return;
    }
  }

  // Several images (or several image links, one per line) become a batch
  const clipboardImages = extractClipboardImages(event);
  const imageUrls = clipboardImages.length ? [] : extractClipboardImageUrls(event);
  const batch = clipboardImages.length > 1 ? clipboardImages : imageUrls;
  const clipboardImage = clipboardImages[0] ?? null;
  // The same link on several lines collapses to one link, which is a normal single image
  const imageUrl = (clipboardImage || (batch.length > 1)) ? null : (batch[0] ?? extractClipboardImageUrl(event));
  if ( !clipboardImage && !imageUrl && (batch.length < 2) ) return;

  event.preventDefault();
  event.stopPropagation();
  countFeature(MODULE_ID, "imagePaste");
  const quickTarget = takeArmedQuickTarget();
  // A single image goes to the token, tile or sheet under the mouse
  const context = (batch.length > 1) ? null : getPointerContext({video: clipboardImage ? isVideoFile(clipboardImage) : isVideoPath(imageUrl)});

  try {
    if ( batch.length > 1 ) await importImageBatch(batch, {quickTarget});
    else await importImage(async () => clipboardImage ?? fetchDroppedImage(imageUrl), {quickTarget, context});
  } catch (error) {
    console.error(`${MODULE_ID} | Paste handling failed`, error);
    ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
  }
}

// Whether SIPD takes a drag or a drop at this element
function acceptsDrag(event) {
  if ( !game.settings.get(MODULE_ID, ENABLE_DROP_SETTING) && !hasArmedQuickTarget() ) return false;
  if ( isEditableTarget(event.target) || isFoundryDropZone(event.target) ) return false;
  if ( !canCurrentUserUseTool() ) return false;
  return hasTransferableImage(event.dataTransfer, {audio: audioImportEnabled()});
}

function onDragOver(event) {
  if ( !acceptsDrag(event) ) {
    DROP_INDICATOR?.hide();
    return;
  }

  event.preventDefault();
  if ( event.dataTransfer ) event.dataTransfer.dropEffect = "copy";
  updateDropIndicator(event);
}

function onDragLeave(event) {
  if ( DROP_INDICATOR?.visible && isLeavingWindow(event) ) DROP_INDICATOR.leave();
}

async function onDrop(event) {
  DROP_INDICATOR?.hide();
  // Like a paste, a drop a shortcut waits for works without the drop setting
  if ( !acceptsDrag(event) ) return;

  // Dropped files can only be read during the event, so the batch is collected before anything awaits
  const audioOn = audioImportEnabled();
  const droppedFiles = collectImageFiles(event.dataTransfer, {audio: audioOn});
  if ( audioOn && droppedFiles.some(mayBeAudio) ) {
    event.preventDefault();
    event.stopPropagation();
    const quickTarget = takeArmedQuickTarget();
    try {
      await importMixedFiles(droppedFiles, {paste: false, quickTarget, dropPoint: getCanvasDropPoint(event), dropEvent: event});
    } catch (error) {
      console.error(`${MODULE_ID} | Drop handling failed`, error);
      ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
    }
    return;
  }
  // Dropped text without a link (a text selection, Foundry's own drag data) is left to Foundry
  if ( !droppedFiles.length && !getDroppedUri(event.dataTransfer) ) return;

  event.preventDefault();
  event.stopPropagation();
  countFeature(MODULE_ID, "imageDrop");
  const quickTarget = takeArmedQuickTarget();

  // Tiles from a drop onto the canvas go where the image was dropped
  const dropPoint = getCanvasDropPoint(event);
  const droppedUrls = droppedFiles.length ? [] : extractDroppedImageUrls(event.dataTransfer);
  const batch = droppedFiles.length > 1 ? droppedFiles : droppedUrls;
  // A single image dropped onto a token, a tile or an open sheet goes there
  const video = droppedFiles.length ? isVideoFile(droppedFiles[0]) : isVideoPath(getDroppedUri(event.dataTransfer));
  const context = (batch.length > 1) ? null : resolveContextAt({x: event.clientX, y: event.clientY, target: event.target}, {media: {video}});
  try {
    if ( batch.length > 1 ) await importImageBatch(batch, {dropPoint, quickTarget});
    else await importImage(() => extractDroppedImage(event.dataTransfer), {dropPoint, quickTarget, context});
  } catch (error) {
    console.error(`${MODULE_ID} | Drop handling failed`, error);
    ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
  }
}

// Foundry's file browser uploads files dropped onto its file list into the browsed folder itself
function isFoundryDropZone(target) {
  return (target instanceof HTMLElement) && Boolean(target.closest("section[data-files]"));
}

function isEditableTarget(target) {
  if ( !(target instanceof HTMLElement) ) return false;
  return Boolean(target.closest([
    "input",
    "textarea",
    "select",
    "[contenteditable='']",
    "[contenteditable='true']",
    ".editor-content",
    ".cm-content",
    ".prosemirror"
  ].join(", ")));
}

function extractClipboardImage(event) {
  return extractClipboardImages(event)[0] ?? null;
}

function extractClipboardImages(event) {
  return collectImageFiles(event.clipboardData);
}

// Image and video files of a clipboard or drop, from its items or else from its file list.
// With audio, sound files count as well (by type, or by extension when the browser names no type).
function collectImageFiles(transfer, {audio=false}={}) {
  const wanted = file => isSupportedMediaType(file.type) || (audio && (audioKind(file) !== "other"));
  const files = [];
  for ( const item of Array.from(transfer?.items ?? []) ) {
    if ( item.kind !== "file" ) continue;
    const typed = isSupportedMediaType(item.type) || (audio && baseMediaType(item.type).startsWith("audio/"));
    // A file without a type is looked at by its name
    if ( !typed && !(audio && (!item.type || (baseMediaType(item.type) === "application/octet-stream"))) ) continue;
    const file = item.getAsFile();
    if ( file && (typed || wanted(file)) ) files.push(file);
  }
  if ( files.length ) return files;
  return Array.from(transfer?.files ?? []).filter(wanted);
}

// "video/mp4; codecs=avc1" counts as video/mp4
function baseMediaType(type) {
  return String(type ?? "").split(";")[0].trim().toLowerCase();
}

function isVideoType(type) {
  return Object.hasOwn(VIDEO_MIME_TYPES, baseMediaType(type));
}

// Images of any kind and the videos Foundry plays (WebM, MP4, OGV)
function isSupportedMediaType(type) {
  return baseMediaType(type).startsWith("image/") || isVideoType(type);
}

function isVideoFile(file) {
  return isVideoType(file?.type);
}

// Copied image links arrive as plain text. Only a single image URL counts, any other text is left alone.
function extractClipboardImageUrl(event) {
  return parseImageUrl(event.clipboardData?.getData?.("text/plain"));
}

// Several image links, one per line
function extractClipboardImageUrls(event) {
  return parseImageUrlList(event.clipboardData?.getData?.("text/plain"), parseImageUrl);
}

function parseImageUrl(text) {
  const value = String(text ?? "").trim();
  if ( !value || /\s/.test(value) ) return null;
  if ( /^data:image\/[a-z0-9.+-]+[;,]/i.test(value) ) return value;

  let url;
  try {
    url = new URL(value);
  } catch (_error) {
    return null;
  }
  if ( !["http:", "https:"].includes(url.protocol) ) return null;
  return MEDIA_URL_EXTENSIONS.includes(getFileExtension(url.pathname)) ? url.href : null;
}

function hasTransferableImage(dataTransfer, {audio=false}={}) {
  if ( !dataTransfer ) return false;

  const files = Array.from(dataTransfer.files ?? []);
  if ( files.some(file => isSupportedMediaType(file.type) || (audio && (audioKind(file) !== "other"))) ) return true;

  const items = Array.from(dataTransfer.items ?? []);
  if ( items.some(item => item.kind === "file" && (isSupportedMediaType(item.type) || (audio && baseMediaType(item.type).startsWith("audio/")))) ) return true;

  const types = Array.from(dataTransfer.types ?? []);
  return types.includes("text/uri-list") || types.includes("text/html");
}

async function extractDroppedImage(dataTransfer) {
  const items = Array.from(dataTransfer?.items ?? []);
  for ( const item of items ) {
    if ( item.kind !== "file" ) continue;
    if ( !isSupportedMediaType(item.type) ) continue;
    const file = item.getAsFile();
    if ( file ) return file;
  }

  const files = Array.from(dataTransfer?.files ?? []);
  const imageFile = files.find(file => isSupportedMediaType(file.type));
  if ( imageFile ) return imageFile;

  const uri = getDroppedUri(dataTransfer);
  if ( !uri ) return null;

  return fetchDroppedImage(uri);
}

function getDroppedUri(dataTransfer) {
  const read = (type) => {
    try {
      return dataTransfer?.getData?.(type) ?? "";
    } catch (_error) {
      return "";
    }
  };
  return pickDroppedUri({uriList: read("text/uri-list"), text: read("text/plain"), html: read("text/html")});
}

function extractDroppedImageFiles(dataTransfer) {
  return collectImageFiles(dataTransfer);
}

// A drop of several links lists them in text/uri-list, one per line
function extractDroppedImageUrls(dataTransfer) {
  return parseUriList(dataTransfer?.getData?.("text/uri-list"));
}

async function fetchDroppedImage(rawUri) {
  const uri = rawUri.split(/\r?\n/).find(line => line && !line.startsWith("#"))?.trim();
  if ( !uri ) return null;

  let response;
  try {
    response = await fetch(uri);
  } catch (error) {
    throw createFetchFailedError(uri);
  }

  if ( !response.ok ) {
    throw createFetchFailedError(uri);
  }

  const blob = await response.blob();
  // Servers that send a generic type (application/octet-stream) still get the type of the link's extension
  const mimeType = isSupportedMediaType(blob.type) ? baseMediaType(blob.type) : guessMimeTypeFromUri(uri);
  if ( !isSupportedMediaType(mimeType) ) return null;

  const extension = extensionForMimeType(mimeType);
  const fileName = fileNameFromUri(uri, extension);
  return new File([blob], fileName, {type: mimeType, lastModified: Date.now()});
}

// Carries the URL along, so the caller can offer to use it directly (CORS blocks or network errors).
function createFetchFailedError(uri) {
  const error = new Error(localize("SIPD.Error.DropFetchFailed"));
  error.remoteUrl = uri;
  return error;
}

// By the extension of the path, so links with a query such as "map.png?width=800" count as well
function guessMimeTypeFromUri(uri) {
  let path = String(uri ?? "");
  try {
    path = new URL(path).pathname;
  } catch (_error) {}
  return MEDIA_TYPES_BY_EXTENSION[getFileExtension(path)] ?? "";
}

function fileNameFromUri(uri, fallbackExtension) {
  try {
    const url = new URL(uri);
    // A data: URL holds the image itself, its "path" is no file name
    const candidate = url.protocol === "data:" ? "" : url.pathname.split("/").at(-1)?.trim();
    if ( candidate ) return candidate;
  } catch (error) {}

  return `${slugify(defaultDocumentName()) || "dropped-image"}.${fallbackExtension}`;
}

function canCurrentUserUseTool() {
  return game.user?.isGM || game.settings.get(MODULE_ID, ALLOW_PLAYER_TOOL_SETTING);
}

function getPlayerActionWhitelist() {
  const value = getRegisteredSettingValue(PLAYER_ACTIONS_SETTING, []);
  const actions = value instanceof Set || Array.isArray(value) ? Array.from(value) : [];
  return new Set(actions.filter(action => PLAYER_SELECTABLE_ACTIONS.includes(action)));
}

function canUserPerformAction(action) {
  const user = game.user;
  if ( !user ) return false;
  if ( user.isGM ) return true;
  if ( !canCurrentUserUseTool() ) return false;
  if ( action === ACTIONS.PREVIEW_ONLY ) return true;
  if ( !getPlayerActionWhitelist().has(action) ) return false;

  // The GM opt-in above is the only gate for sharing: Foundry relays shared images without a permission check.
  // Token, portrait, item and journal page targets also check ownership of the document when they run. A page goes
  // into a journal entry the player owns, which needs no permission to create journal entries.
  switch ( action ) {
    case ACTIONS.UPLOAD_DIRECTORY:
    case ACTIONS.SHARE_IMAGE:
    case ACTIONS.CHAT_IMAGE:
    case ACTIONS.TOKEN_IMAGE:
    case ACTIONS.ACTOR_PORTRAIT:
    case ACTIONS.ITEM_IMAGE:
    case ACTIONS.JOURNAL_PAGE:
      return user.hasPermission("FILES_UPLOAD");
    case ACTIONS.JOURNAL_IMAGE:
      return user.hasPermission("FILES_UPLOAD") && user.hasPermission("JOURNAL_CREATE");
    default:
      return false;
  }
}

function canUserShareImages() {
  return canUserPerformAction(ACTIONS.SHARE_IMAGE);
}

function getPermittedActions() {
  if ( game.user?.isGM ) return Object.values(ACTIONS).filter(action => isBridgeAvailable(action));
  if ( !canCurrentUserUseTool() ) return [];
  return Object.values(ACTIONS).filter(action => canUserPerformAction(action));
}

// A bridge target is available while its partner module is active with the functions it needs, a normal target always.
// Players never get one, they are not in the player whitelist.
function isBridgeAvailable(action) {
  const bridge = BRIDGE_ACTIONS[action];
  if ( !bridge ) return true;
  return Boolean(game.user?.isGM) && hasApi(game.modules?.get?.(bridge.module), bridge.api);
}

// Loads the image and runs the import. An image URL that cannot be downloaded may be used directly instead.
async function importImage(loadImage, options={}) {
  let file;
  try {
    file = await loadImage();
  } catch (error) {
    if ( !error?.remoteUrl ) throw error;
    return handleRemoteImageUrl(error.remoteUrl, options);
  }
  if ( file ) await handleImportedImage(file, options);
}

async function handleImportedImage(file, {dropPoint=null, quickTarget=null, context=null}={}) {
  const preparedFile = prepareClipboardFile(file);
  const video = isVideoFile(preparedFile);
  const objectUrl = URL.createObjectURL(preparedFile);
  let releaseObjectUrl = true;

  try {
    const dimensions = await readMediaDimensions(objectUrl, {video});
    // The WebP conversion has its own choice in the dialog, so the plan here is the shrinking alone
    const optimizePlan = video ? null : await getImageOptimizationPlan(preparedFile, dimensions, {...getImageOptimizationOptions(), webp: false});
    const webpTools = video ? null : await createWebpTools(preparedFile, dimensions);
    const pixelTools = video ? null : await createPixelTools(preparedFile);
    // The original name, a copied link or a file such as "Tavern 30x20.webp" may name the grid of a new scene
    let grid = detectGridFromFileName(file.name, dimensions);
    // Without a grid in the name the picture itself is searched. The dialog opens at once and fills the grid in when
    // the search is done, a shortcut that creates a scene waits for it.
    const gridTools = (!video && !grid) ? createGridTools(preparedFile, dimensions) : null;
    if ( gridTools?.auto && quickTarget && (getQuickAction(quickTarget, {video, context}) === ACTIONS.SCENE_BACKGROUND) ) {
      grid = (await gridTools.search())?.grid ?? null;
    }
    // Neither the name nor the picture names a grid: a size that clearly fits the image size is taken
    if ( !grid && !video && quickTarget && (getQuickAction(quickTarget, {video, context}) === ACTIONS.SCENE_BACKGROUND) ) {
      const winner = clearWinner(gridSizeCandidates(dimensions.width, dimensions.height));
      if ( winner ) grid = {size: winner.size, columns: winner.columns, source: "size"};
    }
    const decision = await resolveImportDecision({
      quickTarget,
      context,
      previewUrl: objectUrl,
      ...dimensions,
      optimizePlan,
      sourceType: preparedFile.type,
      video,
      grid,
      gridTools: grid ? null : gridTools,
      webpTools,
      pixelTools
    });
    if ( !decision ) return;

    if ( game.user?.isGM && actionUsesSelectableUploadDirectory(decision.action) ) {
      await rememberUploadDirectory(decision.uploadDirectory);
    }

    // Shrinking and WebP only apply to uploads, unless the dialog switched them off. The file name hashes the final bytes.
    const needsUpload = requiresPersistentPath(decision.action, decision.shareToPlayers);
    // A token picture may be cut to its centered square first
    const cropped = (needsUpload && decision.squareCrop && !video) ? await cropImageToSquare(preparedFile, dimensions) : null;
    let source = cropped?.changed ? cropped.file : preparedFile;
    let sourceSize = cropped?.changed ? {width: cropped.width, height: cropped.height} : dimensions;
    // Then the background goes and the frame is drawn, before shrinking and WebP
    const cutBackground = needsUpload && !video && Boolean(decision.removeBackground);
    const frame = (needsUpload && !video) ? resolveDecisionFrame(decision, context) : null;
    const pixels = (cutBackground || frame)
      ? await processPictureFile(source, {removeBackground: cutBackground, tolerance: decision.backgroundTolerance, frame})
      : null;
    if ( pixels?.file ) {
      source = pixels.file;
      sourceSize = {width: pixels.width, height: pixels.height};
    }
    if ( cutBackground && pixels?.backgroundSkipped ) {
      ui.notifications.info(localize(pixels.backgroundSkipped === "transparent" ? "SIPD.Notification.BackgroundTransparent" : "SIPD.Notification.BackgroundNotPlain"));
    }
    // A picture for the players to read in Handout Lens keeps its size
    const readable = keepsFullSize({lensActive: isLensActive(), sharing: (decision.action === ACTIONS.SHARE_IMAGE) || decision.shareToPlayers});
    const upload = needsUpload
      ? await prepareUploadFile(source, sourceSize, {optimize: decision.optimize && !readable, webp: decision.webp})
      : {file: preparedFile, ...dimensions};
    const reusableUploadTarget = getReusableManagedUploadTarget(decision.action, upload.file);
    const path = needsUpload
      ? await uploadClipboardFile(upload.file, {directory: decision.uploadDirectory, targetPath: reusableUploadTarget})
      : objectUrl;

    if ( path === objectUrl ) releaseObjectUrl = false;

    const layout = fitSceneToGrid(decision.grid, dimensions, upload);
    const sceneWithGrid = (decision.action === ACTIONS.SCENE_BACKGROUND) && Boolean(decision.grid);
    const gridKept = sceneWithGrid && (decision.gridSource === "found");
    const gridFromSize = sceneWithGrid && (decision.gridSource === "size");
    // A grid was found, but the scene gets another one: typed, measured or another type
    const gridChanged = sceneWithGrid && Boolean(decision.gridFoundBefore) && (decision.gridSource !== "found");
    await executeAction({
      ...getDecisionOptions(decision),
      path,
      width: layout.width,
      height: layout.height,
      grid: layout.grid,
      video,
      temporaryObjectUrl: path === objectUrl ? objectUrl : null,
      dropPoint,
      context
    });
    if ( pixels?.backgroundRemoved ) {
      countFeature(MODULE_ID, "backgroundRemoved");
      tipUsed(MODULE_ID, "backgroundRemoved");
    }
    if ( pixels?.frameAdded ) {
      countFeature(MODULE_ID, "frameAdded");
      tipUsed(MODULE_ID, "frameAdded");
    }
    if ( gridKept ) countFeature(MODULE_ID, "gridKept");
    if ( gridFromSize ) {
      countFeature(MODULE_ID, "gridFromSize");
      tipUsed(MODULE_ID, "gridFromSize");
    }
    if ( gridChanged ) countFeature(MODULE_ID, "gridChanged");
    if ( decision.webp && needsUpload && !getImageOptimizationOptions().webp ) countFeature(MODULE_ID, "webpChosen");
    if ( decision.webp && needsUpload ) tipUsed(MODULE_ID, "webpChosen");
  } finally {
    if ( releaseObjectUrl ) URL.revokeObjectURL(objectUrl);
  }
}

function getDecisionOptions(decision) {
  return {
    action: decision.action,
    name: decision.name,
    shareToPlayers: decision.shareToPlayers,
    activateScene: decision.activateScene,
    navigation: decision.navigation,
    recipients: decision.recipients ?? [],
    prototypeToken: Boolean(decision.prototypeToken),
    tokenScope: decision.tokenScope ?? null,
    chatMode: decision.chatMode ?? CHAT_MODES.CURRENT,
    grid: decision.grid ?? null
  };
}

// The dialog, or the target of a shortcut when that target is possible right now.
async function resolveImportDecision({quickTarget=null, ...prompt}) {
  if ( quickTarget ) {
    const decision = buildQuickDecision(quickTarget, prompt);
    if ( decision ) return decision;
    ui.notifications.warn(localize("SIPD.Quick.Unavailable", {target: getQuickTargetLabel(quickTarget, prompt)}));
  }
  return promptForImportDecision(prompt);
}

// The token scope, crop default and question setting of the token target
function getLastTokenScope() {
  try {
    return normalizeTokenScope(game.settings.get(MODULE_ID, LAST_TOKEN_SCOPE_SETTING));
  } catch (_error) {
    return TOKEN_SCOPES.TOKEN;
  }
}

function getSquareTokenCropDefault() {
  try {
    return Boolean(game.settings.get(MODULE_ID, SQUARE_TOKEN_CROP_SETTING));
  } catch (_error) {
    return false;
  }
}

// The first version saved "round" and "square", which are the flat styles now
function migrateTokenFrameSetting() {
  try {
    const stored = game.settings.get(MODULE_ID, TOKEN_FRAME_SETTING);
    const style = normalizeFrameStyle(stored);
    if ( style !== stored ) void game.settings.set(MODULE_ID, TOKEN_FRAME_SETTING, style);
  } catch (_error) {
    // the default applies
  }
}

function getTokenFrameDefault() {
  try {
    return normalizeFrameStyle(game.settings.get(MODULE_ID, TOKEN_FRAME_SETTING));
  } catch (_error) {
    return FRAME_STYLES.NONE;
  }
}

// The colour of the player who owns the actor (a player before the GM, an online one first), else the user's own
function getOwnerColor(actor) {
  const users = Array.from(game.users ?? []);
  const owners = actor ? users.filter(user => !user.isGM && actor.testUserPermission?.(user, "OWNER")) : [];
  const user = owners.find(entry => entry.active) ?? owners[0] ?? game.user;
  return normalizeHexColor(user?.color?.css ?? String(user?.color ?? ""));
}

// The name of a frame style in the picker, the setting and the tooltips
function frameStyleLabel(style) {
  return localize(style === FRAME_STYLES.NONE ? "SIPD.Dialog.FrameNone" : `SIPD.FrameStyle.${style}`);
}

// What the frame colours depend on: the token or actor the picture is for
function getFrameContextInfo(context=null) {
  let token = null;
  let actor = null;
  try {
    token = getEligibleTokens(context)[0] ?? null;
    actor = token?.actor ?? token?.document?.actor ?? getEligibleActors(context)[0] ?? null;
  } catch (_error) {
    // No canvas, no token
  }
  const neutral = globalThis.CONST?.TOKEN_DISPOSITIONS?.NEUTRAL ?? 0;
  return {
    ownerColor: getOwnerColor(actor),
    disposition: token?.document?.disposition ?? actor?.prototypeToken?.disposition ?? neutral
  };
}

// The frame to draw: style, ring thickness and the colour of the chosen source, or null without a frame
function resolveDecisionFrame(decision, context=null) {
  const frame = decision?.frame;
  if ( !frame || (normalizeFrameStyle(frame.style) === FRAME_STYLES.NONE) ) return null;
  const info = getFrameContextInfo(context);
  return {
    style: normalizeFrameStyle(frame.style),
    thickness: frame.thickness,
    color: resolveFrameColor({source: frame.source, custom: frame.custom, ownerColor: info.ownerColor, disposition: info.disposition})
  };
}

// The picture tools of one import, or null when the picture cannot be worked on (video, GIF, SVG, animated pictures)
async function createPixelTools(file) {
  try {
    if ( !file || (typeof globalThis.createImageBitmap !== "function") || await isAnimatedFile(file) ) return null;
    return await createPixelPreview(file);
  } catch (_error) {
    return null;
  }
}

function normalizeFrameChoice(frame, allowed=true) {
  return {
    style: allowed ? normalizeFrameStyle(frame?.style) : FRAME_STYLES.NONE,
    source: normalizeFrameSource(frame?.source),
    custom: normalizeHexColor(frame?.custom, "#ffffff"),
    thickness: normalizeFrameThickness(frame?.thickness)
  };
}

function askForTokenScope() {
  try {
    return game.settings.get(MODULE_ID, ASK_TOKEN_SCOPE_SETTING) !== false;
  } catch (_error) {
    return true;
  }
}

// The decision the dialog would return with its defaults, for the target of a shortcut. Null when the target
// is not possible right now, for example a token target without a selected token.
// The grid choice of a grid from the file name or from the picture
function gridChoiceFromSource(grid) {
  if ( grid.source === "found" ) return {type: grid.type, size: grid.size, exact: grid.exact, anchor: grid.anchor};
  // A size taken from the image size belongs to a square map
  if ( grid.source === "size" ) return {type: getGridTypes().SQUARE, size: grid.size, columns: grid.columns};
  return {type: getDefaultGridType(), size: grid.size, columns: grid.columns};
}

function buildQuickDecision(quickTarget, {remoteUrl=false, video=false, grid=null, context=null}={}) {
  const action = getQuickAction(quickTarget, {remoteUrl, video, context});
  const choice = getActionChoices({remoteUrl, video, context}).find(entry => entry.value === action);
  if ( !choice || choice.disabled ) return null;

  const defaults = getDialogDefaults({remoteUrl, video, context});
  return normalizeActionDecision({
    name: defaultDocumentName(),
    action,
    uploadDirectory: defaults.uploadDirectory,
    shareToPlayers: defaults.shareToPlayers,
    activateScene: defaults.activateScene,
    navigation: defaults.navigation,
    recipients: [],
    tokenScope: getLastTokenScope(),
    squareCrop: getSquareTokenCropDefault(),
    frame: {style: getTokenFrameDefault()},
    chatMode: CHAT_MODES.CURRENT,
    optimize: true,
    grid: grid ? gridChoiceFromSource(grid) : null,
    gridSource: ["found", "size"].includes(grid?.source) ? grid.source : null
  }, {remoteUrl, video, context});
}

// The target the dialog would preselect. A remembered target the user may not use at all (a player's default) gives
// way like in the dialog, one the user may use but not right now (no selected token) stays, so nothing else happens.
// The insert shortcut over a token, tile or sheet changes that one.
function getQuickAction(quickTarget, {remoteUrl=false, video=false, context=null}={}) {
  if ( quickTarget === QUICK_TARGETS.SHARE ) return ACTIONS.SHARE_IMAGE;
  const choices = getActionChoices({remoteUrl, video, context});
  if ( context?.action && choices.some(choice => (choice.value === context.action) && !choice.disabled) ) return context.action;
  const preferred = getPreferredAction();
  if ( choices.some(choice => choice.value === preferred) ) return preferred;
  return getDialogDefaults({remoteUrl, video}).action;
}

function getQuickTargetLabel(quickTarget, {context=null}={}) {
  const action = getQuickAction(quickTarget, {context});
  if ( actionTargetsContext(action, context) ) return getContextActionLabel(action, context);
  return getAllActionChoices().find(choice => choice.value === action)?.label ?? action;
}

// A shortcut reads the clipboard itself. When the browser does not allow that (plain HTTP, a refused
// permission, copied files) or finds nothing, the next paste or drop within a few seconds goes to the target.
// The token, tile or sheet under the mouse is taken when the key is pressed.
function onQuickInsertKey(quickTarget) {
  if ( !canCurrentUserUseTool() ) return false;
  const context = (quickTarget === QUICK_TARGETS.DEFAULT) ? getPointerContext() : null;
  void quickInsertFromClipboard(quickTarget, {context}).catch(error => {
    console.error(`${MODULE_ID} | Shortcut import failed`, error);
    ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
  });
  return true;
}

// The menu "Module tools" does what a paste does: the copied picture opens in the import dialog. Without access to the
// clipboard, or with nothing on it, it says how to get a picture in.
async function insertFromMenu() {
  try {
    const sources = await readClipboardSources();
    if ( sources?.length ) {
      if ( !(audioImportEnabled() && sources.some(source => (typeof source !== "string") && mayBeAudio(source))) ) countFeature(MODULE_ID, "imagePaste");
      await importSources(sources, {context: null});
    }
    else if ( game.settings.get(MODULE_ID, ENABLE_PASTE_SETTING) ) ui.notifications.info(localize("SIPD.Menu.Paste"));
    else armQuickTarget(QUICK_TARGETS.DEFAULT);
  } catch (error) {
    console.error(`${MODULE_ID} | Import from the menu failed`, error);
    ui.notifications.error(localize("SIPD.Notification.Error", {message: error.message ?? String(error)}));
  }
}

// The target waits already while the clipboard is read: a paste during a permission prompt or Firefox's paste button
// takes it, and the read then imports nothing a second time.
async function quickInsertFromClipboard(quickTarget, {context=null}={}) {
  const waiting = {target: quickTarget, until: Date.now() + QUICK_ARM_DURATION};
  ARMED_QUICK_TARGET = waiting;
  const sources = await readClipboardSources();
  if ( ARMED_QUICK_TARGET !== waiting ) return;
  if ( !sources?.length ) {
    armQuickTarget(quickTarget);
    return;
  }
  ARMED_QUICK_TARGET = null;
  // Sounds are counted by their own import
  if ( !(audioImportEnabled() && sources.some(source => (typeof source !== "string") && mayBeAudio(source))) ) countFeature(MODULE_ID, "imagePaste");
  await importSources(sources, {quickTarget, context});
}

// Images, videos or image links on the clipboard, read through the Clipboard API. Null without access or when the
// browser fails to hand out the content, then the next paste gets the target.
async function readClipboardSources() {
  const clipboard = globalThis.navigator?.clipboard;
  if ( !globalThis.isSecureContext || (typeof clipboard?.read !== "function") ) return null;

  const files = [];
  let text = "";
  try {
    for ( const item of (await clipboard.read()) ?? [] ) {
      const types = Array.from(item.types ?? []);
      const audioOn = audioImportEnabled();
      const type = types.find(entry => isSupportedMediaType(entry) || (audioOn && baseMediaType(entry).startsWith("audio/")));
      const itemText = types.includes("text/plain") ? await (await item.getType("text/plain")).text() : "";
      // A file copied in the file manager comes with its name and an icon. The paste event gets the file itself.
      if ( type && isCopiedFileName(itemText) ) return [];
      if ( type ) {
        const blob = await item.getType(type);
        const sound = baseMediaType(type).startsWith("audio/");
        files.push(new File([blob], sound ? `sound.${audioExtension({type})}` : `image.${extensionForMimeType(type)}`, {type, lastModified: Date.now()}));
      }
      else if ( !text ) text = itemText;
    }
  } catch (_error) {
    return null;
  }
  if ( files.length ) return files;

  const urls = parseImageUrlList(text, parseImageUrl);
  if ( urls.length ) return urls;
  const url = parseImageUrl(text);
  return url ? [url] : [];
}

// A single file name with an image or video extension, no link
function isCopiedFileName(text) {
  const value = String(text ?? "").trim();
  if ( !value || /[\r\n]/.test(value) || /^(https?|data):/i.test(value) ) return false;
  const extension = getFileExtension(value.split(/[\\/]/).at(-1));
  return MEDIA_URL_EXTENSIONS.includes(extension) || (audioImportEnabled() && (audioKind({name: value}) !== "other"));
}

// One image (a file or a link) or several of them
async function importSources(sources, options={}) {
  // Files that may be sounds are sorted first, the pictures among them go on as usual
  if ( audioImportEnabled() && sources.every(source => typeof source !== "string") && sources.some(mayBeAudio) ) {
    return importMixedFiles(sources, {paste: true, quickTarget: options.quickTarget, clientPoint: LAST_POINTER, context: options.context});
  }
  if ( sources.length > 1 ) return importImageBatch(sources, options);
  const [source] = sources;
  return importImage(async () => (typeof source === "string") ? fetchDroppedImage(source) : source, options);
}

// Sound files go to audio-import.js, a WebM with a picture and every image stay with the picture flow
async function importMixedFiles(files, {paste, quickTarget=null, clientPoint=null, dropPoint=null, dropEvent=null, context}={}) {
  const {audio, rest} = await splitAudioFiles(files);
  if ( audio.length ) {
    await importAudioFiles(audio, {paste, clientPoint, drop: dropEvent ? {element: dropEvent.target, dropPoint} : null});
  }
  if ( !rest.length ) return;
  countFeature(MODULE_ID, paste ? "imagePaste" : "imageDrop");
  if ( rest.length > 1 ) return importImageBatch(rest, {quickTarget, dropPoint});
  const [file] = rest;
  const video = isVideoFile(file);
  let target = context;
  if ( target === undefined ) {
    target = paste
      ? getPointerContext({video})
      : resolveContextAt({x: dropEvent.clientX, y: dropEvent.clientY, target: dropEvent.target}, {media: {video}});
  }
  return importImage(async () => file, {dropPoint, quickTarget, context: target});
}

// An ambient sound or playlist sounds from sound files. Counted when something was made.
async function importAudioFiles(files, {paste=true, drop=null, clientPoint=null}={}) {
  if ( !files.length ) return null;
  if ( !canCurrentUserUseTool() ) return null;
  const result = await importAudio(files, {drop, clientPoint: clientPoint ?? LAST_POINTER});
  if ( result ) countFeature(MODULE_ID, drop || !paste ? "audioDrop" : "audioPaste");
  return result;
}

// The sound goes into a folder of its own, under a clean file name with its own extension
async function uploadAudioFile(file) {
  const base = slugify(String(file.name ?? "").replace(/\.[^.]+$/, "")) || "sound";
  const prepared = new File([file], `${base}.${audioExtension(file)}`, {type: audioMimeType(file), lastModified: Date.now()});
  return uploadClipboardFile(prepared, {directory: game.user?.isGM ? AUDIO_UPLOAD_DIRECTORY : PLAYER_AUDIO_DIRECTORY});
}

function armQuickTarget(quickTarget) {
  ARMED_QUICK_TARGET = {target: quickTarget, until: Date.now() + QUICK_ARM_DURATION};
  ui.notifications.info(localize("SIPD.Quick.Armed", {target: getQuickTargetLabel(quickTarget)}));
}

function hasArmedQuickTarget() {
  return Boolean(ARMED_QUICK_TARGET && (ARMED_QUICK_TARGET.until >= Date.now()));
}

// The waiting target applies to one paste or drop only
function takeArmedQuickTarget() {
  const target = hasArmedQuickTarget() ? ARMED_QUICK_TARGET.target : null;
  ARMED_QUICK_TARGET = null;
  return target;
}

// A sample window shows the shrinking and format texts although the world does not use them: this holds its options
// while the sample builds its dialog (see sampleInternals)
let SAMPLE_OPTIMIZATION = null;

function getImageOptimizationOptions() {
  if ( SAMPLE_OPTIMIZATION ) return {...SAMPLE_OPTIMIZATION};
  return {
    maxSize: Number(getRegisteredSettingValue(MAX_IMAGE_SIZE_SETTING, 0)) || 0,
    webp: Boolean(getRegisteredSettingValue(CONVERT_WEBP_SETTING, false)),
    quality: Number(getRegisteredSettingValue(WEBP_QUALITY_SETTING, 85))
  };
}

// The file that gets uploaded, shrunk or converted when the settings ask for it and the import did not opt out.
async function prepareUploadFile(file, dimensions, {optimize=true, webp=null}={}) {
  const options = {...resolveOptimizationOptions(getImageOptimizationOptions(), optimize)};
  // The choice of the dialog for this import beats the setting
  if ( typeof webp === "boolean" ) options.webp = webp;
  // Videos are uploaded as they are
  if ( isVideoFile(file) || !hasOptimizationOptions(options) ) return {file, ...dimensions};
  const result = await optimizeImageFile(file, dimensions, options);
  return {file: result.file, width: result.width, height: result.height};
}

// Several images from one paste or drop. Links that cannot be downloaded are skipped.
async function importImageBatch(sources, options={}) {
  const files = [];
  let skipped = 0;
  for ( const source of sources ) {
    if ( typeof source !== "string" ) {
      files.push(source);
      continue;
    }
    try {
      const file = await fetchDroppedImage(source);
      if ( file ) files.push(file);
      else skipped += 1;
    } catch (_error) {
      skipped += 1;
    }
  }

  if ( skipped ) ui.notifications.warn(localize("SIPD.Notification.BatchSkipped", {count: skipped}));
  if ( !files.length ) throw new Error(localize("SIPD.Error.DropFetchFailed"));
  if ( files.length === 1 ) return handleImportedImage(files[0], options);
  return handleImportedBatch(files, options);
}

async function handleImportedBatch(files, {dropPoint=null, quickTarget=null}={}) {
  const items = [];
  let skipped = 0;

  try {
    for ( const [index, file] of files.entries() ) {
      const preparedFile = prepareClipboardFile(file);
      const video = isVideoFile(preparedFile);
      const objectUrl = URL.createObjectURL(preparedFile);
      try {
        const dimensions = await readMediaDimensions(objectUrl, {video});
        const plan = video ? null : await getImageOptimizationPlan(preparedFile, dimensions, getImageOptimizationOptions());
        const grid = detectGridFromFileName(file.name, dimensions);
        items.push({file: preparedFile, original: file, objectUrl, sourceName: file.name, index, plan, video, grid, ...dimensions});
      } catch (_error) {
        URL.revokeObjectURL(objectUrl);
        skipped += 1;
      }
    }
    if ( skipped ) ui.notifications.warn(localize("SIPD.Notification.BatchSkipped", {count: skipped}));
    if ( !items.length ) throw new Error(localize("SIPD.Error.DimensionRead"));
    // Only one readable image left: it gets the normal dialog with every single-image target. The original file keeps
    // its name for the grid.
    if ( items.length === 1 ) return handleImportedImage(items[0].original, {dropPoint, quickTarget});

    const choices = getBatchActionChoices();
    if ( !choices.some(choice => !choice.disabled) ) {
      ui.notifications.warn(localize("SIPD.Notification.BatchUnavailable"));
      return;
    }

    const decision = normalizeBatchDecision(await promptForBatchAction({items, defaultName: defaultDocumentName()}));
    if ( !decision ) return;

    if ( game.settings.get(MODULE_ID, REMEMBER_LAST_ACTION_SETTING) ) {
      await game.settings.set(MODULE_ID, LAST_BATCH_ACTION_SETTING, decision.action);
    }
    if ( game.user?.isGM && actionUsesSelectableUploadDirectory(decision.action) ) {
      await rememberUploadDirectory(decision.uploadDirectory);
    }

    ui.notifications.info(localize("SIPD.Notification.BatchUploading", {count: items.length}));
    const results = [];
    // A new scene per image takes the grid each file name names
    const sceneGrids = decision.action === ACTIONS.SCENE_BACKGROUND;
    for ( const [position, item] of items.entries() ) {
      const upload = await prepareUploadFile(item.file, {width: item.width, height: item.height}, {optimize: decision.optimize});
      const path = await uploadClipboardFile(upload.file, {directory: decision.uploadDirectory});
      let grid = (sceneGrids && item.grid) ? {type: getDefaultGridType(), size: item.grid.size, columns: item.grid.columns} : null;
      // A map without a grid in its name is searched for a printed grid, when the user wants that
      if ( sceneGrids && !item.grid && !item.video ) {
        const tools = createGridTools(item.file, {width: item.width, height: item.height});
        const found = tools?.auto ? await tools.search() : null;
        if ( found?.found ) grid = {type: found.grid.type, size: found.grid.size, exact: found.grid.exact, anchor: found.grid.anchor};
      }
      // No grid in the name, none printed: a size that clearly fits the image size
      if ( sceneGrids && !grid && !item.video ) {
        const winner = clearWinner(gridSizeCandidates(item.width, item.height));
        if ( winner ) grid = {type: getGridTypes().SQUARE, size: winner.size, columns: winner.columns};
      }
      const layout = fitSceneToGrid(grid, item, upload);
      results.push({
        path,
        width: layout.width,
        height: layout.height,
        grid: layout.grid,
        name: batchItemName(decision.name, item.sourceName, position)
      });
    }

    await executeBatchAction({...decision, items: results, dropPoint});
    countFeature(MODULE_ID, "batchImport");
    countImportTarget(decision.action);
  } finally {
    for ( const item of items ) URL.revokeObjectURL(item.objectUrl);
  }
}

// Uses an image URL the browser could not download as it is, without uploading a copy.
async function handleRemoteImageUrl(url, {dropPoint=null, quickTarget=null, context=null}={}) {
  const video = isVideoPath(url);
  let dimensions;
  try {
    dimensions = await readMediaDimensions(url, {video});
  } catch (_error) {
    throw new Error(localize("SIPD.Error.DropFetchFailed"));
  }
  if ( !(await confirmRemoteImageUrl(url)) ) return;

  const decision = await resolveImportDecision({quickTarget, context, previewUrl: url, ...dimensions, remoteUrl: true, video});
  if ( !decision ) return;

  await executeAction({
    ...getDecisionOptions(decision),
    path: url,
    width: dimensions.width,
    height: dimensions.height,
    video,
    temporaryObjectUrl: null,
    dropPoint,
    context
  });
}

async function confirmRemoteImageUrl(url, {sample=null}={}) {
  const theme = getUITheme();
  const useUrlLabel = localize("SIPD.UrlFallback.UseUrl");
  const content = `
    <div class="sipd-shell" data-ui-theme="${escapeHtml(theme)}">
      <section class="sipd-hero">
        <div class="sipd-eyebrow">${localize("SIPD.Dialog.Eyebrow")}</div>
        <h2 class="sipd-heading">${localize("SIPD.UrlFallback.Heading")}</h2>
        <p class="sipd-summary">${localize("SIPD.UrlFallback.Intro", {host: escapeHtml(getUrlHostLabel(url))})}</p>
        <p class="sipd-summary">${localize("SIPD.UrlFallback.Hint")}</p>
        <p class="sipd-summary">${localize("SIPD.UrlFallback.Targets")}</p>
      </section>
    </div>
  `;

  const config = {
    rejectClose: false,
    window: {title: localize("SIPD.UrlFallback.Title")},
    content,
    modal: true,
    render: (_event, dialog) => {
      dialog.element.classList.add("sipd-app");
      applyDialogTheme(dialog.element, theme);
      styleActionButtons(dialog.element, {primaryLabel: useUrlLabel, secondaryLabel: localize("SIPD.Dialog.Cancel")});
    },
    buttons: [
      {
        action: "useUrl",
        label: useUrlLabel,
        default: true,
        callback: () => true
      },
      {
        action: "cancel",
        label: localize("SIPD.Dialog.Cancel")
      }
    ]
  };
  if ( sample ) return openSampleDialog(config, sample);
  const result = await foundry.applications.api.DialogV2.wait(config);
  return result === true;
}

function getUrlHostLabel(url) {
  try {
    const host = new URL(url).host;
    if ( host ) return host;
  } catch (_error) {}
  return String(url ?? "").slice(0, 60);
}

async function promptForImportDecision({previewUrl, width, height, remoteUrl=false, optimizePlan=null, sourceType=null,
  video=false, grid=null, context=null, gridTools=null, webpTools=null, pixelTools=null}) {
  const decision = normalizeActionDecision(await promptForAction({
    previewUrl,
    defaultName: defaultDocumentName(),
    width,
    height,
    remoteUrl,
    optimizePlan,
    sourceType,
    video,
    grid,
    context,
    gridTools,
    webpTools,
    pixelTools
  }), {remoteUrl, video, context});
  if ( !decision ) return null;

  if ( (decision.action === ACTIONS.TOKEN_IMAGE) && (decision.tokenScope !== getLastTokenScope()) ) {
    await game.settings.set(MODULE_ID, LAST_TOKEN_SCOPE_SETTING, decision.tokenScope);
  }

  // A target picked because of where the image was dropped is not the one to start with next time
  if ( game.settings.get(MODULE_ID, REMEMBER_LAST_ACTION_SETTING) && !actionTargetsContext(decision.action, context) ) {
    await game.settings.set(MODULE_ID, LAST_ACTION_SETTING, decision.action);
  }
  return decision;
}

function requiresPersistentPath(action, shareToPlayers) {
  return shareToPlayers || (action !== ACTIONS.PREVIEW_ONLY);
}

// DialogV2 answers a button without callback with its action name, so Cancel arrives as the text "cancel".
function normalizeActionDecision(decision, {remoteUrl=false, video=false, context=null}={}) {
  if ( !decision || (typeof decision !== "object") ) return null;

  const allowedActions = new Set(getPermittedActions().filter(action => isActionForMedia(action, {remoteUrl, video})
    && (!CONTEXT_ACTIONS.includes(action) || actionTargetsContext(action, context))));
  const action = allowedActions.has(decision.action) ? decision.action : ACTIONS.PREVIEW_ONLY;
  const behavior = getActionBehavior(action);
  const shareToPlayers = behavior.supportsShareToPlayers && canUserShareImages() && Boolean(decision.shareToPlayers);
  const sharing = shareToPlayers || behavior.supportsRecipients;
  // An older caller that only knows the prototype checkbox means the actor
  const tokenScope = behavior.supportsPrototypeToken
    ? normalizeTokenScope(decision.tokenScope, decision.prototypeToken ? TOKEN_SCOPES.ACTOR : TOKEN_SCOPES.TOKEN)
    : TOKEN_SCOPES.TOKEN;

  return {
    name: String(decision.name ?? "").trim() || defaultDocumentName(),
    action,
    uploadDirectory: game.user?.isGM ? normalizeUploadDirectory(decision.uploadDirectory) : PLAYER_UPLOAD_DIRECTORY,
    shareToPlayers,
    activateScene: behavior.supportsActivateScene && Boolean(decision.activateScene),
    navigation: behavior.supportsNavigation && Boolean(decision.navigation),
    recipients: sharing ? normalizeRecipientIds(decision.recipients, getAllUserIds()) : [],
    prototypeToken: behavior.supportsPrototypeToken && (tokenScope !== TOKEN_SCOPES.TOKEN),
    tokenScope,
    squareCrop: behavior.supportsSquareCrop && !video && Boolean(decision.squareCrop),
    removeBackground: !video && PIXEL_ACTIONS.includes(action) && Boolean(decision.removeBackground),
    backgroundTolerance: normalizeTolerance(decision.backgroundTolerance),
    frame: normalizeFrameChoice(decision.frame, behavior.supportsFrame && !video),
    gridSource: behavior.supportsGrid ? (decision.gridSource ?? null) : null,
    chatMode: (behavior.supportsChatMode && (decision.chatMode === CHAT_MODES.PUBLIC)) ? CHAT_MODES.PUBLIC : CHAT_MODES.CURRENT,
    optimize: readOptimizeChoice(decision),
    webp: (typeof decision.webp === "boolean") ? decision.webp : null,
    gridFoundBefore: behavior.supportsGrid && Boolean(decision.gridFoundBefore),
    grid: behavior.supportsGrid ? normalizeGridChoice(decision.grid, {types: getGridTypeValues(), defaultType: getDefaultGridType()}) : null
  };
}

// A linked image only reaches targets that show it in HTML, a video every target but the portrait.
function isActionForMedia(action, {remoteUrl=false, video=false}={}) {
  if ( remoteUrl && !REMOTE_URL_ACTIONS.includes(action) ) return false;
  return !(video && IMAGE_ONLY_ACTIONS.includes(action));
}

function getGridTypes() {
  return globalThis.CONST?.GRID_TYPES ?? FALLBACK_GRID_TYPES;
}

function getGridTypeValues() {
  return Object.values(getGridTypes());
}

// The system decides the grid type of a new scene, like in Foundry's own scene creation
function getDefaultGridType() {
  const type = Number(game.system?.grid?.type);
  return getGridTypeValues().includes(type) ? type : getGridTypes().SQUARE;
}

function getGridTypeChoices() {
  const types = getGridTypes();
  return Object.entries(GRID_TYPE_LABELS)
    .filter(([key]) => key in types)
    .map(([key, label]) => ({value: types[key], label: localize(label)}));
}

// Only an unchecked "save optimized" box turns optimizing off. Without the box the settings apply.
function readOptimizeChoice(decision) {
  return decision?.optimize !== false;
}

function getAllUserIds() {
  return Array.from(game.users ?? [], user => user.id);
}

// Users a shared image can go to: everyone else who is connected right now.
function getShareRecipientChoices() {
  const currentUserId = game.user?.id;
  return Array.from(game.users ?? [])
    .filter(user => user.active && (user.id !== currentUserId))
    .map(user => ({id: user.id, name: user.name}))
    .sort((left, right) => String(left.name).localeCompare(String(right.name)));
}

function defaultUploadDirectory() {
  const now = new Date();
  return `${STORAGE_ROOT}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function isForge() {
  // The Forge may declare ForgeVTT as a top-level class, which is global but not a globalThis property.
  return typeof ForgeVTT !== "undefined" && ForgeVTT?.usingTheForge === true;
}

// The Forge keeps uploads in the user's Assets Library; the world folder is not available there.
function getStorageSource() {
  return isForge() ? "forgevtt" : "data";
}

function getConfiguredStorageFolder() {
  return String(getRegisteredSettingValue(STORAGE_FOLDER_SETTING, "") ?? "")
    .replace(/\\/g, "/")
    .trim()
    .replace(/^\/+|\/+$/g, "");
}

function getWorldStorageRoot() {
  const configured = getConfiguredStorageFolder();
  if ( configured ) return configured;
  return isForge() ? `${WORLD_STORAGE_ROOT}/${game.world.id}` : `worlds/${game.world.id}/${WORLD_STORAGE_ROOT}`;
}

function getRootedStoragePath(path="") {
  const relativePath = String(path ?? "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const root = getWorldStorageRoot();
  return relativePath ? `${root}/${relativePath}` : root;
}

function normalizeUploadDirectory(directory) {
  const normalized = String(directory ?? "")
    .replace(/\\/g, "/")
    .trim()
    .replace(/^data\//i, "")
    .replace(new RegExp(`^${getWorldStorageRoot().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?`, "i"), "")
    .replace(new RegExp(`^modules/${MODULE_ID}/storage/?`, "i"), "")
    .replace(/^\/+|\/+$/g, "");

  return normalized || defaultUploadDirectory();
}

function getFileExtension(fileName) {
  const normalized = String(fileName ?? "").trim();
  const index = normalized.lastIndexOf(".");
  if ( index < 0 ) return "";
  return normalized.slice(index + 1).toLowerCase();
}

function getReusableManagedUploadTarget(action, file) {
  const extension = getFileExtension(file?.name) || extensionForMimeType(file?.type);

  if ( action === ACTIONS.SHARE_IMAGE ) {
    return {
      directory: SHARED_UPLOAD_DIRECTORY,
      fileName: `shared-${game.user.id}.${extension}`
    };
  }

  if ( !hasCanvasScene() ) return null;

  if ( action === ACTIONS.SCENE_BACKGROUND_CURRENT ) {
    return {
      directory: `${STORAGE_ROOT}/scenes/${canvas.scene.id}`,
      fileName: `background.${extension}`
    };
  }

  if ( action === ACTIONS.SCENE_FOREGROUND_CURRENT ) {
    return {
      directory: `${STORAGE_ROOT}/scenes/${canvas.scene.id}`,
      fileName: `foreground.${extension}`
    };
  }

  return null;
}

function getUploadDirectoryChoices(preferredDirectory=null) {
  const preferred = normalizeUploadDirectory(preferredDirectory ?? game.settings.get(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING));
  const history = Array.isArray(game.settings.get(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING))
    ? game.settings.get(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING)
    : [];

  return Array.from(new Set([
    preferred,
    ...history.map(normalizeUploadDirectory),
    defaultUploadDirectory(),
    STORAGE_ROOT
  ].filter(Boolean)));
}

// crypto.subtle only exists in secure contexts. Foundry over plain HTTP from another address, as on many self-hosted
// servers, hashes with the script version and gets the same file names.
async function hashFileContent(file) {
  const buffer = await file.arrayBuffer();
  if ( typeof globalThis.crypto?.subtle?.digest !== "function" ) return sha256Hex(buffer);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function buildContentAddressedUploadFileName(file) {
  const originalName = String(file?.name ?? "clipboard-image").trim();
  const extension = getFileExtension(originalName) || extensionForMimeType(file?.type);
  const contentHash = await hashFileContent(file);
  return `${contentHash}.${extension}`;
}

async function rememberUploadDirectory(directory) {
  const normalized = normalizeUploadDirectory(directory);
  const history = Array.isArray(game.settings.get(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING))
    ? game.settings.get(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING)
    : [];
  const nextHistory = [normalized, ...history.map(normalizeUploadDirectory).filter(entry => entry !== normalized)].slice(0, 8);
  await game.settings.set(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING, normalized);
  await game.settings.set(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING, nextHistory);
}

function prepareClipboardFile(file) {
  const extension = extensionForMimeType(file.type);
  const originalName = file.name?.replace(/\.[^.]+$/, "")?.trim();
  const baseName = slugify(originalName || uniqueDocumentName());
  const fileName = `${baseName || "clipboard-image"}.${extension}`;
  return new File([file], fileName, {
    type: file.type || MEDIA_TYPES_BY_EXTENSION[extension] || `image/${extension}`,
    lastModified: Date.now()
  });
}

function extensionForMimeType(mimeType) {
  switch ( mimeType ) {
    case "image/jpeg":
      return "jpg";
    case "image/gif":
      return "gif";
    case "image/webp":
      return "webp";
    case "image/svg+xml":
      return "svg";
    case "image/avif":
      return "avif";
    default:
      return VIDEO_MIME_TYPES[String(mimeType ?? "").toLowerCase()] ?? "png";
  }
}

function slugify(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function defaultDocumentName() {
  const timestamp = new Date().toISOString().replace(/[T:]/g, "-").replace(/\..+$/, "");
  return `${localize("SIPD.DefaultName")}-${timestamp}`;
}

function uniqueDocumentName() {
  return `${defaultDocumentName()}-${Date.now().toString(36)}`;
}

async function readImageDimensions(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({width: image.naturalWidth || image.width, height: image.naturalHeight || image.height});
    image.onerror = () => reject(new Error(localize("SIPD.Error.DimensionRead")));
    image.src = src;
  });
}

function readMediaDimensions(src, {video=false}={}) {
  return video ? readVideoDimensions(src) : readImageDimensions(src);
}

// Only the metadata is loaded. A file without a picture (audio in a WebM container) has no size and is refused.
async function readVideoDimensions(src) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const finish = (result, error) => {
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute?.("src");
      video.load?.();
      if ( result ) resolve(result);
      else reject(error);
    };
    video.muted = true;
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      if ( (width > 0) && (height > 0) ) finish({width, height});
      else finish(null, new Error(localize("SIPD.Error.DimensionRead")));
    };
    video.onerror = () => finish(null, new Error(localize("SIPD.Error.DimensionRead")));
    video.src = src;
  });
}

async function promptForAction({previewUrl, defaultName, width, height, remoteUrl=false, optimizePlan=null, sourceType=null,
  video=false, grid=null, context=null, gridTools=null, webpTools=null, pixelTools=null, sample=null}) {
  const defaults = getDialogDefaults({remoteUrl, video, context});
  const importWindowState = getSavedWindowState(WINDOW_KEYS.IMPORT, {width: IMPORT_WINDOW_WIDTH});
  const optimizeDescription = remoteUrl ? null : describeOptimizationPlan(optimizePlan, sourceType);
  const previewBadge = remoteUrl ? "SIPD.Dialog.PreviewBadgeLinked" : (video ? "SIPD.Dialog.PreviewBadgeVideo" : "SIPD.Dialog.PreviewBadge");
  // Blob and remote URLs are set after rendering. A video plays muted in a loop, like on the canvas.
  const previewMarkup = video
    ? `<video aria-label="${escapeHtml(defaultName)}" data-preview-video autoplay loop muted playsinline></video>`
    : `<div class="sipd-preview-stage"><img alt="${escapeHtml(defaultName)}" data-preview-image></div>`;
  const content = `
    <div class="sipd-shell sipd-shell--import" data-ui-theme="${escapeHtml(defaults.uiTheme)}">
      <section class="sipd-hero">
        <div class="sipd-eyebrow">${localize("SIPD.Dialog.Eyebrow")}</div>
        <div class="sipd-heading-row">
          <div>
            <h2 class="sipd-heading">${localize("SIPD.Dialog.Title")}</h2>
            <p class="sipd-summary">${localize("SIPD.Dialog.Intro")}</p>
          </div>
          <div class="sipd-stat-inline" aria-label="${localize("SIPD.Dialog.StatsLabel")}">
            <span class="sipd-stat-value">${width} x ${height}</span>
            <span class="sipd-stat-label">${localize("SIPD.Dialog.StatsValue")}</span>
          </div>
        </div>
      </section>

      <div class="sipd-dialog">
        <section class="sipd-panel sipd-panel--preview">
          <header class="sipd-panel-header">
            <div class="sipd-panel-heading">
              <span class="sipd-panel-title">${localize("SIPD.Dialog.PreviewTitle")}</span>
              <span class="sipd-panel-hint">${localize("SIPD.Dialog.Summary", {width, height})}</span>
            </div>
            <span class="sipd-pill is-type">${localize(previewBadge)}</span>
          </header>
          <div class="sipd-dialog__preview">
            ${previewMarkup}
          </div>
          ${pixelPreviewMarkup(pixelTools)}
        </section>

        <section class="sipd-panel sipd-panel--form">
          <header class="sipd-panel-header">
            <div class="sipd-panel-heading">
              <span class="sipd-panel-title">${localize("SIPD.Dialog.ConfigureTitle")}</span>
              <span class="sipd-panel-hint">${localize("SIPD.Dialog.ConfigureHint")}</span>
            </div>
          </header>

          <div class="sipd-dialog__fields">
            <div class="form-group">
              <label>${localize("SIPD.Dialog.Name")}</label>
              <div class="form-fields">
                <input type="text" name="name" value="${escapeHtml(defaultName)}" autofocus>
              </div>
            </div>
            <div class="sipd-target-block">
              <div class="form-group sipd-target-action">
                <label>${localize("SIPD.Dialog.Action")}</label>
                <div class="form-fields">
                  <select name="action">
                    ${actionOptionsMarkup(defaults.action, {remoteUrl, video, context})}
                  </select>
                  <span data-option-row="shareHint">${partnerHint(MODULE_ID, "sephrals-handout-lens")}</span>
                </div>
              </div>
              ${tokenScopeMarkup(defaults.tokenScope)}
            </div>
            ${gridFieldsMarkup({width, height, grid, tools: Boolean(gridTools?.enabled)})}
            <div class="form-group sipd-upload-directory-row" data-option-row="uploadDirectory">
              <label>${localize("SIPD.Dialog.UploadDirectory")}</label>
              <div class="form-fields sipd-field-stack">
                <input type="text" name="uploadDirectory" value="${escapeHtml(defaults.uploadDirectory)}" list="sipd-upload-directories">
                <datalist id="sipd-upload-directories">
                  ${uploadDirectoryOptionsMarkup(defaults.uploadDirectoryChoices)}
                </datalist>
                <small class="sipd-field-hint">${uploadDirectoryHintMarkup()}</small>
              </div>
            </div>
            <div class="form-group" data-option-row="chatMode">
              <label>${localize("SIPD.Dialog.ChatMode")}</label>
              <div class="form-fields">
                <select name="chatMode">
                  <option value="${CHAT_MODES.CURRENT}">${localize("SIPD.Dialog.ChatModeCurrent")}</option>
                  <option value="${CHAT_MODES.PUBLIC}">${localize("SIPD.Dialog.ChatModePublic")}</option>
                </select>
              </div>
            </div>
            ${recipientsMarkup(getShareRecipientChoices())}
            <div class="form-group stacked sipd-choice-stack">
              ${squareCropMarkup({width, height, video, checked: defaults.squareCrop})}
              ${pixelToolsMarkup(pixelTools, defaults)}
              <label class="checkbox sipd-choice-row" data-option-row="shareToPlayers">
                <input type="checkbox" name="shareToPlayers"${defaults.shareToPlayers ? " checked" : ""}>
                <span>
                  <strong>${localize("SIPD.Dialog.ShareToPlayers")}${partnerHint(MODULE_ID, "sephrals-handout-lens")}</strong>
                  <small>${localize("SIPD.Dialog.ShareHint")}</small>
                </span>
              </label>
              <label class="checkbox sipd-choice-row" data-option-row="activateScene">
                <input type="checkbox" name="activateScene"${defaults.activateScene ? " checked" : ""}>
                <span>
                  <strong>${localize("SIPD.Dialog.ActivateScene")}</strong>
                  <small>${localize("SIPD.Dialog.ActivateHint")}</small>
                </span>
              </label>
              <label class="checkbox sipd-choice-row" data-option-row="navigation">
                <input type="checkbox" name="navigation"${defaults.navigation ? " checked" : ""}>
                <span>
                  <strong>${localize("SIPD.Dialog.Navigation")}</strong>
                  <small>${localize("SIPD.Dialog.NavigationHint")}</small>
                </span>
              </label>
              ${webpChoiceMarkup(webpTools)}
              ${optimizeChoiceMarkup(optimizeDescription)}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  const config = {
    rejectClose: false,
    window: {
      title: localize("SIPD.Dialog.Title"),
      resizable: true
    },
    // The height follows the content, only the width is remembered
    position: {...importWindowState, height: "auto"},
    content,
    modal: true,
    render: (_event, dialog) => configureDialogForm(dialog, defaults.uiTheme, previewUrl, {width, height, gridTools, webpTools, pixelTools, frameInfo: pixelTools ? getFrameContextInfo(context) : null}),
    buttons: [
      {
        action: "confirm",
        label: localize("SIPD.Dialog.Insert"),
        default: true,
        callback: (_event, button) => ({
          name: button.form.elements.name.value.trim() || defaultName,
          action: button.form.elements.action.value,
          uploadDirectory: normalizeUploadDirectory(button.form.elements.uploadDirectory?.value),
          shareToPlayers: button.form.elements.shareToPlayers.checked,
          activateScene: button.form.elements.activateScene.checked,
          navigation: button.form.elements.navigation.checked,
          recipients: readCheckedRecipients(button.form),
          tokenScope: button.form.elements.tokenScope?.value ?? TOKEN_SCOPES.TOKEN,
          squareCrop: Boolean(button.form.elements.squareCrop?.checked),
          removeBackground: Boolean(button.form.elements.removeBackground?.checked),
          backgroundTolerance: button.form.elements.backgroundTolerance?.value ?? BACKGROUND_TOLERANCE_DEFAULT,
          frame: {
            style: button.form.elements.frameStyle?.value ?? FRAME_STYLES.NONE,
            source: button.form.elements.frameSource?.value ?? FRAME_COLOR_SOURCES.OWNER,
            custom: button.form.elements.frameColor?.value ?? "#ffffff",
            thickness: button.form.elements.frameThickness?.value ?? FRAME_THICKNESS_DEFAULT
          },
          chatMode: button.form.elements.chatMode?.value ?? CHAT_MODES.CURRENT,
          optimize: readOptimizeCheckbox(button.form),
          webp: button.form.elements.webp ? Boolean(button.form.elements.webp.checked) : null,
          grid: readGridChoice(button.form),
          gridSource: button.form.elements.gridSource?.value ?? null,
          gridFoundBefore: button.form.elements.gridFoundBefore?.value === "1"
        })
      },
      {
        action: "cancel",
        label: localize("SIPD.Dialog.Cancel")
      }
    ]
  };
  // A sample window shows the same dialog over made-up pictures: not modal, Insert does nothing
  return sample ? openSampleDialog(config, sample) : foundry.applications.api.DialogV2.wait(config);
}

// What a token picture changes. The last choice is preselected, the setting can hide the question.
function tokenScopeMarkup(selected=TOKEN_SCOPES.TOKEN) {
  const options = [
    [TOKEN_SCOPES.TOKEN, "SIPD.Dialog.TokenScopeToken"],
    [TOKEN_SCOPES.ACTOR, "SIPD.Dialog.TokenScopeActor"],
    [TOKEN_SCOPES.PORTRAIT, "SIPD.Dialog.TokenScopePortrait"]
  ].map(([value, key]) => `<option value="${value}"${value === selected ? " selected" : ""}>${escapeHtml(localize(key))}</option>`).join("");
  return `
            <div class="form-group sipd-target-scope" data-option-row="prototypeToken" title="${escapeHtml(localize("SIPD.Dialog.TokenScopeHint"))}">
              <label>${localize("SIPD.Dialog.TokenScope")}</label>
              <div class="form-fields">
                <select name="tokenScope">${options}</select>
              </div>
            </div>`;
}

// Only for a picture that is not square and not a video
function squareCropMarkup({width, height, video=false, checked=false}) {
  if ( video || !(width > 0) || (width === height) ) return "";
  return `
              <label class="checkbox sipd-choice-row" data-option-row="squareCrop">
                <input type="checkbox" name="squareCrop"${checked ? " checked" : ""}>
                <span>
                  <strong>${localize("SIPD.Dialog.SquareCrop")}</strong>
                  <small>${localize("SIPD.Dialog.SquareCropHint")}</small>
                </span>
              </label>`;
}

// The result of the background and frame choices, below the original picture. Shown once one of them is on.
function pixelPreviewMarkup(pixelTools) {
  if ( !pixelTools ) return "";
  return `
          <div class="sipd-result" data-option-row="pixelPreview" hidden>
            <span class="sipd-result-label">${localize("SIPD.Dialog.ResultTitle")}</span>
            <div class="sipd-pixel-preview" data-pixel-canvas aria-label="${escapeHtml(localize("SIPD.Dialog.PixelPreview"))}"></div>
          </div>`;
}

// Background removal and the frame of a token picture: the picker of the frame styles, a thumbnail of each one
function pixelToolsMarkup(pixelTools, defaults) {
  if ( !pixelTools ) return "";
  const selected = normalizeFrameStyle(defaults.frameStyle);
  const tiles = FRAME_STYLE_LIST.map(style => {
    const label = escapeHtml(frameStyleLabel(style));
    return `<button type="button" class="sipd-frame-tile" role="radio" aria-checked="${style === selected}" data-frame-style="${style}" title="${label}" aria-label="${label}"></button>`;
  }).join("");
  const sourceOptions = [
    [FRAME_COLOR_SOURCES.OWNER, "SIPD.Dialog.FrameSourceOwner"],
    [FRAME_COLOR_SOURCES.DISPOSITION, "SIPD.Dialog.FrameSourceDisposition"],
    [FRAME_COLOR_SOURCES.CUSTOM, "SIPD.Dialog.FrameSourceCustom"]
  ].map(([value, key]) => `<option value="${value}">${escapeHtml(localize(key))}</option>`).join("");
  return `
              <div class="sipd-pixel-tools" data-option-row="pixelTools" hidden>
                <div class="sipd-background-line">
                  <label class="checkbox sipd-choice-row" data-option-row="removeBackground" title="${escapeHtml(localize("SIPD.Dialog.RemoveBackgroundHint"))}">
                    <input type="checkbox" name="removeBackground">
                    <span>
                      <strong>${localize("SIPD.Dialog.RemoveBackground")}</strong>
                      <small data-background-note hidden></small>
                    </span>
                  </label>
                  <div class="sipd-pixel-fields sipd-pixel-fields--tolerance" data-option-row="backgroundOptions" hidden>
                    <label>${localize("SIPD.Dialog.BackgroundTolerance")}</label>
                    <input type="range" name="backgroundTolerance" min="${BACKGROUND_TOLERANCE_MIN}" max="${BACKGROUND_TOLERANCE_MAX}" step="1" value="${BACKGROUND_TOLERANCE_DEFAULT}">
                    <output data-output-for="backgroundTolerance">${BACKGROUND_TOLERANCE_DEFAULT}</output>
                  </div>
                </div>
                <div class="sipd-frame-block" data-option-row="frame" hidden>
                  <div class="sipd-frame-head">
                    <strong>${localize("SIPD.Dialog.Frame")}</strong>
                    <span data-frame-name>${escapeHtml(frameStyleLabel(selected))}</span>
                  </div>
                  <div class="sipd-frame-grid" role="radiogroup" aria-label="${escapeHtml(localize("SIPD.Dialog.Frame"))}">${tiles}</div>
                  <input type="hidden" name="frameStyle" value="${selected}">
                  <div class="sipd-pixel-fields sipd-pixel-fields--frame" data-option-row="frameOptions" hidden>
                    <select name="frameSource" aria-label="${escapeHtml(localize("SIPD.Dialog.FrameColor"))}">${sourceOptions}</select>
                    <input type="color" name="frameColor" value="#ffffff" aria-label="${escapeHtml(localize("SIPD.Dialog.FrameColor"))}">
                    <label>${localize("SIPD.Dialog.FrameThickness")}</label>
                    <input type="range" name="frameThickness" min="${FRAME_THICKNESS_MIN}" max="${FRAME_THICKNESS_MAX}" step="1" value="${FRAME_THICKNESS_DEFAULT}">
                    <output data-output-for="frameThickness">${FRAME_THICKNESS_DEFAULT}</output>
                  </div>
                </div>
              </div>`;
}

// Wires the background and frame rows: the preview is redrawn a moment after every change. Returns refresh(), which
// shows the rows that fit the chosen target.
function bindPixelTools(form, pixelTools, frameInfo) {
  if ( !pixelTools ) return {refresh: () => {}};
  const elements = form.elements;
  const row = name => form.querySelector(`[data-option-row="${name}"]`);
  const rows = {
    tools: row("pixelTools"),
    background: row("removeBackground"),
    backgroundOptions: row("backgroundOptions"),
    frame: row("frame"),
    frameOptions: row("frameOptions"),
    preview: row("pixelPreview")
  };
  const note = form.querySelector("[data-background-note]");
  const detected = pixelTools.detected;
  if ( detected.transparent || !detected.plain ) {
    elements.removeBackground.disabled = true;
    note.textContent = localize(detected.transparent ? "SIPD.Dialog.BackgroundTransparent" : "SIPD.Dialog.BackgroundNotPlain");
    note.hidden = false;
    rows.background.title = note.textContent;
  }

  const canvas = document.createElement("canvas");
  canvas.className = "sipd-pixel-canvas";
  canvas.width = pixelTools.width;
  canvas.height = pixelTools.height;
  rows.preview.querySelector("[data-pixel-canvas]").append(canvas);
  // One thumbnail per frame style
  const tiles = [...form.querySelectorAll("[data-frame-style]")];
  for ( const tile of tiles ) {
    const thumbnail = document.createElement("canvas");
    thumbnail.className = "sipd-frame-thumb";
    thumbnail.width = FRAME_THUMB_SIZE;
    thumbnail.height = FRAME_THUMB_SIZE;
    tile.append(thumbnail);
  }

  const color = () => resolveFrameColor({
    source: elements.frameSource.value,
    custom: elements.frameColor.value,
    ownerColor: frameInfo?.ownerColor,
    disposition: frameInfo?.disposition
  });
  const frameActive = () => !rows.frame.hidden && (normalizeFrameStyle(elements.frameStyle.value) !== FRAME_STYLES.NONE);
  const backgroundActive = () => !rows.background.hidden && elements.removeBackground.checked && !elements.removeBackground.disabled;
  let timer = null;
  const draw = async () => {
    if ( !form.isConnected ) return;
    const plain = await pixelTools.render({
      removeBackground: backgroundActive(),
      tolerance: Number(elements.backgroundTolerance.value),
      squareCrop: Boolean(elements.squareCrop?.checked) && !elements.squareCrop.disabled
    });
    const frameColor = color();
    const thickness = Number(elements.frameThickness.value);
    const result = pixelTools.framedCanvas(plain, frameActive() ? {style: elements.frameStyle.value, thickness, color: frameColor} : null);
    canvas.width = result.width;
    canvas.height = result.height;
    canvas.getContext("2d").drawImage(result, 0, 0);
    if ( rows.frame.hidden ) return;
    // The thumbnails keep their ring a little thicker, so the details can be seen at their size
    for ( const tile of tiles ) {
      const thumb = tile.querySelector("canvas");
      const picture = pixelTools.framedCanvas(plain, {style: tile.dataset.frameStyle, thickness: Math.max(thickness, FRAME_THUMB_THICKNESS), color: frameColor}, FRAME_THUMB_SIZE);
      thumb.width = picture.width;
      thumb.height = picture.height;
      thumb.getContext("2d").drawImage(picture, 0, 0);
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void draw(), 50);
  };
  const sync = () => {
    const showColor = elements.frameSource.value !== FRAME_COLOR_SOURCES.CUSTOM;
    elements.frameColor.disabled = showColor;
    if ( showColor ) elements.frameColor.value = color();
    rows.backgroundOptions.hidden = rows.background.hidden || !backgroundActive();
    rows.frameOptions.hidden = rows.frame.hidden || !frameActive();
    const style = normalizeFrameStyle(elements.frameStyle.value);
    for ( const tile of tiles ) tile.setAttribute("aria-checked", String(tile.dataset.frameStyle === style));
    const name = form.querySelector("[data-frame-name]");
    if ( name ) name.textContent = frameStyleLabel(style);
    rows.preview.hidden = !(backgroundActive() || frameActive());
    for ( const output of form.querySelectorAll("[data-output-for]") ) output.textContent = elements[output.dataset.outputFor].value;
    schedule();
  };
  for ( const name of ["removeBackground", "backgroundTolerance", "frameStyle", "frameSource", "frameColor", "frameThickness", "squareCrop"] ) {
    elements[name]?.addEventListener("input", sync);
    elements[name]?.addEventListener("change", sync);
  }
  for ( const tile of tiles ) {
    tile.addEventListener("click", () => {
      elements.frameStyle.value = tile.dataset.frameStyle;
      elements.frameStyle.dispatchEvent(new Event("change", {bubbles: true}));
    });
  }
  return {
    refresh({background=false, frame=false}={}) {
      rows.tools.hidden = !(background || frame);
      rows.background.hidden = !background;
      rows.frame.hidden = !frame;
      sync();
    }
  };
}

// Checkbox for uploads that get shrunk or converted. Checked by default, unchecked uploads the original file.
function optimizeChoiceMarkup(description, {label=null, hint=null}={}) {
  if ( !description ) return "";
  return `
              <label class="checkbox sipd-choice-row sipd-optimize-choice" data-option-row="optimize">
                <input type="checkbox" name="optimize" checked>
                <span>
                  <strong>${escapeHtml(label ?? optimizeLabelText(description))}</strong>
                  <small>${escapeHtml(hint ?? optimizeHintText(description))}</small>
                </span>
              </label>`;
}

function optimizeLabelText(description) {
  const variant = optimizationLabelVariant(description);
  return localize(`SIPD.Dialog.Optimize${variant}`, {width: description.width, height: description.height, format: description.format});
}

// A pure format change is only kept when it makes the file smaller, so the hint does not promise it.
function optimizeHintText(description) {
  return localize(description.ifSmaller ? "SIPD.Dialog.OptimizeHintIfSmaller" : "SIPD.Dialog.OptimizeHint");
}

// The choice to upload this import as WebP, with the size as it is and as WebP. The size is encoded when the dialog
// opens (see startWebpEstimate). Only for pictures a canvas can re-encode, so not for videos, GIF, SVG, animated pictures
// and files that already are WebP.
function webpChoiceMarkup(webpTools) {
  if ( !webpTools ) return "";
  return `
              <label class="checkbox sipd-choice-row sipd-webp-choice" data-option-row="webp">
                <input type="checkbox" name="webp"${webpTools.checked ? " checked" : ""}>
                <span>
                  <strong>${escapeHtml(localize("SIPD.Dialog.Webp"))}</strong>
                  <small data-webp-size>${escapeHtml(webpSizeText(webpTools))}</small>
                </span>
              </label>`;
}

// "8.2 MB, as WebP about 0.9 MB"
function webpSizeText(webpTools, estimate=undefined) {
  const original = formatFileSize(webpTools.size, getModuleLanguage());
  if ( estimate === undefined ) return localize("SIPD.Dialog.WebpCalculating", {original});
  if ( !estimate ) return localize("SIPD.Dialog.WebpUnknown", {original});
  return localize("SIPD.Dialog.WebpSizes", {original, webp: formatFileSize(estimate, getModuleLanguage())});
}

// The WebP choice of one import, or null when the picture cannot be converted. It is preticked by the setting.
async function createWebpTools(file, dimensions) {
  if ( !file || (typeof globalThis.createImageBitmap !== "function") ) return null;
  const options = getImageOptimizationOptions();
  const plan = await getImageOptimizationPlan(file, dimensions, {maxSize: options.maxSize, webp: true, quality: options.quality});
  // A plan that keeps WebP as it is (scaling only) is the shrinking choice, not this one
  if ( !plan || (plan.type !== "image/webp") || (file.type === "image/webp") ) return null;
  let pending = null;
  return {
    size: file.size,
    checked: options.webp,
    estimateAvailable: canEstimateWebp(plan),
    estimate: () => (pending ??= estimateWebpSize(file, dimensions, {maxSize: options.maxSize, quality: options.quality}))
  };
}

// Fills in the size as WebP once, a moment after the dialog showed. A picture that is too big is not encoded.
function startWebpEstimate(form, webpTools) {
  if ( !webpTools || webpTools.started ) return;
  webpTools.started = true;
  const label = form.querySelector("[data-webp-size]");
  if ( !label ) return;
  const show = estimate => {
    if ( form.isConnected ) label.textContent = webpSizeText(webpTools, estimate);
  };
  if ( !webpTools.estimateAvailable ) return show(null);
  // After the first paint, so the dialog opens at once
  setTimeout(() => {
    webpTools.estimate().then(show, () => show(null));
  }, 50);
}

function readOptimizeCheckbox(form) {
  const field = form?.elements?.optimize;
  return field ? Boolean(field.checked) : true;
}

// Grid of a new scene. It starts with the grid the file name names, else with Foundry's default size. The picture itself
// is searched for a printed grid (see createGridTools), or the grid is measured on the preview.
// The size and the squares across fill each other in. The field typed in last leads, squares are more exact than
// the rounded size. Hidden fields carry what a search or a measurement found: the exact size of a cell and the position
// of the printed grid (a corner of a square, the center of a hexagon) in pixels of the original image.
function gridFieldsMarkup({width, height, grid=null, tools=false, sizes=null}) {
  const found = grid?.source === "found";
  const type = found ? grid.type : getDefaultGridType();
  const size = grid?.size ?? DEFAULT_GRID_SIZE;
  const source = grid ? (found ? "found" : "detected") : "default";
  const columns = grid?.columns ?? countSquares(width, height, grid?.exact ?? size).columns;
  const options = getGridTypeChoices().map(choice => {
    const selected = choice.value === type ? " selected" : "";
    return `<option value="${choice.value}"${selected}>${escapeHtml(choice.label)}</option>`;
  }).join("");
  const pixelsLabel = localize("SIPD.Dialog.GridPixels");
  const columnsLabel = localize("SIPD.Dialog.GridColumns");
  // Cell sizes that fit the image size, offered where the file name names no grid
  const choices = grid ? [] : (sizes ?? gridSizeCandidates(width, height));
  const winner = clearWinner(choices);
  const sizesMarkup = choices.length ? `
                <div class="sipd-grid-sizes" data-grid-sizes role="group" aria-label="${escapeHtml(localize("SIPD.Grid.SizesLabel"))}" hidden>${choices.map(choice => {
    const label = localize("SIPD.Grid.SizeChoice", {size: choice.size, columns: formatNumber(choice.columns), rows: formatNumber(choice.rows)});
    const title = choice.fit === "partial" ? ` title="${escapeHtml(localize("SIPD.Grid.SizePartial"))}"` : "";
    return `<button type="button" class="sipd-grid-button sipd-size-chip" data-grid-size="${choice.size}" data-fit="${choice.fit}"${winner === choice ? " data-winner" : ""} aria-pressed="false"${title}>${escapeHtml(label)}</button>`;
  }).join("")}${choices.some(choice => choice.fit === "partial") ? `<small class="sipd-size-legend">${escapeHtml(localize("SIPD.Grid.SizePartialLegend"))}</small>` : ""}</div>` : "";
  const toolsMarkup = tools ? `
                <div class="sipd-grid-tools" data-grid-tools>
                  <button type="button" class="sipd-grid-button" data-grid-find>${escapeHtml(localize("SIPD.Grid.Find"))}</button>
                  <button type="button" class="sipd-grid-button" data-grid-measure aria-pressed="false">${escapeHtml(localize("SIPD.Grid.Measure"))}</button>
                  <span class="sipd-grid-number" data-grid-measure-form hidden>
                    <input type="number" name="gridMeasureCount" min="1" step="1" value="5" aria-label="${escapeHtml(localize("SIPD.Grid.MeasureCount"))}">
                    <span>${escapeHtml(localize("SIPD.Grid.MeasureCount"))}</span>
                    <button type="button" class="sipd-grid-button" data-grid-measure-apply>${escapeHtml(localize("SIPD.Grid.MeasureApply"))}</button>
                  </span>
                </div>` : "";
  return `
            <div class="form-group" data-option-row="grid">
              <label>${localize("SIPD.Dialog.Grid")}</label>
              <div class="form-fields sipd-field-stack">
                <div class="sipd-grid-fields">
                  <select name="gridType" aria-label="${escapeHtml(localize("SIPD.Dialog.Grid"))}">${options}</select>
                  <span class="sipd-grid-number">
                    <input type="number" name="gridSize" min="${GRID_MIN_SIZE}" step="1" value="${size}" aria-label="${escapeHtml(pixelsLabel)}">
                    <span>${escapeHtml(pixelsLabel)}</span>
                  </span>
                  <span class="sipd-grid-number" data-grid-squares>
                    <input type="number" name="gridColumns" min="1" step="any" value="${columns}" aria-label="${escapeHtml(columnsLabel)}">
                    <span>${escapeHtml(columnsLabel)}</span>
                  </span>
                </div>${toolsMarkup}
                <input type="hidden" name="gridSource" value="${source}">
                <input type="hidden" name="gridFoundBefore" value="${found ? "1" : ""}">
                <input type="hidden" name="gridLead" value="${grid?.columns ? "columns" : "size"}">
                <input type="hidden" name="gridExact" value="${found ? grid.exact : ""}">
                <input type="hidden" name="gridAnchorX" value="${found ? (grid.anchor?.x ?? "") : ""}">
                <input type="hidden" name="gridAnchorY" value="${found ? (grid.anchor?.y ?? "") : ""}">
                <small class="sipd-field-hint" data-grid-hint>${escapeHtml(gridHintText({width, height, size, type, source, sizes: choices.length > 0}))}</small>${sizesMarkup}
              </div>
            </div>`;
}

// "30 x 20 squares" for a square grid, "30 x 17 hexagons" for hexagons, and where the grid comes from. A size below
// Foundry's minimum is raised to it. A notice names something that happened after the grid fields were filled.
function gridHintText({width, height, size, type, source, notice=null, sizes=false}) {
  if ( (Number(size) > 0) && (Number(size) < GRID_MIN_SIZE) ) return localize("SIPD.Dialog.GridMinimum", {min: GRID_MIN_SIZE});
  const family = gridFamily(type, getGridTypes());
  // After a search that found nothing, or with size choices below, the count of Foundry's default size would only confuse
  const chooses = ["none", "unreadable"].includes(source) || (sizes && (source === "default"));
  const counts = (family && !chooses && (Number(size) >= GRID_MIN_SIZE) && (source !== "searching")) ? countCells(width, height, size, type, getGridTypes()) : null;
  const text = {
    squares: ({columns, rows}) => localize("SIPD.Dialog.GridSquares", {columns: formatNumber(columns), rows: formatNumber(rows)}),
    hexagons: ({columns, rows}) => localize("SIPD.Dialog.GridHexagons", {columns: formatNumber(columns), rows: formatNumber(rows)}),
    fromName: localize("SIPD.Dialog.GridDetected"),
    found: localize("SIPD.Grid.Found"),
    measured: localize("SIPD.Grid.Measured"),
    fromSize: localize("SIPD.Grid.FromSize"),
    searching: localize("SIPD.Grid.Searching"),
    none: localize(sizes ? "SIPD.Grid.NotFoundChoose" : "SIPD.Grid.NotFound"),
    unreadable: localize(sizes ? "SIPD.Grid.NotFoundChoose" : "SIPD.Grid.Unreadable"),
    measureHint: localize("SIPD.Grid.MeasureHint"),
    fallback: localize(sizes ? "SIPD.Grid.ChooseSize" : "SIPD.Dialog.GridDefault")
  };
  const line = describeGrid({source, family, counts}, text);
  const extra = notice ? (text[notice] ?? "") : "";
  return extra ? `${line} ${extra}`.trim() : line;
}

function formatNumber(value) {
  try {
    return new Intl.NumberFormat(getModuleLanguage()).format(value);
  } catch (_error) {
    return String(value);
  }
}

// The grid stays Foundry's default until the file name names one, a search or measurement finds one or a grid field is
// changed. Squares across count when they were typed in last on a square grid.
function readGridChoice(form) {
  const elements = form?.elements ?? {};
  if ( !elements.gridSize || !isGridSource(elements.gridSource?.value) ) return null;
  const type = Number(elements.gridType?.value);
  const columns = Number(elements.gridColumns?.value);
  const byColumns = (elements.gridLead?.value === "columns") && (type === getGridTypes().SQUARE) && (columns > 0);
  const exact = Number(elements.gridExact?.value);
  const hasAnchor = (String(elements.gridAnchorX?.value ?? "") !== "") && (String(elements.gridAnchorY?.value ?? "") !== "");
  return {
    type,
    size: Number(elements.gridSize.value),
    ...(byColumns ? {columns} : {}),
    ...((exact > 0) ? {exact} : {}),
    ...(hasAnchor ? {anchor: {x: Number(elements.gridAnchorX.value), y: Number(elements.gridAnchorY.value)}} : {})
  };
}

// The grid search of a picture for the dialog or a shortcut. The search runs once, the buttons run it again or fit a
// measured size. `enabled` shows the buttons, `auto` searches by itself.
function createGridTools(file, dimensions, {count=true}={}) {
  if ( !canUserPerformAction(ACTIONS.SCENE_BACKGROUND) || (typeof globalThis.createImageBitmap !== "function") ) return null;
  let auto = true;
  try {
    auto = Boolean(game.settings.get(MODULE_ID, AUTO_GRID_SETTING));
  } catch (_error) {
    auto = true;
  }
  // The automatic search is for pictures that look like battle maps. Screenshots, icons and strips are left alone,
  // the Find grid button still searches them.
  auto = auto && looksLikeMap(dimensions?.width, dimensions?.height);
  const run = async () => {
    let result;
    try {
      result = await findGrid(file, {...dimensions, types: getGridTypes()});
    } catch ( error ) {
      console.warn(`${MODULE_ID} | Grid search failed`, error);
      result = {found: false, reason: "unreadable"};
    }
    if ( count && result.found ) countFeature(MODULE_ID, "gridFound");
    else if ( count && (result.reason === "noGrid") ) countFeature(MODULE_ID, "gridNotFound");
    return result;
  };
  let pending = null;
  return {
    enabled: true,
    auto,
    search: () => (pending ??= run()),
    find: run,
    fit: async ({type, size}) => {
      try {
        return await fitGridAt(file, {...dimensions, type, size, types: getGridTypes()});
      } catch (_error) {
        return {found: false, reason: "unreadable"};
      }
    }
  };
}

function bindGridFields(form, {width, height, gridTools=null, previewImage=null}={}) {
  const elements = form?.elements ?? {};
  const {gridType, gridSize, gridColumns, gridSource, gridLead, gridExact, gridAnchorX, gridAnchorY} = elements;
  if ( !gridType || !gridSize || !gridColumns || !gridSource ) return;
  const squaresField = form.querySelector("[data-grid-squares]");
  const hint = form.querySelector("[data-grid-hint]");
  const overlay = form.querySelector?.("[data-grid-overlay]");
  const sizesRow = form.querySelector?.("[data-grid-sizes]");
  const sizeButtons = [...(form.querySelectorAll?.("[data-grid-size]") ?? [])];
  const winnerButton = sizeButtons.find(button => button.hasAttribute("data-winner")) ?? null;
  const types = getGridTypes();
  const NO_GRID = ["default", "searching", "none", "unreadable"];
  let notice = null;

  const exactSize = () => (Number(gridExact?.value) > 0 ? Number(gridExact.value) : Number(gridSize.value));
  const redrawOverlay = () => {
    if ( !overlay || !previewImage ) return;
    const choice = readGridChoice(form);
    const shown = choice
      ? {type: choice.type, exact: choice.exact ?? (choice.columns ? width / choice.columns : choice.size), anchor: choice.anchor ?? null}
      : null;
    drawGridOverlay(overlay, previewImage, shown, {width, height}, types);
    measure?.redraw();
  };
  const repaintBase = () => {
    const choice = readGridChoice(form);
    const shown = choice
      ? {type: choice.type, exact: choice.exact ?? (choice.columns ? width / choice.columns : choice.size), anchor: choice.anchor ?? null}
      : null;
    drawGridOverlay(overlay, previewImage, shown, {width, height}, types);
  };
  const refresh = () => {
    const square = Number(gridType.value) === types.SQUARE;
    if ( squaresField ) squaresField.hidden = !square;
    if ( hint ) {
      hint.textContent = gridHintText({width, height, size: exactSize(), type: gridType.value, source: gridSource.value, notice, sizes: sizeButtons.length > 0});
    }
    // The size choices go away while a printed grid is searched and when one was found or measured
    if ( sizesRow ) sizesRow.hidden = ["searching", "found", "measured", "detected"].includes(gridSource.value);
    for ( const button of sizeButtons ) {
      button.setAttribute("aria-pressed", String((gridSource.value === "size") && (Number(gridSize.value) === Number(button.dataset.gridSize))));
    }
    redrawOverlay();
  };
  const clearFound = ({keepAnchor=false}={}) => {
    if ( gridExact ) gridExact.value = "";
    if ( !keepAnchor && gridAnchorX ) gridAnchorX.value = "";
    if ( !keepAnchor && gridAnchorY ) gridAnchorY.value = "";
  };
  const changed = lead => {
    notice = null;
    gridSource.value = "manual";
    if ( lead && gridLead ) gridLead.value = lead;
  };

  gridSize.addEventListener("input", () => {
    changed("size");
    clearFound({keepAnchor: true});
    const size = Number(gridSize.value);
    if ( size >= GRID_MIN_SIZE ) gridColumns.value = String(countSquares(width, height, size).columns);
    refresh();
  });
  gridColumns.addEventListener("input", () => {
    changed("columns");
    clearFound({keepAnchor: true});
    const size = sizeForColumns(width, gridColumns.value);
    if ( size ) gridSize.value = String(size);
    refresh();
  });
  let family = gridFamily(gridType.value, types);
  gridType.addEventListener("change", () => {
    changed();
    // The position of a printed grid only fits the same kind of grid. Odd and even rows keep it.
    const next = gridFamily(gridType.value, types);
    if ( next !== family ) clearFound();
    family = next;
    refresh();
  });

  // Puts a grid from the search or a measurement into the fields
  const apply = (grid, source) => {
    notice = null;
    gridType.value = String(grid.type);
    gridSize.value = String(grid.size);
    if ( gridExact ) gridExact.value = String(grid.exact ?? "");
    if ( gridAnchorX ) gridAnchorX.value = grid.anchor ? String(grid.anchor.x) : "";
    if ( gridAnchorY ) gridAnchorY.value = grid.anchor ? String(grid.anchor.y) : "";
    gridColumns.value = String(countSquares(width, height, grid.exact ?? grid.size).columns);
    if ( gridLead ) gridLead.value = "size";
    gridSource.value = source;
    // Remembers that a search found this grid, whatever is changed afterwards
    if ( (source === "found") && elements.gridFoundBefore ) elements.gridFoundBefore.value = "1";
    family = gridFamily(grid.type, types);
    refresh();
  };
  // A size from the choices under the grid fields: a square grid of that size, shown on the preview at once
  const applySize = size => {
    apply({type: types.SQUARE, size, exact: size}, "size");
  };
  for ( const button of sizeButtons ) {
    const size = Number(button.dataset.gridSize);
    button.addEventListener("click", () => applySize(size));
    // Hovering or focusing a choice shows its grid on the preview, leaving brings the current grid back
    const preview = () => {
      if ( overlay && previewImage ) drawGridOverlay(overlay, previewImage, {type: types.SQUARE, exact: size, anchor: null}, {width, height}, types);
    };
    for ( const name of ["pointerenter", "focus"] ) button.addEventListener(name, preview);
    for ( const name of ["pointerleave", "blur"] ) button.addEventListener(name, () => redrawOverlay());
  }
  // A search that finds nothing keeps what was typed in. Only the default turns into the "none" note.
  const toolsRow = form.querySelector?.("[data-grid-tools]");
  const reportMissing = reason => {
    const status = (reason === "unreadable") ? "unreadable" : "none";
    // No grid found: the Measure button steps forward right there
    toolsRow?.classList?.add("is-missing");
    if ( NO_GRID.includes(gridSource.value) ) gridSource.value = status;
    else notice = status;
    // One size that clearly fits the image: it is the grid, and the hint says where it comes from
    if ( winnerButton && NO_GRID.includes(gridSource.value) ) applySize(Number(winnerButton.dataset.gridSize));
    refresh();
  };
  const search = async ({force=false}={}) => {
    if ( !gridTools ) return;
    const wasEmpty = NO_GRID.includes(gridSource.value);
    if ( wasEmpty ) gridSource.value = "searching";
    notice = null;
    refresh();
    const result = await (force ? gridTools.find() : gridTools.search());
    if ( !form.isConnected ) return;
    // The user typed a grid while the search ran, it stays
    if ( wasEmpty && (gridSource.value !== "searching") && !force ) return;
    if ( result.found ) {
      toolsRow?.classList?.remove("is-missing");
      apply(result.grid, "found");
    } else {
      if ( gridSource.value === "searching" ) gridSource.value = "default";
      reportMissing(result.reason);
    }
  };

  // Measuring by dragging across a few cells on the preview
  const measureButton = form.querySelector?.("[data-grid-measure]");
  const measureForm = form.querySelector?.("[data-grid-measure-form]");
  const measureCount = elements.gridMeasureCount;
  let measured = null;
  const measure = (overlay && previewImage && measureButton)
    ? bindMeasure(overlay, previewImage, {width, height}, {
      repaint: repaintBase,
      onMeasured: result => {
        measured = result;
        const length = Math.max(Math.abs(result.to.x - result.from.x), Math.abs(result.to.y - result.from.y));
        if ( measureCount ) measureCount.value = String(guessCellCount(length, exactSize()));
        if ( measureForm ) measureForm.hidden = false;
        measureCount?.focus?.();
      }
    })
    : null;
  const setMeasuring = active => {
    if ( !measure ) return;
    measure.active = active;
    measureButton.setAttribute("aria-pressed", String(active));
    form.closest?.(".sipd-import-dialog")?.classList.toggle("is-measuring", active);
    if ( !active && measureForm ) measureForm.hidden = true;
    notice = active ? "measureHint" : null;
    refresh();
  };
  measureButton?.addEventListener("click", () => setMeasuring(!measure?.active));
  form.querySelector?.("[data-grid-find]")?.addEventListener("click", () => {
    void search({force: true});
  });
  form.querySelector?.("[data-grid-measure-apply]")?.addEventListener("click", async () => {
    if ( !measured ) return;
    const selected = Number(gridType.value);
    const type = gridFamily(selected, types) ? selected : types.SQUARE;
    const grid = gridFromMeasure({from: measured.from, to: measured.to, count: measureCount?.value, family: gridFamily(type, types)});
    setMeasuring(false);
    if ( !grid ) return;
    let result = {type, size: Math.round(grid.size), exact: grid.size, anchor: grid.anchor};
    // The picture itself puts the grid exactly where its lines are, the drag only has to be near
    const fitted = gridTools ? await gridTools.fit({type, size: grid.size}) : null;
    if ( fitted?.found && (gridFamily(fitted.grid.type, types) === gridFamily(type, types)) ) result = {...fitted.grid, type: fitted.grid.type};
    toolsRow?.classList?.remove("is-missing");
    apply(result, "measured");
    if ( !form.closest?.(".sephral-sample") ) {
      countFeature(MODULE_ID, "gridMeasured");
      tipUsed(MODULE_ID, "gridMeasured");
    }
  });
  if ( previewImage ) {
    previewImage.addEventListener?.("load", redrawOverlay);
    if ( typeof ResizeObserver === "function" ) new ResizeObserver(() => redrawOverlay()).observe(previewImage);
  }

  refresh();
  // The search is for new scenes only. Token pictures, tiles and the rest never start it.
  const actionField = elements.action;
  const forScene = () => !actionField || getActionBehavior(actionField.value).supportsGrid;
  let searched = false;
  const searchForScene = () => {
    if ( searched || !gridTools?.auto || !forScene() || (gridSource.value !== "default") ) return;
    searched = true;
    void search();
  };
  actionField?.addEventListener?.("change", searchForScene);
  searchForScene();
  // Without a search (setting off) a size that clearly fits the image is taken right away
  if ( winnerButton && !gridTools?.auto && (gridSource.value === "default") ) {
    applySize(Number(winnerButton.dataset.gridSize));
    refresh();
  }
}

// No recipient checked means everyone
function recipientsMarkup(users=[]) {
  const options = users.map(user => `
    <label class="checkbox sipd-recipient">
      <input type="checkbox" name="recipients" value="${escapeHtml(user.id)}">
      <span>${escapeHtml(user.name)}</span>
    </label>`).join("");
  const hint = localize(users.length ? "SIPD.Dialog.RecipientsHint" : "SIPD.Dialog.RecipientsNone");
  return `
    <div class="form-group" data-option-row="recipients">
      <label>${localize("SIPD.Dialog.Recipients")}</label>
      <div class="form-fields sipd-field-stack">
        ${options ? `<div class="sipd-recipient-list">${options}</div>` : ""}
        <small class="sipd-field-hint">${hint}</small>
      </div>
    </div>`;
}

// The hint names the real storage root. Its text is escaped, a placeholder such as <world-id> would become a tag.
function uploadDirectoryHintMarkup() {
  return escapeHtml(localize("SIPD.Dialog.UploadDirectoryHint", {root: getWorldStorageRoot()}));
}

function readCheckedRecipients(form) {
  return Array.from(form?.querySelectorAll?.('input[name="recipients"]:checked') ?? [], input => input.value);
}

function uploadDirectoryOptionsMarkup(choices=[]) {
  return choices.map(choice => `<option value="${escapeHtml(choice)}"></option>`).join("");
}

function actionOptionsMarkup(selectedAction=null, {remoteUrl=false, video=false, context=null}={}) {
  return getActionChoices({remoteUrl, video, context}).map(({value, label, disabled}) => {
    const disabledAttribute = disabled ? " disabled" : "";
    const selectedAttribute = value === selectedAction ? " selected" : "";
    return `<option value="${value}"${disabledAttribute}${selectedAttribute}>${escapeHtml(label)}</option>`;
  }).join("");
}

// Targets of a drop onto a token, tile or sheet name it. Tile, item and journal page targets only exist for such a drop.
function getActionChoices({remoteUrl=false, video=false, context=null}={}) {
  const allowedActions = new Set(getPermittedActions());
  return getAllActionChoices()
    .filter(choice => allowedActions.has(choice.value))
    .filter(choice => !CONTEXT_ACTIONS.includes(choice.value) || actionTargetsContext(choice.value, context))
    .map(choice => ({
      ...choice,
      label: actionTargetsContext(choice.value, context) ? getContextActionLabel(choice.value, context) : choice.label,
      disabled: !isActionAvailable(choice.value, context) || !isActionForMedia(choice.value, {remoteUrl, video})
    }));
}

// Whether the current canvas state allows a target: a viewed scene, selected tokens or an actor to change, or the
// token, tile or sheet the image was dropped onto.
function isActionAvailable(action, context=null) {
  if ( CONTEXT_ACTIONS.includes(action) ) return actionTargetsContext(action, context);
  if ( SCENE_ACTIONS.includes(action) ) return hasCanvasScene();
  if ( action === ACTIONS.TOKEN_IMAGE ) return getEligibleTokens(context).length > 0;
  if ( action === ACTIONS.ACTOR_PORTRAIT ) return getEligibleActors(context).length > 0;
  if ( BRIDGE_ACTIONS[action] ) return isBridgeAvailable(action) && getOutfitTargets(context).length > 0;
  return true;
}

// The targets that take the background out and the one that gets a frame
const PIXEL_ACTIONS = Object.freeze([ACTIONS.TOKEN_IMAGE, ACTIONS.ACTOR_PORTRAIT, ACTIONS.ADD_OUTFIT, ACTIONS.WEAR_OUTFIT]);

const NO_ACTION_OPTIONS = Object.freeze({
  supportsShareToPlayers: false,
  supportsActivateScene: false,
  supportsNavigation: false,
  supportsUploadDirectory: false,
  supportsRecipients: false,
  supportsPrototypeToken: false,
  supportsSquareCrop: false,
  supportsFrame: false,
  supportsChatMode: false,
  supportsGrid: false
});

function getActionBehavior(action) {
  switch ( action ) {
    case ACTIONS.SCENE_BACKGROUND:
      return {
        ...NO_ACTION_OPTIONS,
        supportsShareToPlayers: true,
        supportsActivateScene: true,
        supportsNavigation: true,
        supportsGrid: true
      };
    case ACTIONS.SCENE_BACKGROUND_CURRENT:
    case ACTIONS.SCENE_FOREGROUND_CURRENT:
    case ACTIONS.TILE_CENTERED:
    case ACTIONS.TILE_FIT:
    case ACTIONS.TILE_IMAGE:
    case ACTIONS.MAP_PIN:
    case ACTIONS.JOURNAL_IMAGE:
    case ACTIONS.JOURNAL_PAGE:
      return {
        ...NO_ACTION_OPTIONS,
        supportsShareToPlayers: true
      };
    case ACTIONS.UPLOAD_DIRECTORY:
      return {
        ...NO_ACTION_OPTIONS,
        supportsUploadDirectory: true
      };
    case ACTIONS.TOKEN_IMAGE:
      return {
        ...NO_ACTION_OPTIONS,
        supportsPrototypeToken: true,
        supportsSquareCrop: true,
        supportsFrame: true
      };
    case ACTIONS.ADD_OUTFIT:
    case ACTIONS.WEAR_OUTFIT:
      return {
        ...NO_ACTION_OPTIONS,
        supportsSquareCrop: true,
        supportsFrame: true
      };
    case ACTIONS.NOTE_IMAGE:
      // A map pin draws its picture in a square, so a square cut keeps it from being squeezed. GM only, nothing is shared.
      return {
        ...NO_ACTION_OPTIONS,
        supportsSquareCrop: true
      };
    case ACTIONS.CHAT_IMAGE:
      return {
        ...NO_ACTION_OPTIONS,
        supportsChatMode: true
      };
    case ACTIONS.SHARE_IMAGE:
      return {
        ...NO_ACTION_OPTIONS,
        supportsRecipients: true
      };
    case ACTIONS.ACTOR_PORTRAIT:
    case ACTIONS.ITEM_IMAGE:
    case ACTIONS.PREVIEW_ONLY:
    default:
      return {...NO_ACTION_OPTIONS};
  }
}

function actionSupportsShareToPlayers(action) {
  return getActionBehavior(action).supportsShareToPlayers;
}

function actionUsesSelectableUploadDirectory(action) {
  return getActionBehavior(action).supportsUploadDirectory;
}

function configureDialogForm(dialog, theme=getUITheme(), previewUrl=null, {width=0, height=0, gridTools=null, webpTools=null, pixelTools=null, frameInfo=null}={}) {
  const form = dialog.element.querySelector("form");
  if ( !form ) return;

  dialog.element.classList.add("sipd-app", "sipd-import-dialog");
  applyDialogTheme(dialog.element, theme);
  addSettingsGear(dialog);
  const windowContent = form.closest(".window-content") ?? dialog.element;
  styleActionButtons(windowContent, {
    primaryLabel: localize("SIPD.Dialog.Insert"),
    secondaryLabel: localize("SIPD.Dialog.Cancel")
  });

  const previewImage = form.querySelector("[data-preview-image]") ?? form.querySelector("[data-preview-video]");
  if ( previewImage && previewUrl ) {
    previewImage.src = previewUrl;
  }

  applyWindowState(dialog, WINDOW_KEYS.IMPORT, {width: IMPORT_WINDOW_WIDTH});
  bindWindowStatePersistence(dialog, WINDOW_KEYS.IMPORT);

  keepWindowInView(dialog);

  // The hints of the option rows are cut to one line, the full text is the tooltip
  form.addEventListener("pointerover", event => {
    const row = event.target.closest?.(".sipd-choice-row");
    const text = row?.querySelector("small")?.textContent?.trim();
    if ( row && text && !row.title ) row.title = text;
  });

  const actionField = form.elements.action;
  const shareToPlayersField = form.elements.shareToPlayers;
  const activateSceneField = form.elements.activateScene;
  const navigationField = form.elements.navigation;
  const uploadDirectoryField = form.elements.uploadDirectory;
  const tokenScopeField = form.elements.tokenScope;
  const squareCropField = form.elements.squareCrop;
  const chatModeField = form.elements.chatMode;
  const optimizeRow = form.querySelector('[data-option-row="optimize"]');
  const webpRow = form.querySelector('[data-option-row="webp"]');
  const optionRows = {
    shareToPlayers: form.querySelector('[data-option-row="shareToPlayers"]'),
    activateScene: form.querySelector('[data-option-row="activateScene"]'),
    navigation: form.querySelector('[data-option-row="navigation"]'),
    uploadDirectory: form.querySelector('[data-option-row="uploadDirectory"]'),
    recipients: form.querySelector('[data-option-row="recipients"]'),
    prototypeToken: form.querySelector('[data-option-row="prototypeToken"]'),
    squareCrop: form.querySelector('[data-option-row="squareCrop"]'),
    chatMode: form.querySelector('[data-option-row="chatMode"]'),
    grid: form.querySelector('[data-option-row="grid"]'),
    shareHint: form.querySelector('[data-option-row="shareHint"]')
  };
  const setRowVisible = (row, visible) => {
    if ( !row ) return;
    row.hidden = !visible;
  };
  const pixelUi = bindPixelTools(form, pixelTools, frameInfo);
  // Players upload into a fixed folder and may only share when the GM allows it.
  const canShare = canUserShareImages();
  const canChooseDirectory = Boolean(game.user?.isGM);
  const updateFields = () => {
    const behavior = getActionBehavior(actionField.value);
    const showShare = behavior.supportsShareToPlayers && canShare;
    const showUploadDirectory = behavior.supportsUploadDirectory && canChooseDirectory;
    activateSceneField.disabled = !behavior.supportsActivateScene;
    navigationField.disabled = !behavior.supportsNavigation;
    shareToPlayersField.disabled = !showShare;
    uploadDirectoryField.disabled = !showUploadDirectory;

    if ( tokenScopeField ) tokenScopeField.disabled = !behavior.supportsPrototypeToken;
    if ( squareCropField ) squareCropField.disabled = !behavior.supportsSquareCrop;
    if ( chatModeField ) chatModeField.disabled = !behavior.supportsChatMode;

    // Recipients apply to the share target and to the "also show" option once it is checked
    const sharing = showShare && Boolean(shareToPlayersField.checked);
    setRowVisible(optionRows.shareToPlayers, showShare);
    setRowVisible(optionRows.shareHint, actionField.value === ACTIONS.SHARE_IMAGE);
    setRowVisible(optionRows.activateScene, behavior.supportsActivateScene);
    setRowVisible(optionRows.navigation, behavior.supportsNavigation);
    setRowVisible(optionRows.uploadDirectory, showUploadDirectory);
    setRowVisible(optionRows.recipients, canShare && (behavior.supportsRecipients || sharing));
    setRowVisible(optionRows.prototypeToken, behavior.supportsPrototypeToken && askForTokenScope());
    setRowVisible(optionRows.squareCrop, behavior.supportsSquareCrop);
    pixelUi.refresh({background: PIXEL_ACTIONS.includes(actionField.value), frame: behavior.supportsFrame});
    setRowVisible(optionRows.chatMode, behavior.supportsChatMode);
    setRowVisible(optionRows.grid, behavior.supportsGrid);
    const uploads = requiresPersistentPath(actionField.value, sharing);
    setRowVisible(optimizeRow, uploads);
    setRowVisible(webpRow, uploads);
    // The size is only encoded when the picture is going to be uploaded
    if ( uploads ) startWebpEstimate(form, webpTools);
  };

  actionField.addEventListener("change", updateFields);
  shareToPlayersField.addEventListener?.("change", updateFields);
  updateFields();
  // Foundry's dialog markup drops canvas elements, so the overlay for the grid over the preview is added here
  const stage = form.querySelector(".sipd-preview-stage");
  if ( stage && (gridTools || form.querySelector("[data-grid-sizes]")) && !stage.querySelector("[data-grid-overlay]") ) {
    const overlay = document.createElement("canvas");
    overlay.className = "sipd-grid-overlay";
    overlay.dataset.gridOverlay = "";
    overlay.setAttribute("aria-hidden", "true");
    stage.append(overlay);
  }
  bindGridFields(form, {width, height, gridTools, previewImage: form.querySelector("[data-preview-image]")});
  // One quiet tip at the top of the dialog (not in sample windows, the library skips them)
  renderTip(dialog.element.querySelector(".window-content"), MODULE_ID, {app: dialog});
}

// The last target when it is reused, else the default target
function getPreferredAction() {
  return game.settings.get(MODULE_ID, REMEMBER_LAST_ACTION_SETTING)
    ? game.settings.get(MODULE_ID, LAST_ACTION_SETTING)
    : game.settings.get(MODULE_ID, DEFAULT_ACTION_SETTING);
}

// A drop onto a token, tile or sheet preselects the target for it
function getDialogDefaults({remoteUrl=false, video=false, context=null}={}) {
  const choices = getActionChoices({remoteUrl, video, context});
  const preferredAction = getPreferredAction();

  const resolvedAction = choices.find(choice => (choice.value === context?.action) && !choice.disabled)?.value
    ?? choices.find(choice => choice.value === preferredAction && !choice.disabled)?.value
    ?? choices.find(choice => choice.value === game.settings.get(MODULE_ID, DEFAULT_ACTION_SETTING) && !choice.disabled)?.value
    ?? choices.find(choice => !choice.disabled)?.value
    ?? ACTIONS.PREVIEW_ONLY;

  return {
    action: resolvedAction,
    shareToPlayers: canUserShareImages() && game.settings.get(MODULE_ID, DEFAULT_SHARE_SETTING),
    activateScene: game.settings.get(MODULE_ID, DEFAULT_ACTIVATE_SCENE_SETTING),
    navigation: game.settings.get(MODULE_ID, DEFAULT_NAVIGATION_SETTING),
    uploadDirectory: normalizeUploadDirectory(game.settings.get(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING)),
    uploadDirectoryChoices: getUploadDirectoryChoices(game.settings.get(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING)),
    tokenScope: getLastTokenScope(),
    squareCrop: getSquareTokenCropDefault(),
    frameStyle: getTokenFrameDefault(),
    uiTheme: getUITheme()
  };
}

function getUITheme() {
  const theme = game.settings.get(MODULE_ID, UI_THEME_SETTING);
  return Object.values(UI_THEMES).includes(theme) ? theme : UI_THEMES.SIGNATURE;
}

function getThemeChoices() {
  return [
    {value: UI_THEMES.SIGNATURE, label: localize("SIPD.Settings.Theme.OptionSignature")},
    {value: UI_THEMES.FOUNDRY, label: localize("SIPD.Settings.Theme.OptionFoundry")}
  ];
}

function getSavedWindowStates() {
  return game.settings.get(MODULE_ID, WINDOW_STATE_SETTING) || {};
}

function getSavedWindowState(key, fallback={}) {
  const state = getSavedWindowStates()?.[key] ?? {};
  const width = Number.isFinite(state.width) ? Math.max(320, Math.round(state.width)) : fallback.width;
  const height = AUTO_HEIGHT_WINDOW_KEYS.includes(key)
    ? undefined
    : (Number.isFinite(state.height) ? Math.max(240, Math.round(state.height)) : fallback.height);
  return {
    ...(Number.isFinite(width) ? {width} : {}),
    ...(Number.isFinite(height) ? {height} : {})
  };
}

function getApplicationElement(app) {
  if ( app?.element instanceof HTMLElement ) return app.element;
  if ( app?.element?.[0] instanceof HTMLElement ) return app.element[0];
  return null;
}

function getApplicationSize(app) {
  const element = getApplicationElement(app);
  const rect = element?.getBoundingClientRect?.() ?? null;
  const position = app?.position ?? {};
  const width = Math.max(
    Number.isFinite(rect?.width) ? rect.width : 0,
    Number.isFinite(position.width) ? position.width : 0
  );
  const height = Math.max(
    Number.isFinite(rect?.height) ? rect.height : 0,
    Number.isFinite(position.height) ? position.height : 0
  );
  if ( !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 ) return null;
  return {
    width: Math.max(320, Math.round(width)),
    height: Math.max(240, Math.round(height))
  };
}

// A window that grows with its content (options appear, the target changes) is moved up when its lower edge would
// leave the screen, so the buttons stay in reach
function keepWindowInView(app) {
  const element = getApplicationElement(app);
  if ( !(element instanceof HTMLElement) || (typeof ResizeObserver !== "function") ) return;
  const margin = 8;
  const fit = () => {
    if ( !element.isConnected ) return;
    const rect = element.getBoundingClientRect();
    if ( !(rect.height > 0) ) return;
    const top = Math.max(margin, Math.min(rect.top, window.innerHeight - rect.height - margin));
    if ( Math.abs(top - rect.top) > 1 ) app.setPosition?.({top});
  };
  new ResizeObserver(fit).observe(element);
  fit();
}

function applyWindowState(app, key, fallback={}) {
  const state = getSavedWindowState(key, fallback);
  if ( !state.width && !state.height ) return;
  const element = getApplicationElement(app);
  if ( element instanceof HTMLElement ) {
    if ( state.width ) element.style.width = `${state.width}px`;
    if ( state.height ) element.style.height = `${state.height}px`;
    if ( app?.position ) {
      if ( state.width ) app.position.width = state.width;
      if ( state.height ) app.position.height = state.height;
    }
    return;
  }

  if ( typeof app?.setPosition === "function" ) {
    app.setPosition(state);
  }
}

function queueWindowStateSave(app, key) {
  if ( !game?.ready || !key || app?.isSample ) return;
  const size = getApplicationSize(app);
  if ( !size ) return;

  clearTimeout(app._sipdWindowStateTimer);
  app._sipdWindowStateTimer = window.setTimeout(async () => {
    await persistWindowState(app, key, size);
  }, 120);
}

async function persistWindowState(app, key, size=null) {
  if ( !game?.ready || !key || app?.isSample ) return;
  const resolvedSize = size ?? getApplicationSize(app);
  if ( !resolvedSize ) return;
  const states = foundry.utils.deepClone(getSavedWindowStates());
  states[key] = resolvedSize;
  await game.settings.set(MODULE_ID, WINDOW_STATE_SETTING, states);
}

function bindWindowStatePersistence(app, key) {
  if ( app._sipdWindowStateBound ) return;
  const element = getApplicationElement(app);
  if ( !element || typeof ResizeObserver === "undefined" ) return;

  const observer = new ResizeObserver(() => queueWindowStateSave(app, key));
  observer.observe(element);
  const pointerUpHandler = () => {
    clearTimeout(app._sipdWindowStateTimer);
    void persistWindowState(app, key);
  };
  element.addEventListener("pointerup", pointerUpHandler);
  app._sipdWindowStateBound = true;
  app._sipdWindowStateObserver = observer;
  app._sipdWindowStatePointerUpHandler = pointerUpHandler;

  if ( typeof app.addEventListener === "function" ) {
    app.addEventListener("close", () => {
      observer.disconnect();
      element.removeEventListener("pointerup", pointerUpHandler);
      clearTimeout(app._sipdWindowStateTimer);
      void persistWindowState(app, key);
    }, {once: true});
  }
}

function applyDialogTheme(element, theme = UI_THEMES.SIGNATURE) {
  if ( !element ) return;
  const resolvedTheme = theme === UI_THEMES.FOUNDRY ? UI_THEMES.FOUNDRY : UI_THEMES.SIGNATURE;
  element.dataset.uiTheme = resolvedTheme;
  element.classList.toggle("is-theme-foundry", resolvedTheme === UI_THEMES.FOUNDRY);
  element.classList.toggle("is-theme-signature", resolvedTheme !== UI_THEMES.FOUNDRY);
}

function styleActionButtons(root, {primaryLabel, secondaryLabel}={}) {
  const buttons = Array.from(root?.querySelectorAll("button") ?? []);
  for ( const button of buttons ) {
    const label = button.textContent?.trim() ?? "";
    if ( primaryLabel && label.includes(primaryLabel) ) {
      button.classList.add("sipd-button-primary");
    }

    if ( secondaryLabel && label.includes(secondaryLabel) ) {
      button.classList.add("sipd-button-secondary");
    }
  }
}

async function uploadClipboardFile(file, {directory=null, targetPath=null}={}) {
  if ( !game.user.hasPermission("FILES_UPLOAD") ) {
    throw new Error(localize("SIPD.Error.UploadPermission"));
  }

  const isGM = Boolean(game.user.isGM);
  const reusableTarget = targetPath?.fileName ? targetPath : null;
  const fallbackDirectory = isGM ? normalizeUploadDirectory(directory)
    : ((directory === PLAYER_AUDIO_DIRECTORY) ? PLAYER_AUDIO_DIRECTORY : PLAYER_UPLOAD_DIRECTORY);
  const path = reusableTarget ? reusableTarget.directory : fallbackDirectory;
  const uploadFileName = reusableTarget?.fileName || await buildContentAddressedUploadFileName(file);
  const uploadFile = uploadFileName !== file.name
    ? new File([file], uploadFileName, {
      type: file.type,
      lastModified: Date.now()
    })
    : file;
  const filePicker = getFilePickerClass();
  const target = getRootedStoragePath(path);

  // Foundry only lets Assistant GMs and above create directories; players upload into prepared folders.
  if ( isGM ) await ensureDirectoryExists(filePicker, target);

  if ( !reusableTarget && (isGM || game.user.hasPermission("FILES_BROWSE")) ) {
    const existingPath = await findExistingFilePath(filePicker, target, uploadFileName);
    if ( existingPath ) return existingPath;
  }

  const response = await filePicker.upload(getStorageSource(), target, uploadFile, {}, {notify: false});
  if ( !response?.path ) {
    throw new Error(localize(isGM ? "SIPD.Error.UploadFailed" : "SIPD.Error.PlayerUploadFailed"));
  }
  // A replaced background, foreground or shared image keeps its file name. Without a new URL the canvas
  // and the players' browsers keep showing the previous image.
  if ( reusableTarget ) return withVersionQuery(response.path, (await hashFileContent(uploadFile)).slice(0, 12));
  return response.path;
}

function getFilePickerClass() {
  return foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
}

async function findExistingFilePath(filePicker, target, fileName) {
  let response;
  try {
    response = await filePicker.browse(getStorageSource(), target, {wildcard: false});
  } catch (_error) {
    return null;
  }
  // The Forge returns absolute asset URLs, so a stored file may only match by its ending.
  const expectedPath = `${target}/${fileName}`.replace(/\\/g, "/");
  return response?.files?.find(path => {
    const normalized = String(path).replace(/\\/g, "/");
    return normalized === expectedPath || normalized.endsWith(`/${expectedPath}`);
  }) ?? null;
}

async function ensurePlayerStorageDirectories() {
  if ( !game.user?.isGM || !game.settings.get(MODULE_ID, ALLOW_PLAYER_TOOL_SETTING) ) return;
  const audio = audioImportEnabled();
  if ( !getPlayerActionWhitelist().size && !audio ) return;

  const filePicker = getFilePickerClass();
  try {
    const directories = getPlayerActionWhitelist().size ? [PLAYER_UPLOAD_DIRECTORY, SHARED_UPLOAD_DIRECTORY] : [];
    if ( audio ) directories.push(PLAYER_AUDIO_DIRECTORY);
    for ( const directory of directories ) {
      await ensureDirectoryExists(filePicker, getRootedStoragePath(directory));
    }
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not prepare the player upload folders`, error);
  }
}

async function ensureDirectoryExists(filePicker, target) {
  // The Forge creates every nested folder in one call (and uploads create missing folders, too).
  if ( getStorageSource() === "forgevtt" ) {
    try {
      await filePicker.createDirectory("forgevtt", target, {notify: false});
    } catch (_error) {}
    return;
  }

  const segments = target.split("/").filter(Boolean);
  let currentPath = "";

  for ( const segment of segments ) {
    currentPath = currentPath ? `${currentPath}/${segment}` : segment;
    try {
      await filePicker.createDirectory("data", currentPath, {notify: false});
    } catch (error) {
      const message = error?.message ?? String(error ?? "");
      if ( !/EEXIST|already exists|FILES.ErrorCreateDirExists/i.test(message) ) throw error;
    }
  }
}

async function executeAction(data) {
  let sharedInLens = false;
  switch ( data.action ) {
    case ACTIONS.SCENE_BACKGROUND:
      await createSceneFromImage(data);
      break;
    case ACTIONS.SCENE_BACKGROUND_CURRENT:
      await updateCurrentSceneBackground(data);
      break;
    case ACTIONS.SCENE_FOREGROUND_CURRENT:
      await updateCurrentSceneForeground(data);
      break;
    case ACTIONS.TILE_CENTERED:
      await createTileFromImage(data, {fitToScene: false});
      break;
    case ACTIONS.TILE_FIT:
      await createTileFromImage(data, {fitToScene: true});
      break;
    case ACTIONS.TILE_IMAGE:
      await replaceTileImage(data);
      break;
    case ACTIONS.NOTE_IMAGE:
      await replaceNoteImage(data);
      break;
    case ACTIONS.MAP_PIN:
      await createMapPinFromImage(data);
      break;
    case ACTIONS.ADD_OUTFIT:
    case ACTIONS.WEAR_OUTFIT:
      await addPictureAsOutfit(data, {wear: data.action === ACTIONS.WEAR_OUTFIT});
      break;
    case ACTIONS.TOKEN_IMAGE:
      await updateTokenImages(data);
      break;
    case ACTIONS.ACTOR_PORTRAIT:
      await updateActorPortraits(data);
      break;
    case ACTIONS.ITEM_IMAGE:
      await updateItemImage(data);
      break;
    case ACTIONS.JOURNAL_IMAGE:
      await createJournalEntryFromImage(data);
      break;
    case ACTIONS.JOURNAL_PAGE:
      await addJournalImagePage(data);
      break;
    case ACTIONS.CHAT_IMAGE:
      await postImagesToChat([{path: data.path, name: data.name}], {chatMode: data.chatMode});
      break;
    case ACTIONS.UPLOAD_DIRECTORY:
      ui.notifications.info(localize("SIPD.Notification.Uploaded", {path: data.path}));
      break;
    case ACTIONS.SHARE_IMAGE:
      sharedInLens = shareImageToPlayers(data.path, data.name, data.recipients);
      break;
    case ACTIONS.PREVIEW_ONLY:
      openImagePreview(data.path, data.name, {revokeOnClose: data.temporaryObjectUrl, video: Boolean(data.video)});
      break;
    default:
      throw new Error(localize("SIPD.Error.UnsupportedAction"));
  }

  if ( data.shareToPlayers && actionSupportsShareToPlayers(data.action) ) {
    sharedInLens = shareImageToPlayers(data.path, data.name, data.recipients) || sharedInLens;
  }
  countImportTarget(data.action);
  if ( sharedInLens ) countFeature(MODULE_ID, "lensShare");
  markFirstUse();
  if ( actionTargetsContext(data.action, data.context) ) countFeature(MODULE_ID, "contextImport");
}

function countImportTarget(action) {
  const feature = TARGET_USAGE_FEATURES[action];
  if ( feature ) countFeature(MODULE_ID, feature);
}

function hasCanvasScene() {
  return Boolean(canvas?.scene && canvas?.ready);
}

// Without a grid from the file name or the dialog the scene keeps the grid Foundry and the system give it.
// A grid found on the map or measured on it carries the position of the printed grid. The scene is shifted so that
// Foundry's grid lies on it (v14 shiftX and shiftY, v13 the offset of the background).
async function createSceneFromImage({name, path, width, height, activateScene, navigation, grid=null}, {notify=true}={}) {
  const shift = grid?.anchor ? shiftForAnchor(grid, grid.anchor, getGridTypes()) : null;
  const shiftData = !shift ? {}
    : (Number(game.release?.generation) >= 14
      ? {shiftX: shift.x, shiftY: shift.y}
      : {background: {offsetX: shift.x, offsetY: shift.y}});
  const scene = await Scene.create({
    name,
    navigation,
    active: activateScene,
    width,
    height,
    padding: 0,
    ...(grid ? {grid: {type: grid.type, size: grid.size}} : {}),
    ...shiftData
  });
  if ( grid?.anchor ) countFeature(MODULE_ID, "gridFitted");
  if ( grid && /^rows|columns$/.test(gridFamily(grid.type, getGridTypes()) ?? "") ) countFeature(MODULE_ID, "hexScene");

  await applyImageToSceneLevel(scene, {path, width, height});

  if ( activateScene && scene && !scene.active && scene.activate ) {
    await scene.activate();
  }

  if ( notify ) ui.notifications.info(localize("SIPD.Notification.SceneCreated", {name: scene?.name ?? name}));
  return scene;
}

async function updateCurrentSceneBackground({path, width, height}) {
  if ( !hasCanvasScene() ) {
    throw new Error(localize("SIPD.Error.NoScene"));
  }

  const scene = canvas.scene;
  await applyImageToSceneLevel(scene, {path, width, height});

  ui.notifications.info(localize("SIPD.Notification.SceneUpdated", {name: scene.name}));
  return scene;
}

async function updateCurrentSceneForeground({path}) {
  if ( !hasCanvasScene() ) {
    throw new Error(localize("SIPD.Error.NoScene"));
  }

  const scene = canvas.scene;
  await applyImageToSceneForeground(scene, {path});

  ui.notifications.info(localize("SIPD.Notification.SceneForegroundUpdated", {name: scene.name}));
  return scene;
}

async function applyImageToSceneLevel(scene, {path, width, height}) {
  if ( !supportsSceneLevels(scene) ) {
    const background = foundry.utils.deepClone(scene.background ?? {});
    background.src = path;

    await scene.update({
      width,
      height,
      padding: 0,
      img: path,
      background
    });

    return;
  }

  const {level, isNew} = getTargetLevelData(scene);
  level.background ??= {};
  level.background.src = path;

  await scene.update({
    width,
    height,
    padding: 0,
    levels: [level],
    ...(isNew ? {initialLevel: level._id} : {})
  });
}

async function applyImageToSceneForeground(scene, {path}) {
  if ( !supportsSceneLevels(scene) ) {
    await scene.update({foreground: path});
    return;
  }

  const {level, isNew} = getTargetLevelData(scene);
  level.foreground ??= {};
  level.foreground.src = path;

  await scene.update({
    levels: [level],
    ...(isNew ? {initialLevel: level._id} : {})
  });
}

function supportsSceneLevels(scene) {
  return Boolean(scene?.constructor?.metadata?.defaultLevelId);
}

// The level the GM is looking at, else the scene's initial level. Level updates merge by _id, other levels stay.
function getTargetLevelData(scene) {
  const viewedLevel = (scene === globalThis.canvas?.scene) ? globalThis.canvas?.level : null;
  const level = viewedLevel ?? scene.initialLevel;
  if ( level?.toObject ) return {level: level.toObject(), isNew: false};
  return {level: createDefaultLevelData(scene), isNew: true};
}

// v14 tiles with an empty levels list show on every level, so pin new tiles to the viewed level.
function getViewedLevelIds(scene) {
  if ( !supportsSceneLevels(scene) || (scene !== globalThis.canvas?.scene) ) return null;
  const levelId = globalThis.canvas?.level?.id;
  return levelId ? [levelId] : null;
}

function createDefaultLevelData(scene) {
  return {
    _id: scene.constructor.metadata.defaultLevelId,
    name: "Level",
    elevation: {bottom: 0, top: 20},
    background: {
      color: "#999999",
      src: null,
      tint: "#ffffff",
      alphaThreshold: 0.75
    },
    foreground: {
      src: null,
      tint: "#ffffff",
      alphaThreshold: 0.75
    },
    fog: {
      src: null,
      tint: "#ffffff"
    },
    textures: {
      anchorX: 0.5,
      anchorY: 0.5,
      offsetX: 0,
      offsetY: 0,
      fit: "fill",
      scaleX: 1,
      scaleY: 1,
      rotation: 0
    },
    visibility: {levels: []},
    sort: 0,
    flags: {}
  };
}

async function createTileFromImage({name, path, width, height, dropPoint=null}, {fitToScene}) {
  if ( !hasCanvasScene() ) {
    throw new Error(localize("SIPD.Error.NoScene"));
  }

  const rect = canvas.dimensions.sceneRect;
  const tileSize = fitToScene ? fitDimensions(width, height, rect.width, rect.height) : {width, height};
  const size = {width: Math.max(1, Math.round(tileSize.width)), height: Math.max(1, Math.round(tileSize.height))};
  // Pasted images and fitted tiles stay centered on the scene
  const point = (!fitToScene && (dropPoint?.sceneId === canvas.scene.id)) ? dropPoint : null;
  const {x, y} = getTilePosition(size, rect, point);

  const levels = getViewedLevelIds(canvas.scene);
  const [tile] = await canvas.scene.createEmbeddedDocuments("Tile", [{
    name,
    x,
    y,
    width: size.width,
    height: size.height,
    texture: {src: path},
    ...(levels ? {levels} : {})
  }]);

  ui.notifications.info(localize("SIPD.Notification.TileCreated", {name: tile?.name ?? name}));
  return tile;
}

// The tile keeps its place and size, only the picture changes.
async function replaceTileImage({path, context}) {
  const tile = (context?.kind === CONTEXT_KINDS.TILE) ? context.document : null;
  if ( !tile ) throw new Error(localize("SIPD.Error.NoTarget"));
  const record = rememberPictures("tile", [pictureChange(tile, "texture.src", path)]);
  await tile.update({"texture.src": path});
  notifyWithUndo(localize("SIPD.Notification.TileUpdated", {name: context.name}), record);
  return tile;
}

// Canvas point of a drop onto the board. Shift skips grid snapping, as in Foundry's own tile drop.
function getCanvasDropPoint(event) {
  const board = globalThis.canvas?.app?.view;
  if ( !hasCanvasScene() || !board || (event?.target !== board) ) return null;
  const point = canvas.canvasCoordinatesFromClient?.({x: event.clientX, y: event.clientY});
  if ( !Number.isFinite(point?.x) || !Number.isFinite(point?.y) ) return null;
  return {x: point.x, y: point.y, sceneId: canvas.scene.id, snap: !event.shiftKey};
}

// What a drop or paste at a screen point changes: the token or tile under it on the board, the actor, item or journal
// sheet it lands on, or an empty spot on the board. Null elsewhere, and for documents the user may not change.
// With media ({video, remoteUrl}) a target that cannot take that file counts as none.
function resolveContextAt({x, y, target=null}={}, {media=null}={}) {
  if ( !Number.isFinite(x) || !Number.isFinite(y) ) return null;
  const element = target ?? globalThis.document?.elementFromPoint?.(x, y) ?? null;
  const board = globalThis.canvas?.app?.view;
  if ( board && (element === board) ) return getCanvasContextAt({x, y}, media);
  return getSheetContext(element, media);
}

function getCanvasContextAt(client, media) {
  if ( !hasCanvasScene() ) return null;
  const point = canvas.canvasCoordinatesFromClient?.(client);
  if ( !Number.isFinite(point?.x) || !Number.isFinite(point?.y) ) return null;
  const hit = findCanvasHit(point);
  const context = hit ? withContextAction(describePlaceableContext(hit.kind, hit.entry.object), media) : null;
  return context ?? {kind: CONTEXT_KINDS.CANVAS, point: {x: point.x, y: point.y}};
}

// Tokens the user owns and, for a GM, tiles, shown on the viewed level. Tokens on top of a tile win, on the tiles
// layer tiles do. Tiles as large as half the scene only count on the tiles layer.
function findCanvasHit(point) {
  const isGM = Boolean(game.user?.isGM);
  const entries = (placeables, filter) => {
    const list = [];
    for ( const object of placeables ?? [] ) {
      const doc = object?.document;
      if ( !doc || (object.visible === false) || (doc.viewed === false) || !filter(doc) ) continue;
      let bounds;
      try {
        bounds = object.bounds;
      } catch (_error) {
        continue;
      }
      if ( bounds ) list.push({object, bounds, elevation: doc.elevation ?? 0, sort: doc.sort ?? 0});
    }
    return list;
  };
  const tokens = entries(canvas.tokens?.placeables, doc => isGM || doc.isOwner);
  const tiles = canUserPerformAction(ACTIONS.TILE_IMAGE) ? entries(canvas.tiles?.placeables, () => true) : [];
  const notes = canUserPerformAction(ACTIONS.NOTE_IMAGE) ? entries(canvas.notes?.placeables, () => true) : [];
  return pickCanvasHit(point, {
    tokens,
    notes,
    tiles,
    sceneRect: canvas.dimensions?.sceneRect ?? null,
    tilesLayerActive: Boolean(canvas.tiles?.active),
    notesLayerActive: Boolean(canvas.notes?.active)
  });
}

function describePlaceableContext(kind, object) {
  const doc = object.document;
  if ( kind === CONTEXT_KINDS.TILE ) return {kind, document: doc, name: getTileName(doc), bounds: object.bounds};
  if ( kind === CONTEXT_KINDS.NOTE ) return {kind, document: doc, name: noteName(doc, localize("SIPD.Drop.NoteFallback")), bounds: object.bounds};
  // Only a linked token shares its actor, so only then the portrait is the token's too
  const actor = object.actor ?? doc.actor ?? null;
  const ownsActor = actor && (game.user?.isGM || actor.isOwner);
  return {
    kind,
    document: doc,
    name: doc.name || actor?.name || "",
    actor: (doc.actorLink && ownsActor) ? actor : null,
    bounds: object.bounds
  };
}

// v13 tiles have no name, then the file name of their picture stands in
function getTileName(tile) {
  if ( tile?.name ) return tile.name;
  const file = String(tile?.texture?.src ?? "").split(/[?#]/)[0].split("/").at(-1) ?? "";
  try {
    return decodeURIComponent(file).replace(/\.[^.]+$/, "") || localize("SIPD.Drop.TileFallback");
  } catch (_error) {
    return file || localize("SIPD.Drop.TileFallback");
  }
}

// An open actor, item or journal sheet the user may edit
function getSheetContext(element, media) {
  const windowElement = element?.closest?.(".application, .window-app");
  if ( !windowElement ) return null;
  const app = foundry.applications?.instances?.get?.(windowElement.id) ?? ui.windows?.[windowElement.dataset?.appid];
  const doc = app?.document ?? app?.object;
  const kind = SHEET_KINDS[doc?.documentName];
  if ( !kind || (app.isEditable === false) ) return null;
  if ( !game.user?.isGM && !doc.isOwner ) return null;
  return withContextAction({kind, document: doc, name: doc.name ?? "", app, element: windowElement}, media);
}

// The context with the target a drop onto it gets, or null when the user may not use that target for the file
function withContextAction(context, media=null) {
  const candidates = {
    [CONTEXT_KINDS.TOKEN]: [ACTIONS.TOKEN_IMAGE, ACTIONS.ACTOR_PORTRAIT],
    [CONTEXT_KINDS.TILE]: [ACTIONS.TILE_IMAGE],
    [CONTEXT_KINDS.NOTE]: [ACTIONS.NOTE_IMAGE],
    [CONTEXT_KINDS.ACTOR]: [ACTIONS.ACTOR_PORTRAIT],
    [CONTEXT_KINDS.ITEM]: [ACTIONS.ITEM_IMAGE],
    [CONTEXT_KINDS.JOURNAL]: [ACTIONS.JOURNAL_PAGE]
  }[context?.kind] ?? [];
  const action = candidates.find(entry => actionTargetsContext(entry, context) && canUserPerformAction(entry)
    && (!media || isActionForMedia(entry, media)));
  return action ? {...context, action} : null;
}

// Whether a target changes the token, tile or sheet an image was dropped onto
function actionTargetsContext(action, context) {
  switch ( context?.kind ) {
    case CONTEXT_KINDS.TOKEN:
      return (action === ACTIONS.TOKEN_IMAGE) || ((action === ACTIONS.ACTOR_PORTRAIT) && Boolean(context.actor))
        || Boolean(BRIDGE_ACTIONS[action]);
    case CONTEXT_KINDS.TILE:
      return action === ACTIONS.TILE_IMAGE;
    case CONTEXT_KINDS.NOTE:
      return action === ACTIONS.NOTE_IMAGE;
    case CONTEXT_KINDS.ACTOR:
      return (action === ACTIONS.ACTOR_PORTRAIT) || Boolean(BRIDGE_ACTIONS[action]);
    case CONTEXT_KINDS.ITEM:
      return action === ACTIONS.ITEM_IMAGE;
    case CONTEXT_KINDS.JOURNAL:
      return action === ACTIONS.JOURNAL_PAGE;
    default:
      return false;
  }
}

function getContextActionLabel(action, context) {
  const keys = {
    [ACTIONS.TOKEN_IMAGE]: "SIPD.Action.TokenImageOf",
    [ACTIONS.ACTOR_PORTRAIT]: "SIPD.Action.ActorPortraitOf",
    [ACTIONS.TILE_IMAGE]: "SIPD.Action.TileImageOf",
    [ACTIONS.NOTE_IMAGE]: "SIPD.Action.NoteImageOf",
    [ACTIONS.ADD_OUTFIT]: "SIPD.Action.AddOutfitOf",
    [ACTIONS.WEAR_OUTFIT]: "SIPD.Action.WearOutfitOf",
    [ACTIONS.ITEM_IMAGE]: "SIPD.Action.ItemImageOf",
    [ACTIONS.JOURNAL_PAGE]: "SIPD.Action.JournalPageOf"
  };
  let name = (context?.kind === CONTEXT_KINDS.TOKEN) && (action === ACTIONS.ACTOR_PORTRAIT) ? context.actor?.name : context?.name;
  if ( BRIDGE_ACTIONS[action] ) name = getOutfitTargets(context)[0]?.actor?.name ?? name;
  return keys[action] ? localize(keys[action], {name: name ?? ""}) : action;
}

// Short names and icons of the targets for the label next to the cursor
const DROP_LABELS = Object.freeze({
  [ACTIONS.SCENE_BACKGROUND]: {key: "SIPD.Drop.Target.SceneNew", icon: "fa-map"},
  [ACTIONS.SCENE_BACKGROUND_CURRENT]: {key: "SIPD.Drop.Target.SceneBackground", icon: "fa-map"},
  [ACTIONS.SCENE_FOREGROUND_CURRENT]: {key: "SIPD.Drop.Target.SceneForeground", icon: "fa-layer-group"},
  [ACTIONS.TILE_CENTERED]: {key: "SIPD.Drop.Target.Tile", icon: "fa-cube"},
  [ACTIONS.TILE_FIT]: {key: "SIPD.Drop.Target.TileFit", icon: "fa-expand"},
  [ACTIONS.TILE_IMAGE]: {key: "SIPD.Drop.Target.TileImage", icon: "fa-cubes"},
  [ACTIONS.NOTE_IMAGE]: {key: "SIPD.Drop.Target.NoteImage", icon: "fa-map-pin"},
  [ACTIONS.ADD_OUTFIT]: {key: "SIPD.Drop.Target.AddOutfit", icon: "fa-shirt"},
  [ACTIONS.WEAR_OUTFIT]: {key: "SIPD.Drop.Target.WearOutfit", icon: "fa-shirt"},
  [ACTIONS.JOURNAL_IMAGE]: {key: "SIPD.Drop.Target.Journal", icon: "fa-book-open"},
  [ACTIONS.JOURNAL_PAGE]: {key: "SIPD.Drop.Target.JournalPage", icon: "fa-book-open"},
  [ACTIONS.MAP_PIN]: {key: "SIPD.Drop.Target.MapPin", icon: "fa-map-pin"},
  [ACTIONS.TOKEN_IMAGE]: {key: "SIPD.Drop.Target.TokenImage", icon: "fa-circle-user"},
  [ACTIONS.ACTOR_PORTRAIT]: {key: "SIPD.Drop.Target.Portrait", icon: "fa-user"},
  [ACTIONS.ITEM_IMAGE]: {key: "SIPD.Drop.Target.ItemImage", icon: "fa-suitcase"},
  [ACTIONS.CHAT_IMAGE]: {key: "SIPD.Drop.Target.Chat", icon: "fa-comment"},
  [ACTIONS.UPLOAD_DIRECTORY]: {key: "SIPD.Drop.Target.Upload", icon: "fa-upload"},
  [ACTIONS.SHARE_IMAGE]: {key: "SIPD.Drop.Target.Share", icon: "fa-eye"},
  [ACTIONS.PREVIEW_ONLY]: {key: "SIPD.Drop.Target.Preview", icon: "fa-magnifying-glass"}
});
// Targets that place the image where it is dropped get a marker there, targets for the whole scene outline it
const POINT_ACTIONS = Object.freeze([ACTIONS.TILE_CENTERED, ACTIONS.MAP_PIN]);
const SCENE_OUTLINE_ACTIONS = Object.freeze([ACTIONS.SCENE_BACKGROUND_CURRENT, ACTIONS.SCENE_FOREGROUND_CURRENT, ACTIONS.TILE_FIT]);

function dropLabel(action, detail="") {
  const entry = DROP_LABELS[action] ?? {key: "SIPD.Drop.Target.Preview", icon: "fa-image"};
  return {icon: entry.icon, title: localize(entry.key), detail};
}

// Feeds the indicator from a dragover SIPD takes. Only file and link drags show it.
function updateDropIndicator(event) {
  if ( !getRegisteredSettingValue(DROP_INDICATOR_SETTING, true) ) return;
  const audioOn = audioImportEnabled();
  const isSupportedType = type => isSupportedMediaType(type) || (audioOn && baseMediaType(type).startsWith("audio/"));
  const info = readDragInfo(event.dataTransfer, {isSupportedType, isVideoType});
  // A drag of sound files only is described by where the sound would go
  if ( audioOn && info.active && !info.link ) {
    const files = Array.from(event.dataTransfer?.items ?? []).filter(item => item.kind === "file" && item.type);
    info.audio = files.length > 0 && files.every(item => baseMediaType(item.type).startsWith("audio/"));
  }
  if ( !info.active ) {
    DROP_INDICATOR?.hide();
    return;
  }
  DROP_INDICATOR ??= new DropIndicator({describe: describeDrop, onShow: () => countFeature(MODULE_ID, "dropIndicator")});
  DROP_INDICATOR.update({x: event.clientX, y: event.clientY, target: event.target, shiftKey: Boolean(event.shiftKey), info});
}

// What the indicator shows for a drag at a screen point: a glow on the token, tile or sheet the drop changes, else the
// target the dialog starts with (or a shortcut waits for), a marker where a tile or map pin would land, or the outline of
// the scene for a new background.
function describeDrop({x, y, target, shiftKey=false, info={}}) {
  if ( !getRegisteredSettingValue(DROP_INDICATOR_SETTING, true) ) return null;
  const theme = getUITheme();
  const armed = hasArmedQuickTarget() ? ARMED_QUICK_TARGET.target : null;
  const video = Boolean(info.video);
  const dialogHint = localize(armed ? "SIPD.Drop.NoDialog" : "SIPD.Drop.DialogHint");

  if ( info.audio ) {
    const where = chooseTarget({
      onBoard: Boolean(canvas?.ready && (target === canvas.app?.view)),
      onPlaylists: playlistAtElement(target).onPlaylists,
      playlistsActive: isPlaylistsTabActive(),
      pasteTarget: getRegisteredSettingValue(AUDIO_SETTINGS.PASTE_TARGET, AUDIO_TARGETS.AMBIENT),
      sceneReady: hasCanvasScene()
    });
    const ambient = where === AUDIO_TARGETS.AMBIENT;
    return {theme, label: {icon: "fa-music", title: localize(ambient ? "SIPD.Drop.Target.AmbientSound" : "SIPD.Drop.Target.Playlist"), detail: ""}};
  }

  // Several files get the batch dialog, which has targets of its own
  if ( info.files > 1 ) {
    return {theme, label: {icon: "fa-images", title: localize("SIPD.Drop.Batch", {count: info.files}), detail: dialogHint}};
  }

  const context = resolveContextAt({x, y, target}, {media: {video}});
  if ( context && (context.kind !== CONTEXT_KINDS.CANVAS) && (armed !== QUICK_TARGETS.SHARE) ) {
    const view = {theme, label: dropLabel(context.action, getContextDetail(context))};
    if ( context.bounds ) view.box = {...toClientRect(context.bounds, point => canvas.clientCoordinatesFromCanvas(point)), shape: context.kind};
    else view.sheet = context.element ?? null;
    return view;
  }

  const action = armed ? getQuickAction(armed, {video}) : getDialogDefaults({video}).action;
  const view = {theme, label: dropLabel(action, dialogHint)};
  if ( context?.kind !== CONTEXT_KINDS.CANVAS ) return view;
  if ( POINT_ACTIONS.includes(action) ) {
    const raw = {x: context.point.x, y: context.point.y, snap: !shiftKey};
    const snapped = (action === ACTIONS.MAP_PIN) ? getSnappedNotePoint(raw)
      : ((raw.snap && (typeof canvas.tiles?.getSnappedPoint === "function")) ? canvas.tiles.getSnappedPoint(raw) : raw);
    const client = canvas.clientCoordinatesFromCanvas(snapped);
    const scale = Number(canvas.stage?.scale?.x) || 1;
    const size = Math.min(96, Math.max(32, (Number(canvas.dimensions?.size) || 100) * scale * 0.6));
    view.marker = {x: client.x, y: client.y, size};
  } else if ( SCENE_OUTLINE_ACTIONS.includes(action) && canvas.dimensions?.sceneRect ) {
    view.box = {...toClientRect(canvas.dimensions.sceneRect, point => canvas.clientCoordinatesFromCanvas(point)), shape: "scene"};
  }
  return view;
}

// The name under the target in the label: the token, tile, actor, item or journal entry
function getContextDetail(context) {
  if ( (context.kind === CONTEXT_KINDS.TOKEN) && (context.action === ACTIONS.ACTOR_PORTRAIT) ) return context.actor?.name ?? context.name;
  return context.name ?? "";
}

// x/y of a new tile centered on a point (or on the scene) and kept inside the scene rect.
// v13 positions tiles by their top-left corner, v14 by the texture anchor, which defaults to the center.
function getTilePosition(size, rect, point=null) {
  const offset = tilesUseAnchorPosition() ? {x: size.width / 2, y: size.height / 2} : {x: 0, y: 0};
  let left = rect.x + ((rect.width - size.width) / 2);
  let top = rect.y + ((rect.height - size.height) / 2);

  if ( point ) {
    let origin = {x: point.x - (size.width / 2) + offset.x, y: point.y - (size.height / 2) + offset.y};
    // Foundry snaps the same point when it creates a tile from a drop
    if ( point.snap && (typeof canvas.tiles?.getSnappedPoint === "function") ) origin = canvas.tiles.getSnappedPoint(origin);
    left = clampSpan(origin.x - offset.x, size.width, rect.x, rect.width);
    top = clampSpan(origin.y - offset.y, size.height, rect.y, rect.height);
  }

  return {x: Math.round(left + offset.x), y: Math.round(top + offset.y)};
}

function tilesUseAnchorPosition() {
  return Number(globalThis.game?.release?.generation) >= 14;
}

function fitDimensions(width, height, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale)
  };
}

async function createJournalEntryFromImage({name, path}, {notify=true}={}) {
  const entry = await JournalEntry.create({
    name,
    pages: [journalPageData({name, path})]
  });

  if ( notify ) ui.notifications.info(localize("SIPD.Notification.JournalCreated", {name: entry?.name ?? name}));
  return entry;
}

// One journal entry with an image page per image, in the order of the batch
async function createJournalEntryWithPages({name, items}) {
  const entry = await JournalEntry.create({
    name,
    pages: items.map((item, index) => ({
      ...journalPageData({name: item.name, path: item.path}),
      sort: (index + 1) * 100000
    }))
  });

  ui.notifications.info(localize("SIPD.Notification.JournalCreated", {name: entry?.name ?? name}));
  return entry;
}

// An image page, or a video page that plays in a loop like an animated map
function journalPageData({name, path}) {
  if ( isVideoPath(path) ) {
    return {name, type: "video", src: path, title: {show: false}, video: {controls: true, loop: true, autoplay: true}};
  }
  return {name, type: "image", src: path, title: {show: false}};
}

// The note keeps its place and text, only its picture changes. Map Pins and the core note draw the same icon.
async function replaceNoteImage({path, context}) {
  const note = (context?.kind === CONTEXT_KINDS.NOTE) ? context.document : null;
  if ( !note ) throw new Error(localize("SIPD.Error.NoTarget"));
  const record = rememberPictures("note", [pictureChange(note, "texture.src", path)]);
  await note.update({"texture.src": path});
  notifyWithUndo(localize("SIPD.Notification.NoteUpdated", {name: context.name}), record);
  return note;
}

/* -------------------------------------------- */
/*  Bridges to other Sephral modules            */
/* -------------------------------------------- */

function isLensActive() {
  return Boolean(game.modules?.get?.(LENS_ID)?.active);
}

// Who gets the outfit: the world actors behind the token dropped onto (or the selected tokens), else the actor of a
// sheet or the user's character. Each one comes with what the wardrobe is told to put on: the token, else the actor.
function getOutfitTargets(context=null) {
  const isGM = Boolean(game.user?.isGM);
  const targets = [];
  for ( const token of getEligibleTokens(context) ) {
    const doc = token.document;
    const actor = (doc.actorId && game.actors?.get?.(doc.actorId)) || token.actor || doc.actor || null;
    if ( actor && (isGM || actor.isOwner) ) targets.push({actor, target: doc});
  }
  if ( !targets.length ) {
    for ( const entry of getEligibleActors(context) ) {
      const actor = entry.isToken ? (game.actors?.get?.(entry.id) ?? entry) : entry;
      targets.push({actor, target: actor});
    }
  }
  return targets;
}

// The new outfit goes through Token Wardrobe's own `api.addOutfit` (validation, rights, hooks). That call comes with
// Token Wardrobe 1.0.5. Older versions (1.0.4 and before) have no such function: then the outfit is appended to the
// list their `api.outfits` hands out and written to the actor flags, their refresh hooks notice the change.
async function addOutfitToActor(actor, {label, path, video}) {
  const module = game.modules.get(WARDROBE_ID);
  const entry = buildOutfitEntry({label, path, video});
  const existing = module.api.outfits(actor);
  const named = outfitLabel(label, {defaultName: localize("SIPD.DefaultName"), fallback: localize("SIPD.Outfit.Fallback"), existing});
  if ( typeof module.api.addOutfit === "function" ) {
    const outfit = await module.api.addOutfit(actor, {name: named, portrait: entry.portrait, token: entry.token});
    if ( !outfit?.id ) throw new Error(localize("SIPD.Error.NoWardrobe"));
    return {id: outfit.id, label: outfit.label ?? named};
  }
  const {id, outfits} = appendOutfit(existing, {...entry, label: named}, () => foundry.utils.randomID());
  await actor.update({[`flags.${WARDROBE_ID}.outfits`]: outfits});
  return {id, label: named};
}

// Put an outfit on: `api.wearOutfit` of Token Wardrobe 1.0.5 and later, else the older `api.wear`. False means it did not go on.
async function wearAddedOutfit(module, target, outfitId) {
  if ( typeof module.api.wearOutfit === "function" ) return module.api.wearOutfit(target, outfitId);
  return Boolean(await module.api.wear(target, outfitId));
}

// The picture as a new outfit of the token's or the actor's wardrobe (portrait and token image), put on at once on request
async function addPictureAsOutfit({name, path, context=null, video=false}, {wear=false}={}) {
  const targets = getOutfitTargets(context);
  if ( !targets.length ) throw new Error(localize("SIPD.Error.NoActor"));
  if ( !isBridgeAvailable(wear ? ACTIONS.WEAR_OUTFIT : ACTIONS.ADD_OUTFIT) ) throw new Error(localize("SIPD.Error.NoWardrobe"));
  const module = game.modules.get(WARDROBE_ID);
  const added = new Map();
  const failed = [];
  for ( const {actor} of targets ) {
    if ( added.has(actor.id) ) continue;
    added.set(actor.id, await addOutfitToActor(actor, {label: name, path, video}));
  }
  if ( wear ) {
    for ( const {actor, target} of targets ) {
      try {
        if ( !(await wearAddedOutfit(module, target, added.get(actor.id).id)) ) failed.push(target?.name ?? actor.name);
      } catch (error) {
        console.warn(`${MODULE_ID} | Token Wardrobe could not put on the outfit`, error);
        failed.push(target?.name ?? actor.name);
      }
    }
  }
  const names = Array.from(added.keys(), id => game.actors.get(id)?.name ?? id).join(", ");
  const label = Array.from(added.values())[0]?.label ?? name;
  if ( failed.length ) ui.notifications.warn(localize("SIPD.Notification.OutfitWearFailed", {label, name: failed.join(", ")}));
  const worn = wear && (failed.length < targets.length);
  ui.notifications.info(localize(worn ? "SIPD.Notification.OutfitWorn" : "SIPD.Notification.OutfitAdded", {label, name: names}));
  return added;
}

// A map pin: a journal entry with the image page and a note at the drop point (or the scene center).
async function createMapPinFromImage({name, path, dropPoint=null}) {
  if ( !hasCanvasScene() ) {
    throw new Error(localize("SIPD.Error.NoScene"));
  }

  const scene = canvas.scene;
  const entry = await createJournalEntryFromImage({name, path}, {notify: false});
  const page = entry?.pages?.contents?.[0] ?? null;
  const point = (dropPoint?.sceneId === scene.id) ? getSnappedNotePoint(dropPoint) : null;
  const {x, y} = clampPointToRect(point, canvas.dimensions.sceneRect);
  const levels = getViewedLevelIds(scene);

  const [note] = await scene.createEmbeddedDocuments("Note", [{
    entryId: entry?.id ?? null,
    ...(page?.id ? {pageId: page.id} : {}),
    x,
    y,
    ...(levels ? {levels} : {})
  }]);

  ui.notifications.info(localize("SIPD.Notification.MapPinCreated", {name: entry?.name ?? name}));
  return note;
}

// Foundry snaps dropped journal entries the same way, Shift skips it
function getSnappedNotePoint(point) {
  if ( !point.snap || (typeof canvas.notes?.getSnappedPoint !== "function") ) return point;
  return canvas.notes.getSnappedPoint({x: point.x, y: point.y});
}

// The token an image was dropped onto, else the selected tokens the user may change. Players only get the tokens of
// actors they own.
function getEligibleTokens(context=null) {
  const isGM = Boolean(game.user?.isGM);
  if ( context?.kind === CONTEXT_KINDS.TOKEN ) {
    const doc = context.document;
    if ( !doc || (!isGM && !doc.isOwner) ) return [];
    return [doc.object ?? {document: doc, actor: doc.actor ?? null}];
  }
  if ( !hasCanvasScene() ) return [];
  return Array.from(canvas.tokens?.controlled ?? []).filter(token => token?.document && (isGM || token.document.isOwner));
}

// The actor of the sheet or linked token an image was dropped onto, else the actors of the selected tokens, else the
// user's own character.
function getEligibleActors(context=null) {
  const isGM = Boolean(game.user?.isGM);
  if ( context?.kind === CONTEXT_KINDS.ACTOR ) return (isGM || context.document?.isOwner) ? [context.document] : [];
  if ( context?.kind === CONTEXT_KINDS.TOKEN ) return context.actor && (isGM || context.actor.isOwner) ? [context.actor] : [];
  const actors = new Map();
  for ( const token of getEligibleTokens() ) {
    const actor = token.actor;
    if ( actor && (isGM || actor.isOwner) ) actors.set(actor.uuid ?? actor.id, actor);
  }
  const character = game.user?.character;
  if ( !actors.size && character && (isGM || character.isOwner) ) actors.set(character.uuid ?? character.id, character);
  return Array.from(actors.values());
}

// The token scope decides what else changes with the tokens: "actor" the prototype token of their actors and every token
// of those actors on the scene, "portrait" the same and the actor portrait. Without a scope the old checkbox applies:
// the prototype of linked tokens.
async function updateTokenImages({path, prototypeToken=false, tokenScope=null, context=null}) {
  const tokens = getEligibleTokens(context);
  if ( !tokens.length ) {
    throw new Error(localize("SIPD.Error.NoToken"));
  }

  // A dropped-onto token stays on its scene even when the GM looks at another one meanwhile
  const scene = tokens[0].document.parent ?? canvas.scene;
  const scope = tokenScope ? normalizeTokenScope(tokenScope) : null;
  const ids = new Set(tokens.map(token => token.document.id));

  if ( scope && (scope !== TOKEN_SCOPES.TOKEN) ) {
    // The base actors, also behind unlinked tokens. Only what the user may change.
    const isGM = Boolean(game.user?.isGM);
    const actors = new Map();
    for ( const token of tokens ) {
      const actorId = token.document.actorId ?? token.actor?.id;
      const actor = (actorId && game.actors?.get?.(actorId)) || token.actor || null;
      if ( actor && (isGM || actor.isOwner) ) actors.set(actor.id, actor);
    }
    for ( const token of scene.tokens ?? [] ) {
      if ( actors.has(token.actorId) && (isGM || token.isOwner) ) ids.add(token.id);
    }
    const updates = Array.from(ids, id => ({_id: id, "texture.src": path}));
    // What each of them showed before: the tokens, the prototypes and for the portrait scope the actor portraits
    const changes = updates.map(update => pictureChange(scene.tokens?.get?.(update._id), "texture.src", path));
    for ( const actor of actors.values() ) {
      changes.push(pictureChange(actor, "prototypeToken.texture.src", path));
      if ( scope === TOKEN_SCOPES.PORTRAIT ) changes.push(pictureChange(actor, "img", path));
    }
    const record = rememberPictures("token", changes);
    await scene.updateEmbeddedDocuments("Token", updates);
    for ( const actor of actors.values() ) {
      const change = {"prototypeToken.texture.src": path};
      if ( scope === TOKEN_SCOPES.PORTRAIT ) change.img = path;
      await actor.update(change);
    }
    notifyWithUndo(localize("SIPD.Notification.TokenUpdated", {count: updates.length}), record);
    return tokens;
  }

  const updates = tokens.map(token => ({_id: token.document.id, "texture.src": path}));
  const changes = tokens.map(token => pictureChange(token.document, "texture.src", path));
  const linkedActors = new Map();
  if ( prototypeToken && !scope ) {
    for ( const token of tokens ) {
      if ( token.document.actorLink && token.actor ) linkedActors.set(token.actor.id, token.actor);
    }
    for ( const actor of linkedActors.values() ) changes.push(pictureChange(actor, "prototypeToken.texture.src", path));
  }
  const record = rememberPictures("token", changes);
  await scene.updateEmbeddedDocuments("Token", updates);

  // Linked tokens share their actor, so the prototype keeps the new image for the next placement
  for ( const actor of linkedActors.values() ) await actor.update({"prototypeToken.texture.src": path});

  notifyWithUndo(localize("SIPD.Notification.TokenUpdated", {count: tokens.length}), record);
  return tokens;
}

async function updateActorPortraits({path, context=null}) {
  const actors = getEligibleActors(context);
  if ( !actors.length ) {
    throw new Error(localize("SIPD.Error.NoActor"));
  }

  const record = rememberPictures("actor", actors.map(actor => pictureChange(actor, "img", path)));
  for ( const actor of actors ) await actor.update({img: path});
  notifyWithUndo(localize("SIPD.Notification.PortraitUpdated", {name: actors.map(actor => actor.name).join(", ")}), record);
  return actors;
}

async function updateItemImage({path, context=null}) {
  const item = (context?.kind === CONTEXT_KINDS.ITEM) ? context.document : null;
  if ( !item ) throw new Error(localize("SIPD.Error.NoTarget"));
  const record = rememberPictures("item", [pictureChange(item, "img", path)]);
  await item.update({img: path});
  notifyWithUndo(localize("SIPD.Notification.ItemUpdated", {name: item.name}), record);
  return item;
}

/* -------------------------------------------- */
/*  Picture back                                */
/* -------------------------------------------- */

// The last replacements of this session. A record holds what one import changed (token, prototype, portrait).
const UNDO_JOURNAL = createUndoJournal();

function pictureChange(document, path, after) {
  if ( !document?.uuid ) return null;
  const source = document._source ?? document;
  const before = path.split(".").reduce((value, key) => value?.[key], source);
  return describeChange(document.uuid, path, before, after);
}

function rememberPictures(kind, changes) {
  return UNDO_JOURNAL.record({kind, changes});
}

// The success message with an Undo link. Foundry cleans the message text, so the link is added to the shown notification.
function notifyWithUndo(message, record) {
  const notification = ui.notifications.info(message);
  if ( !record || (notification?.id === undefined) || (typeof document?.querySelector !== "function") ) return notification;
  const started = Date.now();
  const timer = setInterval(() => {
    const item = document.querySelector(`li.notification[data-id="${notification.id}"] p`);
    if ( item ) {
      clearInterval(timer);
      const link = document.createElement("a");
      link.className = "sipd-undo-link";
      link.href = "#";
      link.textContent = localize("SIPD.Undo.Link");
      link.addEventListener("click", event => {
        event.preventDefault();
        notification.remove?.();
        void restoreRecord(record);
      });
      item.append(" ", link);
    } else if ( Date.now() - started > 2000 ) {
      clearInterval(timer);
    }
  }, 40);
  return notification;
}

// Puts back what a record changed: token, prototype and portrait, exactly the documents and paths it holds.
async function restoreRecord(record) {
  if ( !record || !UNDO_JOURNAL.get(record.id) ) return false;
  UNDO_JOURNAL.remove(record.id);
  const byDocument = new Map();
  for ( const change of record.changes ) {
    if ( !byDocument.has(change.uuid) ) byDocument.set(change.uuid, {});
    byDocument.get(change.uuid)[change.path] = change.before;
  }
  let restored = 0;
  let failed = 0;
  for ( const [uuid, update] of byDocument ) {
    try {
      const document = await fromUuid(uuid);
      if ( !document ) throw new Error("gone");
      await document.update(update);
      restored++;
    } catch (error) {
      failed++;
      console.warn(`${MODULE_ID} | The previous picture of ${uuid} could not be restored`, error);
    }
  }
  if ( restored ) {
    countFeature(MODULE_ID, "imageRestored");
    tipUsed(MODULE_ID, "imageRestored");
    ui.notifications.info(localize("SIPD.Undo.Restored", {count: restored}));
  }
  if ( failed ) ui.notifications.warn(localize("SIPD.Undo.Failed", {count: failed}));
  return restored > 0;
}

function restorePictureOf(uuid) {
  return restoreRecord(UNDO_JOURNAL.latestFor(uuid));
}

function restoreLastPicture() {
  const record = UNDO_JOURNAL.latest();
  if ( !record ) {
    ui.notifications.info(localize("SIPD.Undo.Nothing"));
    return false;
  }
  return restoreRecord(record);
}

// A "Previous picture" button in the token HUD and the tile HUD while a replacement of this session can be undone
function addPreviousPictureHud(app, html) {
  const document = app?.document ?? app?.object?.document;
  const element = html instanceof HTMLElement ? html : html?.[0];
  if ( !document?.uuid || !element || !UNDO_JOURNAL.latestFor(document.uuid) ) return;
  if ( element.querySelector(".sipd-previous-picture") ) return;
  const button = globalThis.document.createElement("button");
  button.type = "button";
  button.className = "control-icon sipd-previous-picture";
  button.dataset.action = "sipdPreviousPicture";
  button.dataset.tooltip = localize("SIPD.Undo.Previous");
  button.setAttribute("aria-label", localize("SIPD.Undo.Previous"));
  button.innerHTML = '<i class="fa-solid fa-rotate-left"></i>';
  button.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    await restorePictureOf(document.uuid);
    if ( !UNDO_JOURNAL.latestFor(document.uuid) ) button.remove();
  });
  (element.querySelector(".col.right") ?? element.querySelector(".col.left") ?? element).append(button);
}

// The same in the header of an actor or item sheet
function addPreviousPictureControl(app, controls) {
  const document = app?.document;
  if ( !["Actor", "Item"].includes(document?.documentName) || !Array.isArray(controls) ) return;
  if ( controls.some(control => control.action === "sipdPreviousPicture") ) return;
  const restore = () => void restorePictureOf(document.uuid);
  controls.push({
    action: "sipdPreviousPicture",
    icon: "fa-solid fa-rotate-left",
    label: "SIPD.Undo.Previous",
    visible: () => Boolean(UNDO_JOURNAL.latestFor(document.uuid)),
    // v13 reads onClick, v14 calls it too
    onClick: restore,
    callback: restore
  });
}

/* -------------------------------------------- */
/*  First hint                                  */
/* -------------------------------------------- */

// Whether this GM has used the module in this browser before the hint existed: an import dialog remembered its window
// or an upload folder
function hasUsedImportBefore() {
  try {
    const history = game.settings.get(MODULE_ID, UPLOAD_DIRECTORY_HISTORY_SETTING);
    if ( Array.isArray(history) && history.length ) return true;
    return Boolean(getSavedWindowStates()?.[WINDOW_KEYS.IMPORT]);
  } catch (_error) {
    return false;
  }
}

// One quiet notification, once per world, for a GM who has not imported anything yet. No window, no chat message.
function showFirstHint() {
  if ( !game.user?.isGM ) return null;
  let state = "";
  try {
    state = game.settings.get(MODULE_ID, FIRST_HINT_SETTING);
  } catch (_error) {
    return null;
  }
  if ( !shouldShowFirstHint({isGM: true, state, usedBefore: hasUsedImportBefore()}) ) {
    // Used before the hint existed: it never comes
    if ( state === FIRST_HINT_STATES.NONE ) void game.settings.set(MODULE_ID, FIRST_HINT_SETTING, FIRST_HINT_STATES.USED);
    return null;
  }
  void game.settings.set(MODULE_ID, FIRST_HINT_SETTING, FIRST_HINT_STATES.SHOWN);
  return ui.notifications.info(localize("SIPD.Hint.First", {key: formatQuickKey("quickInsert")}));
}

function formatQuickKey(name) {
  try {
    return formatKeybinding(game.keybindings?.get?.(MODULE_ID, name)?.[0]) || "Alt+V";
  } catch (_error) {
    return "Alt+V";
  }
}

// The first import of a GM ends the hint for good
function markFirstUse() {
  if ( !game.user?.isGM ) return;
  try {
    if ( game.settings.get(MODULE_ID, FIRST_HINT_SETTING) !== stateAfterImport() ) {
      void game.settings.set(MODULE_ID, FIRST_HINT_SETTING, stateAfterImport());
    }
  } catch (_error) {}
}

// A new last page of the open journal entry, which then shows it
async function addJournalImagePage({name, path, context=null}) {
  const entry = (context?.kind === CONTEXT_KINDS.JOURNAL) ? context.document : null;
  if ( !entry ) throw new Error(localize("SIPD.Error.NoTarget"));
  const sorts = Array.from(entry.pages?.contents ?? entry.pages ?? [], page => Number(page.sort) || 0);
  const density = globalThis.CONST?.SORT_INTEGER_DENSITY ?? 100000;
  const [page] = await entry.createEmbeddedDocuments("JournalEntryPage", [{
    ...journalPageData({name, path}),
    sort: (sorts.length ? Math.max(...sorts) : 0) + density
  }]);
  try {
    if ( page?.id && (typeof context.app?.goToPage === "function") ) context.app.goToPage(page.id);
  } catch (_error) {}
  ui.notifications.info(localize("SIPD.Notification.JournalPageAdded", {name: entry.name}));
  return page;
}

// One chat message with all images, in the user's current chat mode or public.
async function postImagesToChat(images, {chatMode=CHAT_MODES.CURRENT}={}) {
  const chatMessageClass = globalThis.ChatMessage?.implementation ?? globalThis.ChatMessage;
  const chatData = {
    content: buildChatImageContent(images, escapeHtml),
    speaker: chatMessageClass.getSpeaker?.() ?? {}
  };
  const mode = chatMode === CHAT_MODES.PUBLIC ? "public" : imagePostMode(getCurrentMessageMode());
  applyChatMessageMode(chatMessageClass, chatData, mode);
  const message = await chatMessageClass.create(chatData);
  ui.notifications.info(localize("SIPD.Notification.ChatPosted", {count: images.length}));
  return message;
}

function usesMessageModes() {
  return Number(globalThis.game?.release?.generation) >= 14;
}

// v14 calls it the message mode, v13 the roll mode
function getCurrentMessageMode() {
  const settingKey = usesMessageModes() ? "messageMode" : "rollMode";
  try {
    return toMessageMode(game.settings.get("core", settingKey));
  } catch (_error) {
    return "public";
  }
}

function applyChatMessageMode(chatMessageClass, chatData, mode) {
  if ( usesMessageModes() && (typeof chatMessageClass.applyMode === "function") ) {
    return chatMessageClass.applyMode(chatData, mode);
  }
  if ( typeof chatMessageClass.applyRollMode === "function" ) {
    return chatMessageClass.applyRollMode(chatData, toLegacyRollMode(mode));
  }
  return chatData;
}

// Shows the image to everyone, or only to the given users. Both Foundry versions route it by user id.
function shareImageToPlayers(path, name, recipients=[]) {
  const journalCollection = foundry.documents.collections?.Journal ?? globalThis.Journal;
  const users = Array.isArray(recipients) ? recipients.filter(Boolean) : [];
  journalCollection.showImage(path, {title: name, showTitle: true, ...(users.length ? {users} : {})});
  return openSharedInLens(path, name);
}

// Foundry opens a shown picture for the players only, the one who shows it sees nothing. With Handout Lens the picture
// opens for them too, in the lens, so they can zoom, point and lead the players' view right away.
function openSharedInLens(path, name) {
  const lens = game.modules?.get?.(LENS_ID);
  if ( !hasApi(lens, ["open"]) ) return false;
  const ImagePopout = foundry.applications?.apps?.ImagePopout;
  const open = Array.from(foundry.applications?.instances?.values?.() ?? []);
  if ( ImagePopout && open.some(app => (app instanceof ImagePopout) && (app.options?.src === path)) ) return false;
  try {
    void Promise.resolve(lens.api.open({src: path, title: name, showTitle: true})).catch(error => {
      console.warn(`${MODULE_ID} | Handout Lens could not open the picture`, error);
    });
    return true;
  } catch (error) {
    console.warn(`${MODULE_ID} | Handout Lens could not open the picture`, error);
    return false;
  }
}

function openImagePreview(path, name, {revokeOnClose=null, video=false}={}) {
  const popout = new foundry.applications.apps.ImagePopout({
    src: path,
    showTitle: true,
    window: {
      title: name,
      resizable: true,
      ...getSavedWindowState(WINDOW_KEYS.PREVIEW)
    }
  });
  // The popout tells a video by the file extension, which a blob URL of a pasted video lacks
  if ( video && !popout.isVideo ) Object.defineProperty(popout, "isVideo", {value: true});

  popout.addEventListener("render", () => {
    applyWindowState(popout, WINDOW_KEYS.PREVIEW);
    bindWindowStatePersistence(popout, WINDOW_KEYS.PREVIEW);
  }, {once: true});

  if ( revokeOnClose ) {
    popout.addEventListener("close", () => URL.revokeObjectURL(revokeOnClose), {once: true});
  }

  popout.render({force: true});
}

// Targets offered for several images. Each one needs the same permission as its single-image counterpart.
function getBatchActionChoices() {
  const allowedActions = new Set(getPermittedActions());
  return [
    {value: BATCH_ACTIONS.JOURNAL_PAGES, label: localize("SIPD.Batch.Action.JournalPages"), permission: ACTIONS.JOURNAL_IMAGE},
    {value: BATCH_ACTIONS.TILE_GRID, label: localize("SIPD.Batch.Action.TileGrid"), permission: ACTIONS.TILE_CENTERED},
    {value: ACTIONS.JOURNAL_IMAGE, label: localize("SIPD.Batch.Action.JournalEach"), permission: ACTIONS.JOURNAL_IMAGE},
    {value: ACTIONS.SCENE_BACKGROUND, label: localize("SIPD.Batch.Action.SceneEach"), permission: ACTIONS.SCENE_BACKGROUND},
    {value: ACTIONS.CHAT_IMAGE, label: localize("SIPD.Batch.Action.Chat"), permission: ACTIONS.CHAT_IMAGE},
    {value: ACTIONS.UPLOAD_DIRECTORY, label: localize("SIPD.Batch.Action.Upload"), permission: ACTIONS.UPLOAD_DIRECTORY}
  ]
    .filter(choice => allowedActions.has(choice.permission))
    .map(({permission: _permission, ...choice}) => ({...choice, disabled: !isActionAvailable(choice.value)}));
}

function getBatchDialogDefaults() {
  const choices = getBatchActionChoices().filter(choice => !choice.disabled);
  const preferredAction = game.settings.get(MODULE_ID, REMEMBER_LAST_ACTION_SETTING)
    ? getRegisteredSettingValue(LAST_BATCH_ACTION_SETTING, null)
    : null;

  return {
    action: choices.find(choice => choice.value === preferredAction)?.value ?? choices[0]?.value ?? null,
    navigation: game.settings.get(MODULE_ID, DEFAULT_NAVIGATION_SETTING),
    uploadDirectory: normalizeUploadDirectory(game.settings.get(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING)),
    uploadDirectoryChoices: getUploadDirectoryChoices(game.settings.get(MODULE_ID, DEFAULT_UPLOAD_DIRECTORY_SETTING)),
    uiTheme: getUITheme()
  };
}

function batchThumbnailsMarkup(items, defaultName) {
  return items.map((item, index) => {
    const label = batchItemName(defaultName, item.sourceName, index);
    const description = describeOptimizationPlan(item.plan, item.file?.type);
    const note = description
      ? `<small class="sipd-batch-thumb__optimized" data-optimize-thumb>${escapeHtml(batchThumbOptimizeText(description))}</small>`
      : "";
    // Only shown while one new scene per image is the target
    const gridNote = item.grid
      ? `<small class="sipd-batch-thumb__grid" data-grid-thumb hidden>${escapeHtml(localize("SIPD.Batch.GridThumb", {size: item.grid.size}))}</small>`
      : "";
    const preview = item.video
      ? `<video aria-label="${escapeHtml(label)}" data-batch-thumb="${index}" muted preload="metadata" playsinline></video>`
      : `<img alt="${escapeHtml(label)}" data-batch-thumb="${index}">`;
    return `
      <figure class="sipd-batch-thumb">
        ${preview}
        <figcaption>
          <span>${escapeHtml(label)}</span>
          <small>${item.width} x ${item.height}</small>
          ${note}
          ${gridNote}
        </figcaption>
      </figure>`;
  }).join("");
}

// Short result below a thumbnail, for example "2048 x 1024 WebP". It hides when the batch checkbox is unchecked.
function batchThumbOptimizeText(description) {
  const parts = [];
  if ( description.scaled ) parts.push(`${description.width} x ${description.height}`);
  if ( description.converted ) parts.push(description.format);
  return `\u2192 ${parts.join(" ")}`;
}

// One checkbox for every image of the batch. The label names the size limit and the target format.
function batchOptimizeChoiceMarkup(items) {
  const summary = summarizeOptimizationPlans(items.map(item => ({plan: item.plan, type: item.file?.type})));
  if ( !summary ) return "";
  const variant = optimizationLabelVariant(summary);
  const label = localize(`SIPD.Batch.Optimize${variant}`, {size: getImageOptimizationOptions().maxSize, format: summary.format});
  const hint = localize(summary.ifSmaller ? "SIPD.Batch.OptimizeHintIfSmaller" : "SIPD.Batch.OptimizeHint", {count: summary.count, total: summary.total});
  return optimizeChoiceMarkup(summary, {label, hint});
}

async function promptForBatchAction({items, defaultName, sample=null}) {
  const defaults = getBatchDialogDefaults();
  const windowState = getSavedWindowState(WINDOW_KEYS.BATCH, {width: BATCH_WINDOW_WIDTH});
  const actionOptions = getBatchActionChoices().map(({value, label, disabled}) => {
    const disabledAttribute = disabled ? " disabled" : "";
    const selectedAttribute = value === defaults.action ? " selected" : "";
    return `<option value="${value}"${disabledAttribute}${selectedAttribute}>${escapeHtml(label)}</option>`;
  }).join("");

  const content = `
    <div class="sipd-shell sipd-shell--import sipd-shell--batch" data-ui-theme="${escapeHtml(defaults.uiTheme)}">
      <section class="sipd-hero">
        <div class="sipd-eyebrow">${localize("SIPD.Dialog.Eyebrow")}</div>
        <div class="sipd-heading-row">
          <div>
            <h2 class="sipd-heading">${localize("SIPD.Batch.Title")}</h2>
            <p class="sipd-summary">${localize("SIPD.Batch.Intro")}</p>
          </div>
          <div class="sipd-stat-inline">
            <span class="sipd-stat-value">${items.length}</span>
            <span class="sipd-stat-label">${localize("SIPD.Batch.StatsValue")}</span>
          </div>
        </div>
      </section>

      <div class="sipd-dialog">
        <section class="sipd-panel sipd-panel--preview">
          <header class="sipd-panel-header">
            <div class="sipd-panel-heading">
              <span class="sipd-panel-title">${localize("SIPD.Batch.PreviewTitle")}</span>
            </div>
            <span class="sipd-pill is-type">${localize("SIPD.Dialog.PreviewBadge")}</span>
          </header>
          <div class="sipd-batch-grid">
            ${batchThumbnailsMarkup(items, defaultName)}
          </div>
        </section>

        <section class="sipd-panel sipd-panel--form">
          <header class="sipd-panel-header">
            <div class="sipd-panel-heading">
              <span class="sipd-panel-title">${localize("SIPD.Dialog.ConfigureTitle")}</span>
              <span class="sipd-panel-hint">${localize("SIPD.Batch.NameHint")}</span>
            </div>
          </header>

          <div class="sipd-dialog__fields">
            <div class="form-group">
              <label>${localize("SIPD.Dialog.Name")}</label>
              <div class="form-fields">
                <input type="text" name="name" value="${escapeHtml(defaultName)}" autofocus>
              </div>
            </div>
            <div class="form-group">
              <label>${localize("SIPD.Dialog.Action")}</label>
              <div class="form-fields">
                <select name="action">${actionOptions}</select>
              </div>
            </div>
            <div class="form-group sipd-upload-directory-row" data-option-row="uploadDirectory">
              <label>${localize("SIPD.Dialog.UploadDirectory")}</label>
              <div class="form-fields sipd-field-stack">
                <input type="text" name="uploadDirectory" value="${escapeHtml(defaults.uploadDirectory)}" list="sipd-batch-upload-directories">
                <datalist id="sipd-batch-upload-directories">
                  ${uploadDirectoryOptionsMarkup(defaults.uploadDirectoryChoices)}
                </datalist>
                <small class="sipd-field-hint">${uploadDirectoryHintMarkup()}</small>
              </div>
            </div>
            <div class="form-group" data-option-row="chatMode">
              <label>${localize("SIPD.Dialog.ChatMode")}</label>
              <div class="form-fields">
                <select name="chatMode">
                  <option value="${CHAT_MODES.CURRENT}">${localize("SIPD.Dialog.ChatModeCurrent")}</option>
                  <option value="${CHAT_MODES.PUBLIC}">${localize("SIPD.Dialog.ChatModePublic")}</option>
                </select>
              </div>
            </div>
            <div class="form-group stacked sipd-choice-stack">
              <label class="checkbox sipd-choice-row" data-option-row="navigation">
                <input type="checkbox" name="navigation"${defaults.navigation ? " checked" : ""}>
                <span>
                  <strong>${localize("SIPD.Batch.Navigation")}</strong>
                  <small>${localize("SIPD.Dialog.NavigationHint")}</small>
                </span>
              </label>
              ${batchOptimizeChoiceMarkup(items)}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  const config = {
    rejectClose: false,
    window: {
      title: localize("SIPD.Batch.Title"),
      resizable: true
    },
    // The height follows the content, only the width is remembered
    position: {...windowState, height: "auto"},
    content,
    modal: true,
    render: (_event, dialog) => configureBatchDialogForm(dialog, defaults.uiTheme, items),
    buttons: [
      {
        action: "confirm",
        label: localize("SIPD.Dialog.Insert"),
        default: true,
        callback: (_event, button) => ({
          name: button.form.elements.name.value.trim() || defaultName,
          action: button.form.elements.action.value,
          uploadDirectory: normalizeUploadDirectory(button.form.elements.uploadDirectory?.value),
          navigation: Boolean(button.form.elements.navigation?.checked),
          chatMode: button.form.elements.chatMode?.value ?? CHAT_MODES.CURRENT,
          optimize: readOptimizeCheckbox(button.form)
        })
      },
      {
        action: "cancel",
        label: localize("SIPD.Dialog.Cancel")
      }
    ]
  };
  return sample ? openSampleDialog(config, sample) : foundry.applications.api.DialogV2.wait(config);
}

function configureBatchDialogForm(dialog, theme=getUITheme(), items=[]) {
  const form = dialog.element.querySelector("form");
  if ( !form ) return;

  dialog.element.classList.add("sipd-app", "sipd-import-dialog", "sipd-batch-dialog");
  applyDialogTheme(dialog.element, theme);
  addSettingsGear(dialog);
  styleActionButtons(form.closest(".window-content") ?? dialog.element, {
    primaryLabel: localize("SIPD.Dialog.Insert"),
    secondaryLabel: localize("SIPD.Dialog.Cancel")
  });

  // Blob URLs are set after rendering, like the single image preview
  for ( const [index, item] of items.entries() ) {
    const thumbnail = form.querySelector(`[data-batch-thumb="${index}"]`);
    if ( thumbnail ) thumbnail.src = item.objectUrl;
  }

  applyWindowState(dialog, WINDOW_KEYS.BATCH, {width: BATCH_WINDOW_WIDTH});
  bindWindowStatePersistence(dialog, WINDOW_KEYS.BATCH);

  const actionField = form.elements.action;
  const rows = {
    uploadDirectory: form.querySelector('[data-option-row="uploadDirectory"]'),
    chatMode: form.querySelector('[data-option-row="chatMode"]'),
    navigation: form.querySelector('[data-option-row="navigation"]')
  };
  const gridNotes = Array.from(form.querySelectorAll?.("[data-grid-thumb]") ?? []);
  const canChooseDirectory = Boolean(game.user?.isGM);
  const updateFields = () => {
    const action = actionField.value;
    const visible = {
      uploadDirectory: canChooseDirectory && (action === ACTIONS.UPLOAD_DIRECTORY),
      chatMode: action === ACTIONS.CHAT_IMAGE,
      navigation: action === ACTIONS.SCENE_BACKGROUND
    };
    for ( const [key, row] of Object.entries(rows) ) {
      if ( row ) row.hidden = !visible[key];
    }
    for ( const note of gridNotes ) note.hidden = action !== ACTIONS.SCENE_BACKGROUND;
  };

  actionField.addEventListener("change", updateFields);
  updateFields();

  // The size and format below each thumbnail only apply while the batch checkbox is checked
  const optimizeField = form.elements.optimize;
  const thumbNotes = Array.from(form.querySelectorAll?.("[data-optimize-thumb]") ?? []);
  const updateThumbNotes = () => {
    for ( const note of thumbNotes ) note.hidden = !optimizeField.checked;
  };
  if ( optimizeField ) {
    optimizeField.addEventListener?.("change", updateThumbNotes);
    updateThumbNotes();
  }
}

function normalizeBatchDecision(decision) {
  if ( !decision || (typeof decision !== "object") ) return null;

  const allowedActions = new Set(getBatchActionChoices().filter(choice => !choice.disabled).map(choice => choice.value));
  if ( !allowedActions.has(decision.action) ) return null;
  const action = decision.action;

  return {
    name: String(decision.name ?? "").trim() || defaultDocumentName(),
    action,
    uploadDirectory: game.user?.isGM ? normalizeUploadDirectory(decision.uploadDirectory) : PLAYER_UPLOAD_DIRECTORY,
    navigation: (action === ACTIONS.SCENE_BACKGROUND) && Boolean(decision.navigation),
    chatMode: ((action === ACTIONS.CHAT_IMAGE) && (decision.chatMode === CHAT_MODES.PUBLIC)) ? CHAT_MODES.PUBLIC : CHAT_MODES.CURRENT,
    optimize: readOptimizeChoice(decision)
  };
}

async function executeBatchAction({action, name, navigation=false, chatMode=CHAT_MODES.CURRENT, items, dropPoint=null}) {
  switch ( action ) {
    case BATCH_ACTIONS.JOURNAL_PAGES:
      return createJournalEntryWithPages({name, items});
    case BATCH_ACTIONS.TILE_GRID:
      return createTileGrid({items, dropPoint});
    case ACTIONS.JOURNAL_IMAGE:
      for ( const item of items ) await createJournalEntryFromImage(item, {notify: false});
      ui.notifications.info(localize("SIPD.Notification.BatchJournalsCreated", {count: items.length}));
      return;
    case ACTIONS.SCENE_BACKGROUND:
      // Several new scenes are never activated, only the navigation choice applies
      for ( const item of items ) {
        await createSceneFromImage({...item, activateScene: false, navigation}, {notify: false});
      }
      ui.notifications.info(localize("SIPD.Notification.BatchScenesCreated", {count: items.length}));
      return;
    case ACTIONS.CHAT_IMAGE:
      return postImagesToChat(items.map(({path, name: itemName}) => ({path, name: itemName})), {chatMode});
    case ACTIONS.UPLOAD_DIRECTORY:
      ui.notifications.info(localize("SIPD.Notification.BatchUploaded", {
        count: items.length,
        path: String(items[0]?.path ?? "").replace(/\/[^/]*$/, "")
      }));
      return;
    default:
      throw new Error(localize("SIPD.Error.UnsupportedAction"));
  }
}

// Tiles in a grid around the drop point (or the scene center), spaced by one grid square, on the viewed level.
async function createTileGrid({items, dropPoint=null}) {
  if ( !hasCanvasScene() ) {
    throw new Error(localize("SIPD.Error.NoScene"));
  }

  const scene = canvas.scene;
  const center = (dropPoint?.sceneId === scene.id) ? {x: dropPoint.x, y: dropPoint.y} : null;
  const layout = layoutTileGrid(items, canvas.dimensions.sceneRect, {
    gap: Number(canvas.dimensions?.size) || 100,
    center,
    anchor: tilesUseAnchorPosition()
  });
  const levels = getViewedLevelIds(scene);
  const tiles = await scene.createEmbeddedDocuments("Tile", items.map((item, index) => ({
    name: item.name,
    ...layout[index],
    texture: {src: item.path},
    ...(levels ? {levels} : {})
  })));

  ui.notifications.info(localize("SIPD.Notification.BatchTilesCreated", {count: items.length}));
  return tiles;
}

function localize(key, formatters) {
  const overrideLanguage = getOverrideLanguage();
  const override = overrideLanguage ? MODULE_TRANSLATION_CACHE.get(overrideLanguage)?.[key] : null;
  if ( override ) return formatters ? interpolateTemplate(override, formatters) : override;
  return formatters ? game.i18n.format(key, formatters) : game.i18n.localize(key);
}

function escapeHtml(value) {
  return foundry.utils.escapeHTML(String(value ?? ""));
}

// Whether the current user finds settings of this module in the settings dialog.
function hasOwnSettings() {
  if ( game.user?.isGM ) return true;
  return Array.from(game.settings.settings.values()).some(setting => (setting.namespace === MODULE_ID) && setting.config && (setting.scope !== "world"));
}

// Opens Foundry's settings on the tab of this module.
async function openModuleSettings() {
  const sheet = game.settings.sheet;
  await sheet.render({force: true});
  try {
    sheet.changeTab(MODULE_ID, "categories");
  } catch ( error ) {
    console.warn(`${MODULE_ID} | The settings have no tab for this module`, error);
  }
  sheet.bringToFront?.();
}

// A gear in the title bar of the import window. The window is modal, so it closes before the settings open.
function addSettingsGear(dialog) {
  const header = dialog.element?.querySelector(".window-header");
  if ( !header || header.querySelector(".sipd-settings") || !hasOwnSettings() ) return;
  const label = localize("SIPD.Dialog.Settings");
  const gear = document.createElement("button");
  gear.type = "button";
  gear.className = "header-control icon fa-solid fa-gear sipd-settings";
  gear.dataset.tooltip = label;
  gear.setAttribute("aria-label", label);
  gear.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    await dialog.close();
    await openModuleSettings();
  });
  const anchor = header.querySelector("[data-action=toggleControls]") ?? header.querySelector("[data-action=close]");
  if ( anchor ) anchor.before(gear);
  else header.append(gear);
}

// Self-test: the file picker, the storage folder, the documents the targets create, WebP in this browser and the
// upload permission of players. Meant to be run after every Foundry update; the GM also gets a notice once when a
// newer Foundry is installed.
async function checkIntegrations() {
  const problems = [];
  let checks = 0;
  const check = (ok, key, data) => {
    checks++;
    if ( !ok ) problems.push(localize(`SIPD.SelfTest.${key}`, data));
  };

  const filePicker = getFilePickerClass();
  check((typeof filePicker?.upload === "function") && (typeof filePicker?.createDirectory === "function"), "FilePicker");

  let storage = true;
  try {
    await ensureDirectoryExists(filePicker, getRootedStoragePath(STORAGE_ROOT));
  } catch ( error ) {
    storage = false;
    console.warn(`${MODULE_ID} | Self-test could not create the storage folder`, error);
  }
  check(storage, "Storage", {folder: getRootedStoragePath(STORAGE_ROOT)});

  const targets = [CONFIG.Scene?.documentClass, CONFIG.Tile?.documentClass, CONFIG.JournalEntry?.documentClass,
    foundry.applications?.apps?.ImagePopout];
  check(targets.every(Boolean), "Targets");
  // Drops onto tokens, tiles and sheets and the drop indicator turn screen points into canvas points and find sheets
  // by their window
  const board = globalThis.canvas;
  check((typeof board?.canvasCoordinatesFromClient === "function") && (typeof board?.clientCoordinatesFromCanvas === "function")
    && (typeof foundry.applications?.instances?.get === "function"), "DropTargets");
  check(game.i18n.has("SIPD.Dialog.Title"), "Texts");
  check(checkGridGeometry(), "GridFit");
  // Pasted and dropped sounds create ambient sounds and playlist sounds with these fields
  const ambientFields = CONFIG.AmbientSound?.documentClass?.schema?.fields ?? {};
  const soundFields = CONFIG.PlaylistSound?.documentClass?.schema?.fields ?? {};
  check(["path", "radius", "repeat", "volume", "walls", "easing"].every(name => name in ambientFields)
    && ["name", "path", "repeat", "volume"].every(name => name in soundFields)
    && Boolean(CONFIG.Playlist?.documentClass) && Boolean(globalThis.ui?.playlists), "Audio");

  if ( game.settings.get(MODULE_ID, CONVERT_WEBP_SETTING) ) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    check(canvas.toDataURL("image/webp").startsWith("data:image/webp"), "Webp");
  }

  // Players who may use the tool upload their images, and Foundry only allows that with the upload permission.
  const uploads = Array.from(getPlayerActionWhitelist()).some(action => action !== ACTIONS.PREVIEW_ONLY);
  if ( game.settings.get(MODULE_ID, ALLOW_PLAYER_TOOL_SETTING) && uploads ) {
    const roles = game.permissions?.FILES_UPLOAD ?? [];
    check(roles.some(role => role < CONST.USER_ROLES.GAMEMASTER), "PlayerUpload");
  }
  return {problems, checks};
}

// The grid fit assumes where Foundry puts its first square and first hexagon (the scene shift is computed from that)
// and reads the pixels of the map through the browser. Verified against Foundry's own grid classes.
function checkGridGeometry() {
  try {
    if ( typeof globalThis.createImageBitmap !== "function" ) return false;
    const types = getGridTypes();
    const size = 100;
    const classes = foundry.grid ?? {};
    if ( !classes.SquareGrid || !classes.HexagonalGrid ) return false;
    const square = new classes.SquareGrid({size}).getTopLeftPoint({i: 0, j: 0});
    const expected = gridOrigin(types.SQUARE, size, types);
    if ( Math.hypot(square.x - expected.x, square.y - expected.y) > 0.01 ) return false;
    for ( const [type, columns, even] of [[types.HEXODDR, false, false], [types.HEXEVENR, false, true],
      [types.HEXODDQ, true, false], [types.HEXEVENQ, true, true]] ) {
      const center = new classes.HexagonalGrid({size, columns, even}).getCenterPoint({i: 0, j: 0});
      const origin = gridOrigin(type, size, types);
      if ( Math.hypot(center.x - origin.x, center.y - origin.y) > 0.01 ) return false;
    }
    return true;
  } catch (_error) {
    return false;
  }
}

// Image Paste & Drop's part of the debug file of Sephral's modules: where uploads go, what players may do, the browser
// features that pasting needs (clipboard access only works in a secure context) and the shortcuts.
function describeDebugState() {
  const filePicker = getFilePickerClass();
  const shortcuts = {};
  for ( const name of ["quickInsert", "quickShare"] ) {
    try {
      shortcuts[name] = (game.keybindings?.get?.(MODULE_ID, name) ?? []).map(binding => [...(binding.modifiers ?? []), binding.key].join("+"));
    } catch ( _error ) {
      shortcuts[name] = null;
    }
  }
  return {details: {
    storage: {source: getStorageSource(), root: getRootedStoragePath(), forge: isForge()},
    filePicker: {upload: typeof filePicker?.upload === "function", createDirectory: typeof filePicker?.createDirectory === "function"},
    players: {
      useTool: Boolean(getRegisteredSettingValue(ALLOW_PLAYER_TOOL_SETTING, false)),
      actions: Array.from(getPlayerActionWhitelist()),
      uploadRoles: game.permissions?.FILES_UPLOAD ?? null
    },
    browser: {secureContext: Boolean(globalThis.isSecureContext), clipboardRead: typeof globalThis.navigator?.clipboard?.read === "function"},
    messageMode: getCurrentMessageMode(),
    shortcuts
  }};
}

// The images and videos of a chat message the module posted.
function describeChatImages(message) {
  const images = Array.from(String(message?.content ?? "").matchAll(/<(img|video)\b[^>]*\bsrc="([^"]*)"/g), ([, type, src]) => ({type, src}));
  return {messageId: message?.id ?? null, images};
}

// Runs the self-test and reports the result as a notification and a whispered chat message.
async function runSelfTest({report = true} = {}) {
  await ensureModuleTranslationsLoaded();
  const {problems, checks} = await checkIntegrations();
  const versions = localize("SIPD.SelfTest.Version", {current: game.version, tested: TESTED_VERSIONS.core});
  const summary = problems.length
    ? localize("SIPD.SelfTest.Problems", {problems: problems.length, checks})
    : localize("SIPD.SelfTest.Passed", {checks});

  if ( problems.length ) ui.notifications.warn(summary, {permanent: true});
  else ui.notifications.info(summary);

  if ( report ) {
    let content = `<h3>${escapeHtml(localize("SIPD.SelfTest.Title"))}</h3><p>${escapeHtml(summary)}</p><p><small>${escapeHtml(versions)}</small></p>`;
    if ( problems.length ) content += `<ul>${problems.map(problem => `<li>${escapeHtml(problem)}</li>`).join("")}</ul>`;
    await ChatMessage.implementation.create({content, whisper: [game.user.id], speaker: {alias: game.modules.get(MODULE_ID)?.title}});
  }
  return {problems, checks};
}

// Tells the GM once when Foundry is newer than the version the module was verified against.
function noticeNewVersions() {
  if ( !game.user?.isGM || !foundry.utils.isNewerVersion(game.version, TESTED_VERSIONS.core) ) return;
  const signature = `core ${game.version}`;
  if ( game.settings.get(MODULE_ID, ACKNOWLEDGED_VERSIONS_SETTING) === signature ) return;
  void game.settings.set(MODULE_ID, ACKNOWLEDGED_VERSIONS_SETTING, signature);
  ui.notifications.info(localize("SIPD.SelfTest.NewVersions", {versions: signature}), {permanent: true});
}

// Targets a drop onto a player's own token or sheet can use, the tip only tells players who have one of them
const PLAYER_TIP_ACTIONS = Object.freeze([ACTIONS.TOKEN_IMAGE, ACTIONS.ACTOR_PORTRAIT, ACTIONS.ITEM_IMAGE, ACTIONS.JOURNAL_PAGE]);

// A tip after the start about drops onto tokens, tiles and sheets and the two shortcuts. It comes back at every start
// until it is dismissed, then never again in this browser.
function showDropTip() {
  if ( getRegisteredSettingValue(DROP_TIP_SETTING, false) ) return null;
  if ( !canCurrentUserUseTool() || !game.user?.hasPermission?.("FILES_UPLOAD") ) return null;
  const isGM = Boolean(game.user?.isGM);
  if ( !isGM && !PLAYER_TIP_ACTIONS.some(action => canUserPerformAction(action)) ) return null;
  if ( (typeof globalThis.document?.createElement !== "function") || !document.body ) return null;
  if ( document.querySelector(".sipd-drop-tip") ) return null;

  const tip = buildDropTip({onDismiss: () => void game.settings.set(MODULE_ID, DROP_TIP_SETTING, true)});
  document.body.append(tip);
  keepAboveHotbar(tip);
  keepOutOfTheWay(tip);
  return tip;
}

// The tip steps back during a fight, under open windows and while First Table speaks to the user, and comes back afterwards.
function keepOutOfTheWay(tip) {
  const events = ["createCombat", "updateCombat", "deleteCombat", "canvasReady", "renderApplicationV2", "closeApplicationV2",
    "renderApplication", "closeApplication", "sephrals-first-table.free"];
  const place = () => {
    if ( !tip.isConnected ) {
      for ( const name of events ) Hooks.off(name, later);
      cards?.disconnect();
      window.removeEventListener("pointerup", later);
      window.removeEventListener("resize", later);
      return;
    }
    const guiding = game.modules.get("sephrals-first-table")?.api?.isGuiding?.();
    tip.classList.toggle("is-away", Boolean(game.combat?.started || guiding) || isUnderWindow(tip));
  };
  // A window that just closed is still there for a moment
  const later = () => void setTimeout(place, 300);
  for ( const name of events ) Hooks.on(name, later);
  // The card of First Table is no application, it only turns up in the page
  const cards = globalThis.MutationObserver ? new MutationObserver(later) : null;
  cards?.observe(document.body, {childList: true});
  window.addEventListener("pointerup", later);
  window.addEventListener("resize", later);
  place();
}

// Does an open window or the card of First Table lie over the element?
function isUnderWindow(element) {
  const own = element.getBoundingClientRect();
  const covers = rect => (rect.left < own.right) && (rect.right > own.left) && (rect.top < own.bottom) && (rect.bottom > own.top);
  if ( [...document.querySelectorAll("body > .sft-card")].some(card => covers(card.getBoundingClientRect())) ) return true;
  const apps = [...(foundry.applications?.instances?.values?.() ?? [])].filter(app => app.hasFrame && !app.minimized)
    .concat(Object.values(ui.windows ?? {}).filter(app => !app._minimized));
  return apps.some(app => {
    const frame = (app.element instanceof HTMLElement) ? app.element : app.element?.[0];
    return frame?.isConnected ? covers(frame.getBoundingClientRect()) : false;
  });
}

// The tip stands above the hotbar, which takes two rows in a narrow window.
function keepAboveHotbar(tip) {
  const hotbar = document.getElementById("hotbar");
  if ( !hotbar ) return;
  const place = () => {
    if ( !tip.isConnected ) {
      window.removeEventListener("resize", place);
      observer?.disconnect();
      return;
    }
    const top = hotbar.getBoundingClientRect().top;
    if ( top > 0 ) tip.style.bottom = `${Math.round(window.innerHeight - top) + 20}px`;
  };
  const observer = globalThis.ResizeObserver ? new ResizeObserver(place) : null;
  observer?.observe(hotbar);
  window.addEventListener("resize", place);
  place();
}

// The tip element for the current user. onDismiss runs when one of its buttons is used (the tip then fades out).
function buildDropTip({onDismiss}={}) {
  const isGM = Boolean(game.user?.isGM);
  const key = name => {
    try {
      return formatKeybinding(game.keybindings?.get?.(MODULE_ID, name)?.[0]);
    } catch (_error) {
      return "";
    }
  };
  const insert = key("quickInsert");
  const share = canUserShareImages() ? key("quickShare") : "";
  const kbd = value => `<kbd>${escapeHtml(value)}</kbd>`;
  const keys = [
    insert ? localize("SIPD.Tip.Insert", {key: kbd(insert)}) : "",
    share ? localize("SIPD.Tip.Share", {key: kbd(share)}) : ""
  ].filter(Boolean).join(" ");

  const tip = document.createElement("aside");
  tip.className = "sipd-drop-tip";
  tip.dataset.uiTheme = getUITheme();
  tip.setAttribute("role", "status");
  tip.innerHTML = `
    <div class="sipd-drop-tip__icon" aria-hidden="true"><i class="fa-solid fa-hand-pointer"></i></div>
    <div class="sipd-drop-tip__body">
      <div class="sipd-drop-tip__eyebrow">${localize("SIPD.Dialog.Eyebrow")}</div>
      <strong class="sipd-drop-tip__title">${escapeHtml(localize("SIPD.Tip.Title"))}</strong>
      <p>${escapeHtml(localize(isGM ? "SIPD.Tip.BodyGM" : "SIPD.Tip.BodyPlayer"))}</p>
      ${keys ? `<p class="sipd-drop-tip__keys">${keys}</p>` : ""}
    </div>
    <div class="sipd-drop-tip__actions">
      <button type="button" class="sipd-drop-tip__dismiss" data-action="dismiss">${escapeHtml(localize("SIPD.Tip.Dismiss"))}</button>
    </div>
    <button type="button" class="sipd-drop-tip__close" data-action="dismiss" aria-label="${escapeHtml(localize("SIPD.Tip.Close"))}"
      data-tooltip="${escapeHtml(localize("SIPD.Tip.Close"))}"><i class="fa-solid fa-xmark"></i></button>`;
  for ( const button of tip.querySelectorAll("[data-action=dismiss]") ) {
    button.addEventListener("click", () => {
      onDismiss?.();
      tip.classList.add("is-leaving");
      setTimeout(() => tip.remove(), 220);
    });
  }
  return tip;
}

/* -------------------------------------------- */
/*  Sample windows                              */
/* -------------------------------------------- */

// What the sample windows (sample-windows.js) need of this file: the real dialogs, the tools they get and the
// document helpers. Nothing here writes anything.
function sampleInternals() {
  // The import dialog over a picture held in memory, with the tools a real import prepares (WebP size, background
  // and frame tools, grid search). A grid search of a sample does not count as a use.
  const openImport = async (file, {key, context=null, video=false, remoteUrl=false, previewUrl=null, grid=null, searchGrid=false, planSize=null, name=null, prepare=null, optimize=null}) => {
    SAMPLE_OPTIMIZATION = optimize;
    try {
    const url = previewUrl ?? URL.createObjectURL(file);
    const dimensions = await readMediaDimensions(url, {video});
    const optimizeSize = planSize ?? dimensions;
    const optimizePlan = (video || remoteUrl) ? null : await getImageOptimizationPlan(file, optimizeSize, {...getImageOptimizationOptions(), webp: false});
    const webpTools = (video || remoteUrl) ? null : await createWebpTools(file, dimensions);
    const pixelTools = (video || remoteUrl) ? null : await createPixelTools(file);
    const gridTools = (!video && !grid && searchGrid) ? createGridTools(file, dimensions, {count: false}) : null;
    const dialog = await promptForAction({
      previewUrl: url, defaultName: name ?? defaultDocumentName(), ...dimensions, remoteUrl, optimizePlan, sourceType: file.type, video,
      grid, context, gridTools, webpTools, pixelTools, sample: {key, prepare}
    });
    if ( !previewUrl ) dialog.addEventListener("close", () => URL.revokeObjectURL(url), {once: true});
    return dialog;
    } finally {
      SAMPLE_OPTIMIZATION = null;
    }
  };
  return {
    localize, escapeHtml, MODULE_ID, ACTIONS, CONTEXT_KINDS, openImport, tipListHtml: () => tipListHtml(MODULE_ID),
    detectGridFromFileName, defaultDocumentName, readMediaDimensions, describeOptimizationPlan,
    openBatch: async ({items, defaultName, key, prepare=null, optimize=null}) => {
      SAMPLE_OPTIMIZATION = optimize;
      try {
        return await promptForBatchAction({items, defaultName, sample: {key, prepare}});
      } finally {
        SAMPLE_OPTIMIZATION = null;
      }
    },
    openRemote: (url, key) => confirmRemoteImageUrl(url, {sample: {key}}),
    getImageOptimizationPlan: (file, options) => getImageOptimizationPlan(file, {width: 6000, height: 4000}, {...options, webp: Boolean(options.webp)}),
    hintText: () => localize("SIPD.Hint.First", {key: formatQuickKey("quickInsert")}),
    buildDropTip,
    theme: getUITheme,
    // The labels next to the cursor for every target, the batch and the two hints under them
    dropLabels: () => {
      const hint = localize("SIPD.Drop.DialogHint");
      const labels = Object.keys(DROP_LABELS).map(action => dropLabel(action, hint));
      labels.push({icon: "fa-images", title: localize("SIPD.Drop.Batch", {count: 4}), detail: hint});
      labels.push(dropLabel(ACTIONS.TILE_IMAGE, localize("SIPD.Drop.TileFallback")));
      labels.push(dropLabel(ACTIONS.NOTE_IMAGE, localize("SIPD.Drop.NoteFallback")));
      labels.push(dropLabel(ACTIONS.PREVIEW_ONLY, localize("SIPD.Drop.NoDialog")));
      return labels;
    }
  };
}

// The menu button which runs the self-test. Foundry only accepts application classes as menus.
class SelfTestMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    if ( game.user?.isGM ) await runSelfTest();
    return this;
  }
}

export const __test__ = {
  UNDO_JOURNAL,
  FIRST_HINT_SETTING,
  pictureChange,
  rememberPictures,
  restoreRecord,
  restorePictureOf,
  restoreLastPicture,
  notifyWithUndo,
  addPreviousPictureHud,
  addPreviousPictureControl,
  showFirstHint,
  markFirstUse,
  webpChoiceMarkup,
  webpSizeText,
  createWebpTools,
  startWebpEstimate,
  describeChatImages,
  describeDebugState,
  MODULE_ID,
  STORAGE_ROOT,
  ENABLE_PASTE_SETTING,
  ENABLE_DROP_SETTING,
  DEFAULT_ACTION_SETTING,
  REMEMBER_LAST_ACTION_SETTING,
  LAST_ACTION_SETTING,
  ASK_TOKEN_SCOPE_SETTING,
  LAST_TOKEN_SCOPE_SETTING,
  SQUARE_TOKEN_CROP_SETTING,
  tokenScopeMarkup,
  squareCropMarkup,
  pixelToolsMarkup,
  resolveDecisionFrame,
  getOwnerColor,
  TOKEN_FRAME_SETTING,
  askForTokenScope,
  AUTO_GRID_SETTING,
  DEFAULT_SHARE_SETTING,
  DEFAULT_ACTIVATE_SCENE_SETTING,
  DEFAULT_NAVIGATION_SETTING,
  DEFAULT_UPLOAD_DIRECTORY_SETTING,
  UPLOAD_DIRECTORY_HISTORY_SETTING,
  ALLOW_PLAYER_TOOL_SETTING,
  PLAYER_ACTIONS_SETTING,
  STORAGE_FOLDER_SETTING,
  UI_LANGUAGE_SETTING,
  UI_THEME_SETTING,
  WINDOW_STATE_SETTING,
  LAST_BATCH_ACTION_SETTING,
  MAX_IMAGE_SIZE_SETTING,
  CONVERT_WEBP_SETTING,
  WEBP_QUALITY_SETTING,
  WORLD_STORAGE_ROOT,
  SUPPORTED_UI_LANGUAGES,
  UI_THEMES,
  WINDOW_KEYS,
  ACTIONS,
  BATCH_ACTIONS,
  CHAT_MODES,
  PLAYER_SELECTABLE_ACTIONS,
  REMOTE_URL_ACTIONS,
  SCENE_ACTIONS,
  IMAGE_ONLY_ACTIONS,
  QUICK_TARGETS,
  QUICK_ARM_DURATION,
  PLAYER_UPLOAD_DIRECTORY,
  SHARED_UPLOAD_DIRECTORY,
  registerQuickKeybindings,
  isVideoType,
  baseMediaType,
  isFoundryDropZone,
  isCopiedFileName,
  isSupportedMediaType,
  isVideoFile,
  readMediaDimensions,
  readVideoDimensions,
  resolveImportDecision,
  buildQuickDecision,
  getQuickAction,
  getQuickTargetLabel,
  onQuickInsertKey,
  quickInsertFromClipboard,
  readClipboardSources,
  importSources,
  armQuickTarget,
  hasArmedQuickTarget,
  takeArmedQuickTarget,
  isActionForMedia,
  getGridTypes,
  getGridTypeValues,
  getDefaultGridType,
  getGridTypeChoices,
  gridFieldsMarkup,
  gridHintText,
  createGridTools,
  readGridChoice,
  bindGridFields,
  getPreferredAction,
  journalPageData,
  getAllActionChoices,
  getActionSettingChoices,
  getPlayerActionSettingChoices,
  getThemeSettingChoices,
  getMaxImageSizeChoices,
  onRenderChatMessage,
  normalizeUiLanguage,
  getPreferredLanguage,
  getModuleLanguage,
  getOverrideLanguage,
  ensureModuleTranslationsLoaded,
  refreshLocalizedUi,
  resetModuleTranslations,
  onPaste,
  onDragOver,
  onDrop,
  isEditableTarget,
  extractClipboardImage,
  extractClipboardImages,
  collectImageFiles,
  extractClipboardImageUrl,
  extractClipboardImageUrls,
  parseImageUrl,
  hasTransferableImage,
  extractDroppedImage,
  extractDroppedImageFiles,
  extractDroppedImageUrls,
  getDroppedUri,
  fetchDroppedImage,
  createFetchFailedError,
  guessMimeTypeFromUri,
  fileNameFromUri,
  canCurrentUserUseTool,
  getPlayerActionWhitelist,
  canUserPerformAction,
  canUserShareImages,
  getPermittedActions,
  importImage,
  handleImportedImage,
  getDecisionOptions,
  getImageOptimizationOptions,
  prepareUploadFile,
  importImageBatch,
  handleImportedBatch,
  handleRemoteImageUrl,
  confirmRemoteImageUrl,
  getUrlHostLabel,
  promptForImportDecision,
  requiresPersistentPath,
  normalizeActionDecision,
  getAllUserIds,
  getShareRecipientChoices,
  defaultUploadDirectory,
  isForge,
  getStorageSource,
  getConfiguredStorageFolder,
  getWorldStorageRoot,
  getRootedStoragePath,
  normalizeUploadDirectory,
  getFileExtension,
  getReusableManagedUploadTarget,
  getUploadDirectoryChoices,
  hashFileContent,
  buildContentAddressedUploadFileName,
  rememberUploadDirectory,
  prepareClipboardFile,
  extensionForMimeType,
  slugify,
  defaultDocumentName,
  uniqueDocumentName,
  readImageDimensions,
  promptForAction,
  optimizeChoiceMarkup,
  optimizeLabelText,
  optimizeHintText,
  readOptimizeCheckbox,
  readOptimizeChoice,
  batchThumbOptimizeText,
  batchOptimizeChoiceMarkup,
  recipientsMarkup,
  readCheckedRecipients,
  uploadDirectoryHintMarkup,
  uploadDirectoryOptionsMarkup,
  actionOptionsMarkup,
  getActionChoices,
  isActionAvailable,
  getActionBehavior,
  actionSupportsShareToPlayers,
  actionUsesSelectableUploadDirectory,
  configureDialogForm,
  getDialogDefaults,
  getUITheme,
  getThemeChoices,
  getSavedWindowStates,
  getSavedWindowState,
  getApplicationElement,
  getApplicationSize,
  applyWindowState,
  queueWindowStateSave,
  persistWindowState,
  bindWindowStatePersistence,
  applyDialogTheme,
  styleActionButtons,
  uploadClipboardFile,
  getFilePickerClass,
  findExistingFilePath,
  ensurePlayerStorageDirectories,
  ensureDirectoryExists,
  executeAction,
  hasCanvasScene,
  createSceneFromImage,
  updateCurrentSceneBackground,
  updateCurrentSceneForeground,
  applyImageToSceneLevel,
  applyImageToSceneForeground,
  supportsSceneLevels,
  createDefaultLevelData,
  getTargetLevelData,
  getViewedLevelIds,
  createTileFromImage,
  getCanvasDropPoint,
  getTilePosition,
  tilesUseAnchorPosition,
  clampSpan,
  fitDimensions,
  createJournalEntryFromImage,
  createJournalEntryWithPages,
  createMapPinFromImage,
  getSnappedNotePoint,
  getEligibleTokens,
  getEligibleActors,
  updateTokenImages,
  updateActorPortraits,
  postImagesToChat,
  usesMessageModes,
  getCurrentMessageMode,
  applyChatMessageMode,
  shareImageToPlayers,
  openImagePreview,
  getBatchActionChoices,
  getBatchDialogDefaults,
  batchThumbnailsMarkup,
  promptForBatchAction,
  configureBatchDialogForm,
  normalizeBatchDecision,
  executeBatchAction,
  createTileGrid,
  localize,
  addSettingsGear,
  hasOwnSettings,
  runSelfTest,
  noticeNewVersions,
  TESTED_VERSIONS,
  escapeHtml,
  CONTEXT_ACTIONS,
  BRIDGE_ACTIONS,
  isBridgeAvailable,
  isLensActive,
  getOutfitTargets,
  addPictureAsOutfit,
  replaceNoteImage,
  DROP_INDICATOR_SETTING,
  DROP_TIP_SETTING,
  acceptsDrag,
  onDragLeave,
  trackPointer,
  forgetPointer,
  getPointerContext,
  resolveContextAt,
  getCanvasContextAt,
  findCanvasHit,
  describePlaceableContext,
  getTileName,
  getSheetContext,
  withContextAction,
  actionTargetsContext,
  getContextActionLabel,
  dropLabel,
  updateDropIndicator,
  describeDrop,
  getContextDetail,
  getDropIndicator: () => DROP_INDICATOR,
  replaceTileImage,
  updateItemImage,
  addJournalImagePage,
  showDropTip
};

