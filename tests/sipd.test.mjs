import assert from "node:assert/strict";
import test from "node:test";

import {
  TestHTMLElement,
  createButton,
  createTestEnvironment,
  flushPromises,
  modulePath
} from "./helpers/test-helpers.mjs";

const env = createTestEnvironment();
const { __test__ } = await import(modulePath("scripts/sipd.js"));

function createImageFile(name = "Sample Image.png", type = "image/png", content = "image") {
  return new File([content], name, { type, lastModified: env.state.now });
}

function createDialogForm() {
  const form = new TestHTMLElement();
  const preview = new TestHTMLElement();
  const shareRow = new TestHTMLElement();
  const activateRow = new TestHTMLElement();
  const navigationRow = new TestHTMLElement();
  const uploadRow = new TestHTMLElement();
  const windowContent = new TestHTMLElement();
  const actionField = {
    value: __test__.ACTIONS.SCENE_BACKGROUND,
    listeners: [],
    addEventListener(_type, handler) {
      this.listeners.push(handler);
    },
    fire() {
      for (const handler of this.listeners) handler();
    }
  };
  const shareField = { checked: false, disabled: false };
  const activateField = { checked: true, disabled: false };
  const navigationField = { checked: true, disabled: false };
  const uploadField = { value: "clipboard-images/2024/03", disabled: false };
  form.elements = {
    action: actionField,
    shareToPlayers: shareField,
    activateScene: activateField,
    navigation: navigationField,
    uploadDirectory: uploadField
  };
  form.setQuerySelector("[data-preview-image]", preview);
  form.setQuerySelector('[data-option-row="shareToPlayers"]', shareRow);
  form.setQuerySelector('[data-option-row="activateScene"]', activateRow);
  form.setQuerySelector('[data-option-row="navigation"]', navigationRow);
  form.setQuerySelector('[data-option-row="uploadDirectory"]', uploadRow);
  form.setClosest((selector) => selector === ".window-content" ? windowContent : null);

  const dialogElement = new TestHTMLElement();
  dialogElement.setQuerySelector("form", form);

  const app = {
    element: dialogElement,
    position: {},
    listeners: [],
    addEventListener(type, handler, options) {
      this.listeners.push({ type, handler, options });
    }
  };

  return { app, form, preview, shareRow, activateRow, navigationRow, uploadRow, windowContent, actionField, shareField, activateField, navigationField, uploadField };
}

function createPasteEvent(text, { target = new TestHTMLElement(), file = null } = {}) {
  return {
    target,
    clipboardData: {
      items: file ? [{ kind: "file", type: file.type, getAsFile: () => file }] : [{ kind: "string", type: "text/plain", getAsFile: () => null }],
      getData: (type) => type === "text/plain" ? text : ""
    },
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {}
  };
}

test.beforeEach(() => {
  env.reset();
  __test__.resetModuleTranslations();
});

test.after(() => {
  env.restore();
});

test("registers all settings on init and event listeners on ready", async () => {
  await env.hooks.trigger("init");
  // 33 module settings, the tips setting and the hidden consent and state settings of the usage library
  assert.equal(env.state.registerCalls.length, 36);
  const indicator = env.state.registerCalls.find((entry) => entry.key === __test__.DROP_INDICATOR_SETTING);
  assert.equal(indicator.data.scope, "client");
  assert.equal(indicator.data.default, true);
  assert.equal(env.state.registerCalls.find((entry) => entry.key === __test__.DROP_TIP_SETTING).data.config, false);
  assert.equal(env.state.registerCalls.find((entry) => entry.key === "usage").data.config, false);
  assert.equal(env.state.registerCalls.find((entry) => entry.key === "usageState").data.config, false);
  const maxSize = env.state.registerCalls.find((entry) => entry.key === __test__.MAX_IMAGE_SIZE_SETTING);
  assert.equal(maxSize.data.default, 0);
  assert.deepEqual(Object.keys(maxSize.data.choices), ["0", "2048", "4096", "8192"]);
  assert.equal(env.state.registerCalls.find((entry) => entry.key === __test__.CONVERT_WEBP_SETTING).data.default, false);
  assert.equal(env.state.registerCalls.find((entry) => entry.key === __test__.WEBP_QUALITY_SETTING).data.default, 85);
  assert.equal(env.hooks.onHandlers.get("renderChatMessageHTML").length, 1);
  // The debug file of Sephral's modules: the settings button and the part of this module for its image messages
  const debugMenu = env.state.registerMenuCalls.find((entry) => entry.moduleId === __test__.MODULE_ID && entry.key === "debugFile");
  assert.equal(debugMenu?.data.restricted, true);
  const provider = globalThis.sephralsDebugFiles?.providers.get(__test__.MODULE_ID);
  assert.equal(provider?.applies({ content: '<div class="sipd-chat-images"><img src="a.webp"></div>' }), true);
  assert.equal(provider.applies({ content: "<p>hello</p>" }), false);
  assert.deepEqual(__test__.describeChatImages({ id: "m1", content: '<div class="sipd-chat-images"><img src="a.webp" alt="A"><video src="b.webm" muted></video></div>' }),
    { messageId: "m1", images: [{ type: "img", src: "a.webp" }, { type: "video", src: "b.webm" }] });
  const { details } = __test__.describeDebugState();
  assert.equal(details.storage.source, "data");
  assert.deepEqual(Object.keys(details.shortcuts), ["quickInsert", "quickShare"]);
  const storageFolder = env.state.registerCalls.find((entry) => entry.key === __test__.STORAGE_FOLDER_SETTING);
  assert.equal(storageFolder.data.scope, "world");
  assert.equal(storageFolder.data.default, "");
  const playerActions = env.state.registerCalls.find((entry) => entry.key === __test__.PLAYER_ACTIONS_SETTING);
  assert.equal(playerActions.data.scope, "world");
  assert.deepEqual(playerActions.data.default, []);
  assert.deepEqual(Object.keys(playerActions.data.type.element.options.choices), [...__test__.PLAYER_SELECTABLE_ACTIONS]);
  const languageSetting = env.state.registerCalls.find((entry) => entry.key === __test__.UI_LANGUAGE_SETTING);
  assert.deepEqual(languageSetting.data.choices, {
    default: "Follow Foundry",
    de: "Deutsch",
    en: "English"
  });
  const defaultAction = env.state.registerCalls.find((entry) => entry.key === __test__.DEFAULT_ACTION_SETTING);
  assert.equal(defaultAction.data.default, __test__.ACTIONS.SCENE_BACKGROUND_CURRENT);
  assert.equal(defaultAction.data.choices[__test__.ACTIONS.PREVIEW_ONLY], "Preview Only");

  await env.hooks.trigger("ready");
  assert.equal(env.state.documentListeners.get("paste").length, 1);
  assert.equal(env.state.documentListeners.get("dragover").length, 1);
  assert.equal(env.state.documentListeners.get("drop").length, 1);
});

test("action and theme choice helpers expose localized maps", () => {
  const actionChoices = __test__.getAllActionChoices();
  assert.equal(actionChoices.length, 19);
  // Targets that only exist for a drop onto their document cannot be the default target
  for ( const action of __test__.CONTEXT_ACTIONS ) assert.equal(__test__.getActionSettingChoices()[action], undefined);
  assert.equal(Object.keys(__test__.getActionSettingChoices()).length, 13);
  assert.equal(__test__.getActionSettingChoices()[__test__.ACTIONS.SHARE_IMAGE], "Share Image");
  assert.equal(__test__.getThemeSettingChoices()[__test__.UI_THEMES.FOUNDRY], "Foundry");
  assert.equal(__test__.localize("SIPD.Notification.Uploaded", { path: "abc" }), "uploaded abc");
  assert.equal(__test__.escapeHtml('<x>'), "&lt;x&gt;");
});

test("language helpers load overrides and refresh open SIPD dialogs", async () => {
  await env.hooks.trigger("init");

  env.state.fetchImpl = async (url) => ({
    ok: true,
    async json() {
      const language = /\/(en|de)\.json$/.exec(String(url))?.[1];
      if ( language === "de" ) {
        return {
          "SIPD.Dialog.Title": "Bild einfügen",
          "SIPD.Action.PreviewOnly": "Nur Vorschau"
        };
      }

      return {
        "SIPD.Dialog.Title": "Dialog Title",
        "SIPD.Action.PreviewOnly": "Preview Only"
      };
    }
  });

  assert.equal(__test__.normalizeUiLanguage("de-DE"), "de");
  assert.equal(__test__.normalizeUiLanguage("en_US"), "en");
  assert.equal(__test__.normalizeUiLanguage("fr"), "en");

  env.game.i18n.lang = "de-DE";
  env.state.settingsValues.set("sephrals-image-paste-drop.uiLanguage", "default");
  assert.equal(__test__.getModuleLanguage(), "de");

  env.state.settingsValues.set("sephrals-image-paste-drop.uiLanguage", "en");
  assert.equal(__test__.getModuleLanguage(), "en");

  const appElement = new TestHTMLElement();
  appElement.classList.add("sipd-app");
  const dialogApp = {
    element: appElement,
    options: { window: { title: "Dialog Title" } },
    renderCalls: [],
    render(force) {
      this.renderCalls.push(force);
    }
  };
  globalThis.ui.windows = { dialogApp };

  const languageSetting = env.state.registerCalls.find((entry) => entry.key === __test__.UI_LANGUAGE_SETTING);
  env.state.settingsValues.set("sephrals-image-paste-drop.uiLanguage", "de");
  languageSetting.data.onChange("de");
  await flushPromises();

  assert.equal(dialogApp.options.window.title, "Bild einfügen");
  assert.deepEqual(dialogApp.renderCalls, [true]);
  assert.equal(__test__.localize("SIPD.Dialog.Title"), "Bild einfügen");
  assert.equal(__test__.getActionSettingChoices()[__test__.ACTIONS.PREVIEW_ONLY], "Nur Vorschau");
});

test("paste, dragover, and drop handlers cover gatekeeping, success, and error paths", async () => {
  const event = {
    target: new TestHTMLElement(),
    clipboardData: {
      items: [{ kind: "file", type: "image/png", getAsFile: () => createImageFile() }]
    },
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {
      this.stopped = true;
    }
  };

  env.state.dialogWaitResult = {
    name: "Clip",
    action: __test__.ACTIONS.PREVIEW_ONLY,
    uploadDirectory: "clipboard-images/custom",
    shareToPlayers: false,
    activateScene: false,
    navigation: false
  };

  await __test__.onPaste(event);
  assert.equal(event.prevented, true);
  assert.deepEqual(env.state.settingWrites.map((entry) => entry.key), [__test__.LAST_ACTION_SETTING, __test__.FIRST_HINT_SETTING]);

  env.reset();
  env.state.imageBehavior.error = true;
  const failingPasteEvent = {
    target: new TestHTMLElement(),
    clipboardData: {
      items: [{ kind: "file", type: "image/png", getAsFile: () => createImageFile() }]
    },
    preventDefault() {},
    stopPropagation() {}
  };
  await __test__.onPaste(failingPasteEvent);
  assert.equal(env.state.notifications.error.at(-1), "error dimension read failed");

  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.ENABLE_DROP_SETTING}`, true);
  const dataTransfer = {
    files: [createImageFile()],
    items: [],
    types: [],
    dropEffect: "",
    getData() {
      return "";
    }
  };
  const dragEvent = {
    target: new TestHTMLElement(),
    dataTransfer,
    preventDefault() {
      this.prevented = true;
    }
  };
  __test__.onDragOver(dragEvent);
  assert.equal(dragEvent.prevented, true);
  assert.equal(dataTransfer.dropEffect, "copy");

  const dropEvent = {
    target: new TestHTMLElement(),
    dataTransfer,
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {
      this.stopped = true;
    }
  };
  await __test__.onDrop(dropEvent);
  assert.equal(dropEvent.prevented, true);

  env.state.fetchImpl = async () => {
    throw new Error("network");
  };
  const uriDrop = {
    target: new TestHTMLElement(),
    dataTransfer: {
      files: [],
      items: [],
      types: ["text/uri-list"],
      getData(type) {
        return type === "text/uri-list" ? "https://example.com/image.png" : "";
      }
    },
    preventDefault() {},
    stopPropagation() {}
  };
  // The image stub still fails to load, so the link cannot be shown either: an error and no link offer
  await __test__.onDrop(uriDrop);
  assert.equal(env.state.notifications.error.at(-1), "error drop fetch failed");
  assert.equal(env.state.lastDialogOptions, null);
});

test("editable target, clipboard extraction, transfer detection, and dropped-image fetching handle variants", async () => {
  const editable = new TestHTMLElement();
  editable.setClosest(() => new TestHTMLElement());
  assert.equal(__test__.isEditableTarget(editable), true);
  assert.equal(__test__.isEditableTarget({}), false);

  const clipboardFile = createImageFile();
  const clipboardImage = __test__.extractClipboardImage({
    clipboardData: {
      items: [
        { kind: "string", type: "text/plain", getAsFile: () => null },
        { kind: "file", type: "image/png", getAsFile: () => clipboardFile }
      ]
    }
  });
  assert.equal(clipboardImage, clipboardFile);
  assert.equal(__test__.extractClipboardImage({ clipboardData: { items: [] } }), null);

  assert.equal(__test__.hasTransferableImage(null), false);
  assert.equal(__test__.hasTransferableImage({ files: [createImageFile()] }), true);
  assert.equal(__test__.hasTransferableImage({ files: [], items: [{ kind: "file", type: "image/png" }], types: [] }), true);
  assert.equal(__test__.hasTransferableImage({ files: [], items: [], types: ["text/html"] }), true);

  const fileItem = createImageFile("drop.png");
  assert.equal(await __test__.extractDroppedImage({ items: [{ kind: "file", type: "image/png", getAsFile: () => fileItem }] }), fileItem);
  const fileEntry = createImageFile("drop2.png");
  assert.equal(await __test__.extractDroppedImage({ items: [], files: [fileEntry] }), fileEntry);

  env.state.fetchImpl = async () => ({ ok: true, blob: async () => new Blob(["img"], { type: "image/jpeg" }) });
  const fetched = await __test__.extractDroppedImage({
    items: [],
    files: [],
    getData(type) {
      return type === "text/plain" ? "#comment\nhttps://example.com/path/photo.jpg" : "";
    }
  });
  assert.equal(fetched.name, "photo.jpg");

  env.state.fetchImpl = async () => ({ ok: true, blob: async () => new Blob(["txt"], { type: "text/plain" }) });
  assert.equal(await __test__.fetchDroppedImage("https://example.com/file.txt"), null);
  env.state.fetchImpl = async () => ({ ok: false, blob: async () => new Blob(["bad"], { type: "image/png" }) });
  await assert.rejects(() => __test__.fetchDroppedImage("https://example.com/file.png"), /drop fetch failed/);
  assert.equal(await __test__.fetchDroppedImage("#only-comment"), null);
  assert.equal(__test__.guessMimeTypeFromUri("asset.webp"), "image/webp");
  assert.equal(__test__.guessMimeTypeFromUri("asset.gif"), "image/gif");
  assert.equal(__test__.guessMimeTypeFromUri("asset.svg"), "image/svg+xml");
  assert.equal(__test__.guessMimeTypeFromUri("asset.avif"), "image/avif");
  assert.equal(__test__.guessMimeTypeFromUri("asset.png"), "image/png");
  assert.equal(__test__.guessMimeTypeFromUri("asset.bin"), "");
  assert.match(__test__.fileNameFromUri("not a uri", "png"), /clipboard-image|dropped-image/);
});

test("user access, directory, and naming helpers normalize values and permissions", async () => {
  assert.equal(__test__.canCurrentUserUseTool(), true);
  env.state.gm = false;
  assert.equal(__test__.canCurrentUserUseTool(), false);
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.ALLOW_PLAYER_TOOL_SETTING}`, true);
  assert.equal(__test__.canCurrentUserUseTool(), true);
  assert.deepEqual(__test__.getPermittedActions(), [__test__.ACTIONS.PREVIEW_ONLY]);

  assert.deepEqual(__test__.normalizeActionDecision({
    name: " Preview ",
    action: __test__.ACTIONS.PREVIEW_ONLY,
    uploadDirectory: "custom",
    shareToPlayers: true,
    activateScene: true,
    navigation: true
  }), {
    name: "Preview",
    action: __test__.ACTIONS.PREVIEW_ONLY,
    uploadDirectory: __test__.PLAYER_UPLOAD_DIRECTORY,
    shareToPlayers: false,
    activateScene: false,
    navigation: false,
    recipients: [],
    prototypeToken: false,
    tokenScope: "token",
    squareCrop: false,
    removeBackground: false,
    backgroundTolerance: 24,
    frame: { style: "none", source: "owner", custom: "#ffffff", thickness: 5 },
    gridSource: null,
    chatMode: "current",
    optimize: true,
    webp: null,
    gridFoundBefore: false,
    grid: null
  });

  assert.equal(__test__.requiresPersistentPath(__test__.ACTIONS.PREVIEW_ONLY, false), false);
  assert.equal(__test__.requiresPersistentPath(__test__.ACTIONS.SHARE_IMAGE, false), true);
  assert.match(__test__.defaultUploadDirectory(), /^clipboard-images\/\d{4}\/\d{2}$/);
  assert.equal(__test__.getWorldStorageRoot(), "worlds/world-id/sephrals-image-paste-drop");
  assert.equal(__test__.getRootedStoragePath("a/b"), "worlds/world-id/sephrals-image-paste-drop/a/b");
  assert.equal(__test__.normalizeUploadDirectory("data/worlds/world-id/sephrals-image-paste-drop/custom/"), "custom");
  assert.equal(__test__.getFileExtension("A.PNG"), "png");

  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1" };
  assert.deepEqual(__test__.getReusableManagedUploadTarget(__test__.ACTIONS.SHARE_IMAGE, createImageFile("any.png")), {
    directory: "clipboard-images/shared",
    fileName: "shared-gm-user.png"
  });
  assert.deepEqual(__test__.getReusableManagedUploadTarget(__test__.ACTIONS.SCENE_BACKGROUND_CURRENT, createImageFile("any.webp", "image/webp")), {
    directory: "clipboard-images/scenes/scene-1",
    fileName: "background.webp"
  });
  assert.deepEqual(__test__.getReusableManagedUploadTarget(__test__.ACTIONS.SCENE_FOREGROUND_CURRENT, createImageFile("any.jpg", "image/jpeg")), {
    directory: "clipboard-images/scenes/scene-1",
    fileName: "foreground.jpg"
  });

  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.UPLOAD_DIRECTORY_HISTORY_SETTING}`, ["custom", "clipboard-images/2024/03"]);
  const choices = __test__.getUploadDirectoryChoices("custom");
  assert.equal(choices.includes("custom"), true);

  const hashedName = await __test__.buildContentAddressedUploadFileName(createImageFile("hash.png"));
  assert.match(hashedName, /^[a-f0-9]+\.png$/);
  await __test__.rememberUploadDirectory("custom");
  assert.deepEqual(env.state.settingWrites.map((entry) => entry.key), [__test__.DEFAULT_UPLOAD_DIRECTORY_SETTING, __test__.UPLOAD_DIRECTORY_HISTORY_SETTING]);

  const prepared = __test__.prepareClipboardFile(createImageFile(" Fancy Name.JPG ", "image/jpeg"));
  assert.equal(prepared.name.endsWith(".jpg"), true);
  assert.equal(__test__.extensionForMimeType("image/gif"), "gif");
  assert.equal(__test__.extensionForMimeType("image/webp"), "webp");
  assert.equal(__test__.extensionForMimeType("image/svg+xml"), "svg");
  assert.equal(__test__.extensionForMimeType("image/avif"), "avif");
  assert.equal(__test__.slugify(" Fancy Name "), "fancy-name");
  assert.match(__test__.defaultDocumentName(), /^clipboard-image-/);
  assert.match(__test__.uniqueDocumentName(), /^clipboard-image-/);
});

test("readImageDimensions and promptForAction cover dialog defaults, markup, and callback extraction", async () => {
  const dimensions = await __test__.readImageDimensions("blob:1");
  assert.deepEqual(dimensions, { width: 320, height: 200 });

  env.state.imageBehavior.error = true;
  await assert.rejects(() => __test__.readImageDimensions("blob:2"), /dimension read failed/);
  env.state.imageBehavior.error = false;

  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1" };
  env.state.dialogWaitResult = (options) => {
    const result = options.buttons[0].callback(null, {
      form: {
        elements: {
          name: { value: "Chosen" },
          action: { value: __test__.ACTIONS.UPLOAD_DIRECTORY },
          uploadDirectory: { value: "custom" },
          shareToPlayers: { checked: true },
          activateScene: { checked: false },
          navigation: { checked: true }
        }
      }
    });
    return result;
  };

  const decision = await __test__.promptForAction({ previewUrl: "blob:1", defaultName: "Default", width: 320, height: 200 });
  assert.deepEqual(decision, {
    name: "Chosen",
    action: __test__.ACTIONS.UPLOAD_DIRECTORY,
    uploadDirectory: "custom",
    shareToPlayers: true,
    activateScene: false,
    navigation: true,
    recipients: [],
    tokenScope: "token",
    squareCrop: false,
    removeBackground: false,
    backgroundTolerance: 24,
    frame: { style: "none", source: "owner", custom: "#ffffff", thickness: 5 },
    gridSource: null,
    chatMode: "current",
    optimize: true,
    webp: null,
    gridFoundBefore: false,
    grid: null
  });
  assert.match(env.state.lastDialogOptions.content, /sipd-shell/);
  // The height follows the content, only the width comes from the saved window state
  assert.deepEqual(env.state.lastDialogOptions.position, { width: 860, height: "auto" });
  assert.equal(env.state.lastDialogOptions.window.height, undefined);
});

test("dialog configuration, action choices, and defaults respond to selected actions and themes", () => {
  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1" };
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.REMEMBER_LAST_ACTION_SETTING}`, true);
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.LAST_ACTION_SETTING}`, __test__.ACTIONS.UPLOAD_DIRECTORY);
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.DEFAULT_ACTION_SETTING}`, __test__.ACTIONS.SCENE_BACKGROUND_CURRENT);
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.UPLOAD_DIRECTORY_HISTORY_SETTING}`, ["custom"]);
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.UI_THEME_SETTING}`, __test__.UI_THEMES.FOUNDRY);

  const defaults = __test__.getDialogDefaults();
  assert.equal(defaults.action, __test__.ACTIONS.UPLOAD_DIRECTORY);
  assert.equal(defaults.uiTheme, __test__.UI_THEMES.FOUNDRY);

  const actionChoices = __test__.getActionChoices();
  assert.equal(actionChoices.some((entry) => entry.value === __test__.ACTIONS.TILE_FIT && entry.disabled === false), true);
  env.state.gm = false;
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.ALLOW_PLAYER_TOOL_SETTING}`, true);
  assert.deepEqual(__test__.getActionChoices().map((entry) => entry.value), [__test__.ACTIONS.PREVIEW_ONLY]);
  env.state.gm = true;

  assert.equal(__test__.getActionBehavior(__test__.ACTIONS.SCENE_BACKGROUND).supportsActivateScene, true);
  assert.equal(__test__.actionSupportsShareToPlayers(__test__.ACTIONS.JOURNAL_IMAGE), true);
  assert.equal(__test__.actionUsesSelectableUploadDirectory(__test__.ACTIONS.UPLOAD_DIRECTORY), true);
  assert.match(__test__.uploadDirectoryOptionsMarkup(["one"]), /option/);
  assert.match(__test__.actionOptionsMarkup(__test__.ACTIONS.SCENE_BACKGROUND_CURRENT), /selected/);

  const dialog = createDialogForm();
  const primaryButton = createButton("Insert");
  const secondaryButton = createButton("Cancel");
  dialog.windowContent.setQuerySelectorAll("button", [primaryButton, secondaryButton]);
  __test__.configureDialogForm(dialog.app, __test__.UI_THEMES.FOUNDRY, "blob:preview");
  assert.equal(dialog.app.element.dataset.uiTheme, __test__.UI_THEMES.FOUNDRY);
  assert.equal(dialog.preview.src, "blob:preview");
  assert.equal(primaryButton.classList.contains("sipd-button-primary"), true);
  assert.equal(secondaryButton.classList.contains("sipd-button-secondary"), true);
  assert.equal(dialog.activateField.disabled, false);

  dialog.actionField.value = __test__.ACTIONS.UPLOAD_DIRECTORY;
  dialog.actionField.fire();
  assert.equal(dialog.uploadField.disabled, false);
  assert.equal(dialog.uploadRow.hidden, false);
  assert.equal(dialog.shareField.disabled, true);
});

test("window state helpers read, apply, persist, and bind application sizes", async () => {
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.WINDOW_STATE_SETTING}`, {
    import: { width: 200, height: 100 },
    preview: { width: 500.6, height: 333.2 }
  });
  assert.deepEqual(__test__.getSavedWindowStates(), { import: { width: 200, height: 100 }, preview: { width: 500.6, height: 333.2 } });
  // The import dialogs only remember their width, their height follows the content
  assert.deepEqual(__test__.getSavedWindowState(__test__.WINDOW_KEYS.IMPORT, { width: 860, height: 720 }), { width: 320 });
  assert.deepEqual(__test__.getSavedWindowState(__test__.WINDOW_KEYS.BATCH, { width: 900 }), { width: 900 });
  assert.deepEqual(__test__.getSavedWindowState(__test__.WINDOW_KEYS.PREVIEW, {}), { width: 501, height: 333 });

  const element = new TestHTMLElement();
  element.rect = { width: 510, height: 341 };
  const app = { element, position: { width: 500, height: 300 } };
  assert.equal(__test__.getApplicationElement(app), element);
  assert.deepEqual(__test__.getApplicationSize(app), { width: 510, height: 341 });
  __test__.applyWindowState(app, __test__.WINDOW_KEYS.PREVIEW, { width: 480, height: 320 });
  assert.equal(element.style.width, "501px");

  const positionedApp = { position: {}, setPositionCalls: [], setPosition(state) { this.setPositionCalls.push(state); } };
  __test__.applyWindowState(positionedApp, "missing", { width: 480, height: 320 });
  assert.deepEqual(positionedApp.setPositionCalls[0], { width: 480, height: 320 });

  await __test__.persistWindowState(app, __test__.WINDOW_KEYS.IMPORT, { width: 540, height: 380 });
  assert.equal(env.state.settingWrites.at(-1).key, __test__.WINDOW_STATE_SETTING);

  __test__.queueWindowStateSave(app, __test__.WINDOW_KEYS.IMPORT);
  await flushPromises();

  const bindApp = { element: new TestHTMLElement(), position: { width: 600, height: 400 }, listeners: [], addEventListener(type, handler) { this.listeners.push({ type, handler }); } };
  bindApp.element.rect = { width: 620, height: 410 };
  __test__.bindWindowStatePersistence(bindApp, __test__.WINDOW_KEYS.PREVIEW);
  assert.equal(env.state.resizeObservers.length, 1);
  bindApp.element.dispatch("pointerup");
  await flushPromises();
  bindApp.listeners[0].handler();
  await flushPromises();
});

test("upload helpers cover permissions, reuse, existing files, directory creation, and errors", async () => {
  env.state.filesUploadPermission = false;
  await assert.rejects(() => __test__.uploadClipboardFile(createImageFile()), /upload permission/);
  env.state.filesUploadPermission = true;
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/custom/target.png" };

  const reusablePath = await __test__.uploadClipboardFile(createImageFile("image.png"), {
    targetPath: { directory: "custom", fileName: "target.png" }
  });
  // A reused file name gets a version query from its content, so a replaced image gets a new URL
  const reusedFile = createImageFile("image.png");
  const version = (await __test__.hashFileContent(reusedFile)).slice(0, 12);
  assert.equal(reusablePath, `${env.state.uploadResponse.path}?v=${version}`);
  assert.equal(env.state.uploadCalls[0].target, "worlds/world-id/sephrals-image-paste-drop/custom");

  env.reset();
  const hashedUploadName = await __test__.buildContentAddressedUploadFileName(createImageFile("image.png"));
  env.state.browseResponse = { files: [`worlds/world-id/sephrals-image-paste-drop/custom/${hashedUploadName}`] };
  const existing = await __test__.uploadClipboardFile(createImageFile("image.png"), { directory: "custom" });
  assert.equal(existing, `worlds/world-id/sephrals-image-paste-drop/custom/${hashedUploadName}`);

  env.reset();
  env.state.createDirectoryErrors.set("worlds/world-id", new Error("already exists"));
  env.state.createDirectoryErrors.set("worlds/world-id/sephrals-image-paste-drop/custom", new Error("EEXIST"));
  await __test__.ensureDirectoryExists(foundry.applications.apps.FilePicker.implementation, "worlds/world-id/sephrals-image-paste-drop/custom");
  assert.equal(env.state.createDirectoryCalls.length >= 3, true);

  env.state.createDirectoryErrors.set("worlds/world-id/sephrals-image-paste-drop/custom/deeper", new Error("boom"));
  await assert.rejects(() => __test__.ensureDirectoryExists(foundry.applications.apps.FilePicker.implementation, "worlds/world-id/sephrals-image-paste-drop/custom/deeper"), /boom/);

  env.state.uploadResponse = {};
  await assert.rejects(() => __test__.uploadClipboardFile(createImageFile("image.png"), { targetPath: { directory: "custom", fileName: "target.png" } }), /upload failed/);
  assert.equal(await __test__.findExistingFilePath(foundry.applications.apps.FilePicker.implementation, "target", "file.png"), null);
});

test("action execution and scene or journal helpers cover all variants", async () => {
  const v13Scene = {
    background: { src: "old" },
    updateCalls: [],
    async update(data) {
      this.updateCalls.push(data);
    },
    constructor: { metadata: {} }
  };
  await __test__.applyImageToSceneLevel(v13Scene, { path: "new.png", width: 100, height: 80 });
  assert.equal(v13Scene.updateCalls[0].background.src, "new.png");

  const v14Scene = {
    initialLevel: { toObject: () => ({ _id: "level-1", background: {}, foreground: {} }) },
    updateCalls: [],
    async update(data) {
      this.updateCalls.push(data);
    },
    constructor: { metadata: { defaultLevelId: "level-1" } }
  };
  await __test__.applyImageToSceneLevel(v14Scene, { path: "new.png", width: 100, height: 80 });
  await __test__.applyImageToSceneForeground(v14Scene, { path: "fg.png" });
  assert.equal(__test__.supportsSceneLevels(v14Scene), true);
  assert.equal(v14Scene.updateCalls[0].levels[0].background.src, "new.png");
  assert.equal("initialLevel" in v14Scene.updateCalls[0], false);
  assert.equal(__test__.createDefaultLevelData({ constructor: { metadata: { defaultLevelId: "level-2" } } })._id, "level-2");

  // The viewed level wins over the initial level, other levels are left alone.
  const previousCanvasScene = env.canvas.scene;
  const previousCanvasLevel = env.canvas.level;
  const multiLevelScene = {
    initialLevel: { toObject: () => ({ _id: "ground", background: {}, foreground: {} }) },
    updateCalls: [],
    async update(data) {
      this.updateCalls.push(data);
    },
    constructor: { metadata: { defaultLevelId: "ground" } }
  };
  env.canvas.scene = multiLevelScene;
  env.canvas.level = { id: "upper", toObject: () => ({ _id: "upper", background: {}, foreground: {} }) };
  await __test__.applyImageToSceneForeground(multiLevelScene, { path: "upper-fg.png" });
  assert.deepEqual(multiLevelScene.updateCalls[0].levels.map((level) => level._id), ["upper"]);
  assert.equal(multiLevelScene.updateCalls[0].levels[0].foreground.src, "upper-fg.png");
  assert.equal("initialLevel" in multiLevelScene.updateCalls[0], false);
  assert.deepEqual(__test__.getViewedLevelIds(multiLevelScene), ["upper"]);
  assert.equal(__test__.getViewedLevelIds(v13Scene), null);

  // A v14 scene without any level gets the default level and points its initial level at it.
  const emptyScene = { updateCalls: [], async update(data) { this.updateCalls.push(data); }, constructor: { metadata: { defaultLevelId: "level-0" } } };
  env.canvas.scene = null;
  await __test__.applyImageToSceneForeground(emptyScene, { path: "fg.png" });
  assert.equal(emptyScene.updateCalls[0].initialLevel, "level-0");
  env.canvas.scene = previousCanvasScene;
  env.canvas.level = previousCanvasLevel;

  env.canvas.ready = true;
  env.canvas.scene = {
    id: "scene-1",
    name: "Scene One",
    background: {},
    constructor: { metadata: {} },
    updateCalls: [],
    async update(data) {
      this.updateCalls.push(data);
    },
    async createEmbeddedDocuments(_type, docs) {
      this.tileDocs = docs;
      return [{ name: docs[0].name }];
    }
  };
  const createdScene = await __test__.createSceneFromImage({ name: "Scene", path: "a.png", width: 100, height: 50, activateScene: true, navigation: false });
  assert.equal(createdScene.name, "Scene");

  const originalSceneCreate = globalThis.Scene.create;
  globalThis.Scene.create = async (data) => ({
    ...data,
    name: data.name,
    active: false,
    async update() {},
    async activate() {
      this.activated = true;
    },
    constructor: { metadata: {} }
  });
  const activatedScene = await __test__.createSceneFromImage({ name: "Needs Activate", path: "a.png", width: 100, height: 50, activateScene: true, navigation: false });
  assert.equal(activatedScene.activated, true);
  globalThis.Scene.create = originalSceneCreate;

  await __test__.updateCurrentSceneBackground({ path: "b.png", width: 90, height: 60 });
  await __test__.updateCurrentSceneForeground({ path: "c.png" });
  const tile = await __test__.createTileFromImage({ name: "Tile", path: "tile.png", width: 400, height: 200 }, { fitToScene: true });
  assert.equal(tile.name, "Tile");
  assert.deepEqual(__test__.fitDimensions(1000, 200, 400, 100), { width: 400, height: 80 });
  const journal = await __test__.createJournalEntryFromImage({ name: "Journal", path: "journal.png" });
  assert.equal(journal.name, "Journal");
  __test__.shareImageToPlayers("share.png", "Shared");
  assert.equal(env.state.showImageCalls.length, 1);

  __test__.openImagePreview("preview.png", "Preview", { revokeOnClose: "blob:2" });
  const popout = env.state.imagePopouts[0];
  popout.trigger("render");
  popout.trigger("close");
  assert.equal(env.state.revokedUrls.includes("blob:2"), true);

  await __test__.executeAction({ action: __test__.ACTIONS.SCENE_BACKGROUND, name: "Scene Action", path: "scene.png", width: 100, height: 60, activateScene: false, navigation: true, shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.SCENE_BACKGROUND_CURRENT, name: "Scene Current", path: "current.png", width: 100, height: 60, shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.SCENE_FOREGROUND_CURRENT, name: "Foreground Current", path: "fg.png", shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.TILE_CENTERED, name: "Tile Centered", path: "tile.png", width: 100, height: 60, shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.TILE_FIT, name: "Tile Fit", path: "tile-fit.png", width: 100, height: 60, shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.UPLOAD_DIRECTORY, path: "up.png", name: "Upload", shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.SHARE_IMAGE, path: "share.png", name: "Share", shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.PREVIEW_ONLY, path: "preview.png", name: "Preview", temporaryObjectUrl: "blob:3", shareToPlayers: false });
  await __test__.executeAction({ action: __test__.ACTIONS.JOURNAL_IMAGE, path: "journal.png", name: "Journal", shareToPlayers: true });
  await assert.rejects(() => __test__.executeAction({ action: "unknown", shareToPlayers: false }), /unsupported action/);

  env.canvas.ready = false;
  env.canvas.scene = null;
  await assert.rejects(() => __test__.updateCurrentSceneBackground({ path: "x.png", width: 10, height: 10 }), /no scene/);
  await assert.rejects(() => __test__.updateCurrentSceneForeground({ path: "x.png" }), /no scene/);
  await assert.rejects(() => __test__.createTileFromImage({ name: "Missing", path: "x.png", width: 10, height: 10 }, { fitToScene: false }), /no scene/);
});

test("handleImportedImage covers cancel, remembered action, reusable upload, and preview retention", async () => {
  const file = createImageFile("Picture.png");
  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1", name: "Scene One", constructor: { metadata: {} }, background: {}, async update() {} };

  env.state.dialogWaitResult = null;
  await __test__.handleImportedImage(file);
  assert.equal(env.state.revokedUrls.includes("blob:1"), true);

  env.reset();
  env.state.gm = false;
  env.state.filesUploadPermission = false;
  env.state.settingsValues.set(`sephrals-image-paste-drop.${__test__.ALLOW_PLAYER_TOOL_SETTING}`, true);
  env.state.dialogWaitResult = {
    name: "Player Preview",
    action: __test__.ACTIONS.PREVIEW_ONLY,
    uploadDirectory: "custom",
    shareToPlayers: true,
    activateScene: true,
    navigation: true
  };
  await __test__.handleImportedImage(file);
  assert.equal(env.state.uploadCalls.length, 0);
  assert.equal(env.state.imagePopouts.length, 1);

  env.reset();
  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1", name: "Scene One", constructor: { metadata: {} }, background: {}, async update() {} };
  env.state.dialogWaitResult = {
    name: "Preview",
    action: __test__.ACTIONS.PREVIEW_ONLY,
    uploadDirectory: "custom",
    shareToPlayers: false,
    activateScene: false,
    navigation: false
  };
  await __test__.handleImportedImage(file);
  assert.equal(env.state.revokedUrls.includes("blob:1"), false);

  env.reset();
  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1", name: "Scene One", constructor: { metadata: {} }, background: {}, async update() {} };
  env.state.dialogWaitResult = {
    name: "Upload",
    action: __test__.ACTIONS.UPLOAD_DIRECTORY,
    uploadDirectory: "custom",
    shareToPlayers: false,
    activateScene: false,
    navigation: false
  };
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/custom/uploaded.png" };
  await __test__.handleImportedImage(file);
  assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.LAST_ACTION_SETTING), true);
  assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.DEFAULT_UPLOAD_DIRECTORY_SETTING), true);
});

function setSetting(key, value) {
  env.state.settingsValues.set(`sephrals-image-paste-drop.${key}`, value);
}

function enablePlayerTargets(...actions) {
  env.state.gm = false;
  env.state.userId = "player-user";
  setSetting(__test__.ALLOW_PLAYER_TOOL_SETTING, true);
  setSetting(__test__.PLAYER_ACTIONS_SETTING, new Set(actions));
}

const PLAYER_FOLDER = "worlds/world-id/sephrals-image-paste-drop/clipboard-images/players";

test("player targets need the GM whitelist and the matching Foundry permissions", () => {
  const { ACTIONS } = __test__;
  env.state.gm = false;
  assert.deepEqual(__test__.getPermittedActions(), []);

  enablePlayerTargets(...__test__.PLAYER_SELECTABLE_ACTIONS, ACTIONS.SCENE_BACKGROUND, "bogus");
  assert.deepEqual([...__test__.getPlayerActionWhitelist()], [...__test__.PLAYER_SELECTABLE_ACTIONS]);

  env.state.filesUploadPermission = false;
  assert.deepEqual(__test__.getPermittedActions(), [ACTIONS.PREVIEW_ONLY]);
  assert.equal(__test__.canUserShareImages(), false);

  env.state.filesUploadPermission = true;
  // A page in a journal entry the player owns needs no permission to create journal entries
  const uploadTargets = [ACTIONS.JOURNAL_PAGE, ACTIONS.TOKEN_IMAGE, ACTIONS.ACTOR_PORTRAIT, ACTIONS.ITEM_IMAGE, ACTIONS.CHAT_IMAGE,
    ACTIONS.UPLOAD_DIRECTORY, ACTIONS.SHARE_IMAGE, ACTIONS.PREVIEW_ONLY];
  assert.deepEqual(__test__.getPermittedActions(), uploadTargets);
  env.state.permissions.JOURNAL_CREATE = true;
  assert.deepEqual(__test__.getPermittedActions(), [ACTIONS.JOURNAL_IMAGE, ...uploadTargets]);
  assert.equal(__test__.canUserPerformAction(ACTIONS.SCENE_BACKGROUND), false);
  assert.equal(__test__.canUserPerformAction(ACTIONS.TILE_FIT), false);
  assert.equal(__test__.canUserPerformAction(ACTIONS.MAP_PIN), false);
  assert.equal(__test__.canUserPerformAction(ACTIONS.TILE_IMAGE), false);

  setSetting(__test__.PLAYER_ACTIONS_SETTING, [ACTIONS.JOURNAL_IMAGE]);
  assert.deepEqual(__test__.getPermittedActions(), [ACTIONS.JOURNAL_IMAGE, ACTIONS.PREVIEW_ONLY]);

  const journalDecision = __test__.normalizeActionDecision({ name: "Clip", action: ACTIONS.JOURNAL_IMAGE, uploadDirectory: "custom", shareToPlayers: true });
  assert.equal(journalDecision.action, ACTIONS.JOURNAL_IMAGE);
  assert.equal(journalDecision.uploadDirectory, __test__.PLAYER_UPLOAD_DIRECTORY);
  assert.equal(journalDecision.shareToPlayers, false);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TILE_FIT }).action, ACTIONS.PREVIEW_ONLY);

  setSetting(__test__.PLAYER_ACTIONS_SETTING, new Set([ACTIONS.JOURNAL_IMAGE, ACTIONS.SHARE_IMAGE]));
  assert.equal(__test__.normalizeActionDecision({ name: "Clip", action: ACTIONS.JOURNAL_IMAGE, shareToPlayers: true }).shareToPlayers, true);
});

test("player uploads go into the prepared folder without creating directories", async () => {
  enablePlayerTargets(__test__.ACTIONS.UPLOAD_DIRECTORY);
  env.state.uploadResponse = { path: `${PLAYER_FOLDER}/hash.png` };

  assert.equal(await __test__.uploadClipboardFile(createImageFile("image.png"), { directory: "custom" }), `${PLAYER_FOLDER}/hash.png`);
  assert.equal(env.state.createDirectoryCalls.length, 0);
  assert.equal(env.state.browseCalls.length, 0);
  assert.equal(env.state.uploadCalls[0].target, PLAYER_FOLDER);

  env.state.permissions.FILES_BROWSE = true;
  await __test__.uploadClipboardFile(createImageFile("image.png"));
  assert.equal(env.state.browseCalls.length, 1);

  env.state.uploadResponse = false;
  await assert.rejects(() => __test__.uploadClipboardFile(createImageFile("image.png")), /player upload failed/);

  const failingPicker = { async browse() { throw new Error("no browse permission"); } };
  assert.equal(await __test__.findExistingFilePath(failingPicker, "target", "file.png"), null);
});

test("GM clients prepare the player folders once a player target is enabled", async () => {
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args);

  try {
    await env.hooks.trigger("init");
    await __test__.ensurePlayerStorageDirectories();
    setSetting(__test__.ALLOW_PLAYER_TOOL_SETTING, true);
    await __test__.ensurePlayerStorageDirectories();
    // Without allowed targets only the folder for pasted sounds is prepared
    const audioTargets = env.state.createDirectoryCalls.map((entry) => entry.target);
    assert.equal(audioTargets.includes(`${PLAYER_FOLDER}/audio`), true);
    assert.equal(audioTargets.some((target) => target.endsWith("/shared")), false);
    env.state.createDirectoryCalls = [];

    setSetting(__test__.PLAYER_ACTIONS_SETTING, new Set([__test__.ACTIONS.UPLOAD_DIRECTORY]));
    const playerActions = env.state.registerCalls.find((entry) => entry.key === __test__.PLAYER_ACTIONS_SETTING);
    playerActions.data.onChange();
    await flushPromises();
    const targets = env.state.createDirectoryCalls.map((entry) => entry.target);
    assert.equal(targets.includes(PLAYER_FOLDER), true);
    assert.equal(targets.includes("worlds/world-id/sephrals-image-paste-drop/clipboard-images/shared"), true);

    env.state.createDirectoryCalls = [];
    env.state.gm = false;
    await __test__.ensurePlayerStorageDirectories();
    assert.equal(env.state.createDirectoryCalls.length, 0);

    env.state.gm = true;
    env.state.createDirectoryErrors.set("worlds", new Error("boom"));
    await __test__.ensurePlayerStorageDirectories();
    assert.equal(warnings.length, 1);
  } finally {
    console.warn = originalWarn;
  }
});

test("dialog hides the folder choice for players and sharing unless the GM allows it", () => {
  const { ACTIONS } = __test__;
  enablePlayerTargets(ACTIONS.JOURNAL_IMAGE, ACTIONS.UPLOAD_DIRECTORY);
  env.state.permissions.JOURNAL_CREATE = true;
  setSetting(__test__.DEFAULT_SHARE_SETTING, true);
  assert.equal(__test__.getDialogDefaults().shareToPlayers, false);

  const dialog = createDialogForm();
  __test__.configureDialogForm(dialog.app, __test__.UI_THEMES.SIGNATURE, null);
  dialog.actionField.value = ACTIONS.UPLOAD_DIRECTORY;
  dialog.actionField.fire();
  assert.equal(dialog.uploadRow.hidden, true);
  assert.equal(dialog.uploadField.disabled, true);
  dialog.actionField.value = ACTIONS.JOURNAL_IMAGE;
  dialog.actionField.fire();
  assert.equal(dialog.shareRow.hidden, true);
  assert.equal(dialog.shareField.disabled, true);

  setSetting(__test__.PLAYER_ACTIONS_SETTING, new Set([ACTIONS.JOURNAL_IMAGE, ACTIONS.SHARE_IMAGE]));
  assert.equal(__test__.getDialogDefaults().shareToPlayers, true);
  const sharingDialog = createDialogForm();
  __test__.configureDialogForm(sharingDialog.app, __test__.UI_THEMES.SIGNATURE, null);
  sharingDialog.actionField.value = ACTIONS.JOURNAL_IMAGE;
  sharingDialog.actionField.fire();
  assert.equal(sharingDialog.shareRow.hidden, false);
  assert.equal(sharingDialog.shareField.disabled, false);
});

test("handleImportedImage lets permitted players create and share journal images", async () => {
  const { ACTIONS } = __test__;
  enablePlayerTargets(ACTIONS.JOURNAL_IMAGE, ACTIONS.UPLOAD_DIRECTORY, ACTIONS.SHARE_IMAGE);
  env.state.permissions.JOURNAL_CREATE = true;
  env.state.uploadResponse = { path: `${PLAYER_FOLDER}/hash.png` };
  env.state.dialogWaitResult = { name: "Handout", action: ACTIONS.JOURNAL_IMAGE, uploadDirectory: "elsewhere", shareToPlayers: true, activateScene: false, navigation: false };

  await __test__.handleImportedImage(createImageFile("Handout.png"));
  assert.equal(env.state.createDirectoryCalls.length, 0);
  assert.equal(env.state.uploadCalls[0].target, PLAYER_FOLDER);
  assert.equal(env.state.journalCreates[0].pages[0].src, `${PLAYER_FOLDER}/hash.png`);
  assert.equal(env.state.showImageCalls.length, 1);

  env.state.dialogWaitResult = { name: "Upload", action: ACTIONS.UPLOAD_DIRECTORY, uploadDirectory: "elsewhere", shareToPlayers: false, activateScene: false, navigation: false };
  await __test__.handleImportedImage(createImageFile("Upload.png"));
  assert.equal(env.state.uploadCalls[1].target, PLAYER_FOLDER);
  assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.DEFAULT_UPLOAD_DIRECTORY_SETTING), false);
});

test("dragover leaves images alone for users who may not use the tool", () => {
  env.state.gm = false;
  const dragEvent = {
    target: new TestHTMLElement(),
    dataTransfer: { files: [createImageFile()], items: [], types: [], dropEffect: "" },
    preventDefault() {
      this.prevented = true;
    }
  };
  __test__.onDragOver(dragEvent);
  assert.equal(dragEvent.prevented, undefined);
  assert.equal(dragEvent.dataTransfer.dropEffect, "");
});

test("Follow Foundry uses Foundry's translation for languages the module does not bundle", async () => {
  env.state.fetchImpl = async (url) => ({
    ok: true,
    async json() {
      return /\/de\.json$/.test(String(url)) ? { "SIPD.Dialog.Title": "Bild einfügen" } : { "SIPD.Dialog.Title": "Dialog Title" };
    }
  });
  await __test__.ensureModuleTranslationsLoaded();
  env.game.i18n.lang = "fr";
  env.state.localizations.set("SIPD.Dialog.Title", "Insérer une image");
  setSetting(__test__.UI_LANGUAGE_SETTING, "default");
  assert.equal(__test__.getOverrideLanguage(), null);
  assert.equal(__test__.localize("SIPD.Dialog.Title"), "Insérer une image");

  setSetting(__test__.UI_LANGUAGE_SETTING, "de");
  assert.equal(__test__.localize("SIPD.Dialog.Title"), "Bild einfügen");
});

test("The Forge stores images in the Assets Library and matches absolute asset URLs", async () => {
  globalThis.ForgeVTT = { usingTheForge: true, ASSETS_LIBRARY_URL_PREFIX: "https://assets.forge-vtt.com/" };
  try {
    assert.equal(__test__.isForge(), true);
    assert.equal(__test__.getStorageSource(), "forgevtt");
    assert.equal(__test__.getWorldStorageRoot(), "sephrals-image-paste-drop/world-id");

    const root = "sephrals-image-paste-drop/world-id/custom";
    env.state.uploadResponse = { path: `https://assets.forge-vtt.com/user123/${root}/new.png` };
    const uploaded = await __test__.uploadClipboardFile(createImageFile("image.png"), { directory: "custom" });
    assert.equal(uploaded, env.state.uploadResponse.path);
    assert.deepEqual(env.state.createDirectoryCalls.map((entry) => [entry.source, entry.target]), [["forgevtt", root]]);
    assert.equal(env.state.browseCalls[0].source, "forgevtt");
    assert.equal(env.state.uploadCalls[0].source, "forgevtt");
    assert.equal(env.state.uploadCalls[0].target, root);

    const hashed = await __test__.buildContentAddressedUploadFileName(createImageFile("image.png"));
    env.state.browseResponse = { files: [`https://assets.forge-vtt.com/user123/${root}/${hashed}`] };
    const reused = await __test__.uploadClipboardFile(createImageFile("image.png"), { directory: "custom" });
    assert.equal(reused, `https://assets.forge-vtt.com/user123/${root}/${hashed}`);
    assert.equal(env.state.uploadCalls.length, 1);

    env.state.createDirectoryErrors.set(root, new Error("forge says no"));
    await __test__.ensureDirectoryExists(foundry.applications.apps.FilePicker.implementation, root);
  } finally {
    delete globalThis.ForgeVTT;
  }
  assert.equal(__test__.getStorageSource(), "data");
});

test("a configured storage folder replaces the default root everywhere", async () => {
  setSetting(__test__.STORAGE_FOLDER_SETTING, " /assets/handouts/ ");
  assert.equal(__test__.getConfiguredStorageFolder(), "assets/handouts");
  assert.equal(__test__.getWorldStorageRoot(), "assets/handouts");
  assert.equal(__test__.getRootedStoragePath("clipboard-images/players"), "assets/handouts/clipboard-images/players");
  assert.equal(__test__.normalizeUploadDirectory("assets/handouts/maps"), "maps");

  env.state.uploadResponse = { path: "assets/handouts/maps/x.png" };
  await __test__.uploadClipboardFile(createImageFile("image.png"), { directory: "maps" });
  assert.equal(env.state.uploadCalls[0].source, "data");
  assert.equal(env.state.uploadCalls[0].target, "assets/handouts/maps");
  assert.deepEqual(env.state.createDirectoryCalls.map((entry) => entry.target), ["assets", "assets/handouts", "assets/handouts/maps"]);
});

test("pasted image links run the URL import and other text keeps its normal paste", async () => {
  assert.equal(__test__.parseImageUrl(" https://example.com/maps/Cave.PNG?width=200 "), "https://example.com/maps/Cave.PNG?width=200");
  assert.equal(__test__.parseImageUrl("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(__test__.parseImageUrl("https://example.com/gallery.html"), null);
  assert.equal(__test__.parseImageUrl("https://example.com/a.png\nhttps://example.com/b.png"), null);
  assert.equal(__test__.parseImageUrl("look at https://example.com/a.png"), null);
  assert.equal(__test__.parseImageUrl("ftp://example.com/a.png"), null);
  assert.equal(__test__.parseImageUrl("javascript:alert(1)//.png"), null);
  assert.equal(__test__.parseImageUrl("data:text/html,x.png"), null);
  assert.equal(__test__.parseImageUrl(null), null);
  assert.equal(__test__.extractClipboardImageUrl({ clipboardData: { items: [] } }), null);
  assert.doesNotMatch(__test__.fileNameFromUri("data:image/png;base64,iVBORw0KGgo=", "png"), /base64/);

  const fetched = [];
  env.state.fetchImpl = async (url) => {
    fetched.push(url);
    return { ok: true, blob: async () => new Blob(["img"], { type: "image/webp" }) };
  };
  env.state.dialogWaitResult = { name: "Linked", action: __test__.ACTIONS.PREVIEW_ONLY, shareToPlayers: false, activateScene: false, navigation: false };

  const linkPaste = createPasteEvent("https://example.com/maps/cave.webp");
  await __test__.onPaste(linkPaste);
  assert.equal(linkPaste.prevented, true);
  assert.deepEqual(fetched, ["https://example.com/maps/cave.webp"]);
  assert.equal(env.state.imagePopouts.length, 1);
  assert.equal(env.state.uploadCalls.length, 0);

  const textPaste = createPasteEvent("just some notes");
  await __test__.onPaste(textPaste);
  assert.equal(textPaste.prevented, undefined);

  const input = new TestHTMLElement();
  input.setClosest(() => input);
  const inputPaste = createPasteEvent("https://example.com/maps/cave.webp", { target: input });
  await __test__.onPaste(inputPaste);
  assert.equal(inputPaste.prevented, undefined);

  // Image data in the clipboard wins over a copied link
  await __test__.onPaste(createPasteEvent("https://example.com/other.png", { file: createImageFile() }));
  assert.equal(fetched.length, 1);
  assert.equal(env.state.imagePopouts.length, 2);

  setSetting(__test__.ENABLE_PASTE_SETTING, false);
  const disabledPaste = createPasteEvent("https://example.com/maps/cave.webp");
  await __test__.onPaste(disabledPaste);
  assert.equal(disabledPaste.prevented, undefined);
});

test("an image URL that cannot be downloaded can be linked for journal pages, sharing, and the preview", async () => {
  const { ACTIONS } = __test__;
  env.canvas.ready = true;
  env.canvas.scene = { id: "scene-1", name: "Scene One", constructor: { metadata: {} } };

  const remoteChoices = __test__.getActionChoices({ remoteUrl: true });
  // Without a selected token or character the portrait target stays unavailable, item and journal page targets only
  // exist for a drop onto an item or journal sheet
  assert.deepEqual(remoteChoices.filter((choice) => !choice.disabled).map((choice) => choice.value),
    __test__.REMOTE_URL_ACTIONS.filter((action) => (action !== ACTIONS.ACTOR_PORTRAIT) && !__test__.CONTEXT_ACTIONS.includes(action)));
  assert.equal(__test__.getActionChoices().find((choice) => choice.value === ACTIONS.TILE_CENTERED).disabled, false);
  assert.equal(__test__.getDialogDefaults({ remoteUrl: true }).action, ACTIONS.JOURNAL_IMAGE);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TILE_CENTERED }, { remoteUrl: true }).action, ACTIONS.PREVIEW_ONLY);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.UPLOAD_DIRECTORY }, { remoteUrl: true }).action, ACTIONS.PREVIEW_ONLY);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE }, { remoteUrl: true }).action, ACTIONS.JOURNAL_IMAGE);
  assert.equal(__test__.getUrlHostLabel("https://images.example.com/a.png"), "images.example.com");
  assert.equal(__test__.getUrlHostLabel("not a url"), "not a url");
  assert.equal(__test__.createFetchFailedError("https://x.test/a.png").remoteUrl, "https://x.test/a.png");

  const url = "https://images.example.com/maps/cave.png";
  const dialogs = [];
  env.state.fetchImpl = async () => {
    throw new TypeError("Failed to fetch");
  };
  env.state.dialogWaitResult = (options) => {
    dialogs.push(options);
    if ( options.buttons[0].action === "useUrl" ) return options.buttons[0].callback();
    return { name: "Linked Map", action: ACTIONS.JOURNAL_IMAGE, shareToPlayers: true, activateScene: false, navigation: false };
  };

  const linkPaste = createPasteEvent(url);
  await __test__.onPaste(linkPaste);
  assert.equal(linkPaste.prevented, true);
  assert.equal(dialogs.length, 2);
  assert.match(dialogs[0].content, /images\.example\.com/);
  assert.match(dialogs[1].content, /SIPD\.Dialog\.PreviewBadgeLinked/);
  assert.match(dialogs[1].content, /value="tile-centered" disabled/);
  assert.match(dialogs[1].content, /value="journal-image" selected/);
  assert.equal(env.state.uploadCalls.length, 0);
  assert.equal(env.state.objectUrls.length, 0);
  assert.equal(env.state.journalCreates[0].pages[0].src, url);
  assert.deepEqual(env.state.showImageCalls.map((call) => call.path), [url]);
  assert.equal(env.state.notifications.error.length, 0);

  // A failing HTTP response offers the link too, and declining it ends quietly
  env.reset();
  dialogs.length = 0;
  env.state.fetchImpl = async () => ({ ok: false });
  env.state.dialogWaitResult = (options) => {
    dialogs.push(options);
    return null;
  };
  const uriDrop = {
    target: new TestHTMLElement(),
    dataTransfer: { files: [], items: [], types: ["text/uri-list"], getData: (type) => type === "text/uri-list" ? url : "" },
    preventDefault() {},
    stopPropagation() {}
  };
  await __test__.onDrop(uriDrop);
  assert.equal(dialogs.length, 1);
  assert.equal(env.state.journalCreates.length, 0);
  assert.equal(env.state.notifications.error.length, 0);

  // A link the browser cannot show either ends with an error and no offer
  dialogs.length = 0;
  env.state.imageBehavior.error = true;
  await __test__.onDrop(uriDrop);
  assert.equal(dialogs.length, 0);
  assert.equal(env.state.notifications.error.at(-1), "error drop fetch failed");
});

test("tiles dropped on the canvas are centered on the drop point inside the scene", async () => {
  const { ACTIONS } = __test__;
  const board = new TestHTMLElement();
  const scene = {
    id: "scene-1",
    name: "Scene One",
    constructor: { metadata: {} },
    tileDocs: [],
    async createEmbeddedDocuments(_type, docs) {
      this.tileDocs.push(...docs);
      return [{ name: docs[0].name }];
    }
  };
  env.canvas.ready = true;
  env.canvas.scene = scene;
  env.canvas.app = { view: board };
  env.canvas.canvasCoordinatesFromClient = ({ x, y }) => ({ x: x * 2, y: y * 2 });

  try {
    assert.deepEqual(__test__.getCanvasDropPoint({ target: board, clientX: 150, clientY: 100, shiftKey: false }), { x: 300, y: 200, sceneId: "scene-1", snap: true });
    assert.equal(__test__.getCanvasDropPoint({ target: board, clientX: 1, clientY: 1, shiftKey: true }).snap, false);
    assert.equal(__test__.getCanvasDropPoint({ target: new TestHTMLElement(), clientX: 1, clientY: 1 }), null);

    // v13: x/y is the top-left corner
    const rect = { x: 100, y: 100, width: 1000, height: 800 };
    const size = { width: 200, height: 100 };
    assert.equal(__test__.tilesUseAnchorPosition(), false);
    assert.deepEqual(__test__.getTilePosition(size, rect), { x: 500, y: 450 });
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 400, y: 300 }), { x: 300, y: 250 });
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 120, y: 880 }), { x: 100, y: 800 });
    assert.deepEqual(__test__.getTilePosition({ width: 1200, height: 100 }, rect, { x: 400, y: 300 }), { x: 0, y: 250 });
    env.canvas.tiles = { getSnappedPoint: ({ x, y }) => ({ x: Math.round(x / 50) * 50, y: Math.round(y / 50) * 50 }) };
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 433, y: 318, snap: true }), { x: 350, y: 250 });
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 433, y: 318, snap: false }), { x: 333, y: 268 });
    assert.equal(__test__.clampSpan(-50, 100, 0, 1000), 0);
    assert.equal(__test__.clampSpan(950, 100, 0, 1000), 900);

    // v14: x/y is the texture anchor, the tile center by default, and Foundry snaps that point
    env.game.release = { generation: 14 };
    assert.equal(__test__.tilesUseAnchorPosition(), true);
    assert.deepEqual(__test__.getTilePosition(size, rect), { x: 600, y: 500 });
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 433, y: 318, snap: true }), { x: 450, y: 300 });
    assert.deepEqual(__test__.getTilePosition(size, rect, { x: 120, y: 880 }), { x: 200, y: 850 });
    delete env.game.release;
    delete env.canvas.tiles;

    // The sceneRect of the stub canvas is 1000 x 800 at 0,0
    const dropPoint = { x: 400, y: 300, sceneId: "scene-1", snap: false };
    await __test__.createTileFromImage({ name: "Dropped", path: "a.png", width: 200, height: 100, dropPoint }, { fitToScene: false });
    await __test__.createTileFromImage({ name: "Fitted", path: "a.png", width: 200, height: 100, dropPoint }, { fitToScene: true });
    await __test__.createTileFromImage({ name: "Elsewhere", path: "a.png", width: 200, height: 100, dropPoint: { ...dropPoint, sceneId: "scene-2" } }, { fitToScene: false });
    assert.deepEqual(scene.tileDocs.map((doc) => [doc.x, doc.y]), [[300, 250], [400, 350], [400, 350]]);

    // Full drop on the board: Shift skips snapping, a paste keeps the scene center
    scene.tileDocs = [];
    env.canvas.tiles = { getSnappedPoint: () => ({ x: 0, y: 0 }) };
    env.state.imageBehavior = { width: 200, height: 100, error: false };
    env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/clipboard-images/tile.png" };
    env.state.dialogWaitResult = { name: "Dropped", action: ACTIONS.TILE_CENTERED, uploadDirectory: "custom", shareToPlayers: false, activateScene: false, navigation: false };
    await __test__.onDrop({
      target: board,
      clientX: 200,
      clientY: 150,
      shiftKey: true,
      dataTransfer: { files: [createImageFile()], items: [], types: [], getData: () => "" },
      preventDefault() {},
      stopPropagation() {}
    });
    await __test__.onPaste(createPasteEvent("", { file: createImageFile() }));
    assert.deepEqual(scene.tileDocs.map((doc) => [doc.x, doc.y]), [[300, 250], [400, 350]]);
    assert.equal(scene.tileDocs[0].texture.src, env.state.uploadResponse.path);
  } finally {
    delete env.canvas.app;
    delete env.canvas.canvasCoordinatesFromClient;
    delete env.canvas.tiles;
    delete env.game.release;
  }
});
function batchForm(values) {
  return {
    form: {
      elements: {
        name: { value: values.name ?? "Batch" },
        action: { value: values.action },
        uploadDirectory: { value: values.uploadDirectory ?? "custom" },
        navigation: { checked: Boolean(values.navigation) },
        chatMode: { value: values.chatMode ?? "current" },
        ...("optimize" in values ? { optimize: { checked: values.optimize } } : {})
      }
    }
  };
}

// Runs the batch dialog callback, or returns the plain decision for the single image dialog
function answerDialogs(batchValues, singleDecision = null) {
  const dialogs = [];
  env.state.dialogWaitResult = (options) => {
    dialogs.push(options);
    if ( /sipd-batch-grid/.test(options.content) ) return options.buttons[0].callback(null, batchForm(batchValues));
    return singleDecision;
  };
  return dialogs;
}

function createBatchScene(extra = {}) {
  return {
    id: "scene-1",
    name: "Scene One",
    constructor: { metadata: {} },
    tileDocs: [],
    notes: [],
    async createEmbeddedDocuments(type, docs) {
      if ( type === "Note" ) this.notes.push(...docs);
      else this.tileDocs.push(...docs);
      return docs;
    },
    ...extra
  };
}

test("pasting several images opens the batch dialog and creates one journal entry with a page each", async () => {
  const { BATCH_ACTIONS } = __test__;
  const dialogs = answerDialogs({ name: "Handouts", action: BATCH_ACTIONS.JOURNAL_PAGES });
  let upload = 0;
  env.state.uploadResponse = null;
  const originalUpload = foundry.applications.apps.FilePicker.implementation.upload;
  foundry.applications.apps.FilePicker.implementation.upload = async (source, target, file) => {
    env.state.uploadCalls.push({ source, target, file });
    upload += 1;
    return { path: `${target}/${upload}.png` };
  };

  try {
    const event = {
      target: new TestHTMLElement(),
      clipboardData: {
        items: [
          { kind: "file", type: "image/png", getAsFile: () => createImageFile("cave.png", "image/png", "one") },
          { kind: "string", type: "text/plain", getAsFile: () => null },
          { kind: "file", type: "image/png", getAsFile: () => createImageFile("image.png", "image/png", "two") }
        ],
        getData: () => ""
      },
      preventDefault() {
        this.prevented = true;
      },
      stopPropagation() {}
    };
    await __test__.onPaste(event);

    assert.equal(event.prevented, true);
    assert.equal(dialogs.length, 1);
    assert.match(dialogs[0].content, /data-batch-thumb="1"/);
    assert.match(dialogs[0].content, /value="batch-journal-pages" selected/);
    assert.equal(env.state.uploadCalls.length, 2);
    const entry = env.state.journalCreates[0];
    assert.equal(entry.name, "Handouts");
    assert.deepEqual(entry.pages.map((page) => [page.name, page.src, page.sort]), [
      ["cave", "worlds/world-id/sephrals-image-paste-drop/custom/1.png", 100000],
      ["Handouts 2", "worlds/world-id/sephrals-image-paste-drop/custom/2.png", 200000]
    ]);
    assert.deepEqual(env.state.revokedUrls, ["blob:1", "blob:2"]);
    assert.equal(env.state.settingWrites.find((entry) => entry.key === __test__.LAST_BATCH_ACTION_SETTING).value, BATCH_ACTIONS.JOURNAL_PAGES);
  } finally {
    foundry.applications.apps.FilePicker.implementation.upload = originalUpload;
  }
});

test("batch dialog wiring shows thumbnails and the options of the chosen target", () => {
  const { ACTIONS } = __test__;
  const form = new TestHTMLElement();
  const thumbs = [new TestHTMLElement(), new TestHTMLElement()];
  const rows = { uploadDirectory: new TestHTMLElement(), chatMode: new TestHTMLElement(), navigation: new TestHTMLElement() };
  const actionField = { value: ACTIONS.UPLOAD_DIRECTORY, listeners: [], addEventListener(_type, handler) { this.listeners.push(handler); } };
  form.elements = { action: actionField };
  thumbs.forEach((thumb, index) => form.setQuerySelector(`[data-batch-thumb="${index}"]`, thumb));
  for ( const [key, row] of Object.entries(rows) ) form.setQuerySelector(`[data-option-row="${key}"]`, row);
  const element = new TestHTMLElement();
  element.setQuerySelector("form", form);

  const optimizeNotes = [new TestHTMLElement()];
  const optimizeField = { checked: true, listeners: [], addEventListener(_type, handler) { this.listeners.push(handler); } };
  form.elements.optimize = optimizeField;
  form.setQuerySelectorAll("[data-optimize-thumb]", optimizeNotes);

  __test__.configureBatchDialogForm({ element, position: {} }, __test__.UI_THEMES.FOUNDRY, [{ objectUrl: "blob:a" }, { objectUrl: "blob:b" }]);
  assert.deepEqual(thumbs.map((thumb) => thumb.src), ["blob:a", "blob:b"]);
  // The size below a thumbnail hides while the batch checkbox is unchecked
  assert.equal(optimizeNotes[0].hidden, false);
  optimizeField.checked = false;
  optimizeField.listeners[0]();
  assert.equal(optimizeNotes[0].hidden, true);
  assert.equal(element.classList.contains("sipd-batch-dialog"), true);
  assert.deepEqual([rows.uploadDirectory.hidden, rows.chatMode.hidden, rows.navigation.hidden], [false, true, true]);

  actionField.value = ACTIONS.SCENE_BACKGROUND;
  actionField.listeners[0]();
  assert.deepEqual([rows.uploadDirectory.hidden, rows.chatMode.hidden, rows.navigation.hidden], [true, true, false]);
  actionField.value = ACTIONS.CHAT_IMAGE;
  actionField.listeners[0]();
  assert.deepEqual([rows.uploadDirectory.hidden, rows.chatMode.hidden, rows.navigation.hidden], [true, false, true]);
});

test("batch targets follow the player permissions and the scene state", () => {
  const { ACTIONS, BATCH_ACTIONS } = __test__;
  const values = () => __test__.getBatchActionChoices().map((choice) => [choice.value, choice.disabled]);
  assert.deepEqual(values(), [
    [BATCH_ACTIONS.JOURNAL_PAGES, false],
    [BATCH_ACTIONS.TILE_GRID, true],
    [ACTIONS.JOURNAL_IMAGE, false],
    [ACTIONS.SCENE_BACKGROUND, false],
    [ACTIONS.CHAT_IMAGE, false],
    [ACTIONS.UPLOAD_DIRECTORY, false]
  ]);
  assert.equal(__test__.normalizeBatchDecision({ action: BATCH_ACTIONS.TILE_GRID }), null);
  assert.equal(__test__.normalizeBatchDecision(null), null);
  assert.deepEqual(__test__.normalizeBatchDecision({ name: " ", action: ACTIONS.CHAT_IMAGE, chatMode: "public", navigation: true, uploadDirectory: "x" }).chatMode, "public");
  assert.equal(__test__.normalizeBatchDecision({ action: ACTIONS.SCENE_BACKGROUND, navigation: true }).navigation, true);

  enablePlayerTargets(ACTIONS.JOURNAL_IMAGE, ACTIONS.CHAT_IMAGE);
  assert.deepEqual(values(), [[ACTIONS.CHAT_IMAGE, false]]);
  assert.equal(__test__.normalizeBatchDecision({ action: ACTIONS.CHAT_IMAGE, uploadDirectory: "elsewhere" }).uploadDirectory, __test__.PLAYER_UPLOAD_DIRECTORY);
  env.state.permissions.JOURNAL_CREATE = true;
  assert.equal(values()[0][0], BATCH_ACTIONS.JOURNAL_PAGES);

  // A player without upload permission gets no batch target at all
  env.state.filesUploadPermission = false;
  assert.deepEqual(values(), []);
});

test("a batch without any usable target warns and a batch of failing links falls back to one image", async () => {
  enablePlayerTargets();
  await __test__.handleImportedBatch([createImageFile("a.png", "image/png", "a"), createImageFile("b.png", "image/png", "b")]);
  assert.equal(env.state.notifications.warn.at(-1), "SIPD.Notification.BatchUnavailable");
  assert.equal(env.state.lastDialogOptions, null);
  assert.deepEqual(env.state.revokedUrls, ["blob:1", "blob:2"]);

  env.reset();
  const fetched = [];
  env.state.fetchImpl = async (url) => {
    fetched.push(url);
    if ( url.includes("broken") ) return { ok: false };
    return { ok: true, blob: async () => new Blob(["img"], { type: "image/png" }) };
  };
  const dialogs = answerDialogs({}, { name: "Single", action: __test__.ACTIONS.PREVIEW_ONLY });
  await __test__.onDrop({
    target: new TestHTMLElement(),
    dataTransfer: {
      files: [],
      items: [],
      types: ["text/uri-list"],
      getData: (type) => type === "text/uri-list" ? "https://a.test/broken.png\nhttps://a.test/fine.png" : ""
    },
    preventDefault() {},
    stopPropagation() {}
  });
  assert.deepEqual(fetched, ["https://a.test/broken.png", "https://a.test/fine.png"]);
  assert.equal(env.state.notifications.warn.at(-1), "SIPD.Notification.BatchSkipped");
  assert.equal(dialogs.length, 1);
  assert.doesNotMatch(dialogs[0].content, /sipd-batch-grid/);
  assert.equal(env.state.imagePopouts.length, 1);

  env.state.fetchImpl = async () => ({ ok: false });
  await assert.rejects(() => __test__.importImageBatch(["https://a.test/x.png", "https://a.test/y.png"]), /drop fetch failed/);
});

test("a batch of files with only one readable image opens the single image dialog", async () => {
  env.state.imageBehavior.failSources = ["blob:1"];
  const dialogs = answerDialogs({}, { name: "Single", action: __test__.ACTIONS.PREVIEW_ONLY });
  await __test__.handleImportedBatch([createImageFile("broken.png", "image/png", "x"), createImageFile("fine.png", "image/png", "y")]);
  assert.equal(env.state.notifications.warn.at(-1), "SIPD.Notification.BatchSkipped");
  assert.equal(dialogs.length, 1);
  assert.doesNotMatch(dialogs[0].content, /sipd-batch-grid/);
  assert.equal(env.state.imagePopouts.length, 1);
  // The object URLs of the batch are released, the preview keeps its own
  assert.equal(env.state.revokedUrls.includes("blob:2"), true);
});

test("several pasted image links become a batch, mixed text stays a normal paste", async () => {
  assert.deepEqual(__test__.extractClipboardImageUrls(createPasteEvent("https://a.test/1.png\nhttps://a.test/2.webp")), ["https://a.test/1.png", "https://a.test/2.webp"]);
  assert.deepEqual(__test__.extractClipboardImageUrls(createPasteEvent("https://a.test/1.png\nnotes")), []);
  assert.deepEqual(__test__.extractDroppedImageUrls({ getData: () => "https://a.test/1.png\n#c\nhttps://a.test/2.png" }), ["https://a.test/1.png", "https://a.test/2.png"]);
  const files = [createImageFile("a.png"), new File(["t"], "notes.txt", { type: "text/plain" }), createImageFile("b.png")];
  assert.deepEqual(__test__.extractDroppedImageFiles({ items: [], files }).map((file) => file.name), ["a.png", "b.png"]);
  assert.equal(__test__.collectImageFiles(null).length, 0);

  const dialogs = answerDialogs({ action: __test__.ACTIONS.UPLOAD_DIRECTORY, uploadDirectory: "maps" });
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/maps/x.png" };
  const paste = createPasteEvent("https://a.test/1.png\nhttps://a.test/2.png");
  await __test__.onPaste(paste);
  assert.equal(paste.prevented, true);
  assert.equal(dialogs.length, 1);
  assert.equal(env.state.uploadCalls.length, 2);
  assert.equal(env.state.uploadCalls[0].target, "worlds/world-id/sephrals-image-paste-drop/maps");
  assert.equal(env.state.notifications.info.at(-1), "SIPD.Notification.BatchUploaded");
  assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.DEFAULT_UPLOAD_DIRECTORY_SETTING && entry.value === "maps"), true);
});

test("dropped text without a link is left to Foundry", async () => {
  let prevented = false;
  let fetched = false;
  env.state.fetchImpl = async () => { fetched = true; return { ok: false }; };
  await __test__.onDrop({
    target: new TestHTMLElement(),
    dataTransfer: { files: [], items: [], types: ["text/plain", "text/html"], getData: (type) => type === "text/plain" ? "hello world" : (type === "text/html" ? "<b>hello</b> world" : "") },
    preventDefault() { prevented = true; },
    stopPropagation() {}
  });
  assert.equal(prevented, false);
  assert.equal(fetched, false);
  assert.equal(env.state.notifications.error.length, 0);
});

test("the same image link pasted on two lines is imported as one image", async () => {
  const fetched = [];
  env.state.fetchImpl = async (url) => {
    fetched.push(url);
    return { ok: true, blob: async () => new Blob(["img"], { type: "image/png" }) };
  };
  const dialogs = answerDialogs({}, { name: "Single", action: __test__.ACTIONS.PREVIEW_ONLY });
  const paste = createPasteEvent("https://a.test/1.png\nhttps://a.test/1.png");
  await __test__.onPaste(paste);
  assert.equal(paste.prevented, true);
  assert.deepEqual(fetched, ["https://a.test/1.png"]);
  assert.equal(dialogs.length, 1);
  assert.doesNotMatch(dialogs[0].content, /sipd-batch-grid/);
  assert.equal(env.state.notifications.error.length, 0);
  assert.equal(env.state.imagePopouts.length, 1);
});

test("a batch dropped on the canvas becomes a tile grid around the drop point on the viewed level", async () => {
  const board = new TestHTMLElement();
  const scene = createBatchScene({ constructor: { metadata: { defaultLevelId: "ground" } } });
  env.canvas.ready = true;
  env.canvas.scene = scene;
  env.canvas.level = { id: "upper" };
  env.canvas.app = { view: board };
  env.canvas.canvasCoordinatesFromClient = ({ x, y }) => ({ x, y });
  env.canvas.dimensions.size = 50;
  env.state.imageBehavior = { width: 200, height: 100, error: false };
  env.state.uploadResponse = { path: "tile.png" };
  answerDialogs({ action: __test__.BATCH_ACTIONS.TILE_GRID });

  try {
    await __test__.onDrop({
      target: board,
      clientX: 500,
      clientY: 400,
      shiftKey: false,
      dataTransfer: { files: [createImageFile("a.png", "image/png", "a"), createImageFile("b.png", "image/png", "b")], items: [], types: [], getData: () => "" },
      preventDefault() {},
      stopPropagation() {}
    });
    assert.deepEqual(scene.tileDocs.map((doc) => [doc.name, doc.x, doc.y, doc.width, doc.height]), [["a", 275, 350, 200, 100], ["b", 525, 350, 200, 100]]);
    assert.deepEqual(scene.tileDocs[0].levels, ["upper"]);
    assert.equal(env.state.notifications.info.at(-1), "SIPD.Notification.BatchTilesCreated");
  } finally {
    delete env.canvas.level;
    delete env.canvas.app;
    delete env.canvas.canvasCoordinatesFromClient;
    delete env.canvas.dimensions.size;
  }
});

test("batch targets create one scene, journal entry or chat post per image", async () => {
  const { ACTIONS } = __test__;
  const items = [{ name: "One", path: "1.png", width: 100, height: 50 }, { name: "Two", path: "2.png", width: 80, height: 40 }];

  await __test__.executeBatchAction({ action: ACTIONS.SCENE_BACKGROUND, name: "Maps", navigation: true, items });
  assert.deepEqual(env.state.sceneCreates.map((data) => [data.name, data.active, data.navigation]), [["One", false, true], ["Two", false, true]]);
  assert.deepEqual(env.state.notifications.info, ["SIPD.Notification.BatchScenesCreated"]);

  await __test__.executeBatchAction({ action: ACTIONS.JOURNAL_IMAGE, name: "Maps", items });
  assert.deepEqual(env.state.journalCreates.map((data) => data.pages[0].src), ["1.png", "2.png"]);

  await __test__.executeBatchAction({ action: ACTIONS.CHAT_IMAGE, name: "Maps", chatMode: "public", items });
  assert.match(env.state.chatCreates[0].content, /<img src="1\.png" alt="One"><img src="2\.png" alt="Two">/);

  await assert.rejects(() => __test__.executeBatchAction({ action: "bogus", items }), /unsupported action/);
  await assert.rejects(() => __test__.createTileGrid({ items }), /no scene/);
});

function createTokenScene() {
  const scene = createBatchScene({
    tokenUpdates: [],
    async updateEmbeddedDocuments(type, updates) {
      this.tokenUpdates.push({ type, updates });
      return updates;
    }
  });
  env.canvas.ready = true;
  env.canvas.scene = scene;
  return scene;
}

function createActor(id, { owner = true } = {}) {
  return {
    id,
    uuid: `Actor.${id}`,
    name: `Actor ${id}`,
    isOwner: owner,
    updates: [],
    async update(data) {
      this.updates.push(data);
    }
  };
}

test("token images change the selected tokens and the prototype of linked ones", async () => {
  const { ACTIONS } = __test__;
  const scene = createTokenScene();
  const hero = createActor("hero");
  const goblin = createActor("goblin", { owner: false });
  env.canvas.tokens = {
    controlled: [
      { document: { id: "t1", isOwner: true, actorLink: true }, actor: hero },
      { document: { id: "t2", isOwner: false, actorLink: false }, actor: goblin }
    ]
  };

  try {
    assert.equal(__test__.isActionAvailable(ACTIONS.TOKEN_IMAGE), true);
    await __test__.executeAction({ action: ACTIONS.TOKEN_IMAGE, path: "token.webp", name: "Token", prototypeToken: true });
    assert.deepEqual(scene.tokenUpdates[0], { type: "Token", updates: [{ _id: "t1", "texture.src": "token.webp" }, { _id: "t2", "texture.src": "token.webp" }] });
    assert.deepEqual(hero.updates, [{ "prototypeToken.texture.src": "token.webp" }]);
    assert.deepEqual(goblin.updates, []);

    // Players only change tokens of actors they own, and the prototype only on request
    enablePlayerTargets(ACTIONS.TOKEN_IMAGE);
    hero.updates = [];
    await __test__.updateTokenImages({ path: "mine.png", prototypeToken: false });
    assert.deepEqual(scene.tokenUpdates[1].updates, [{ _id: "t1", "texture.src": "mine.png" }]);
    assert.deepEqual(hero.updates, []);
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, prototypeToken: true }).prototypeToken, true);
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.CHAT_IMAGE, prototypeToken: true }).action, ACTIONS.PREVIEW_ONLY);

    env.canvas.tokens.controlled = [];
    assert.equal(__test__.isActionAvailable(ACTIONS.TOKEN_IMAGE), false);
    await assert.rejects(() => __test__.updateTokenImages({ path: "x.png" }), /SIPD\.Error\.NoToken/);
  } finally {
    delete env.canvas.tokens;
  }
});

test("portraits change the actors of the selected tokens, else the user's character", async () => {
  const { ACTIONS } = __test__;
  createTokenScene();
  const hero = createActor("hero");
  env.canvas.tokens = { controlled: [{ document: { id: "t1", isOwner: true }, actor: hero }, { document: { id: "t2", isOwner: true }, actor: hero }] };
  const originalUser = Object.getOwnPropertyDescriptor(env.game, "user");

  try {
    await __test__.executeAction({ action: ACTIONS.ACTOR_PORTRAIT, path: "portrait.png", name: "Portrait" });
    assert.deepEqual(hero.updates, [{ img: "portrait.png" }]);

    env.canvas.tokens.controlled = [];
    const character = createActor("pc");
    env.game.user.character = character;
    assert.deepEqual(__test__.getEligibleActors(), [character]);
    await __test__.updateActorPortraits({ path: "pc.png" });
    assert.deepEqual(character.updates, [{ img: "pc.png" }]);

    delete env.game.user.character;
    await assert.rejects(() => __test__.updateActorPortraits({ path: "x.png" }), /SIPD\.Error\.NoActor/);
  } finally {
    delete env.canvas.tokens;
    if ( originalUser ) Object.defineProperty(env.game, "user", originalUser);
    delete env.game.user.character;
  }
});

test("chat posts follow the current roll mode in v13 and the message mode in v14", async () => {
  const { ACTIONS } = __test__;
  env.state.coreSettings.rollMode = "blindroll";
  await __test__.executeAction({ action: ACTIONS.CHAT_IMAGE, path: "a.png", name: "A", chatMode: "current" });
  assert.equal(env.state.chatCreates[0].rollMode, "gmroll");
  assert.deepEqual(env.state.chatCreates[0].speaker, { alias: "Speaker" });
  assert.match(env.state.chatCreates[0].content, /sipd-chat-images/);

  await __test__.postImagesToChat([{ path: "b.png", name: "B" }], { chatMode: "public" });
  assert.equal(env.state.chatCreates[1].rollMode, "publicroll");

  env.game.release = { generation: 14 };
  env.state.coreSettings.messageMode = "self";
  try {
    assert.equal(__test__.getCurrentMessageMode(), "self");
    await __test__.postImagesToChat([{ path: "c.png", name: "C" }]);
    assert.equal(env.state.chatCreates[2].messageMode, "self");
    await __test__.postImagesToChat([{ path: "d.png", name: "D" }], { chatMode: "public" });
    assert.equal(env.state.chatCreates[3].messageMode, "public");
  } finally {
    delete env.game.release;
  }
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.CHAT_IMAGE, chatMode: "public" }).chatMode, "public");
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE, chatMode: "public" }).chatMode, "current");
});

test("map pins link a new journal entry at the drop point, snapped and on the viewed level", async () => {
  const { ACTIONS } = __test__;
  const scene = createBatchScene({ constructor: { metadata: { defaultLevelId: "ground" } } });
  env.canvas.ready = true;
  env.canvas.scene = scene;
  env.canvas.level = { id: "upper" };
  env.canvas.notes = { getSnappedPoint: ({ x, y }) => ({ x: Math.round(x / 100) * 100, y: Math.round(y / 100) * 100 }) };
  const originalCreate = JournalEntry.create;
  JournalEntry.create = async (data) => {
    env.state.journalCreates.push(data);
    return { id: "entry-1", name: data.name, pages: { contents: [{ id: "page-1" }] } };
  };

  try {
    await __test__.executeAction({ action: ACTIONS.MAP_PIN, path: "pin.png", name: "Pin", dropPoint: { x: 430, y: 270, sceneId: "scene-1", snap: true } });
    assert.deepEqual(scene.notes[0], { entryId: "entry-1", pageId: "page-1", x: 400, y: 300, levels: ["upper"] });
    assert.equal(env.state.journalCreates[0].pages[0].src, "pin.png");
    assert.deepEqual(env.state.notifications.info, ["SIPD.Notification.MapPinCreated"]);

    await __test__.createMapPinFromImage({ name: "Pasted", path: "p.png" });
    await __test__.createMapPinFromImage({ name: "Free", path: "f.png", dropPoint: { x: 2000, y: 33, sceneId: "scene-1", snap: false } });
    assert.deepEqual(scene.notes.slice(1).map((note) => [note.x, note.y]), [[500, 400], [1000, 33]]);
    assert.equal(__test__.canUserPerformAction(ACTIONS.MAP_PIN), true);
  } finally {
    JournalEntry.create = originalCreate;
    delete env.canvas.level;
    delete env.canvas.notes;
  }
  env.canvas.ready = false;
  await assert.rejects(() => __test__.createMapPinFromImage({ name: "None", path: "x.png" }), /no scene/);
});

test("shared images go to everyone or to the chosen users only", async () => {
  const { ACTIONS } = __test__;
  env.state.users = [
    { id: "gm-user", name: "Gamemaster", active: true },
    { id: "p2", name: "Zora", active: true },
    { id: "p1", name: "Anton", active: true },
    { id: "p3", name: "Offline", active: false }
  ];
  assert.deepEqual(__test__.getShareRecipientChoices(), [{ id: "p1", name: "Anton" }, { id: "p2", name: "Zora" }]);
  assert.match(__test__.recipientsMarkup(__test__.getShareRecipientChoices()), /value="p1"[\s\S]*Anton[\s\S]*value="p2"/);
  assert.match(__test__.recipientsMarkup([]), /SIPD\.Dialog\.RecipientsNone/);

  const form = { querySelectorAll: () => [{ value: "p2" }, { value: "ghost" }] };
  assert.deepEqual(__test__.readCheckedRecipients(form), ["p2", "ghost"]);
  assert.deepEqual(__test__.normalizeActionDecision({ action: ACTIONS.SHARE_IMAGE, recipients: ["p2", "ghost"] }).recipients, ["p2"]);
  assert.deepEqual(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE, recipients: ["p2"], shareToPlayers: false }).recipients, []);
  assert.deepEqual(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE, recipients: ["p2"], shareToPlayers: true }).recipients, ["p2"]);

  await __test__.executeAction({ action: ACTIONS.SHARE_IMAGE, path: "s.png", name: "S", recipients: ["p2"] });
  await __test__.executeAction({ action: ACTIONS.JOURNAL_IMAGE, path: "j.png", name: "J", shareToPlayers: true, recipients: [] });
  assert.deepEqual(env.state.showImageCalls.map((call) => call.options), [
    { title: "S", showTitle: true, users: ["p2"] },
    { title: "J", showTitle: true }
  ]);
});

test("the import dialog shows recipients, prototype and chat options only where they apply", () => {
  const { ACTIONS } = __test__;
  const dialog = createDialogForm();
  const extraRows = { recipients: new TestHTMLElement(), prototypeToken: new TestHTMLElement(), chatMode: new TestHTMLElement() };
  for ( const [key, row] of Object.entries(extraRows) ) dialog.form.setQuerySelector(`[data-option-row="${key}"]`, row);
  const note = new TestHTMLElement();
  dialog.form.setQuerySelector('[data-option-row="optimize"]', note);
  dialog.form.elements.tokenScope = { value: "token", disabled: false };
  dialog.form.elements.chatMode = { value: "current", disabled: false };
  const shareListeners = [];
  dialog.shareField.addEventListener = (_type, handler) => shareListeners.push(handler);

  __test__.configureDialogForm(dialog.app, __test__.UI_THEMES.SIGNATURE, null);
  const visible = () => [extraRows.recipients.hidden, extraRows.prototypeToken.hidden, extraRows.chatMode.hidden].map((hidden) => !hidden);
  assert.deepEqual(visible(), [false, false, false]);

  dialog.shareField.checked = true;
  shareListeners[0]();
  assert.deepEqual(visible(), [true, false, false]);

  dialog.actionField.value = ACTIONS.TOKEN_IMAGE;
  dialog.actionField.fire();
  assert.deepEqual(visible(), [false, true, false]);
  assert.equal(dialog.form.elements.tokenScope.disabled, false);

  dialog.actionField.value = ACTIONS.CHAT_IMAGE;
  dialog.actionField.fire();
  assert.deepEqual(visible(), [false, false, true]);
  assert.equal(note.hidden, false);

  dialog.actionField.value = ACTIONS.SHARE_IMAGE;
  dialog.actionField.fire();
  assert.deepEqual(visible(), [true, false, false]);

  dialog.actionField.value = ACTIONS.PREVIEW_ONLY;
  dialog.actionField.fire();
  assert.equal(note.hidden, true);
});

test("uploads are shrunk and converted to WebP when the settings ask for it, GIFs stay untouched", async () => {
  const { ACTIONS } = __test__;
  setSetting(__test__.CONVERT_WEBP_SETTING, true);
  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 256);
  setSetting(__test__.WEBP_QUALITY_SETTING, 80);
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  const encoded = [];
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      encoded.push({ width, height });
    }
    getContext() {
      return { drawImage() {} };
    }
    async convertToBlob(options) {
      encoded.push(options);
      return new Blob(["w"], { type: "image/webp" });
    }
  };
  env.canvas.ready = true;
  env.canvas.scene = createBatchScene();
  env.state.uploadResponse = { path: "uploaded.webp" };
  env.state.dialogWaitResult = { name: "Shrunk", action: ACTIONS.TILE_CENTERED, uploadDirectory: "custom" };

  try {
    assert.deepEqual(__test__.getImageOptimizationOptions(), { maxSize: 256, webp: true, quality: 80 });
    await __test__.handleImportedImage(createImageFile("Big.png", "image/png", "a png image"));
    assert.match(env.state.lastDialogOptions.content, /name="optimize" checked/);
    // The shrinking and the WebP conversion have a checkbox each, the WebP one starts checked by the setting
    assert.match(env.state.lastDialogOptions.content, /SIPD\.Dialog\.OptimizeScale"|SIPD\.Dialog\.OptimizeScale</);
    assert.match(env.state.lastDialogOptions.content, /name="webp" checked/);
    assert.deepEqual(encoded, [{ width: 256, height: 160 }, { type: "image/webp", quality: 0.8 }]);
    const uploaded = env.state.uploadCalls[0].file;
    assert.equal(uploaded.type, "image/webp");
    assert.match(uploaded.name, /^[a-f0-9]{64}\.webp$/);
    assert.equal(uploaded.name, `${await __test__.hashFileContent(new Blob(["w"]))}.webp`);
    assert.deepEqual([env.canvas.scene.tileDocs[0].width, env.canvas.scene.tileDocs[0].height], [256, 160]);

    encoded.length = 0;
    await __test__.handleImportedImage(createImageFile("Anim.gif", "image/gif", "gif data"));
    assert.equal(encoded.length, 0);
    assert.match(env.state.uploadCalls[1].file.name, /\.gif$/);
    assert.doesNotMatch(env.state.lastDialogOptions.content, /data-option-row="optimize"/);
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("images posted to chat open in a popout on click", () => {
  const image = new TestHTMLElement();
  image.getAttribute = (name) => (name === "src" ? "chat.png" : "Chat Image");
  const html = new TestHTMLElement();
  html.setQuerySelectorAll(".sipd-chat-images img, .sipd-chat-images video", [image]);
  __test__.onRenderChatMessage({}, html);
  image.dispatch("click");
  assert.equal(env.state.imagePopouts[0].config.src, "chat.png");
  assert.equal(env.state.imagePopouts[0].config.window.title, "Chat Image");
  __test__.onRenderChatMessage({}, null);
  assert.equal(__test__.getMaxImageSizeChoices()[0], "SIPD.Settings.MaxImageSize.Off");
  assert.equal(__test__.getMaxImageSizeChoices()[4096], "4096 px");
});

test("the optimize checkbox names size and format and only promises a format change that makes the file smaller", () => {
  const both = { scaled: true, converted: true, width: 2048, height: 1024, format: "WebP", ifSmaller: false };
  const scaleOnly = { scaled: true, converted: false, width: 2048, height: 1024, format: "PNG", ifSmaller: false };
  const formatOnly = { scaled: false, converted: true, width: 300, height: 200, format: "WebP", ifSmaller: true };
  assert.equal(__test__.optimizeLabelText(both), "SIPD.Dialog.OptimizeScaleFormat");
  assert.equal(__test__.optimizeLabelText(scaleOnly), "SIPD.Dialog.OptimizeScale");
  assert.equal(__test__.optimizeLabelText(formatOnly), "SIPD.Dialog.OptimizeFormat");
  assert.equal(__test__.optimizeHintText(both), "SIPD.Dialog.OptimizeHint");
  assert.equal(__test__.optimizeHintText(formatOnly), "SIPD.Dialog.OptimizeHintIfSmaller");

  env.state.localizations.set("SIPD.Dialog.OptimizeScaleFormat", "Save optimized: {width} x {height}, {format}");
  assert.equal(__test__.optimizeLabelText(both), "Save optimized: 2048 x 1024, WebP");
  env.state.localizations.delete("SIPD.Dialog.OptimizeScaleFormat");

  const markup = __test__.optimizeChoiceMarkup(formatOnly);
  assert.match(markup, /data-option-row="optimize"/);
  assert.match(markup, /<input type="checkbox" name="optimize" checked>/);
  assert.equal(__test__.optimizeChoiceMarkup(null), "");
  assert.match(__test__.optimizeChoiceMarkup(both, { label: "A <b>", hint: "B" }), /A &lt;b&gt;/);
});

test("the optimize decision defaults to the settings and only an unchecked box turns it off", () => {
  const { ACTIONS, BATCH_ACTIONS } = __test__;
  assert.equal(__test__.readOptimizeCheckbox({ elements: {} }), true);
  assert.equal(__test__.readOptimizeCheckbox(null), true);
  assert.equal(__test__.readOptimizeCheckbox({ elements: { optimize: { checked: true } } }), true);
  assert.equal(__test__.readOptimizeCheckbox({ elements: { optimize: { checked: false } } }), false);

  assert.equal(__test__.readOptimizeChoice({}), true);
  assert.equal(__test__.readOptimizeChoice({ optimize: "no" }), true);
  assert.equal(__test__.readOptimizeChoice({ optimize: false }), false);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE, optimize: false }).optimize, false);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE }).optimize, true);
  assert.equal(__test__.normalizeBatchDecision({ action: BATCH_ACTIONS.JOURNAL_PAGES, optimize: false }).optimize, false);
  assert.equal(__test__.normalizeBatchDecision({ action: BATCH_ACTIONS.JOURNAL_PAGES }).optimize, true);
});

test("an unchecked optimize box uploads the original file of this import and keeps the settings", async () => {
  const { ACTIONS } = __test__;
  setSetting(__test__.CONVERT_WEBP_SETTING, true);
  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 256);
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  let encodes = 0;
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {} };
    }
    async convertToBlob() {
      encodes += 1;
      return new Blob(["w"], { type: "image/webp" });
    }
  };
  env.canvas.ready = true;
  env.canvas.scene = createBatchScene();
  env.state.uploadResponse = { path: "uploaded.png" };
  env.state.dialogWaitResult = { name: "Original", action: ACTIONS.TILE_CENTERED, uploadDirectory: "custom", optimize: false };

  try {
    await __test__.handleImportedImage(createImageFile("Big.png", "image/png", "a png image"));
    assert.equal(encodes, 0);
    const uploaded = env.state.uploadCalls[0].file;
    assert.equal(uploaded.type, "image/png");
    assert.match(uploaded.name, /\.png$/);
    assert.deepEqual([env.canvas.scene.tileDocs[0].width, env.canvas.scene.tileDocs[0].height], [320, 200]);
    assert.equal(env.state.settingWrites.some((entry) => [__test__.CONVERT_WEBP_SETTING, __test__.MAX_IMAGE_SIZE_SETTING].includes(entry.key)), false);

    // The next import follows the settings again
    env.state.dialogWaitResult = { name: "Shrunk", action: ACTIONS.TILE_CENTERED, uploadDirectory: "custom" };
    await __test__.handleImportedImage(createImageFile("Big.png", "image/png", "a png image"));
    assert.equal(encodes, 1);
    assert.equal(env.state.uploadCalls[1].file.type, "image/webp");

    const original = createImageFile("x.png", "image/png", "x");
    const kept = await __test__.prepareUploadFile(original, { width: 320, height: 200 }, { optimize: false });
    assert.equal(kept.file, original);
    assert.deepEqual([kept.width, kept.height], [320, 200]);
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("the batch dialog offers one optimize checkbox for all images and passes the choice to every upload", async () => {
  const { BATCH_ACTIONS } = __test__;
  setSetting(__test__.CONVERT_WEBP_SETTING, true);
  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 256);
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  let encodes = 0;
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {} };
    }
    async convertToBlob() {
      encodes += 1;
      return new Blob(["w"], { type: "image/webp" });
    }
  };
  env.state.uploadResponse = { path: "uploaded.png" };
  const dialogs = answerDialogs({ name: "Handouts", action: BATCH_ACTIONS.JOURNAL_PAGES, optimize: false });

  try {
    await __test__.handleImportedBatch([
      createImageFile("one.png", "image/png", "one"),
      createImageFile("two.gif", "image/gif", "two")
    ]);
    assert.equal(dialogs.length, 1);
    const content = dialogs[0].content;
    assert.equal((content.match(/name="optimize"/g) ?? []).length, 1);
    assert.match(content, /SIPD\.Batch\.OptimizeScaleFormat/);
    assert.match(content, /SIPD\.Batch\.OptimizeHint\b/);
    assert.equal((content.match(/data-optimize-thumb/g) ?? []).length, 1);
    assert.deepEqual(dialogs[0].position, { width: 900, height: "auto" });
    assert.equal(encodes, 0);
    assert.deepEqual(env.state.uploadCalls.map((call) => call.file.type), ["image/png", "image/gif"]);
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("batch optimize texts summarize the plans of all images", () => {
  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 2048);
  env.state.localizations.set("SIPD.Batch.OptimizeScale", "Save optimized: at most {size} px");
  env.state.localizations.set("SIPD.Batch.OptimizeHintIfSmaller", "Applies to {count} of {total} images");
  const scaled = { plan: { width: 2048, height: 1024, scaled: true, type: "image/png" }, file: { type: "image/png" } };
  const converted = { plan: { width: 300, height: 200, scaled: false, type: "image/webp" }, file: { type: "image/png" } };
  const untouched = { plan: null, file: { type: "image/gif" } };

  assert.match(__test__.batchOptimizeChoiceMarkup([scaled, untouched]), /Save optimized: at most 2048 px/);
  assert.match(__test__.batchOptimizeChoiceMarkup([converted, untouched]), /Applies to 1 of 2 images/);
  assert.match(__test__.batchOptimizeChoiceMarkup([scaled, converted]), /SIPD\.Batch\.OptimizeScaleFormat/);
  assert.equal(__test__.batchOptimizeChoiceMarkup([untouched]), "");
  assert.equal(__test__.batchThumbOptimizeText({ scaled: true, converted: true, width: 2048, height: 1024, format: "WebP" }), "\u2192 2048 x 1024 WebP");
  assert.equal(__test__.batchThumbOptimizeText({ scaled: false, converted: true, format: "WebP" }), "\u2192 WebP");
  env.state.localizations.delete("SIPD.Batch.OptimizeScale");
  env.state.localizations.delete("SIPD.Batch.OptimizeHintIfSmaller");
});

test("the upload directory hint names the storage root as escaped text", () => {
  env.state.localizations.set("SIPD.Dialog.UploadDirectoryHint", "Choose a folder below {root}.");
  assert.equal(__test__.uploadDirectoryHintMarkup(), "Choose a folder below worlds/world-id/sephrals-image-paste-drop.");
  env.state.localizations.set("SIPD.Dialog.UploadDirectoryHint", "Below <world-id>/{root}");
  assert.doesNotMatch(__test__.uploadDirectoryHintMarkup(), /<world-id>/);
  env.state.localizations.delete("SIPD.Dialog.UploadDirectoryHint");
});

// Video elements that report a size once their source is set
function stubVideoElements({ width = 1920, height = 1080, error = false } = {}) {
  const original = globalThis.document.createElement;
  const created = [];
  globalThis.document.createElement = (tag) => {
    assert.equal(tag, "video");
    const video = {
      removeAttribute(name) {
        this.removed = name;
      },
      load() {},
      set src(value) {
        this.source = value;
        queueMicrotask(() => {
          if ( error ) {
            this.onerror?.();
            return;
          }
          this.videoWidth = width;
          this.videoHeight = height;
          this.onloadedmetadata?.();
        });
      }
    };
    created.push(video);
    return video;
  };
  return {
    created,
    restore() {
      if ( original ) globalThis.document.createElement = original;
      else delete globalThis.document.createElement;
    }
  };
}

// A clipboard the shortcut can read, or none at all
function stubClipboard(items, { secure = true, refuse = false } = {}) {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const secureDescriptor = Object.getOwnPropertyDescriptor(globalThis, "isSecureContext");
  const clipboard = items === null ? undefined : {
    async read() {
      if ( refuse ) throw new DOMException("Read permission denied.", "NotAllowedError");
      return items;
    }
  };
  Object.defineProperty(globalThis, "navigator", { value: { clipboard }, configurable: true, writable: true });
  Object.defineProperty(globalThis, "isSecureContext", { value: secure, configurable: true, writable: true });
  return () => {
    if ( navigatorDescriptor ) Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    else delete globalThis.navigator;
    if ( secureDescriptor ) Object.defineProperty(globalThis, "isSecureContext", secureDescriptor);
    else delete globalThis.isSecureContext;
  };
}

function clipboardItem(type, content) {
  return { types: [type], getType: async () => new Blob([content], { type }) };
}

function createGridForm({ type = "1", size = "140", columns = "30", source = "detected" } = {}) {
  const field = (value) => {
    const element = new TestHTMLElement();
    element.value = value;
    return element;
  };
  const form = new TestHTMLElement();
  form.elements = { gridType: field(type), gridSize: field(size), gridColumns: field(columns), gridSource: field(source) };
  const squares = new TestHTMLElement();
  const hint = new TestHTMLElement();
  form.setQuerySelector("[data-grid-squares]", squares);
  form.setQuerySelector("[data-grid-hint]", hint);
  return { form, squares, hint };
}

test("keyboard shortcuts insert to the preselected target and show the image, both with Alt", async () => {
  const calls = [];
  env.game.keybindings = { register: (namespace, action, data) => calls.push({ namespace, action, data }) };
  try {
    await env.hooks.trigger("init");
    assert.deepEqual(calls.map((call) => [call.namespace, call.action, call.data.editable]), [
      ["sephrals-image-paste-drop", "quickInsert", [{ key: "KeyV", modifiers: ["Alt"] }]],
      ["sephrals-image-paste-drop", "quickShare", [{ key: "KeyP", modifiers: ["Alt"] }]],
      ["sephrals-image-paste-drop", "previousPicture", []]
    ]);
    assert.equal(calls[0].data.name, "SIPD.Keybindings.QuickInsert.Name");

    // Users who may not use the tool keep the key for other modules
    env.state.gm = false;
    assert.equal(calls[0].data.onDown(), false);
    env.state.gm = true;
    const restore = stubClipboard(null, { secure: false });
    try {
      assert.equal(calls[1].data.onDown(), true);
      await flushPromises();
      assert.equal(__test__.takeArmedQuickTarget(), __test__.QUICK_TARGETS.SHARE);
    } finally {
      restore();
    }
  } finally {
    delete env.game.keybindings;
  }
});

test("videos count as media for paste, drop and links, portraits only take images", () => {
  const { ACTIONS } = __test__;
  assert.equal(__test__.isSupportedMediaType("video/webm"), true);
  assert.equal(__test__.isSupportedMediaType("video/MP4"), true);
  assert.equal(__test__.isSupportedMediaType("video/quicktime"), false);
  assert.equal(__test__.isSupportedMediaType("image/png"), true);
  assert.equal(__test__.isSupportedMediaType("text/plain"), false);

  const video = new File(["v"], "River Loop.webm", { type: "video/webm" });
  const movie = new File(["m"], "clip.mov", { type: "video/quicktime" });
  assert.deepEqual(__test__.collectImageFiles({ items: [
    { kind: "file", type: "video/quicktime", getAsFile: () => movie },
    { kind: "file", type: "video/webm", getAsFile: () => video }
  ] }), [video]);
  assert.deepEqual(__test__.collectImageFiles({ items: [], files: [movie, video] }), [video]);
  assert.equal(__test__.hasTransferableImage({ files: [video], items: [], types: [] }), true);
  assert.equal(__test__.hasTransferableImage({ files: [movie], items: [], types: [] }), false);

  assert.equal(__test__.parseImageUrl("https://maps.test/river.webm"), "https://maps.test/river.webm");
  assert.equal(__test__.parseImageUrl("https://maps.test/clip.mov"), null);
  assert.equal(__test__.guessMimeTypeFromUri("https://maps.test/river.mp4?sig=1"), "video/mp4");
  assert.equal(__test__.guessMimeTypeFromUri("https://maps.test/map.png?width=800"), "image/png");
  assert.equal(__test__.guessMimeTypeFromUri("not a url.ogv"), "video/ogg");
  assert.equal(__test__.extensionForMimeType("video/webm"), "webm");
  assert.equal(__test__.extensionForMimeType("video/ogg"), "ogv");
  assert.equal(__test__.extensionForMimeType("video/x-m4v"), "m4v");
  const prepared = __test__.prepareClipboardFile(video);
  assert.equal(prepared.name, "river-loop.webm");
  assert.equal(__test__.isVideoFile(prepared), true);

  assert.equal(__test__.getActionChoices({ video: true }).find((choice) => choice.value === ACTIONS.ACTOR_PORTRAIT).disabled, true);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.ACTOR_PORTRAIT }, { video: true }).action, ACTIONS.PREVIEW_ONLY);
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.JOURNAL_IMAGE }, { video: true }).action, ACTIONS.JOURNAL_IMAGE);
  assert.equal(__test__.isActionForMedia(ACTIONS.TOKEN_IMAGE, { video: true }), true);
  assert.equal(__test__.isActionForMedia(ACTIONS.TILE_CENTERED, { remoteUrl: true, video: true }), false);

  assert.deepEqual(__test__.journalPageData({ name: "River", path: "maps/river.webm" }), {
    name: "River", type: "video", src: "maps/river.webm", title: { show: false }, video: { controls: true, loop: true, autoplay: true }
  });
  assert.deepEqual(__test__.journalPageData({ name: "Map", path: "maps/map.webp" }), { name: "Map", type: "image", src: "maps/map.webp", title: { show: false } });
});

test("video sizes come from the metadata, a video without a picture is refused", async () => {
  let videos = stubVideoElements({ width: 1280, height: 720 });
  try {
    assert.deepEqual(await __test__.readMediaDimensions("blob:v", { video: true }), { width: 1280, height: 720 });
    assert.equal(videos.created[0].muted, true);
    assert.equal(videos.created[0].preload, "metadata");
    assert.equal(videos.created[0].removed, "src");
  } finally {
    videos.restore();
  }
  videos = stubVideoElements({ width: 0, height: 0 });
  try {
    await assert.rejects(() => __test__.readVideoDimensions("blob:audio"), /dimension read failed/);
  } finally {
    videos.restore();
  }
  videos = stubVideoElements({ error: true });
  try {
    await assert.rejects(() => __test__.readVideoDimensions("blob:broken"), /dimension read failed/);
  } finally {
    videos.restore();
  }
  // Images still load as images
  assert.deepEqual(await __test__.readMediaDimensions("blob:i"), { width: 320, height: 200 });
});

test("a pasted video plays in the preview, is uploaded as it is and becomes a video page", async () => {
  const { ACTIONS } = __test__;
  const videos = stubVideoElements();
  setSetting(__test__.CONVERT_WEBP_SETTING, true);
  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 1024);
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/custom/river.webm" };
  env.state.dialogWaitResult = { name: "River", action: ACTIONS.JOURNAL_IMAGE, uploadDirectory: "custom" };
  try {
    await __test__.handleImportedImage(new File(["webm data"], "River.webm", { type: "video/webm" }));
    const content = env.state.lastDialogOptions.content;
    assert.match(content, /<video aria-label="[^"]+" data-preview-video autoplay loop muted playsinline>/);
    assert.match(content, /SIPD\.Dialog\.PreviewBadgeVideo/);
    assert.match(content, /1920 x 1080/);
    assert.match(content, /value="actor-portrait" disabled/);
    assert.doesNotMatch(content, /data-option-row="optimize"/);

    const uploaded = env.state.uploadCalls[0].file;
    assert.equal(uploaded.type, "video/webm");
    assert.equal(uploaded.name, `${await __test__.hashFileContent(new Blob(["webm data"]))}.webm`);
    assert.deepEqual(env.state.journalCreates[0].pages[0].type, "video");
    assert.equal(env.state.journalCreates[0].pages[0].src, "worlds/world-id/sephrals-image-paste-drop/custom/river.webm");

    // The preview of a pasted video is a blob URL, the popout still has to play it as a video
    env.state.dialogWaitResult = { name: "Peek", action: ACTIONS.PREVIEW_ONLY };
    await __test__.handleImportedImage(new File(["webm data"], "Peek.webm", { type: "video/webm" }));
    assert.equal(env.state.imagePopouts.at(-1).isVideo, true);
    assert.match(env.state.imagePopouts.at(-1).config.src, /^blob:/);
  } finally {
    videos.restore();
  }
});

test("videos posted to chat open in a popout and linked videos keep their size", async () => {
  const { ACTIONS } = __test__;
  const element = new TestHTMLElement();
  element.getAttribute = (name) => ({ src: "river.webm", "aria-label": "River" })[name] ?? null;
  const html = new TestHTMLElement();
  html.setQuerySelectorAll(".sipd-chat-images img, .sipd-chat-images video", [element]);
  __test__.onRenderChatMessage({}, html);
  element.dispatch("click");
  assert.equal(env.state.imagePopouts[0].config.window.title, "River");

  const videos = stubVideoElements({ width: 640, height: 360 });
  env.state.dialogWaitResult = (options) => {
    if ( options.buttons[0].action === "useUrl" ) return options.buttons[0].callback();
    return { name: "Linked River", action: ACTIONS.CHAT_IMAGE };
  };
  try {
    await __test__.handleRemoteImageUrl("https://maps.test/river.webm");
    assert.match(env.state.lastDialogOptions.content, /data-preview-video/);
    assert.match(env.state.lastDialogOptions.content, /640 x 360/);
    assert.match(env.state.chatCreates[0].content, /<video src="https:\/\/maps\.test\/river\.webm"/);
  } finally {
    videos.restore();
  }
});

test("the grid fields start with the file name's grid and fill each other in", () => {
  env.state.localizations.set("SIPD.Dialog.GridSquares", "{columns} x {rows} squares.");
  env.state.localizations.set("SIPD.Dialog.GridDetected", "From the file name.");
  env.state.localizations.set("SIPD.Dialog.GridDefault", "Default size.");
  try {
    const markup = __test__.gridFieldsMarkup({ width: 4200, height: 2800, grid: { size: 140 } });
    assert.match(markup, /name="gridSize" min="20" step="1" value="140"/);
    assert.match(markup, /name="gridColumns" min="1" step="any" value="30"/);
    assert.match(markup, /name="gridSource" value="detected"/);
    assert.match(markup, /<option value="1" selected>SCENE\.GridSquare<\/option>/);
    assert.match(markup, /30 x 20 squares\. From the file name\./);
    assert.match(__test__.gridFieldsMarkup({ width: 1000, height: 800, sizes: [] }), /value="default">[\s\S]*10 x 8 squares\. Default size\./);
    assert.equal(__test__.getGridTypeChoices().length, 6);

    // The system's grid type is preselected
    env.game.system = { grid: { type: 2 } };
    assert.equal(__test__.getDefaultGridType(), 2);
    assert.match(__test__.gridFieldsMarkup({ width: 1000, height: 800 }), /<option value="2" selected>/);
    env.game.system = { grid: { type: 99 } };
    assert.equal(__test__.getDefaultGridType(), 1);
    delete env.game.system;

    const { form, squares, hint } = createGridForm();
    __test__.bindGridFields(form, { width: 4200, height: 2800 });
    assert.equal(hint.textContent, "30 x 20 squares. From the file name.");
    assert.equal(squares.hidden, false);

    form.elements.gridSize.value = "100";
    form.elements.gridSize.dispatch("input");
    assert.equal(form.elements.gridColumns.value, "42");
    assert.equal(form.elements.gridSource.value, "manual");
    assert.equal(hint.textContent, "42 x 28 squares.");

    form.elements.gridColumns.value = "21";
    form.elements.gridColumns.dispatch("input");
    assert.equal(form.elements.gridSize.value, "200");

    // Hexagons have no squares across, they get their own count
    form.elements.gridType.value = "2";
    form.elements.gridType.dispatch("change");
    assert.equal(squares.hidden, true);
    assert.equal(hint.textContent, "SIPD.Dialog.GridHexagons");
    assert.deepEqual(__test__.readGridChoice(form), { type: 2, size: 200 });

    assert.equal(__test__.readGridChoice(createGridForm({ source: "default" }).form), null);
    assert.equal(__test__.readGridChoice({ elements: {} }), null);
    __test__.bindGridFields({ elements: {} });
  } finally {
    for ( const key of ["SIPD.Dialog.GridSquares", "SIPD.Dialog.GridDetected", "SIPD.Dialog.GridDefault"] ) env.state.localizations.delete(key);
  }
});

test("the grid fields offer the cell sizes that fit the image size", () => {
  env.state.localizations.set("SIPD.Grid.SizeChoice", "{size} px, {columns} x {rows} squares");
  try {
    const markup = __test__.gridFieldsMarkup({ width: 2800, height: 2000 });
    assert.match(markup, /data-grid-sizes/);
    assert.match(markup, /data-grid-size="100" data-fit="full" aria-pressed="false">100 px, 28 x 20 squares</);
    // Sizes that fit one side only say so in a tooltip, and none is preselected without a clear winner
    assert.match(markup, /data-grid-size="140" data-fit="partial"[^>]*title="SIPD.Grid.SizePartial"/);
    assert.doesNotMatch(markup, /data-winner/);
    // One common size fitting both sides is the winner
    assert.match(__test__.gridFieldsMarkup({ width: 1260, height: 840 }), /data-grid-size="70" data-fit="full" data-winner/);
    // A grid from the file name, a screenshot size and a map no size fits get no choices
    assert.doesNotMatch(__test__.gridFieldsMarkup({ width: 2800, height: 2000, grid: { size: 140 } }), /data-grid-sizes/);
    assert.doesNotMatch(__test__.gridFieldsMarkup({ width: 1920, height: 1080 }), /data-grid-sizes/);
    assert.doesNotMatch(__test__.gridFieldsMarkup({ width: 1013, height: 1011 }), /data-grid-sizes/);
    // The calm line replaces the alarming one, and the count of Foundry's default size stays away
    const hint = __test__.gridHintText({ width: 2800, height: 2000, size: 100, type: 1, source: "none", sizes: true });
    assert.equal(hint, "SIPD.Grid.NotFoundChoose");
    assert.match(__test__.gridHintText({ width: 2800, height: 2000, size: 100, type: 1, source: "size", sizes: true }), /SIPD.Grid.FromSize$/);
    assert.match(__test__.gridHintText({ width: 1013, height: 1011, size: 100, type: 1, source: "none", sizes: false }), /SIPD.Grid.NotFound$/);
    // The printed grid search only runs for maps
    globalThis.createImageBitmap = async () => ({ close() {} });
    setSetting("autoGrid", true);
    assert.equal(__test__.createGridTools({}, { width: 1920, height: 1080 }, { count: false })?.auto, false);
    assert.equal(__test__.createGridTools({}, { width: 2800, height: 2000 }, { count: false })?.auto, true);
  } finally {
    delete globalThis.createImageBitmap;
    env.state.localizations.delete("SIPD.Grid.SizeChoice");
  }
});

test("a new scene gets the grid from the file name or the dialog, scaled with a shrunk upload", async () => {
  const { ACTIONS } = __test__;
  env.state.imageBehavior = { width: 4200, height: 2800, error: false };
  env.state.uploadResponse = { path: "maps/tavern.png" };
  env.state.dialogWaitResult = { name: "Tavern", action: ACTIONS.SCENE_BACKGROUND, activateScene: false, navigation: true, grid: { type: 1, size: 140 } };

  await __test__.handleImportedImage(createImageFile("Tavern_30x20.png"));
  assert.match(env.state.lastDialogOptions.content, /name="gridSource" value="detected"/);
  assert.match(env.state.lastDialogOptions.content, /data-option-row="grid"/);
  assert.deepEqual(env.state.sceneCreates[0].grid, { type: 1, size: 140 });

  // Other targets ignore the grid, a grid below the minimum keeps Foundry's default
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TILE_CENTERED, grid: { type: 1, size: 140 } }).grid, null);
  env.state.dialogWaitResult = { name: "Tiny", action: ACTIONS.SCENE_BACKGROUND, grid: { type: 1, size: 5 } };
  await __test__.handleImportedImage(createImageFile("Tiny.png"));
  assert.deepEqual(env.state.sceneCreates[1].grid, { type: 1, size: 20 });
  env.state.dialogWaitResult = { name: "Empty", action: ACTIONS.SCENE_BACKGROUND, grid: { type: 1, size: "" } };
  await __test__.handleImportedImage(createImageFile("Empty.png"));
  assert.equal("grid" in env.state.sceneCreates[2], false);
  // Squares typed in lead: 29.5 across a 4200 px map, the scene follows the rounded size
  env.state.dialogWaitResult = { name: "Columns", action: ACTIONS.SCENE_BACKGROUND, grid: { type: 1, size: 142, columns: 29.5 } };
  await __test__.handleImportedImage(createImageFile("Columns.png"));
  assert.deepEqual([env.state.sceneCreates[3].grid, env.state.sceneCreates[3].width, env.state.sceneCreates[3].height], [{ type: 1, size: 142 }, 4189, 2793]);

  setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 2100);
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {} };
    }
    async convertToBlob() {
      return new Blob(["small"], { type: "image/png" });
    }
  };
  env.state.dialogWaitResult = { name: "Shrunk", action: ACTIONS.SCENE_BACKGROUND, grid: { type: 1, size: 140 } };
  try {
    await __test__.handleImportedImage(createImageFile("Tavern_30x20.png"));
    assert.deepEqual([env.state.sceneCreates[4].width, env.state.sceneCreates[4].grid], [2100, { type: 1, size: 70 }]);
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("one new scene per image takes the grid each file name names", async () => {
  const { ACTIONS } = __test__;
  env.state.imageBehavior = { width: 4000, height: 3000, error: false };
  env.state.uploadResponse = { path: "maps/map.png" };
  const dialogs = answerDialogs({ name: "Maps", action: ACTIONS.SCENE_BACKGROUND, navigation: true });
  await __test__.handleImportedBatch([createImageFile("Keep_40x30.png", "image/png", "one"), createImageFile("image.png", "image/png", "two")]);

  assert.equal((dialogs[0].content.match(/SIPD\.Batch\.GridThumb/g) ?? []).length, 1);
  assert.match(dialogs[0].content, /data-grid-thumb hidden/);
  assert.deepEqual(env.state.sceneCreates[0].grid, { type: 1, size: 100 });
  assert.equal("grid" in env.state.sceneCreates[1], false);

  // Other batch targets leave the grid alone
  env.reset();
  env.state.imageBehavior = { width: 4000, height: 3000, error: false };
  env.state.uploadResponse = { path: "maps/map.png" };
  answerDialogs({ name: "Maps", action: ACTIONS.JOURNAL_IMAGE });
  await __test__.handleImportedBatch([createImageFile("Keep_40x30.png", "image/png", "one"), createImageFile("Hall_40x30.png", "image/png", "two")]);
  assert.equal(env.state.journalCreates.length, 2);
  assert.equal(env.state.sceneCreates.length, 0);
});

test("the batch dialog shows grid notes only for new scenes and plays no video thumbnails", () => {
  const { ACTIONS } = __test__;
  const markup = __test__.batchThumbnailsMarkup([
    { sourceName: "River.webm", width: 100, height: 50, video: true, file: { type: "video/webm" } },
    { sourceName: "Keep_40x30.png", width: 4000, height: 3000, grid: { size: 100 }, file: { type: "image/png" } }
  ], "Maps");
  assert.match(markup, /<video aria-label="River" data-batch-thumb="0" muted preload="metadata" playsinline><\/video>/);
  assert.match(markup, /<img alt="Keep_40x30" data-batch-thumb="1">/);

  const note = new TestHTMLElement();
  note.hidden = true;
  const form = new TestHTMLElement();
  const actionField = new TestHTMLElement();
  actionField.value = ACTIONS.SCENE_BACKGROUND;
  form.elements = { action: actionField };
  form.setQuerySelectorAll("[data-grid-thumb]", [note]);
  const element = new TestHTMLElement();
  element.setQuerySelector("form", form);
  __test__.configureBatchDialogForm({ element, addEventListener() {} }, "signature", []);
  assert.equal(note.hidden, false);
  actionField.value = ACTIONS.CHAT_IMAGE;
  actionField.dispatch("change");
  assert.equal(note.hidden, true);
});

test("the shortcut sends the copied image to the preselected target without a dialog", async () => {
  const { ACTIONS, QUICK_TARGETS } = __test__;
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.TILE_CENTERED);
  env.canvas.ready = true;
  env.canvas.scene = createBatchScene();
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/clipboard-images/2024/03/tile.png" };
  const restore = stubClipboard([clipboardItem("text/html", "<img>"), clipboardItem("image/png", "png data")]);
  try {
    assert.equal(__test__.getQuickTargetLabel(QUICK_TARGETS.DEFAULT), "Tile Centered");
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.DEFAULT);
    assert.equal(env.state.lastDialogOptions, null);
    assert.equal(env.canvas.scene.tileDocs.length, 1);
    assert.equal(env.canvas.scene.tileDocs[0].texture.src, "worlds/world-id/sephrals-image-paste-drop/clipboard-images/2024/03/tile.png");
    assert.match(env.state.uploadCalls[0].target, /clipboard-images\/2024\/03$/);
    // A shortcut does not change the target the dialog reuses
    assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.LAST_ACTION_SETTING), false);
  } finally {
    restore();
  }
});

test("the share shortcut shows the copied image or image link to everyone", async () => {
  const { QUICK_TARGETS } = __test__;
  env.state.users = [{ id: "gm-user", name: "GM", active: true }, { id: "p1", name: "Player", active: true }];
  env.state.uploadResponse = { path: "worlds/world-id/sephrals-image-paste-drop/clipboard-images/shared/shared-gm-user.png" };
  let restore = stubClipboard([clipboardItem("image/png", "screenshot")]);
  try {
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.SHARE);
    assert.equal(env.state.lastDialogOptions, null);
    assert.equal(env.state.showImageCalls.length, 1);
    assert.match(env.state.showImageCalls[0].path, /shared-gm-user\.png\?v=/);
    assert.equal("users" in env.state.showImageCalls[0].options, false);
  } finally {
    restore();
  }

  const fetched = [];
  env.state.fetchImpl = async (url) => {
    fetched.push(url);
    return { ok: true, blob: async () => new Blob(["png"], { type: "image/png" }) };
  };
  restore = stubClipboard([clipboardItem("text/plain", "https://maps.test/handout.png")]);
  try {
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.SHARE);
    assert.deepEqual(fetched, ["https://maps.test/handout.png"]);
    assert.equal(env.state.showImageCalls.length, 2);
  } finally {
    restore();
  }
});

test("without clipboard access the shortcut waits a few seconds for the next paste", async () => {
  const { QUICK_TARGETS, QUICK_ARM_DURATION } = __test__;
  env.state.localizations.set("SIPD.Quick.Armed", "Press Ctrl+V: {target}");
  env.state.uploadResponse = { path: "shared.png" };
  let restore = stubClipboard(null, { secure: false });
  try {
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.SHARE);
    assert.deepEqual(env.state.notifications.info, ["Press Ctrl+V: Share Image"]);
    assert.equal(__test__.hasArmedQuickTarget(), true);

    // The paste setting is off, the waiting shortcut still takes the paste
    setSetting(__test__.ENABLE_PASTE_SETTING, false);
    await __test__.onPaste(createPasteEvent("", { file: createImageFile() }));
    assert.equal(env.state.lastDialogOptions, null);
    assert.equal(env.state.showImageCalls.length, 1);
    assert.equal(__test__.hasArmedQuickTarget(), false);

    // Without a waiting shortcut the paste setting applies again
    const ignored = createPasteEvent("", { file: createImageFile() });
    await __test__.onPaste(ignored);
    assert.equal(ignored.prevented, undefined);
  } finally {
    restore();
    env.state.localizations.delete("SIPD.Quick.Armed");
  }

  // A refused permission and a clipboard without an image wait as well, but only for a few seconds
  restore = stubClipboard([], { refuse: true });
  try {
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.DEFAULT);
    assert.equal(__test__.hasArmedQuickTarget(), true);
    env.state.now += QUICK_ARM_DURATION + 1;
    assert.equal(__test__.takeArmedQuickTarget(), null);
  } finally {
    restore();
  }
  restore = stubClipboard([clipboardItem("text/plain", "just some text")]);
  try {
    await __test__.quickInsertFromClipboard(QUICK_TARGETS.DEFAULT);
    assert.equal(__test__.takeArmedQuickTarget(), QUICK_TARGETS.DEFAULT);
  } finally {
    restore();
  }
});

test("a dropped image takes a waiting shortcut too", async () => {
  const { QUICK_TARGETS } = __test__;
  env.state.uploadResponse = { path: "shared.png" };
  __test__.armQuickTarget(QUICK_TARGETS.SHARE);
  const file = createImageFile("drop.png");
  const event = {
    target: new TestHTMLElement(),
    dataTransfer: {
      files: [file],
      items: [{ kind: "file", type: "image/png", getAsFile: () => file }],
      types: ["Files"],
      getData: () => ""
    },
    preventDefault() {},
    stopPropagation() {}
  };
  await __test__.onDrop(event);
  assert.equal(env.state.lastDialogOptions, null);
  assert.equal(env.state.showImageCalls.length, 1);
});

test("a shortcut target that is not possible right now opens the dialog instead", async () => {
  const { ACTIONS, QUICK_TARGETS } = __test__;
  env.state.localizations.set("SIPD.Quick.Unavailable", "Not now: {target}");
  env.state.localizations.set("SIPD.Action.TokenImage", "Token Image");
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.TOKEN_IMAGE);
  env.state.dialogWaitResult = null;
  try {
    // No token is selected
    assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT), null);
    await __test__.importSources([createImageFile()], { quickTarget: QUICK_TARGETS.DEFAULT });
    assert.deepEqual(env.state.notifications.warn, ["Not now: Token Image"]);
    assert.match(env.state.lastDialogOptions.content, /sipd-shell--import/);

    // Players without the share target get the dialog as well
    enablePlayerTargets();
    assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.SHARE), null);
    // The default target follows the settings like the dialog does
    setSetting(__test__.REMEMBER_LAST_ACTION_SETTING, false);
    setSetting(__test__.DEFAULT_ACTION_SETTING, ACTIONS.PREVIEW_ONLY);
    assert.equal(__test__.getQuickAction(QUICK_TARGETS.DEFAULT), ACTIONS.PREVIEW_ONLY);
    assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT).action, ACTIONS.PREVIEW_ONLY);
    // The frame default reaches shortcuts, the background never does
    setSetting(__test__.TOKEN_FRAME_SETTING, "round");
    assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT).frame.style, "none", "preview target takes no frame");
    assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT).removeBackground, false);
    setSetting(__test__.TOKEN_FRAME_SETTING, "none");
  } finally {
    env.state.localizations.delete("SIPD.Quick.Unavailable");
    env.state.localizations.delete("SIPD.Action.TokenImage");
  }
});

test("a shortcut to a new scene uses the file name's grid", () => {
  const { ACTIONS, QUICK_TARGETS } = __test__;
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.SCENE_BACKGROUND);
  const decision = __test__.buildQuickDecision(QUICK_TARGETS.DEFAULT, { grid: { size: 140, columns: 30, rows: 20 } });
  assert.equal(decision.action, ACTIONS.SCENE_BACKGROUND);
  assert.deepEqual(decision.grid, { type: 1, size: 140, columns: 30 });
  assert.equal(decision.activateScene, true);
  assert.equal(decision.optimize, true);
  assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT).grid, null);
});

test("drops onto Foundry's file browser are left to its upload", async () => {
  const fileList = new TestHTMLElement();
  fileList.setClosest((selector) => (selector === "section[data-files]" ? fileList : null));
  const file = new File(["v"], "cave.webm", { type: "video/webm" });
  const event = {
    target: fileList,
    dataTransfer: { files: [file], items: [{ kind: "file", type: "video/webm", getAsFile: () => file }], types: ["Files"], getData: () => "" },
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {}
  };
  __test__.onDragOver(event);
  await __test__.onDrop(event);
  assert.equal(event.prevented, undefined);
  assert.equal(env.state.lastDialogOptions, null);
});

test("a waiting shortcut takes a drop although drops are switched off", async () => {
  setSetting(__test__.ENABLE_DROP_SETTING, false);
  env.state.uploadResponse = { path: "shared.png" };
  const file = createImageFile("drop.png");
  const event = {
    target: new TestHTMLElement(),
    dataTransfer: { files: [file], items: [{ kind: "file", type: "image/png", getAsFile: () => file }], types: ["Files"], getData: () => "" },
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {}
  };
  __test__.onDragOver(event);
  assert.equal(event.prevented, undefined);
  __test__.armQuickTarget(__test__.QUICK_TARGETS.SHARE);
  __test__.onDragOver(event);
  assert.equal(event.prevented, true);
  await __test__.onDrop(event);
  assert.equal(env.state.showImageCalls.length, 1);
  assert.equal(env.state.lastDialogOptions, null);
});

test("links with a generic or detailed content type still count by their extension", async () => {
  assert.equal(__test__.isSupportedMediaType("video/mp4; codecs=avc1"), true);
  assert.equal(__test__.isVideoType("Video/WebM;codecs=vp9"), true);
  env.state.fetchImpl = async () => ({ ok: true, blob: async () => new Blob(["v"], { type: "application/octet-stream" }) });
  const video = await __test__.fetchDroppedImage("https://cdn.test/maps/River%2016x9.webm?sig=1");
  assert.equal(video.type, "video/webm");
  assert.equal(video.name, "River%2016x9.webm");
  env.state.fetchImpl = async () => ({ ok: true, blob: async () => new Blob(["v"], { type: "video/mp4; codecs=avc1" }) });
  assert.equal((await __test__.fetchDroppedImage("https://cdn.test/falls")).type, "video/mp4");
  env.state.fetchImpl = async () => ({ ok: true, blob: async () => new Blob(["<html>"], { type: "text/html" }) });
  assert.equal(await __test__.fetchDroppedImage("https://cdn.test/page"), null);
});

test("a paste while the shortcut still reads the clipboard takes the target once", async () => {
  const { QUICK_TARGETS } = __test__;
  env.state.uploadResponse = { path: "shared.png" };
  let release;
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const secureDescriptor = Object.getOwnPropertyDescriptor(globalThis, "isSecureContext");
  Object.defineProperty(globalThis, "isSecureContext", { value: true, configurable: true, writable: true });
  Object.defineProperty(globalThis, "navigator", { configurable: true, writable: true, value: { clipboard: {
    read: () => new Promise((resolve) => {
      release = () => resolve([clipboardItem("image/png", "png")]);
    })
  } } });
  try {
    const reading = __test__.quickInsertFromClipboard(QUICK_TARGETS.SHARE);
    // Chrome asks for permission, the user presses Ctrl+V meanwhile
    assert.equal(__test__.hasArmedQuickTarget(), true);
    await __test__.onPaste(createPasteEvent("", { file: createImageFile("pasted.png") }));
    assert.equal(env.state.showImageCalls.length, 1);
    release();
    await reading;
    assert.equal(env.state.showImageCalls.length, 1);
    assert.equal(env.state.lastDialogOptions, null);
  } finally {
    if ( navigatorDescriptor ) Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    else delete globalThis.navigator;
    if ( secureDescriptor ) Object.defineProperty(globalThis, "isSecureContext", secureDescriptor);
    else delete globalThis.isSecureContext;
  }
});

test("a file copied in the file manager waits for the paste instead of taking its icon", async () => {
  assert.equal(__test__.isCopiedFileName("Tavern 30x20.webp"), true);
  assert.equal(__test__.isCopiedFileName("/Users/gm/Maps/Tavern.png"), true);
  assert.equal(__test__.isCopiedFileName("C:\\Maps\\River.webm"), true);
  assert.equal(__test__.isCopiedFileName("https://cdn.test/map.png"), false);
  assert.equal(__test__.isCopiedFileName("two\nlines.png"), false);
  assert.equal(__test__.isCopiedFileName("notes.txt"), false);
  assert.equal(__test__.isCopiedFileName(""), false);

  const icon = { types: ["text/plain", "image/png"], getType: async (type) => new Blob([type === "text/plain" ? "Tavern 30x20.png" : "icon"], { type }) };
  const restore = stubClipboard([icon]);
  try {
    assert.deepEqual(await __test__.readClipboardSources(), []);
    await __test__.quickInsertFromClipboard(__test__.QUICK_TARGETS.DEFAULT);
    assert.equal(__test__.takeArmedQuickTarget(), __test__.QUICK_TARGETS.DEFAULT);
  } finally {
    restore();
  }
  // A copied web image with its address as text is an image
  const copied = { types: ["text/plain", "image/png"], getType: async (type) => new Blob([type === "text/plain" ? "https://cdn.test/a.png" : "png"], { type }) };
  const restoreCopied = stubClipboard([copied]);
  try {
    assert.equal((await __test__.readClipboardSources()).length, 1);
  } finally {
    restoreCopied();
  }
});

test("Alt+V gives way like the dialog when the remembered target is not allowed at all", () => {
  const { ACTIONS, QUICK_TARGETS } = __test__;
  // A player whose remembered target is the current scene background, which players never get
  enablePlayerTargets(ACTIONS.CHAT_IMAGE);
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.SCENE_BACKGROUND_CURRENT);
  setSetting(__test__.DEFAULT_ACTION_SETTING, ACTIONS.SCENE_BACKGROUND_CURRENT);
  assert.equal(__test__.getQuickAction(QUICK_TARGETS.DEFAULT), __test__.getDialogDefaults().action);
  assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT)?.action, __test__.getDialogDefaults().action);

  // A GM's remembered token target without a selected token stays and opens the dialog
  env.reset();
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.TOKEN_IMAGE);
  assert.equal(__test__.getQuickAction(QUICK_TARGETS.DEFAULT), ACTIONS.TOKEN_IMAGE);
  assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT), null);
  // A portrait for a video is not possible, the shortcut does not switch to another target
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.ACTOR_PORTRAIT);
  assert.equal(__test__.getQuickAction(QUICK_TARGETS.DEFAULT, { video: true }), ACTIONS.ACTOR_PORTRAIT);
  assert.equal(__test__.buildQuickDecision(QUICK_TARGETS.DEFAULT, { video: true }), null);
});

test("a batch left with one image keeps the waiting shortcut and the file name's grid", async () => {
  const { ACTIONS, QUICK_TARGETS } = __test__;
  env.state.imageBehavior = { width: 3000, height: 2000, error: false, failSources: ["blob:2"] };
  env.state.uploadResponse = { path: "maps/tavern.png" };
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.SCENE_BACKGROUND);
  setSetting(__test__.DEFAULT_ACTIVATE_SCENE_SETTING, false);
  await __test__.handleImportedBatch([createImageFile("Tavern 30 x 20.png", "image/png", "one"), createImageFile("broken.png", "image/png", "two")],
    { quickTarget: QUICK_TARGETS.DEFAULT });
  assert.equal(env.state.lastDialogOptions, null);
  assert.deepEqual(env.state.sceneCreates[0].grid, { type: 1, size: 100 });
});

test("the grid fields lead with the field typed in last and warn below the minimum", () => {
  env.state.localizations.set("SIPD.Dialog.GridMinimum", "At least {min} px.");
  try {
    const { form, hint } = createGridForm({ size: "100", columns: "30" });
    const lead = new TestHTMLElement();
    lead.value = "size";
    form.elements.gridLead = lead;
    __test__.bindGridFields(form, { width: 3000, height: 2000 });
    form.elements.gridColumns.value = "29.5";
    form.elements.gridColumns.dispatch("input");
    assert.equal(lead.value, "columns");
    assert.deepEqual(__test__.readGridChoice(form), { type: 1, size: 102, columns: 29.5 });
    form.elements.gridSize.value = "12";
    form.elements.gridSize.dispatch("input");
    assert.equal(lead.value, "size");
    assert.equal(hint.textContent, "At least 20 px.");
    assert.deepEqual(__test__.readGridChoice(form), { type: 1, size: 12 });
    // Squares only lead on a square grid
    form.elements.gridColumns.dispatch("input");
    assert.equal(lead.value, "columns");
    form.elements.gridType.value = "2";
    assert.deepEqual(__test__.readGridChoice(form), { type: 2, size: 102 });
    // Detected squares start in the lead
    assert.match(__test__.gridFieldsMarkup({ width: 3000, height: 2000, grid: { size: 100, columns: 30 } }), /name="gridLead" value="columns"/);
    assert.match(__test__.gridFieldsMarkup({ width: 3000, height: 2000, grid: { size: 140 } }), /name="gridLead" value="size"/);
  } finally {
    env.state.localizations.delete("SIPD.Dialog.GridMinimum");
  }
});

test("Cancel in the dialog imports nothing and keeps the remembered target", async () => {
  // DialogV2.wait answers the Cancel button, which has no callback, with its action name
  env.state.dialogWaitResult = "cancel";
  env.canvas.ready = true;
  env.canvas.scene = createBatchScene();
  await __test__.handleImportedImage(createImageFile("Cancelled.png"));
  assert.equal(env.state.imagePopouts.length, 0);
  assert.equal(env.state.uploadCalls.length, 0);
  assert.equal(env.state.settingWrites.some((entry) => entry.key === __test__.LAST_ACTION_SETTING), false);
  assert.equal(__test__.normalizeActionDecision("cancel"), null);
  assert.equal(__test__.normalizeBatchDecision("cancel"), null);
});

test("uploads get the same file name on plain HTTP pages without crypto.subtle", async () => {
  const file = createImageFile("map.png", "image/png", "map bytes");
  const secure = await __test__.hashFileContent(file);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true, writable: true });
  try {
    assert.equal(await __test__.hashFileContent(file), secure);
    env.state.uploadResponse = { path: "uploaded.png" };
    await __test__.uploadClipboardFile(file, { directory: "maps" });
    assert.equal(env.state.uploadCalls[0].file.name, `${secure}.png`);
  } finally {
    Object.defineProperty(globalThis, "crypto", descriptor);
  }
});

test("a shortcut that fails reports the error, a clipboard that fails waits for the paste", async () => {
  // The browser fails to hand out an item: the next paste gets the target
  const broken = { types: ["image/png"], getType: async () => { throw new Error("clipboard gone"); } };
  let restore = stubClipboard([broken]);
  try {
    assert.equal(await __test__.readClipboardSources(), null);
    await __test__.quickInsertFromClipboard(__test__.QUICK_TARGETS.SHARE);
    assert.equal(__test__.takeArmedQuickTarget(), __test__.QUICK_TARGETS.SHARE);
  } finally {
    restore();
  }

  // The import itself fails: an error notice, nothing waits
  env.state.uploadResponse = { path: "" };
  env.state.localizations.set("SIPD.Notification.Error", "Failed: {message}");
  restore = stubClipboard([clipboardItem("image/png", "png")]);
  try {
    assert.equal(__test__.onQuickInsertKey(__test__.QUICK_TARGETS.SHARE), true);
    for ( let i = 0; i < 6; i++ ) await flushPromises();
    assert.deepEqual(env.state.notifications.error, ["Failed: upload failed"]);
    assert.equal(__test__.hasArmedQuickTarget(), false);
  } finally {
    restore();
    env.state.localizations.delete("SIPD.Notification.Error");
  }
});

test("a grid found on the map shifts the new scene, on v14 with the scene shift and on v13 with the background offset", async () => {
  const { ACTIONS } = __test__;
  env.state.imageBehavior = { width: 4224, height: 2640, error: false };
  env.state.uploadResponse = { path: "maps/found.png" };
  const decision = { name: "Found", action: ACTIONS.SCENE_BACKGROUND, activateScene: false, navigation: true,
    grid: { type: 1, size: 53, exact: 52.8, anchor: { x: 17, y: 29 } } };

  env.game.release = { generation: 14 };
  env.state.dialogWaitResult = decision;
  try {
    await __test__.handleImportedImage(createImageFile("Found.png"));
    const created = env.state.sceneCreates.at(-1);
    // 52.8 px cells become 53 px, the anchor is stretched with the map and then reduced to the shortest shift
    assert.deepEqual([created.grid, created.width, created.height], [{ type: 1, size: 53 }, 4240, 2650]);
    assert.deepEqual([created.shiftX, created.shiftY], [17, -24]);
    assert.equal("background" in created, false);

    env.game.release = { generation: 13 };
    env.state.dialogWaitResult = decision;
    await __test__.handleImportedImage(createImageFile("Found.png"));
    const legacy = env.state.sceneCreates.at(-1);
    assert.deepEqual(legacy.background, { offsetX: 17, offsetY: -24 });
    assert.equal("shiftX" in legacy, false);

    // A grid without an anchor, from the file name or typed in, does not shift
    env.state.dialogWaitResult = { ...decision, grid: { type: 1, size: 100 } };
    await __test__.handleImportedImage(createImageFile("Plain.png"));
    const plain = env.state.sceneCreates.at(-1);
    assert.equal("shiftX" in plain, false);
    assert.equal("background" in plain, false);
  } finally {
    delete env.game.release;
  }
});

test("the grid fields take what the search finds, keep what the user typed and tell when nothing is found", async () => {
  env.state.localizations.set("SIPD.Grid.Found", "Found.");
  env.state.localizations.set("SIPD.Grid.NotFound", "Nothing.");
  env.state.localizations.set("SIPD.Grid.Searching", "Searching.");
  const extraFields = (form) => {
    for ( const name of ["gridExact", "gridAnchorX", "gridAnchorY", "gridLead"] ) form.elements[name] = Object.assign(new TestHTMLElement(), { value: "" });
    form.isConnected = true;
  };
  try {
    const found = { type: 2, size: 71, exact: 71.3, anchor: { x: 12.5, y: 40 } };
    const { form, hint } = createGridForm({ type: "1", size: "100", columns: "42", source: "default" });
    extraFields(form);
    let resolve;
    const search = new Promise((done) => { resolve = done; });
    __test__.bindGridFields(form, { width: 4200, height: 2800, gridTools: { auto: true, search: () => search, find: () => search } });
    assert.equal(form.elements.gridSource.value, "searching");
    assert.match(hint.textContent, /Searching/);

    resolve({ found: true, grid: found });
    await search;
    await Promise.resolve();
    assert.equal(form.elements.gridSource.value, "found");
    assert.equal(form.elements.gridType.value, "2");
    assert.equal(form.elements.gridSize.value, "71");
    assert.deepEqual(__test__.readGridChoice(form), { type: 2, size: 71, exact: 71.3, anchor: { x: 12.5, y: 40 } });
    assert.match(hint.textContent, /Found/);

    // Typing a size drops the exact size but keeps the position, another kind of grid drops both
    form.elements.gridSize.value = "75";
    form.elements.gridSize.dispatch("input");
    assert.deepEqual(__test__.readGridChoice(form), { type: 2, size: 75, anchor: { x: 12.5, y: 40 } });
    form.elements.gridType.value = "1";
    form.elements.gridType.dispatch("change");
    assert.deepEqual(__test__.readGridChoice(form), { type: 1, size: 75 });

    // A search that finds nothing leaves the default and says so, a typed grid stays
    const none = createGridForm({ source: "default" });
    extraFields(none.form);
    const answer = Promise.resolve({ found: false, reason: "noGrid" });
    __test__.bindGridFields(none.form, { width: 4200, height: 2800, gridTools: { auto: true, search: () => answer, find: () => answer } });
    await answer;
    await Promise.resolve();
    assert.equal(none.form.elements.gridSource.value, "none");
    assert.equal(__test__.readGridChoice(none.form), null);
    assert.match(none.hint.textContent, /Nothing/);

    const typed = createGridForm({ source: "default" });
    extraFields(typed.form);
    let late;
    const slow = new Promise((done) => { late = done; });
    __test__.bindGridFields(typed.form, { width: 4200, height: 2800, gridTools: { auto: true, search: () => slow, find: () => slow } });
    typed.form.elements.gridSize.value = "90";
    typed.form.elements.gridSize.dispatch("input");
    late({ found: true, grid: found });
    await slow;
    await Promise.resolve();
    assert.equal(typed.form.elements.gridSource.value, "manual");
    assert.equal(__test__.readGridChoice(typed.form).size, 90);

    // Without the automatic search nothing runs by itself
    const quiet = createGridForm({ source: "default" });
    extraFields(quiet.form);
    let called = false;
    __test__.bindGridFields(quiet.form, { width: 4200, height: 2800, gridTools: { auto: false, search: () => { called = true; return new Promise(() => {}); } } });
    assert.equal(called, false);
    assert.equal(quiet.form.elements.gridSource.value, "default");
  } finally {
    for ( const key of ["SIPD.Grid.Found", "SIPD.Grid.NotFound", "SIPD.Grid.Searching"] ) env.state.localizations.delete(key);
  }
});

test("a shortcut that creates a scene waits for the grid search and the search can be switched off", async () => {
  const { ACTIONS } = __test__;
  env.state.imageBehavior = { width: 3000, height: 2000, error: false };
  env.state.uploadResponse = { path: "maps/quick.png" };
  setSetting(__test__.LAST_ACTION_SETTING, ACTIONS.SCENE_BACKGROUND);
  setSetting(__test__.REMEMBER_LAST_ACTION_SETTING, true);
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  // The stand-in canvas holds a flat gray picture, so the search finds no grid
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { fillRect() {}, drawImage() {}, getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }) };
    }
  };
  try {
    await __test__.handleImportedImage(createImageFile("Plain.png"), { quickTarget: __test__.QUICK_TARGETS.DEFAULT });
    const created = env.state.sceneCreates.at(-1);
    assert.equal(created.name !== undefined, true);
    assert.equal("grid" in created, false);
    assert.equal("shiftX" in created, false);

    setSetting(__test__.AUTO_GRID_SETTING, false);
    const before = env.state.sceneCreates.length;
    await __test__.handleImportedImage(createImageFile("Plain.png"), { quickTarget: __test__.QUICK_TARGETS.DEFAULT });
    assert.equal(env.state.sceneCreates.length, before + 1);
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("the grid search is registered as a client setting", async () => {
  await env.hooks.trigger("init");
  const setting = env.state.registerCalls.find((entry) => entry.key === __test__.AUTO_GRID_SETTING);
  assert.equal(setting.data.scope, "client");
  assert.equal(setting.data.default, true);
  assert.equal(setting.data.config, true);
});

test("the token scope decides what else gets a token picture", async () => {
  const { ACTIONS } = __test__;
  const scene = createTokenScene();
  const hero = createActor("hero");
  const other = createActor("other", { owner: false });
  scene.tokens = [
    { id: "t1", actorId: "hero", isOwner: true },
    { id: "t3", actorId: "hero", isOwner: true },
    { id: "t4", actorId: "other", isOwner: false }
  ];
  env.game.actors = { get: (id) => ({ hero, other })[id] };
  env.canvas.tokens = { controlled: [{ document: { id: "t1", actorId: "hero", isOwner: true, actorLink: false }, actor: { id: "synthetic" } }] };
  try {
    // Only this token: nothing else changes
    await __test__.updateTokenImages({ path: "a.webp", tokenScope: "token" });
    assert.deepEqual(scene.tokenUpdates[0].updates, [{ _id: "t1", "texture.src": "a.webp" }]);
    assert.deepEqual(hero.updates, []);

    // The actor: prototype token and every token of the actor on the scene, also unlinked ones
    await __test__.updateTokenImages({ path: "b.webp", tokenScope: "actor" });
    assert.deepEqual(scene.tokenUpdates[1].updates.map((entry) => entry._id).sort(), ["t1", "t3"]);
    assert.deepEqual(hero.updates, [{ "prototypeToken.texture.src": "b.webp" }]);

    // With the portrait
    hero.updates = [];
    await __test__.updateTokenImages({ path: "c.webp", tokenScope: "portrait" });
    assert.deepEqual(hero.updates, [{ "prototypeToken.texture.src": "c.webp", img: "c.webp" }]);

    // A player only changes what is theirs
    enablePlayerTargets(ACTIONS.TOKEN_IMAGE);
    env.canvas.tokens.controlled = [{ document: { id: "t4", actorId: "other", isOwner: true }, actor: other }];
    other.updates = [];
    await __test__.updateTokenImages({ path: "d.webp", tokenScope: "portrait" });
    assert.deepEqual(other.updates, []);
    assert.deepEqual(scene.tokenUpdates.at(-1).updates, [{ _id: "t4", "texture.src": "d.webp" }]);

    // The decision carries the scope, the old checkbox means the actor
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, tokenScope: "portrait" }).tokenScope, "portrait");
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, tokenScope: "bogus" }).tokenScope, "token");
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, prototypeToken: true }).tokenScope, "actor");
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, tokenScope: "actor" }).prototypeToken, true);
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, squareCrop: true }, { video: true }).squareCrop, false);
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, squareCrop: true }).squareCrop, true);
    assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.CHAT_IMAGE, tokenScope: "actor", squareCrop: true }).squareCrop, false);
  } finally {
    delete env.canvas.tokens;
    delete env.game.actors;
  }
});

test("the last token scope and the square crop default reach the dialog", () => {
  setSetting(__test__.LAST_TOKEN_SCOPE_SETTING, "portrait");
  setSetting(__test__.SQUARE_TOKEN_CROP_SETTING, true);
  const defaults = __test__.getDialogDefaults();
  assert.equal(defaults.tokenScope, "portrait");
  assert.equal(defaults.squareCrop, true);
  assert.match(__test__.tokenScopeMarkup(defaults.tokenScope), /<option value="portrait" selected>/);
  assert.match(__test__.squareCropMarkup({ width: 800, height: 600, checked: true }), /name="squareCrop" checked/);
  assert.equal(__test__.squareCropMarkup({ width: 600, height: 600 }), "");
  assert.equal(__test__.squareCropMarkup({ width: 800, height: 600, video: true }), "");
  setSetting(__test__.ASK_TOKEN_SCOPE_SETTING, false);
  assert.equal(__test__.askForTokenScope(), false);
  setSetting(__test__.ASK_TOKEN_SCOPE_SETTING, true);
  assert.equal(__test__.askForTokenScope(), true);
});

test("the grid search only runs while the target is a new scene", async () => {
  const { ACTIONS } = __test__;
  const grid = createGridForm({ source: "default" });
  for ( const name of ["gridExact", "gridAnchorX", "gridAnchorY", "gridLead"] ) grid.form.elements[name] = Object.assign(new TestHTMLElement(), { value: "" });
  grid.form.isConnected = true;
  const listeners = [];
  grid.form.elements.action = { value: ACTIONS.TOKEN_IMAGE, addEventListener: (_type, handler) => listeners.push(handler) };
  let searches = 0;
  const answer = Promise.resolve({ found: false, reason: "noGrid" });
  const gridTools = { auto: true, search: () => { searches += 1; return answer; }, find: () => answer };
  const tools = new TestHTMLElement();
  tools.classList = { added: [], add(name) { this.added.push(name); }, remove() {} };
  grid.form.setQuerySelector("[data-grid-tools]", tools);

  __test__.bindGridFields(grid.form, { width: 4200, height: 2800, gridTools });
  assert.equal(searches, 0);
  assert.equal(grid.form.elements.gridSource.value, "default");

  // Switching to the scene target starts it once, going back and forth does not repeat it
  grid.form.elements.action.value = ACTIONS.SCENE_BACKGROUND;
  listeners[0]();
  assert.equal(searches, 1);
  await answer;
  await Promise.resolve();
  assert.equal(grid.form.elements.gridSource.value, "none");
  assert.deepEqual(tools.classList.added, ["is-missing"]);
  grid.form.elements.action.value = ACTIONS.TOKEN_IMAGE;
  listeners[0]();
  grid.form.elements.action.value = ACTIONS.SCENE_BACKGROUND;
  listeners[0]();
  assert.equal(searches, 1);
});

function createPictureDoc(uuid, source) {
  const document = {
    uuid,
    _source: source,
    updates: [],
    async update(data) {
      this.updates.push(data);
    }
  };
  return document;
}

test("a token picture can be put back: token, prototype and portrait exactly as they were", async () => {
  const scene = createTokenScene();
  const token = createPictureDoc("Scene.s.Token.t1", { texture: { src: "old-token.webp" } });
  token.id = "t1";
  scene.tokens = { get: (id) => (id === "t1" ? token : null), [Symbol.iterator]: function* () {} };
  const hero = Object.assign(createActor("hero"), { _source: { img: "old-portrait.webp", prototypeToken: { texture: { src: "old-proto.webp" } } } });
  env.game.actors = { get: () => hero };
  env.canvas.tokens = { controlled: [{ document: { id: "t1", uuid: token.uuid, actorId: "hero", isOwner: true, actorLink: true, parent: scene }, actor: hero }] };
  const documents = { [token.uuid]: token, [hero.uuid]: hero };
  const originalFromUuid = globalThis.fromUuid;
  globalThis.fromUuid = async (uuid) => documents[uuid] ?? null;
  __test__.UNDO_JOURNAL.clear();
  try {
    await __test__.updateTokenImages({ path: "new.webp", tokenScope: "portrait" });
    const record = __test__.UNDO_JOURNAL.latestFor(hero.uuid);
    assert.deepEqual(record.changes.map((change) => [change.uuid, change.path, change.before]), [
      [token.uuid, "texture.src", "old-token.webp"],
      [hero.uuid, "prototypeToken.texture.src", "old-proto.webp"],
      [hero.uuid, "img", "old-portrait.webp"]
    ]);
    assert.equal(__test__.UNDO_JOURNAL.latestFor(token.uuid).id, record.id);

    hero.updates = [];
    assert.equal(await __test__.restorePictureOf(token.uuid), true);
    assert.deepEqual(token.updates, [{ "texture.src": "old-token.webp" }]);
    assert.deepEqual(hero.updates, [{ "prototypeToken.texture.src": "old-proto.webp", img: "old-portrait.webp" }]);
    assert.equal(__test__.UNDO_JOURNAL.size, 0);
    assert.equal(env.state.notifications.info.at(-1), "SIPD.Undo.Restored");
    // Nothing left to put back
    assert.equal(await __test__.restorePictureOf(token.uuid), false);
  } finally {
    globalThis.fromUuid = originalFromUuid;
    delete env.canvas.tokens;
    delete env.game.actors;
  }
});

test("tile, portrait and item pictures are remembered and the last one comes back with the shortcut", async () => {
  const { ACTIONS, CONTEXT_KINDS } = __test__;
  const tile = createPictureDoc("Scene.s.Tile.a", { texture: { src: "old-tile.webp" } });
  const item = createPictureDoc("Item.i", { img: "old-item.webp" });
  item.name = "Sword";
  const documents = { [tile.uuid]: tile, [item.uuid]: item };
  const originalFromUuid = globalThis.fromUuid;
  globalThis.fromUuid = async (uuid) => documents[uuid] ?? null;
  __test__.UNDO_JOURNAL.clear();
  try {
    await __test__.replaceTileImage({ path: "new-tile.webp", context: { kind: "tile", document: tile, name: "Tile" } });
    await __test__.updateItemImage({ path: "new-item.webp", context: { kind: "item", document: item } });
    assert.equal(__test__.UNDO_JOURNAL.size, 2);
    assert.equal(await __test__.restoreLastPicture(), true);
    assert.deepEqual(item.updates.at(-1), { img: "old-item.webp" });
    assert.equal(await __test__.restoreLastPicture(), true);
    assert.deepEqual(tile.updates.at(-1), { "texture.src": "old-tile.webp" });
    assert.equal(await __test__.restoreLastPicture(), false);
    assert.equal(env.state.notifications.info.at(-1), "SIPD.Undo.Nothing");
    void ACTIONS;
    void CONTEXT_KINDS;
  } finally {
    globalThis.fromUuid = originalFromUuid;
  }
});

test("a picture that cannot be put back is reported and a gone document does not stop the others", async () => {
  const tile = createPictureDoc("Scene.s.Tile.a", { texture: { src: "old.webp" } });
  const originalFromUuid = globalThis.fromUuid;
  globalThis.fromUuid = async () => null;
  __test__.UNDO_JOURNAL.clear();
  try {
    await __test__.replaceTileImage({ path: "new.webp", context: { kind: "tile", document: tile, name: "Tile" } });
    assert.equal(await __test__.restorePictureOf(tile.uuid), false);
    assert.equal(env.state.notifications.warn.at(-1), "SIPD.Undo.Failed");
  } finally {
    globalThis.fromUuid = originalFromUuid;
  }
});

test("the first hint comes once for a GM who has not imported, never after an import", () => {
  env.state.gm = true;
  setSetting(__test__.FIRST_HINT_SETTING, "");
  setSetting(__test__.WINDOW_STATE_SETTING, {});
  env.state.settingWrites = [];
  env.state.notifications.info.length = 0;
  __test__.showFirstHint();
  assert.equal(env.state.notifications.info.length, 1);
  assert.equal(env.state.notifications.info[0], "SIPD.Hint.First");
  assert.equal(env.state.settingWrites.at(-1).value, "shown");
  // The next start: nothing
  __test__.showFirstHint();
  assert.equal(env.state.notifications.info.length, 1);

  // An import dialog was used before: the hint never comes and the state is closed
  setSetting(__test__.FIRST_HINT_SETTING, "");
  setSetting(__test__.WINDOW_STATE_SETTING, { import: { width: 860 } });
  __test__.showFirstHint();
  assert.equal(env.state.notifications.info.length, 1);
  assert.equal(env.state.settingWrites.at(-1).value, "used");

  // The first import ends it
  setSetting(__test__.FIRST_HINT_SETTING, "shown");
  __test__.markFirstUse();
  assert.equal(env.state.settingWrites.at(-1).value, "used");
  // Players never see it
  env.state.gm = false;
  setSetting(__test__.FIRST_HINT_SETTING, "");
  setSetting(__test__.WINDOW_STATE_SETTING, {});
  __test__.showFirstHint();
  assert.equal(env.state.notifications.info.length, 1);
  env.state.gm = true;
});

test("the dialog shows the size as WebP next to the original and the checkbox follows the setting", async () => {
  const originalBitmap = globalThis.createImageBitmap;
  const originalCanvas = globalThis.OffscreenCanvas;
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {} };
    }
    async convertToBlob() {
      return new Blob(["w".repeat(900)], { type: "image/webp" });
    }
  };
  try {
    setSetting(__test__.CONVERT_WEBP_SETTING, false);
    setSetting(__test__.MAX_IMAGE_SIZE_SETTING, 0);
    const png = new File(["p".repeat(8400)], "a.png", { type: "image/png" });
    const tools = await __test__.createWebpTools(png, { width: 800, height: 600 });
    assert.equal(tools.checked, false);
    assert.equal(tools.size, 8400);
    const markup = __test__.webpChoiceMarkup(tools);
    assert.match(markup, /data-option-row="webp"/);
    assert.doesNotMatch(markup, /name="webp" checked/);
    assert.equal(await tools.estimate(), 900);
    setSetting(__test__.CONVERT_WEBP_SETTING, true);
    assert.match(__test__.webpChoiceMarkup(await __test__.createWebpTools(png, { width: 800, height: 600 })), /name="webp" checked/);
    // Not for files that already are WebP, GIFs or videos
    assert.equal(await __test__.createWebpTools(new File(["w"], "a.webp", { type: "image/webp" }), { width: 800, height: 600 }), null);
    assert.equal(await __test__.createWebpTools(new File(["g"], "a.gif", { type: "image/gif" }), { width: 800, height: 600 }), null);
    assert.equal(__test__.webpChoiceMarkup(null), "");
  } finally {
    globalThis.createImageBitmap = originalBitmap;
    globalThis.OffscreenCanvas = originalCanvas;
  }
});

test("background removal and frame belong to token and portrait pictures only", () => {
  const ACTIONS = __test__.ACTIONS;
  const frame = { style: "round", source: "custom", custom: "#FF0000", thickness: 9 };
  const token = __test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, removeBackground: true, backgroundTolerance: 40, frame });
  assert.equal(token.removeBackground, true);
  assert.equal(token.backgroundTolerance, 40);
  assert.deepEqual(token.frame, { style: "flat", source: "custom", custom: "#ff0000", thickness: 9 });
  const portrait = __test__.normalizeActionDecision({ action: ACTIONS.ACTOR_PORTRAIT, removeBackground: true, frame });
  assert.equal(portrait.removeBackground, true);
  assert.equal(portrait.frame.style, "none");
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.CHAT_IMAGE, removeBackground: true, frame }).removeBackground, false);
  const video = __test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, removeBackground: true, frame }, { video: true });
  assert.equal(video.removeBackground, false);
  assert.equal(video.frame.style, "none");
  assert.equal(__test__.normalizeActionDecision({ action: ACTIONS.TOKEN_IMAGE, backgroundTolerance: "x" }).backgroundTolerance, 24);
  assert.equal(__test__.pixelToolsMarkup(null, {}), "");
  const markup = __test__.pixelToolsMarkup({ detected: {} }, { frameStyle: "square" });
  assert.ok(markup.includes("name=\"removeBackground\"") && markup.includes("data-frame-style=\"flatSquare\"") && markup.includes("aria-checked=\"true\""));
  assert.ok(markup.includes("name=\"frameStyle\" value=\"flatSquare\""));
  assert.equal((markup.match(/data-frame-style=/g) ?? []).length, 15);
  assert.equal(__test__.resolveDecisionFrame({ frame: { style: "none" } }), null);
  assert.deepEqual(__test__.resolveDecisionFrame({ frame }), { style: "flat", thickness: 9, color: "#ff0000" });
});
