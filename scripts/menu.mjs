/**
 * The menu "Module tools": one button in the token controls for the tools of all of Sephral's modules, with a panel that
 * lists them by name and category. What a user needs often hangs beside the button (star in the panel).
 *
 * Every module carries an identical copy as scripts/menu.mjs. Never change one copy alone: change the source in
 * _shared/menu and run sync-shared.mjs. The copies share one registry on globalThis, the copy with the highest
 * MENU_LIB_VERSION draws the menu for all. On a tie the copy loaded first wins, whatever its age: once a copy is
 * released, every change raises MENU_LIB_VERSION.
 *
 * The modules keep adding their buttons in "getSceneControlButtons", with their own rules for who sees them. The menu
 * runs after them, takes the buttons it knows out of the finished controls and lists them. When something goes wrong,
 * nothing is taken out and the bar looks as it did without the menu.
 */

export const MENU_LIB_VERSION = 1;

const REGISTRY_KEY = "sephralsMenu";
const TOOL = "sephrals-menu";
const PANEL_ID = "sephrals-menu";
const STYLE_ID = "sephrals-menu-styles";
/** Cards of our modules that float over the canvas: the tour of First Table, the tip of Image Paste & Drop. */
const CARDS = "body > .sft-card, body > .sipd-drop-tip";
/** The flag of a user with the keys of the tools beside the button. The scope "world" is there without any module. */
const FLAG_SCOPE = "world";
const FLAG_KEY = "sephralsMenuPins";
const RECENT_KEY = "sephrals-menu.recent";
/** Up to this many tools there is no menu, their buttons stay in the bar. */
const PLAIN = 2;
/** Up to this many tools the panel is one short list without headings. */
const SMALL = 6;
/** The bar a player starts with: the loot, the compass with its X card, the search in the rules, the introduction. */
const MAX_PINS = 4;
const RECENTS = 3;
/** Heights in the panel: a row with its gap, a heading, the gap between two categories, the head, paddings. */
const ROW = 42;
const HEADING = 26;
const GAP = 10;
const FRAME = 74;
/** The lists grow to this height before the panel changes to tabs. */
const LIMIT = 400;

const TEXTS = {
  en: {
    title: "Sephral’s Module Tools", search: "Find a tool", none: "No tool has this name.", recent: "Used last",
    pin: "Keep in the bar", unpin: "Take out of the bar", pinHint: "keeps a tool in the bar", hub: "All modules", more: "More",
    adventure: "Adventure", table: "At the table", scene: "Scene", lookup: "Look up", memories: "Memories", tech: "Technical"
  },
  de: {
    title: "Sephral’s Modulwerkzeuge", search: "Werkzeug suchen", none: "Kein Werkzeug heißt so.", recent: "Zuletzt benutzt",
    pin: "An die Leiste heften", unpin: "Von der Leiste nehmen", pinHint: "an die Leiste", hub: "Alle Module", more: "Weitere",
    adventure: "Abenteuer", table: "Am Tisch", scene: "Szene", lookup: "Nachschlagen", memories: "Erinnern", tech: "Technik"
  }
};

/** The shared categories in their order. A module can bring more of its own. */
const CATEGORIES = [
  {id: "adventure", icon: "fa-solid fa-shield-halved"},
  {id: "table", icon: "fa-solid fa-users"},
  {id: "scene", icon: "fa-solid fa-map"},
  {id: "lookup", icon: "fa-solid fa-magnifying-glass"},
  {id: "memories", icon: "fa-solid fa-camera-retro"},
  {id: "tech", icon: "fa-solid fa-screwdriver-wrench"}
];

/**
 * The buttons of releases older than the menu, so a world with modules of different age has one menu too. A module that
 * registers itself is not looked up here. Same fields as MenuTool.
 */
const KNOWN = {
  "sephrals-party-beacon": [{control: "spbParty", category: "adventure", order: 10}],
  "sephrals-loot-ledger": [{control: "sll-ledger", category: "adventure", order: 20, pin: "player"}],
  "sephrals-lunar-almanac": [{control: "sla-almanac", category: "adventure", order: 40}],
  "sephrals-swift-dice": [{control: "ssdMyDice", category: "table", order: 10}],
  "sephrals-table-compass": [{control: "stc-compass", category: "table", order: 20, pin: "player"}],
  "sephrals-tavern-games": [{control: "stg-tavern", category: "table", order: 30}],
  "sephrals-roll-requests": [{control: "srrRequest", category: "table", order: 40, pin: "gm"}],
  "sephrals-saved-encounters": [
    {control: "sseEncounters", category: "scene", order: 10, title: {en: "Encounters", de: "Begegnungen"}},
    {control: "sseSave", category: "scene", order: 20, title: {en: "Save selection", de: "Auswahl sichern"}}
  ],
  "sephrals-map-pins": [
    {control: "notes.smpList", category: "scene", order: 40},
    {control: "notes.smpWhere", category: "scene", order: 50}
  ],
  "sephrals-combat-log-stats": [{control: "sclsCombatLog", category: "lookup", order: 20, title: {en: "Combat Log", de: "Combat Log"}}],
  "sephrals-player-notes": [
    {control: "spnDashboard", category: "lookup", order: 30, pin: "gm", title: {en: "Notes", de: "Notizen"}},
    {control: "spnQuickNote", category: "lookup", order: 40, title: {en: "Quick note", de: "Schnellnotiz"}}
  ],
  "sephrals-session-chronicle": [{control: "sscChronicle", category: "memories", order: 10}],
  "sephrals-campaign-album": [
    {control: "sca-album", category: "memories", order: 20},
    {control: "sca-photo", category: "memories", order: 30}
  ],
  "sephrals-instant-replay": [{control: "sir-save", category: "memories", order: 40, title: {en: "Save a clip", de: "Clip sichern"}}],
  "sephrals-undo": [{control: "sephralsUndo", category: "tech", order: 10}],
  "sephrals-performance-doctor": [{control: "spd-doctor", category: "tech", order: 20}],
  "sephrals-first-table": [{control: "sftHelp", category: "tech", order: 30, pin: "player"}],
  "sephrals-roll-triggers": [{control: "rollTriggers.*", category: "tech", order: 40}],
  "sephrals-file-commander": [{control: "fileCommander.*", category: "tech", order: 50, title: {en: "Files", de: "Dateien"}}]
};

/* -------------------------------------------- */
/*  Registry                                    */
/* -------------------------------------------- */

function registry() {
  globalThis[REGISTRY_KEY] ??= {version: 0, owner: null, modules: new Map()};
  return globalThis[REGISTRY_KEY];
}

/** This copy. The registry knows only the newest one. */
const SELF = {version: MENU_LIB_VERSION, refresh, toggle, element: launcher, has: control => state.tools.some(tool => tool.source?.control === control)};

function claim() {
  const reg = registry();
  if ( MENU_LIB_VERSION > reg.version ) Object.assign(reg, {version: MENU_LIB_VERSION, owner: SELF});
}
claim();

// All scripts are loaded by now and every init hook ran: the newest copy starts, the others stay quiet.
globalThis.Hooks?.once?.("setup", () => {
  if ( registry().owner === SELF ) install();
});

/**
 * A tool of a module. This contract stays compatible across versions of the library.
 * @typedef MenuTool
 * @property {string} [control]     The button it stands for. "name": a tool of the token controls, it moves into the menu.
 *                                  "layer.name": a tool of another layer, it stays there and is listed too. "layer.*": a
 *                                  layer that is nothing but a button, it moves into the menu. The tool is listed while
 *                                  the button is there.
 * @property {string} [id]          Names a tool without a button (required then, unique in the module)
 * @property {() => void} [open]    What a click does. Default: what the button does
 * @property {string|{en: string, de: string}|(() => string)} [title]   A short name, at best an i18n key. Default: the
 *                                  title of the button
 * @property {string} [icon]        Default: the icon of the button
 * @property {string} category      One of CATEGORIES or of the categories a module brings
 * @property {number} [order]       Place in the category
 * @property {"gm"|"player"|"all"} [pin]   Beside the button until the user decides
 * @property {"gm"|"player"|"all"} [stay]  Not in the menu for this role, the button always stands in the bar. For what is
 *                                  there only while it is needed, such as a night that runs
 * @property {() => boolean} [visible]     Default: always
 * @property {() => string|null} [badge]   A short text while something waits: a green dot with this text
 */

/**
 * A category a module brings. The shared ones need no entry.
 * @typedef MenuCategory
 * @property {string} id
 * @property {string|{en: string, de: string}|(() => string)} title
 * @property {string} icon
 * @property {string} [after]   The category it follows
 */

/**
 * Register the tools of a module. Call in "init", or later followed by refreshMenu().
 * @param {string} moduleId
 * @param {{categories?: MenuCategory[], tools: MenuTool[]}} entry
 */
export function registerTools(moduleId, {categories = [], tools = []} = {}) {
  if ( !moduleId ) throw new Error("The menu needs a module id");
  claim();
  registry().modules.set(moduleId, {categories, tools});
}

/** Look again at badges and names, for example after a badge changed. */
export function refreshMenu() {
  registry().owner?.refresh?.();
}

/** Open or close the panel. */
export function toggleMenu() {
  registry().owner?.toggle?.();
}

/** The button of the menu, or null while the buttons stand in the bar. */
export function menuElement() {
  return registry().owner?.element?.() ?? null;
}

/**
 * Is a button of the token controls listed in the menu? For self tests that look for the button.
 * @param {string} control   As in MenuTool
 * @returns {boolean}
 */
export function hasMenuTool(control) {
  return !!registry().owner?.has?.(control);
}

/* -------------------------------------------- */
/*  Collecting                                  */
/* -------------------------------------------- */

const game = () => globalThis.game;

/** "de" for German Foundry, English otherwise. */
function language() {
  return game()?.i18n?.lang === "de" ? "de" : "en";
}

function text(key) {
  return TEXTS[language()][key] ?? TEXTS.en[key] ?? key;
}

/** A title as text: a function, an object with languages, an i18n key or plain text. */
function titled(title) {
  if ( typeof title === "function" ) return String(title() ?? "");
  if ( title && (typeof title === "object") ) return title[language()] ?? title.en ?? "";
  return title ? (game()?.i18n?.localize?.(title) ?? title) : "";
}

/** Whether a role named in a tool is the one of this user. */
const meant = (role, isGM) => (role === "all") || (role === (isGM ? "gm" : "player"));

/** The button a tool stands for: {control, tool, layer, name, whole, moves}, or null while it is not there. */
function sourceOf(control, controls) {
  const [first, second] = control.split(".");
  const layer = second ? first : "tokens";
  const name = second ?? first;
  const holder = controls[layer];
  if ( !holder || (holder.visible === false) ) return null;
  if ( name === "*" ) {
    const tool = Object.values(holder.tools ?? {})[0] ?? holder;
    return {control, tool: {title: holder.title, icon: holder.icon, onChange: tool.onChange ?? holder.onChange}, layer, name, whole: true, moves: true};
  }
  const tool = holder.tools?.[name];
  // A switch shows its state, it stays where it is
  if ( !tool || (tool.visible === false) || tool.toggle ) return null;
  return {control, tool, layer, name, whole: false, moves: layer === "tokens"};
}

/**
 * The tools of the modules that are there now.
 * @param {Record<string, object>} controls              The finished controls of Foundry
 * @param {Map<string, {tools: MenuTool[]}>} modules     The registered modules
 * @param {(id: string) => boolean} isActive
 * @returns {object[]}
 */
function collect(controls, modules, isActive) {
  const sources = new Map(Object.entries(KNOWN).filter(([id]) => !modules.has(id) && isActive(id)).map(([id, tools]) => [id, {tools}]));
  for ( const [id, entry] of modules ) sources.set(id, entry);
  const found = [];
  for ( const [moduleId, {tools = []}] of sources ) {
    for ( const def of tools ) {
      // One faulty tool of a module must not cost the others their place
      try {
        const source = def.control ? sourceOf(def.control, controls) : null;
        if ( def.control && !source ) continue;
        if ( def.visible && !def.visible() ) continue;
        if ( def.stay && meant(def.stay, !!game()?.user?.isGM) ) continue;
        const open = def.open ?? (source ? () => source.tool.onChange?.(new Event("click"), true) : null);
        const label = titled(def.title ?? source?.tool.title);
        if ( !open || !label ) continue;
        found.push({
          key: `${moduleId}/${def.id ?? def.control}`, moduleId, label, open, source,
          icon: def.icon ?? source?.tool.icon ?? "fa-solid fa-puzzle-piece",
          category: def.category ?? "", order: def.order ?? 100, pin: def.pin ?? null, badge: def.badge ?? null
        });
      } catch ( error ) {
        console.warn(`Module tools | A tool of ${moduleId} was left out`, error);
      }
    }
  }
  return found;
}

/** All categories in their order, the ones of the modules behind the category they name. */
function categoryList(modules) {
  const list = CATEGORIES.map(c => ({...c, title: text(c.id)}));
  const own = [...modules.values()].flatMap(entry => entry.categories ?? []);
  for ( const category of own ) {
    if ( !category?.id || list.some(c => c.id === category.id) ) continue;
    const at = list.findIndex(c => c.id === category.after);
    list.splice(at < 0 ? list.length : at + 1, 0, {id: category.id, title: titled(category.title) || category.id,
      icon: category.icon ?? "fa-solid fa-folder"});
  }
  return list;
}

/** The tools by category, without empty categories. What names no known category comes last. */
function grouped(tools, categories) {
  const known = new Set(categories.map(c => c.id));
  const sorted = [...tools].sort((a, b) => (a.order - b.order) || a.label.localeCompare(b.label));
  return [...categories, {id: "", title: text("more"), icon: "fa-solid fa-ellipsis"}]
    .map(c => ({...c, tools: sorted.filter(tool => c.id ? (tool.category === c.id) : !known.has(tool.category))}))
    .filter(c => c.tools.length);
}

/** The keys beside the button: what the user chose, or what the modules suggest for this role. */
function pinnedKeys(tools, stored, isGM) {
  if ( Array.isArray(stored) ) return stored;
  return tools.filter(tool => meant(tool.pin, isGM)).slice(0, MAX_PINS).map(tool => tool.key);
}

/* -------------------------------------------- */
/*  Layout                                      */
/* -------------------------------------------- */

const heightOf = group => HEADING + (group.tools.length * ROW);
const heightOfColumn = groups => groups.reduce((sum, group) => sum + heightOf(group), (groups.length - 1) * GAP);

/** Share the groups, in their order, among columns so that the tallest is as short as possible and the others alike. */
function columnsOf(groups, count) {
  if ( count <= 1 ) return [groups];
  let best = null;
  for ( let cut = 1; cut <= groups.length - count + 1; cut++ ) {
    const columns = [groups.slice(0, cut), ...columnsOf(groups.slice(cut), count - 1)];
    const heights = columns.map(heightOfColumn), height = Math.max(...heights), spread = heights.reduce((sum, h) => sum + (h * h), 0);
    if ( !best || (height < best.height) || ((height === best.height) && (spread < best.spread)) ) best = {columns, height, spread};
  }
  return best.columns;
}

/**
 * The form of the panel for what the modules bring.
 * @param {object[]} groups   From grouped()
 * @param {number} [room]     The height for the lists
 * @returns {{form: "small"|"groups"|"tabs", columns?: object[][], rows?: number}}
 */
function layout(groups, room = LIMIT) {
  const limit = Math.min(LIMIT, room);
  const count = groups.reduce((sum, group) => sum + group.tools.length, 0);
  if ( (count <= SMALL) || (groups.length === 1) ) {
    return {form: "small", rows: Math.max(1, Math.min(Math.floor(limit / ROW), Math.max(SMALL, Math.ceil(count / 2))))};
  }
  for ( let n = Math.min(count <= 14 ? 2 : 3, groups.length); n <= Math.min(3, groups.length); n++ ) {
    const columns = columnsOf(groups, n);
    if ( Math.max(...columns.map(heightOfColumn)) <= limit ) return {form: "groups", columns};
  }
  return {form: "tabs", rows: Math.max(4, Math.floor(room / ROW))};
}

/** The tools a search finds: by name, by category and by module. */
function search(groups, query, moduleTitle = () => "") {
  const wanted = query.trim().toLowerCase();
  return groups.flatMap(group => group.tools.filter(tool => [tool.label, group.title, moduleTitle(tool.moduleId)]
    .some(value => String(value ?? "").toLowerCase().includes(wanted))));
}

/* -------------------------------------------- */
/*  The bar                                     */
/* -------------------------------------------- */

/** What the bar and the panel show now. The panel reads it, the hook writes it. */
const state = {groups: [], tools: [], pins: [], bar: new Map(), panel: null, tab: null, query: "", rest: 0, ground: null};

function install() {
  let hook = globalThis.Hooks.on("getSceneControlButtons", onControls);
  // Behind everything that listens since "ready" as well
  globalThis.Hooks.once("ready", () => {
    globalThis.Hooks.off("getSceneControlButtons", hook);
    hook = globalThis.Hooks.on("getSceneControlButtons", onControls);
  });
  globalThis.Hooks.on("renderSceneControls", onRenderControls);
}

function onControls(controls) {
  try {
    arrange(controls);
  } catch ( error ) {
    // The controls are untouched: the buttons stay in the bar as without the menu
    Object.assign(state, {groups: [], tools: [], pins: [], bar: new Map()});
    console.error("Module tools | The menu could not be built", error);
  }
}

/** Take the known buttons out of the controls and put the menu in. Reads everything first, changes the controls last. */
function arrange(controls) {
  Object.assign(state, {groups: [], tools: [], pins: [], bar: new Map()});
  const bar = controls?.tokens?.tools;
  if ( !bar ) return;
  const {modules} = registry();
  const tools = collect(controls, modules, id => !!game().modules?.get(id)?.active);
  const moving = tools.filter(tool => tool.source?.moves);
  // A tool without a button counts too: the menu is its only place in the bar. Tools of another layer keep theirs.
  if ( tools.filter(tool => !tool.source || tool.source.moves).length <= PLAIN ) return;
  const isGM = !!game().user?.isGM;
  const hub = globalThis.sephralsHub?.owner;
  if ( isGM && hub?.open ) {
    tools.push({key: "hub", moduleId: "", label: text("hub"), icon: "fa-solid fa-layer-group", category: "tech", order: 1000,
      open: () => globalThis.sephralsHub.owner.open(), source: null, pin: null, badge: null});
  }
  const groups = grouped(tools, categoryList(modules));
  const listed = groups.flatMap(group => group.tools);
  const pins = pinnedKeys(listed, game().user?.getFlag?.(FLAG_SCOPE, FLAG_KEY), isGM);
  const pinned = pins.map(key => listed.find(tool => tool.key === key)).filter(Boolean);
  const start = Math.min(...moving.map(tool => Number(tool.source.tool.order)).filter(Number.isFinite), 100);
  // Behind a button of Foundry with the same number
  const place = index => start + ((index + 1) / 1000);

  for ( const {source} of moving ) {
    if ( source.whole ) delete controls[source.layer];
    else delete bar[source.name];
  }
  bar[TOOL] = {name: TOOL, title: text("title"), icon: "fa-solid fa-grip", order: place(0), button: true, visible: true, onChange: () => toggle()};
  const buttons = new Map([[TOOL, () => toggle()]]);
  pinned.forEach((tool, index) => {
    const own = tool.source?.moves && !tool.source.whole;
    const name = own ? tool.source.name : `${TOOL}-${tool.key.replace(/[^\w-]+/g, "-")}`;
    // The button of the module itself keeps its name, so everything that looks for it still finds it
    bar[name] = {...(own ? tool.source.tool : {title: tool.label, icon: tool.icon, button: true, visible: true, onChange: () => run(tool)}),
      name, order: place(index + 1)};
    buttons.set(name, () => run(tool));
  });
  Object.assign(state, {groups, tools: listed, pins: pinned.map(tool => tool.key), bar: buttons});
}

function launcher() {
  return globalThis.document?.querySelector(`#scene-controls [data-tool="${TOOL}"]`) ?? null;
}

/** Foundry drew the controls: mark the button, and keep the panel beside it or close it. */
function onRenderControls() {
  ensureStyle();
  listen();
  mark();
  if ( !state.panel ) return;
  if ( launcher() ) draw();
  else close();
}

/** Buttons that have the listener of onBarClick already. Foundry keeps some of them from one render to the next. */
const listening = new WeakSet();

function listen() {
  for ( const name of state.bar.keys() ) {
    const button = document.querySelector(`#scene-controls [data-tool="${name}"]`);
    if ( !button || listening.has(button) ) continue;
    listening.add(button);
    button.addEventListener("click", onBarClick);
  }
}

/** Foundry ignores every tool while no scene is shown. The tools of the modules do not need one. */
function onBarClick(event) {
  if ( globalThis.canvas?.ready ) return;
  state.bar.get(event.currentTarget.dataset.tool)?.();
}

function mark() {
  const button = launcher();
  if ( !button ) return;
  // A tool beside the button shows its sign itself
  const waiting = state.tools.some(tool => !state.pins.includes(tool.key) && badgeOf(tool));
  button.classList.toggle("sephrals-menu-dot", waiting);
  button.classList.toggle("sephrals-menu-open", !!state.panel);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", String(!!state.panel));
}

function badgeOf(tool) {
  try {
    return tool.badge?.() || "";
  } catch {
    return "";
  }
}

/** Badges or names changed. */
function refresh() {
  mark();
  if ( state.panel ) draw();
}

function run(tool) {
  remember(tool.key);
  try {
    const result = tool.open();
    result?.catch?.(error => console.error(`Module tools | ${tool.label}`, error));
  } catch ( error ) {
    console.error(`Module tools | ${tool.label}`, error);
  }
}

/* -------------------------------------------- */
/*  What the user chose                         */
/* -------------------------------------------- */

function recentKey() {
  return `${RECENT_KEY}.${game().world?.id}.${game().user?.id}`;
}

/** The keys of the tools used last in this browser, newest first. */
function recent() {
  try {
    const keys = JSON.parse(globalThis.localStorage.getItem(recentKey()));
    return Array.isArray(keys) ? keys : [];
  } catch {
    return [];
  }
}

function remember(key) {
  try {
    globalThis.localStorage.setItem(recentKey(), JSON.stringify([key, ...recent().filter(k => k !== key)].slice(0, 12)));
  } catch {
    // Without a browser store the list stays empty
  }
}

/** Put a tool beside the button or take it away. Tools of modules that are off keep their place. */
async function pin(key) {
  const user = game().user;
  const stored = user.getFlag(FLAG_SCOPE, FLAG_KEY);
  const keys = pinnedKeys(state.tools, stored, user.isGM);
  await user.setFlag(FLAG_SCOPE, FLAG_KEY, keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key]);
  await globalThis.ui.controls?.render({reset: true});
}

/* -------------------------------------------- */
/*  The panel                                   */
/* -------------------------------------------- */

function escape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[char]);
}

const icon = classes => `<i class="${escape(classes)}" aria-hidden="true"></i>`;

function rowHtml(tool) {
  const pinned = state.pins.includes(tool.key);
  const hint = escape(text(pinned ? "unpin" : "pin"));
  const badge = badgeOf(tool);
  return `<div class="sephrals-menu-item"><button type="button" class="sephrals-menu-go" data-run="${escape(tool.key)}" data-keyboard-focus>`
    + `${icon(tool.icon)}<span>${escape(tool.label)}</span>${badge ? `<b class="sephrals-menu-badge" role="img" data-tooltip="${escape(badge)}" aria-label="${escape(badge)}"></b>` : ""}</button>`
    + `<button type="button" class="sephrals-menu-star" data-pin="${escape(tool.key)}" data-keyboard-focus aria-pressed="${pinned}" data-tooltip="${hint}" aria-label="${escape(tool.label)}: ${hint}">${icon("fa-solid fa-star")}</button></div>`;
}

const rowsHtml = tools => `<div class="sephrals-menu-rows">${tools.map(rowHtml).join("")}</div>`;
const groupHtml = group => `<section><h4>${escape(group.title)}</h4>${rowsHtml(group.tools)}</section>`;

function tabsHtml(plan) {
  const {groups, tab, query} = state;
  const most = Math.max(...groups.map(group => group.tools.length));
  // The lists of all tabs lie in one place, so the panel keeps its size when the tab changes
  const rows = Math.min(plan.rows, Math.max(most, groups.length));
  const lists = groups.map(group => {
    const active = !query && (group.id === tab);
    const free = rows - group.tools.length - 1;
    const last = active && (free >= 1) ? recent().map(key => state.tools.find(tool => tool.key === key))
      .filter(tool => tool && !group.tools.includes(tool)).slice(0, Math.min(RECENTS, free)) : [];
    return `<div class="sephrals-menu-list" role="tabpanel" aria-label="${escape(group.title)}"${active ? "" : " inert"}>${rowsHtml(group.tools)}`
      + `${last.length ? `<section class="sephrals-menu-recent"><h4>${escape(text("recent"))}</h4>${rowsHtml(last)}</section>` : ""}</div>`;
  });
  const hits = query ? search(groups, query, id => game().modules?.get(id)?.title) : [];
  if ( query ) lists.push(`<div class="sephrals-menu-list sephrals-menu-hits">${hits.length ? rowsHtml(hits) : `<p>${escape(text("none"))}</p>`}</div>`);
  const tabs = groups.map(group => `<button type="button" role="tab" data-tab="${escape(group.id)}" data-keyboard-focus aria-selected="${!query && (group.id === tab)}">`
    + `${icon(group.icon)}<span>${escape(group.title)}</span>${group.tools.some(badgeOf) ? '<b class="sephrals-menu-badge"></b>' : ""}<small>${group.tools.length}</small></button>`);
  return `<div class="sephrals-menu-split"><div class="sephrals-menu-tabs" role="tablist" aria-orientation="vertical">${tabs.join("")}</div>`
    + `<div class="sephrals-menu-lists" style="--sephrals-menu-height: ${(rows * ROW) - 4}px">${lists.join("")}</div></div>`;
}

function scale() {
  return Number(getComputedStyle(document.body).getPropertyValue("--ui-scale")) || 1;
}

/** Draw the panel, new or again: the focus, the text cursor and the place in the lists stay. */
function draw() {
  const {panel, groups} = state;
  if ( !groups.length ) return close();
  if ( !groups.some(group => group.id === state.tab) ) state.tab = groups[0].id;
  const plan = layout(groups, (globalThis.innerHeight / scale()) - 16 - FRAME);
  const held = panel.contains(document.activeElement) ? document.activeElement : null;
  const again = held && ["run", "pin", "tab", "find"].filter(name => name in held.dataset).map(name => `[data-${name}="${CSS.escape(held.dataset[name])}"]`)[0];
  const cursor = held?.selectionStart;
  const scrolled = panel.querySelector(".sephrals-menu-list:not([inert])")?.scrollTop ?? 0;
  // The element the tooltip belongs to is about to go
  game().tooltip?.deactivate?.();

  let head = `<strong>${escape(text("title"))}</strong>`;
  if ( plan.form === "groups" ) head += `<small>${icon("fa-solid fa-star")} ${escape(text("pinHint"))}</small>`;
  if ( plan.form === "tabs" ) {
    head += `<label class="sephrals-menu-find">${icon("fa-solid fa-magnifying-glass")}<input type="text" data-find="" autocomplete="off" spellcheck="false" `
      + `placeholder="${escape(text("search"))}" aria-label="${escape(text("search"))}" value="${escape(state.query)}"></label>`;
  }
  let body;
  if ( plan.form === "tabs" ) body = tabsHtml(plan);
  else if ( plan.form === "groups" ) body = `<div class="sephrals-menu-columns">${plan.columns.map(column => `<div>${column.map(groupHtml).join("")}</div>`).join("")}</div>`;
  else body = `<div class="sephrals-menu-few" style="--sephrals-menu-rows: ${Math.min(plan.rows, state.tools.length)}">${rowsHtml(groups.flatMap(group => group.tools))}</div>`;

  const light = document.getElementById("interface")?.classList.contains("theme-light");
  panel.className = `sephrals-menu ${light ? "sephrals-menu-light" : ""}`;
  panel.dataset.form = plan.form;
  panel.innerHTML = `<header>${head}</header>${body}`;
  const list = panel.querySelector(".sephrals-menu-list:not([inert])");
  if ( list ) list.scrollTop = scrolled;
  const target = again ? panel.querySelector(`${again.startsWith("[data-tab") ? "" : ".sephrals-menu-list:not([inert]) "}${again}`) ?? panel.querySelector(again) : null;
  target?.focus({preventScroll: true});
  if ( target && Number.isInteger(cursor) ) target.setSelectionRange?.(cursor, cursor);
  place();
}

/** Beside the button, inside the window, in the size of Foundry's interface. */
function place() {
  const {panel} = state;
  const button = launcher();
  if ( !panel || !button ) return;
  const factor = scale();
  panel.style.transform = factor === 1 ? "" : `scale(${factor})`;
  const from = button.getBoundingClientRect();
  const edge = Math.max(...[...button.closest("menu").querySelectorAll(".tool")].map(tool => tool.getBoundingClientRect().right));
  const width = panel.offsetWidth * factor;
  const height = panel.offsetHeight * factor;
  const inside = (value, size, whole) => Math.max(8, Math.min(value, whole - size - 8));
  panel.style.left = `${Math.round(inside(edge + (8 * factor), width, globalThis.innerWidth))}px`;
  panel.style.top = `${Math.round(inside(from.top, height, globalThis.innerHeight))}px`;
  clearGround();
}

/** A card of our modules that floats over the canvas steps back as long as the panel would lie over it. */
function clearGround() {
  const own = state.panel?.getBoundingClientRect();
  for ( const card of document.querySelectorAll(CARDS) ) {
    const box = card.getBoundingClientRect();
    card.classList.toggle("sephrals-menu-aside", !!own && (own.left < box.right) && (box.left < own.right) && (own.top < box.bottom) && (box.top < own.bottom));
  }
}

function toggle() {
  if ( state.panel ) close();
  else open();
}

function open() {
  if ( !state.groups.length || !launcher() ) return;
  ensureStyle();
  const panel = document.createElement("div");
  panel.id = PANEL_ID;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", text("title"));
  panel.addEventListener("click", onClick);
  panel.addEventListener("input", onInput);
  panel.addEventListener("pointerover", onPointerOver);
  panel.addEventListener("pointerleave", () => clearTimeout(state.rest));
  document.body.append(panel);
  Object.assign(state, {panel, query: ""});
  globalThis.addEventListener("pointerdown", onOutside, true);
  globalThis.addEventListener("keydown", onKey, true);
  globalThis.addEventListener("resize", refresh);
  // A card may also appear while the panel is open
  state.ground = new MutationObserver(clearGround);
  state.ground.observe(document.body, {childList: true});
  draw();
  mark();
  // On a phone or tablet a focused field would bring up the keyboard
  const mouse = globalThis.matchMedia?.("(hover: hover)").matches;
  ((mouse && panel.querySelector("[data-find]")) || panel.querySelector("[aria-selected=true], .sephrals-menu-go"))?.focus({preventScroll: true});
}

function close({focus = false} = {}) {
  clearTimeout(state.rest);
  globalThis.removeEventListener("pointerdown", onOutside, true);
  globalThis.removeEventListener("keydown", onKey, true);
  globalThis.removeEventListener("resize", refresh);
  game().tooltip?.deactivate?.();
  state.ground?.disconnect();
  state.panel?.remove();
  state.panel = null;
  clearGround();
  mark();
  if ( focus ) launcher()?.focus({preventScroll: true});
}

function onOutside(event) {
  if ( state.panel?.contains(event.target) || launcher()?.contains(event.target) ) return;
  close();
}

function onClick(event) {
  const button = event.target.closest("button");
  if ( !button ) return;
  event.stopPropagation();
  if ( "tab" in button.dataset ) return showTab(button.dataset.tab);
  if ( "pin" in button.dataset ) {
    pin(button.dataset.pin).catch(error => console.error("Module tools | The tool could not be pinned", error));
    return;
  }
  const tool = state.tools.find(entry => entry.key === button.dataset.run);
  close();
  if ( tool ) run(tool);
}

function onInput(event) {
  if ( !("find" in event.target.dataset) ) return;
  state.query = event.target.value.trim() ? event.target.value : "";
  draw();
}

function showTab(id) {
  clearTimeout(state.rest);
  if ( (id === state.tab) && !state.query ) return;
  Object.assign(state, {tab: id, query: ""});
  draw();
}

/** A mouse that rests on a tab opens it, one on its way to the list does not. */
function onPointerOver(event) {
  clearTimeout(state.rest);
  const tab = event.target.closest("[data-tab]");
  if ( !tab || (event.pointerType !== "mouse") || state.query ) return;
  state.rest = setTimeout(() => showTab(tab.dataset.tab), 150);
}

function onKey(event) {
  const {panel} = state;
  if ( event.key === "Escape" ) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return close({focus: panel.contains(document.activeElement)});
  }
  if ( !panel.contains(document.activeElement) ) return;
  const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
  const tab = document.activeElement.closest("[data-tab]");
  if ( step ) {
    event.preventDefault();
    const stops = [...panel.querySelectorAll(tab ? "[data-tab]" : ".sephrals-menu-go")].filter(stop => !stop.closest("[inert]"));
    const now = stops.indexOf(document.activeElement.closest(".sephrals-menu-item")?.querySelector(".sephrals-menu-go") ?? document.activeElement);
    const next = stops[now < 0 ? 0 : now + step];
    if ( !next ) return;
    if ( tab ) showTab(next.dataset.tab);
    (tab ? panel.querySelector(`[data-tab="${CSS.escape(next.dataset.tab)}"]`) : next)?.focus();
  }
  // Enter in the search opens the first hit
  else if ( (event.key === "Enter") && ("find" in document.activeElement.dataset) && state.query ) {
    event.preventDefault();
    panel.querySelector(".sephrals-menu-hits .sephrals-menu-go")?.click();
  }
}

/* -------------------------------------------- */
/*  Look                                        */
/* -------------------------------------------- */

const STYLE = `@layer modules {
.sephrals-menu { --menu-back: #12101c; --menu-line: #453a48; --menu-ink: #efe6d8; --menu-soft: #b9aebb; --menu-row: #1e1a2b; --menu-over: #2a2338;
  --menu-chosen: #2f2742; --menu-hot: #ee9b3a; --menu-star: #85788f; --menu-live: #7fe07a;
  position: fixed; z-index: calc(var(--z-index-tooltip, 9999) - 10); transform-origin: top left; box-sizing: border-box; padding: 12px;
  border: 1px solid var(--menu-line); border-radius: 8px; background: var(--menu-back); color: var(--menu-ink); box-shadow: 0 10px 28px rgb(0 0 0 / 0.45);
  font-family: var(--font-body, Signika, sans-serif); font-size: 15px; line-height: 1.2; text-align: start; text-shadow: none; user-select: none; }
.sephrals-menu.sephrals-menu-light { --menu-back: #f7f3ec; --menu-line: #c9bfae; --menu-ink: #2b2433; --menu-soft: #665c70; --menu-row: #ece5d9; --menu-over: #fff;
  --menu-chosen: #fff; --menu-hot: #a9540a; --menu-star: #978c9f; --menu-live: #2c8a3a; box-shadow: 0 10px 28px rgb(0 0 0 / 0.3); }
.sephrals-menu * { box-sizing: border-box; }
.sephrals-menu header { display: flex; justify-content: space-between; align-items: center; gap: 24px; min-height: 36px; margin: 0 0 10px; padding: 0 0 10px;
  border-bottom: 1px solid var(--menu-line); white-space: nowrap; }
.sephrals-menu strong { font-size: 17px; font-weight: 600; }
.sephrals-menu header small { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--menu-soft); }
.sephrals-menu h4 { margin: 0 0 4px; padding: 0; border: 0; font-family: inherit; font-size: 14px; line-height: 22px; font-weight: 500; color: var(--menu-soft); white-space: nowrap; }
.sephrals-menu button { all: unset; box-sizing: border-box; cursor: var(--cursor-pointer, pointer); }
.sephrals-menu button:focus-visible { outline: 2px solid var(--menu-hot); outline-offset: -2px; border-radius: 6px; }
.sephrals-menu-rows { display: grid; gap: 4px; }
.sephrals-menu-item { display: flex; align-items: center; height: 38px; border: 1px solid transparent; border-radius: 6px; background: var(--menu-row); }
.sephrals-menu-item:hover { border-color: var(--menu-hot); background: var(--menu-over); }
.sephrals-menu .sephrals-menu-go { display: flex; flex: 1; align-items: center; gap: 10px; height: 100%; padding: 0 10px; white-space: nowrap; }
.sephrals-menu-go > i { flex: none; width: 20px; text-align: center; font-size: 16px; color: var(--menu-hot); }
.sephrals-menu-go > span { max-width: 260px; overflow: hidden; text-overflow: ellipsis; line-height: 1.4; }
.sephrals-menu .sephrals-menu-star { flex: none; display: grid; place-items: center; width: 32px; height: 100%; font-size: 13px; color: var(--menu-star); }
.sephrals-menu .sephrals-menu-star:hover, .sephrals-menu .sephrals-menu-star[aria-pressed=true] { color: var(--menu-hot); }
.sephrals-menu-badge { flex: none; width: 8px; height: 8px; margin-inline-start: auto; border-radius: 50%; background: var(--menu-live); }
.sephrals-menu-few > .sephrals-menu-rows { grid-template-rows: repeat(var(--sephrals-menu-rows), 38px); grid-auto-flow: column; grid-auto-columns: minmax(188px, 1fr); column-gap: 12px; }
.sephrals-menu-columns { display: flex; align-items: flex-start; gap: 12px; }
.sephrals-menu-columns > div { display: grid; gap: 10px; min-width: 188px; }
.sephrals-menu-split { display: flex; align-items: flex-start; gap: 14px; }
.sephrals-menu-tabs { display: grid; flex: none; gap: 4px; min-width: 188px; }
.sephrals-menu .sephrals-menu-tabs button { display: flex; align-items: center; gap: 9px; height: 38px; padding: 0 10px; border: 1px solid transparent; border-radius: 6px; white-space: nowrap; }
.sephrals-menu-tabs i { flex: none; width: 22px; text-align: center; color: var(--menu-soft); }
.sephrals-menu-tabs small { min-width: 18px; margin-inline-start: auto; text-align: end; font-size: 14px; color: var(--menu-soft); }
.sephrals-menu-tabs .sephrals-menu-badge + small { margin-inline-start: 0; }
.sephrals-menu .sephrals-menu-tabs button:hover { background: var(--menu-row); }
.sephrals-menu .sephrals-menu-tabs button[aria-selected=true] { border-color: var(--menu-hot); background: var(--menu-chosen); }
.sephrals-menu-tabs button[aria-selected=true] i { color: var(--menu-hot); }
.sephrals-menu-lists { display: grid; height: var(--sephrals-menu-height); min-width: 300px; }
.sephrals-menu-list { grid-area: 1 / 1; display: flex; flex-direction: column; justify-content: space-between; min-height: 0; overflow: hidden auto; scrollbar-gutter: auto; }
.sephrals-menu-list[inert] { visibility: hidden; overflow: hidden; }
.sephrals-menu-hits { justify-content: flex-start; }
.sephrals-menu-hits p { margin: 0; padding: 10px 0; color: var(--menu-soft); }
.sephrals-menu-recent { padding-top: 7px; border-top: 1px solid var(--menu-line); }
.sephrals-menu .sephrals-menu-find { position: relative; display: flex; align-items: center; width: 230px; margin: 0; }
.sephrals-menu-find i { position: absolute; inset-inline-start: 11px; color: var(--menu-soft); pointer-events: none; }
.sephrals-menu .sephrals-menu-find input { width: 100%; height: 36px; margin: 0; padding: 0 10px 0 34px; border: 1px solid var(--menu-line); border-radius: 6px; outline: none; box-shadow: none;
  background: var(--menu-row); color: var(--menu-ink); font: inherit; user-select: text; }
.sephrals-menu .sephrals-menu-find input::placeholder { color: var(--menu-soft); opacity: 1; }
.sephrals-menu .sephrals-menu-find input:focus { border-color: var(--menu-hot); }
/* Core fades buttons for half a second, without this they would stay behind alone */
.sephrals-menu-aside, .sephrals-menu-aside * { visibility: hidden !important; transition: none !important; }
#scene-controls:has(.sephrals-menu-open) { opacity: 1; }
#scene-controls button.sephrals-menu-open { border-color: #fff; background: #c9593f; color: #fff; }
#scene-controls button.sephrals-menu-dot { position: relative; }
#scene-controls button.sephrals-menu-dot::after { content: ""; position: absolute; top: 2px; right: 2px; width: 8px; height: 8px; border: 1px solid #12101c; border-radius: 50%; background: #7fe07a; }
}`;

function ensureStyle() {
  if ( document.getElementById(STYLE_ID) ) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLE;
  document.head.append(style);
}

export const __test__ = {arrange, CATEGORIES, categoryList, collect, columnsOf, grouped, KNOWN, launcher: TOOL, layout, pinnedKeys, search, SELF, state, TEXTS};
