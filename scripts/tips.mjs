/**
 * "Did you know?" tips of Sephral's modules: a quiet line in a module's own window about a feature this browser has not
 * used yet in this world. One tip at a time, "Next tip" moves on, "Hide this tip" drops it, "No tips" switches the tips
 * of the module off (its client setting "Show tips" brings them back). No popups, nothing outside the module's window.
 *
 * Contract:
 *   registerTips(moduleId, tips)             in the init hook, registers the client setting "tips"
 *     tips: [{key, text, gm?, player?, available?, used?, show?, highlight?}]
 *       key        the feature, the same name the module counts it with
 *       text       an i18n key of the module (or a ready text)
 *       gm/player  false keeps the tip from that audience (both true by default)
 *       available  () => boolean, false hides the tip (feature missing in this system, setting off ...)
 *       used       () => boolean, true when the feature shows signs of use the module can see itself
 *       show       (element) => void, the "Show me" action (open the window, switch the tab ...)
 *       highlight  a CSS selector inside the window: "Show me" scrolls to it and makes it pulse
 *   tipUsed(moduleId, key)                   where the module uses the feature, next to its usage counter
 *   renderTip(container, moduleId, options)  in the window's render: puts the tip line into the container
 *   tipListHtml(moduleId)                    every tip as a list, for a sample window
 *
 * State lives in the browser (localStorage "sephral-tips"): per world the used and hidden keys of each module. Nothing
 * is sent anywhere, nothing depends on the usage statistics.
 *
 * The source is FoundryVTT_Module/_shared/tips/tips.mjs, every module carries a copy as scripts/tips.mjs
 * (node FoundryVTT_Module/_tools/sync-shared.mjs). Never change a copy.
 */

export const TIPS_LIB_VERSION = 1;

const STORAGE_KEY = "sephral-tips";
const SETTING = "tips";

const TEXTS = {
  en: {
    label: "Did you know?",
    show: "Show me",
    next: "Next tip",
    hide: "Hide this tip",
    off: "No tips",
    offTip: "Switch off the tips of this module",
    offDone: "Tips are off. The setting \"Show tips\" turns them back on.",
    undo: "Undo",
    settingName: "Show tips (Did you know?)",
    settingHint: "Short tips about features you have not used yet, shown in the windows of this module.",
    listTitle: "Tips of this module"
  },
  de: {
    label: "Wusstest du?",
    show: "Zeig mir",
    next: "Nächster Tipp",
    hide: "Diesen Tipp ausblenden",
    off: "Keine Tipps",
    offTip: "Die Tipps dieses Moduls abschalten",
    offDone: "Die Tipps sind aus. Die Einstellung „Tipps zeigen“ schaltet sie wieder ein.",
    undo: "Rückgängig",
    settingName: "Tipps zeigen (Wusstest du?)",
    settingHint: "Kurze Tipps zu Funktionen, die du noch nicht benutzt hast, in den Fenstern dieses Moduls.",
    listTitle: "Tipps dieses Moduls"
  }
};

const registry = new Map();
/** The tip each module shows right now, so a re-render keeps it. */
const current = new Map();
/** Modules that pass their language to registerTips: a function that returns the language the module shows. */
const languages = new Map();
/** The client settings in which Sephral modules keep a fixed interface language ("de", "en" or "follow Foundry"). */
const LANGUAGE_SETTINGS = ["uiLanguage", "language"];

/**
 * The language a module shows when it has its own language setting, else null (the module follows Foundry).
 * @param {string} [moduleId]
 * @returns {string|null}
 */
function moduleLanguage(moduleId) {
  if ( !moduleId ) return null;
  try {
    const given = languages.get(moduleId)?.();
    if ( given ) return given;
    const settings = globalThis.game?.settings;
    for ( const key of LANGUAGE_SETTINGS ) {
      if ( !settings?.settings?.has?.(`${moduleId}.${key}`) ) continue;
      const value = settings.get(moduleId, key);
      if ( (typeof value === "string") && TEXTS[value] ) return value;
    }
  } catch {
    // Ignore
  }
  return null;
}

/**
 * A text of the library in the language of Foundry, or in the module's own interface language when the user fixed one,
 * so the labels of the line match the tip texts (English where the library has none).
 * @param {string} key
 * @param {object} [data]
 * @param {string} [moduleId]
 */
export function tipsText(key, data = {}, moduleId) {
  const lang = moduleLanguage(moduleId) ?? globalThis.game?.i18n?.lang ?? "en";
  const raw = TEXTS[lang]?.[key] ?? TEXTS.en[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (match, name) => (name in data ? String(data[name]) : match));
}

/* -------------------------------------------- */
/*  Pure helpers                                */
/* -------------------------------------------- */

/**
 * The tips a viewer may see now, in their order: right audience, available, neither used nor hidden.
 * @param {object[]} tips
 * @param {{used?: string[], hidden?: string[]}} state
 * @param {{isGM?: boolean}} viewer
 * @returns {object[]}
 */
export function openTips(tips, state, {isGM = false} = {}) {
  const used = new Set(state?.used ?? []);
  const hidden = new Set(state?.hidden ?? []);
  return (tips ?? []).filter(tip => {
    if ( !tip?.key || used.has(tip.key) || hidden.has(tip.key) ) return false;
    if ( isGM && (tip.gm === false) ) return false;
    if ( !isGM && (tip.player === false) ) return false;
    try {
      if ( (typeof tip.available === "function") && !tip.available() ) return false;
      if ( (typeof tip.used === "function") && tip.used() ) return false;
    } catch {
      return false;
    }
    return true;
  });
}

/**
 * The tip to show: the current one while it is still open, else the first open tip after `after` (wrapping round).
 * @param {object[]} open       From openTips
 * @param {string|null} keep    The key shown before
 * @param {string|null} after   Move on from this key ("Next tip")
 * @returns {object|null}
 */
export function pickTip(open, keep = null, after = null) {
  if ( !open.length ) return null;
  if ( !after && keep ) {
    const same = open.find(tip => tip.key === keep);
    if ( same ) return same;
  }
  if ( after ) {
    const index = open.findIndex(tip => tip.key === after);
    if ( index >= 0 ) return open[(index + 1) % open.length];
  }
  return open[0];
}

/* -------------------------------------------- */
/*  State                                       */
/* -------------------------------------------- */

function readAll() {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? "{}");
    return (parsed && (typeof parsed === "object")) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Private mode or full storage: tips simply come back next time
  }
}

/** The used and hidden keys of a module in this world. */
function stateOf(moduleId) {
  const world = globalThis.game?.world?.id ?? "world";
  return readAll().worlds?.[world]?.[moduleId] ?? {used: [], hidden: []};
}

function updateState(moduleId, change) {
  const world = globalThis.game?.world?.id ?? "world";
  const all = readAll();
  all.worlds ??= {};
  all.worlds[world] ??= {};
  const state = all.worlds[world][moduleId] ?? {used: [], hidden: []};
  change(state);
  state.used = [...new Set(state.used ?? [])];
  state.hidden = [...new Set(state.hidden ?? [])];
  all.worlds[world][moduleId] = state;
  writeAll(all);
}

function tipsOn(moduleId) {
  try {
    return globalThis.game?.settings?.get(moduleId, SETTING) !== false;
  } catch {
    return true;
  }
}

/* -------------------------------------------- */
/*  Contract                                    */
/* -------------------------------------------- */

/**
 * Register the tips of a module and its client setting "Show tips". Call in the init hook.
 * @param {string} moduleId
 * @param {object[]} tips
 * @param {object} [options]
 * @param {() => string} [options.lang]   For a module with its own language setting: returns the language it shows, so
 *                                        the labels of the line match the tip texts
 */
export function registerTips(moduleId, tips, {lang} = {}) {
  registry.set(moduleId, Array.isArray(tips) ? tips : []);
  if ( typeof lang === "function" ) languages.set(moduleId, lang);
  else languages.delete(moduleId);
  try {
    if ( !globalThis.game?.settings?.settings?.has(`${moduleId}.${SETTING}`) ) {
      globalThis.game?.settings?.register(moduleId, SETTING, {
        name: tipsText("settingName"),
        hint: tipsText("settingHint"),
        scope: "client",
        config: true,
        type: Boolean,
        default: true,
        onChange: () => current.delete(moduleId)
      });
      // The module's own language setting is only readable once every setting is registered: name the setting again then,
      // so it reads in the same language as the module's other settings
      globalThis.Hooks?.once?.("ready", () => {
        const config = globalThis.game?.settings?.settings?.get(`${moduleId}.${SETTING}`);
        if ( !config ) return;
        config.name = tipsText("settingName", {}, moduleId);
        config.hint = tipsText("settingHint", {}, moduleId);
      });
    }
  } catch {
    // A tip must never break a module
  }
}

/**
 * The feature was used in this browser: its tip does not come back in this world.
 * @param {string} moduleId
 * @param {string} key
 */
export function tipUsed(moduleId, key) {
  if ( !key ) return;
  try {
    if ( stateOf(moduleId).used?.includes(key) ) return;
    updateState(moduleId, state => state.used.push(key));
    if ( current.get(moduleId) === key ) current.delete(moduleId);
  } catch {
    // Ignore
  }
}

/** Forget the used and hidden tips of a module in this world (tests, support). */
export function resetTips(moduleId) {
  updateState(moduleId, state => {
    state.used = [];
    state.hidden = [];
  });
  current.delete(moduleId);
}

function localized(text) {
  const i18n = globalThis.game?.i18n;
  if ( !text ) return "";
  return (i18n?.has?.(text) ? i18n.localize(text) : text);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[ch]));
}

function moduleTitle(moduleId) {
  return globalThis.game?.modules?.get(moduleId)?.title ?? moduleId;
}

/**
 * Put the tip line into a window. Call in the window's render. Does nothing when the tips are off, nothing is open,
 * or the window is a sample window.
 * @param {HTMLElement} container         Where the line goes
 * @param {string} moduleId
 * @param {object} [options]
 * @param {"start"|"end"} [options.where]  Before or after the content of the container
 * @param {object} [options.app]           The window: a sample window gets no tip
 * @param {boolean} [options.quiet]        Drawn again after a click: the close button shows its tooltip only once the
 *                                         pointer has left the line, so no tooltip lies over the window under a resting pointer
 * @returns {HTMLElement|null}             The line
 */
export function renderTip(container, moduleId, {where = "start", app = null, quiet = false} = {}) {
  try {
    container?.querySelector?.(":scope > .sephral-tip")?.remove();
    if ( !container || app?.isSample || !tipsOn(moduleId) ) return null;
    const open = openTips(registry.get(moduleId), stateOf(moduleId), {isGM: !!globalThis.game?.user?.isGM});
    const tip = pickTip(open, current.get(moduleId) ?? null);
    if ( !tip ) return null;
    current.set(moduleId, tip.key);
    ensureStyle();
    const line = document.createElement("div");
    line.className = "sephral-tip";
    line.setAttribute("role", "note");
    line.dataset.tipKey = tip.key;
    const showButton = (tip.show || tip.highlight)
      ? `<button type="button" class="sephral-tip-show" data-tip-action="show">${escapeHtml(tipsText("show", {}, moduleId))}</button>` : "";
    // "Next tip" is a plain text button: an arrow needed a tooltip, and the tooltip lay over the window below the line
    const nextButton = (open.length > 1)
      ? `<button type="button" class="sephral-tip-next" data-tip-action="next">${escapeHtml(tipsText("next", {}, moduleId))}</button>` : "";
    const hideTip = escapeHtml(tipsText("hide", {}, moduleId));
    const tooltipAttr = quiet ? "data-tip-tooltip" : "data-tooltip";
    line.innerHTML = `<i class="fa-solid fa-lightbulb sephral-tip-icon" inert></i>`
      + `<span class="sephral-tip-body"><span class="sephral-tip-label">${escapeHtml(tipsText("label", {}, moduleId))}</span>${escapeHtml(localized(tip.text))}</span>`
      + `<span class="sephral-tip-actions">${showButton}${nextButton}`
      + `<button type="button" class="sephral-tip-off" data-tip-action="off" aria-label="${escapeHtml(tipsText("offTip", {}, moduleId))}">${escapeHtml(tipsText("off", {}, moduleId))}</button>`
      + `<button type="button" class="sephral-tip-hide" data-tip-action="hide" ${tooltipAttr}="${hideTip}" aria-label="${hideTip}"><i class="fa-solid fa-xmark" inert></i></button></span>`;
    if ( quiet ) line.addEventListener("pointerleave", () => {
      for ( const el of line.querySelectorAll("[data-tip-tooltip]") ) {
        el.dataset.tooltip = el.dataset.tipTooltip;
        delete el.dataset.tipTooltip;
      }
    }, {once: true});
    line.addEventListener("click", event => onClick(event, line, container, moduleId, tip, {where, app}));
    if ( where === "end" ) container.append(line);
    else container.prepend(line);
    return line;
  } catch {
    return null;
  }
}

function onClick(event, line, container, moduleId, tip, options) {
  const action = event.target.closest?.("[data-tip-action]")?.dataset.tipAction;
  if ( !action ) return;
  event.preventDefault();
  event.stopPropagation();
  // The clicked button is replaced below: a core tooltip of it would stay on screen without it
  if ( action !== "show" ) {
    try {
      globalThis.game?.tooltip?.deactivate?.();
    } catch {
      // Ignore
    }
  }
  if ( action === "show" ) {
    const root = line.closest(".application, .app, .window-app") ?? container;
    try {
      if ( tip.highlight ) {
        const target = root.querySelector(tip.highlight);
        if ( target ) {
          target.scrollIntoView?.({block: "nearest", behavior: "smooth"});
          target.classList.remove("sephral-tip-pulse");
          void target.offsetWidth;
          target.classList.add("sephral-tip-pulse");
          setTimeout(() => target.classList.remove("sephral-tip-pulse"), 2600);
        }
      }
      tip.show?.(root);
    } catch {
      // Ignore
    }
    return;
  }
  if ( action === "next" ) {
    const open = openTips(registry.get(moduleId), stateOf(moduleId), {isGM: !!globalThis.game?.user?.isGM});
    const next = pickTip(open, null, tip.key);
    if ( next ) current.set(moduleId, next.key);
  }
  else if ( action === "hide" ) {
    updateState(moduleId, state => state.hidden.push(tip.key));
    current.delete(moduleId);
  }
  else if ( action === "off" ) {
    current.delete(moduleId);
    globalThis.game?.settings?.set(moduleId, SETTING, false)?.catch?.(() => {});
    // The explanation stays in the line itself: a notification would hide behind a modal window
    line.classList.add("sephral-tip-done");
    line.innerHTML = `<i class="fa-solid fa-lightbulb sephral-tip-icon" inert></i>`
      + `<span class="sephral-tip-body">${escapeHtml(tipsText("offDone", {}, moduleId))}</span>`
      + `<span class="sephral-tip-actions"><button type="button" data-tip-action="undo-off">${escapeHtml(tipsText("undo", {}, moduleId))}</button></span>`;
    line._sephralTipTimer = setTimeout(() => line.remove(), 9000);
    return;
  }
  else if ( action === "undo-off" ) {
    clearTimeout(line._sephralTipTimer);
    const done = globalThis.game?.settings?.set(moduleId, SETTING, true);
    Promise.resolve(done).catch(() => {}).finally(() => renderTip(container, moduleId, {...options, quiet: true}));
    return;
  }
  renderTip(container, moduleId, {...options, quiet: true});
}

/**
 * Every tip of a module as a list, for a sample window (translators see each text).
 * @param {string} moduleId
 * @returns {string}
 */
export function tipListHtml(moduleId) {
  const tips = registry.get(moduleId) ?? [];
  ensureStyle();
  const items = tips.map(tip => `<li><i class="fa-solid fa-lightbulb sephral-tip-icon" inert></i> ${escapeHtml(localized(tip.text))}</li>`).join("");
  return `<div class="sephral-tip-list"><p><strong>${escapeHtml(tipsText("listTitle", {}, moduleId))}</strong></p><ul>${items}</ul></div>`;
}

/* -------------------------------------------- */
/*  Look                                        */
/* -------------------------------------------- */

const STYLE = `@layer modules {
.sephral-tip { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 6px 0; padding: 6px 6px 6px 10px; border-radius: 8px;
  border: 1px solid color-mix(in srgb, #d39a1f 45%, transparent); background: color-mix(in srgb, #e0a526 10%, transparent);
  font-size: 12.5px; line-height: 1.35; text-align: start; }
.sephral-tip .sephral-tip-icon { flex: none; color: #d39a1f; }
.sephral-tip .sephral-tip-body { flex: 1 1 200px; min-width: 0; }
.sephral-tip .sephral-tip-label { font-weight: 700; margin-inline-end: 6px; }
.sephral-tip .sephral-tip-actions { display: flex; flex: none; align-items: center; gap: 2px; margin-inline-start: auto; }
.sephral-tip button { all: unset; box-sizing: border-box; cursor: pointer; padding: 3px 7px; border-radius: 6px; font-size: 12px;
  line-height: 1.2; color: inherit; white-space: nowrap; }
.sephral-tip button:hover, .sephral-tip button:focus-visible { background: color-mix(in srgb, currentColor 13%, transparent); }
.sephral-tip button:focus-visible { outline: 2px solid #d39a1f; outline-offset: 1px; }
.sephral-tip button.sephral-tip-show { font-weight: 700; text-decoration: underline; text-underline-offset: 2px; }
.sephral-tip button.sephral-tip-off { opacity: 0.75; }
.sephral-tip button.sephral-tip-hide { padding: 3px 6px; }
.sephral-tip.sephral-tip-done { opacity: 0.9; }
.sephral-tip-pulse { animation: sephral-tip-pulse 1.2s ease-out 2; border-radius: 6px; }
@keyframes sephral-tip-pulse { 0% { box-shadow: 0 0 0 0 rgb(224 165 38 / 0.8); } 100% { box-shadow: 0 0 0 10px rgb(224 165 38 / 0); } }
@media (prefers-reduced-motion: reduce) { .sephral-tip-pulse { animation: none; outline: 2px solid #d39a1f; } }
.sephral-tip-list ul { margin: 0; padding-inline-start: 4px; list-style: none; display: grid; gap: 6px; }
.sephral-tip-list .sephral-tip-icon { color: #d39a1f; margin-inline-end: 4px; }
}`;

function ensureStyle() {
  if ( !globalThis.document || document.getElementById(`sephral-tips-style-${TIPS_LIB_VERSION}`) ) return;
  const style = document.createElement("style");
  style.id = `sephral-tips-style-${TIPS_LIB_VERSION}`;
  style.textContent = STYLE;
  document.head.append(style);
}

export const __test__ = {openTips, pickTip, tipsText, STORAGE_KEY};
