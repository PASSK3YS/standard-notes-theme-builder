function setupSpotlightSubmission(el, project, exportCSS, openTab) {
  const dialog = el("theme-publish");
  const name = el("publish-name");
  const description = el("publish-description");
  let previous;
  el("publish").onclick = () => {
    const current = project();
    if (!current) return;
    if (previous !== current.state) {
      name.value = current.state.pair
        ? current.state.name.replace(/\s+(light|dark)$/i, "")
        : current.state.name;
      description.value = "";
      previous = current.state;
    }
    const paired = Boolean(current.state.pair);
    el("publish-pair").hidden = !paired;
    el("publish-single").hidden = paired;
    el("publish-export").textContent = paired ? "Export both stylesheets" : "Export theme";
    el("publish-status").textContent = "";
    el("publish-appearance").textContent = current.appearance;
    dialog.showModal();
  };
  el("close-publish").onclick = () => dialog.close();
  el("publish-export").onclick = exportCSS;
  el("publish-submit").onclick = () => {
    for (const field of [name, description]) {
      field.setCustomValidity(field.value.trim() ? "" : "Please fill in this field.");
      if (!field.reportValidity()) return;
    }
    const link = new URL("https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new");
    link.searchParams.set("template", "theme.yml");
    link.searchParams.set("title", name.value.trim());
    link.searchParams.set("description", description.value.trim());
    openTab(link.href, "_blank", "noopener,noreferrer");
  };
}

function hostingZipFilename(name) {
  // Preserve the display name while avoiding unsafe paths and reserved filenames.
  const base = name
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, "-")
    .trim()
    .replace(/[. ]+$/, "");
  if (!base || /^-+$/.test(base)) return "My theme.zip";
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(base);
  return (reserved ? "_" : "") + base + ".zip";
}

function validThemeVersion(value) {
  return typeof value === "string" &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value) &&
    value.split(".").every((part) => Number.isSafeInteger(Number(part)));
}

function nextThemeVersion(value) {
  if (!validThemeVersion(value)) return;
  const [major, minor, patch] = value.split(".");
  const next = Number(patch) + 1;
  if (Number.isSafeInteger(next)) return [major, minor, next].join(".");
}

// Only request the three known sibling files, never arbitrary URLs from JSON.
async function checkInstallLink(latest, signal) {
  async function read(file, limit) {
    const response = await fetch(new URL(file, latest), {
      signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
    });
    if (!response.ok) {
      const hint = response.status === 404
        ? "Check capital letters in the folder and filename, then confirm deployment has finished."
        : "Check that the file is public and opens without signing in.";
      throw Error(`${file} returned HTTP ${response.status}. ${hint}`);
    }
    if (!response.body || response.headers.get("content-type")?.includes("text/html"))
      throw Error(`${file} returned a page or an empty response. Check your published folder URL.`);
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw Error(`${file} is too large to test. Check the uploaded file.`);
      chunks.push(value);
    }
    return new Blob(chunks);
  }

  const json = await read("ext.json", 65536);
  let manifest;
  try {
    manifest = JSON.parse(await json.text());
  } catch {
    throw Error("ext.json is not valid JSON. Check that you uploaded the extracted files.");
  }
  if (manifest?.content_type !== "SN|Theme" || manifest.main !== "theme.css" ||
      !manifest.identifier || !manifest.name || !validThemeVersion(manifest.version))
    throw Error("ext.json is missing theme details. Download and upload the builder files again.");
  if (manifest.latest_url !== latest || manifest.url !== new URL("theme.css", latest).href ||
      manifest.download_url !== new URL("theme.zip", latest).href)
    throw Error("The links in ext.json don’t match this folder. Check capital letters, then download and upload all three files again.");

  const css = await (await read("theme.css", 1024 * 1024)).text();
  if (!css.trim() || css.trimStart().startsWith("<"))
    throw Error("Check theme.css. The stylesheet is empty or contains HTML.");
  const zip = await read("theme.zip", 2 * 1024 * 1024);
  if (zip.size < 22 || await zip.slice(0, 4).text() !== "PK\x03\x04")
    throw Error("Check theme.zip. Upload the inner ZIP without extracting it.");
}

function createThemeBundle(css, name, id, url, version, dockIcon) {
  if (!validThemeVersion(version)) throw Error("Invalid theme version");
  const { zipSync, strToU8 } = fflate;
  const manifest = {
    identifier: "custom.theme." + id,
    name,
    version,
    description: name + " theme for Standard Notes",
    content_type: "SN|Theme",
    area: "themes",
    main: "theme.css",
    dock_icon: dockIcon,
    url: new URL("theme.css", url).href,
    latest_url: new URL("ext.json", url).href,
    download_url: new URL("theme.zip", url).href,
  };
  const files = {
    "theme.css": strToU8(css),
    "ext.json": strToU8(JSON.stringify(manifest, null, 2)),
  };
  // Desktop reads sn.main from the extracted package and otherwise opens index.html.
  const desktop = {
    name: manifest.identifier,
    version: manifest.version,
    sn: { main: manifest.main },
  };
  return zipSync({
    ...files,
    "theme.zip": zipSync({
      ...files,
      "package.json": strToU8(JSON.stringify(desktop, null, 2)),
    }),
  });
}

// Parse in a detached sheet. Never attach imported styles to the builder UI.
// Browsers can reuse a blocked resource without firing another violation
// event on redo. Derive the notice from the active CSS, not event timing.
// This is a UI hint only. The iframe's CSP still enforces resource blocking.
function previewHasExternalLinks(css) {
  // Skip comments and literal strings, including generated content.
  const tokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|@import\b|\burl\(|(?:-webkit-)?image-set\(/gi;
  for (const match of css.matchAll(tokens)) {
    const token = match[0].toLowerCase();
    if (token.startsWith("@import")) return true;
    if (token.startsWith("url(")) {
      const value = css.slice(match.index + token.length).trimStart().replace(/^["']/, "").trimStart();
      if (!/^(?:data:|#|["')]|$)/i.test(value)) return true;
    }
    if (token.endsWith("image-set(")) {
      const images = css.slice(match.index + token.length).split(")", 1)[0];
      if (/(?:^|,)\s*["'](?!data:|#)/i.test(images)) return true;
    }
  }
  return false;
}

function hasThemeRules(css) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  function hasDeclarations(rules) {
    return Array.from(rules).some(rule =>
      rule.style?.length || (rule.cssRules && hasDeclarations(rule.cssRules))
    );
  }
  return hasDeclarations(sheet.cssRules);
}

function setupThemeImport(el, maxLength, parseProject, apply) {
  const dialog = el("theme-import");
  const code = el("import-code");
  const error = el("import-error");
  const label = el("choose-css").querySelector("span");
  const submit = el("apply-css");
  let request = 0;
  let fromFile = false;

  function reading(busy) {
    code.readOnly = busy;
    submit.disabled = el("choose-project").disabled = el("choose-css").disabled = busy;
  }
  function open() {
    request++;
    reading(false);
    code.value = "";
    fromFile = false;
    label.textContent = "Choose CSS file";
    error.textContent = "";
    dialog.showModal();
  }
  el("quick-import").onclick = el("load-project").onclick = open;
  el("close-import").onclick = () => dialog.close();
  el("choose-css").onclick = () => el("css-file").click();
  el("choose-project").onclick = () => el("project-file").click();
  code.oninput = () => {
    error.textContent = "";
    fromFile = false;
    label.textContent = "Choose CSS file";
  };

  function validateLength(text) {
    if (text.length > maxLength)
      throw new Error("CSS must be " + maxLength.toLocaleString() + " characters or fewer.");
  }
  function finish(patch, isCSS) {
    dialog.close();
    apply(patch, isCSS);
  }
  async function read(input, isCSS) {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    const id = ++request;
    // An unsuccessful replacement must not submit the previously chosen file.
    if (isCSS && fromFile) {
      fromFile = false;
      code.value = "";
      label.textContent = "Choose CSS file";
    }
    error.textContent = "";
    reading(true);
    try {
      if (isCSS && !/\.css$/i.test(file.name)) throw new Error("Choose a .css file.");
      if (file.size > (isCSS ? 4 * maxLength : 1024 * 1024))
        throw new Error(isCSS ? "This CSS file is too large." : "Choose a project under 1 MB.");
      const text = await file.text();
      if (!dialog.open || request !== id) return;
      if (isCSS) {
        validateLength(text);
        code.value = text;
        fromFile = true;
        label.textContent = file.name;
        code.scrollTop = 0;
      } else {
        finish(parseProject(text), false);
      }
    } catch (err) {
      if (dialog.open && request === id)
        error.textContent = isCSS ? err.message : "Choose a valid JSON project exported by this builder.";
    } finally {
      if (request === id) reading(false);
    }
  }
  el("css-file").onchange = e => read(e.target, true);
  el("project-file").onchange = e => read(e.target, false);
  submit.onclick = () => {
    const css = code.value;
    try {
      validateLength(css);
      if (!css.trim() || !hasThemeRules(css))
        throw new Error("Choose a CSS file or paste a complete rule, including the selector and braces.");
    } catch (err) {
      error.textContent = err.message;
      code.focus();
      return;
    }
    finish({ customCSS: css }, true);
  };
}

async function initBuilder(app) {
  const { themes, fonts, defaults, channels, mix, luminance, ratio, ink, palette } = builderPalettes;
  const stylesheet = settings => builderPalettes.stylesheet(settings, slug(settings));
  const el = (id) => document.getElementById(id);
  const source = document.querySelector(".theme-export textarea");
  const message = el("studio-message"),
    status = el("export-status");
  const fields = {
    bg: "Editor",
    side: "Sidebar",
    fg: "Headings",
    body: "Body text",
    tone: "Accent",
    line: "Borders",
    sel: "Selected row",
    muted: "Subtle text",
    success: "Success",
    warning: "Warning",
    danger: "Danger",
  };
  const units = { size: "px", leading: "", radius: "px" };
  const controls = {};
  let selected = "tone";
  const panels = document.querySelectorAll("#studio [data-panel]");
  const stage = document.querySelector("#studio .stage");
  const settings = document.querySelector("#studio .settings");
  const fullPreview = el("full-preview");
  if (document.fullscreenEnabled && stage.requestFullscreen) {
    fullPreview.hidden = false;
    fullPreview.onclick = async () => {
      try {
        if (document.fullscreenElement === stage) await document.exitFullscreen();
        else await stage.requestFullscreen();
      } catch {
        fullPreview.title = "Full screen unavailable in this browser";
      }
    };
    document.addEventListener("fullscreenchange", () => {
      const active = document.fullscreenElement === stage;
      fullPreview.title = active ? "Exit full screen" : "Full screen preview";
      fullPreview.setAttribute("aria-label", fullPreview.title);
      fullPreview.setAttribute("aria-pressed", String(active));
      fullPreview.querySelector("path").setAttribute("d", active
        ? "M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"
        : "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6");
    });
  }
  function expandPreview(expand) {
    stage.classList.toggle("expanded", expand);
    el("expand-preview").setAttribute("aria-expanded", String(expand));
    el("expand-preview").textContent = expand ? "Collapse" : "Expand";
  }
  el("expand-preview").onclick = () => {
    expandPreview(!stage.classList.contains("expanded"));
    stage.scrollIntoView({ block: "start" });
  };
  function revealSettings() {
    const mobile = el("expand-preview").getBoundingClientRect().width > 0;
    if (!mobile) return;
    const top = stage.offsetHeight;
    const rect = settings.getBoundingClientRect();
    if (rect.top < top || rect.top + 210 > window.innerHeight) {
      if (window.innerHeight > 590)
        stage.parentElement.scrollIntoView({ block: "start" });
      else settings.scrollIntoView({ block: "start" });
    }
  }
  function panel(name) {
    expandPreview(false);
    stage.classList.toggle("editing-css", name === "custom" || name === "layers");
    for (const tab of panels) {
      const active = name === tab.dataset.panel;
      tab.setAttribute("aria-pressed", String(active));
      el(tab.dataset.panel).hidden = !active;
    }
  }
  for (const tab of panels) {
    tab.setAttribute("aria-controls", tab.dataset.panel);
    tab.onclick = () => {
      panel(tab.dataset.panel);
      revealSettings();
    };
  }
  el("export").onclick = () => {
    panel("project");
    revealSettings();
    document
      .querySelector('[data-panel="project"]')
      .focus({ preventScroll: true });
  };
  el("reset-type").onclick = () => change(defaults);
  const undo = [],
    redo = [];
  const initial = (preset) => ({
    version: 1,
    themeVersion: "1.0.0",
    contrastTarget: "4.5",
    name: "My theme",
    customCSS: "",
    layers: {},
    preset,
    ...defaults,
    ...palette(preset),
  });
  let state = initial("Dusk"),
    compare = false,
    lastKey = null;
  function slug(theme = state) {
    return (
      theme.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "my-theme"
    );
  }
  // Export and preview the same CSS. Keep it out of the builder document.
  function fullCSS(theme = state, layers = layerCSS) {
    const base = stylesheet(theme);
    return (theme.customCSS
      ? base + "\n/* Custom CSS */\n" + theme.customCSS + "\n"
      : base) + layers;
  }
  app.classList.add("builder-preview");
  const demo = app.ownerDocument;
  const themeSheet = demo.createElement("style");
  demo.head.append(themeSheet);


  // Resolve theme variables in the isolated preview. Only computed colours
  // cross back to the compact palette and status buttons, never raw CSS.
  const colourNames = {
    bg: "editor-background", line: "border", side: "secondary-background", fg: "foreground",
    body: "editor-foreground", tone: "info", sel: "contrast-background",
    muted: "input-placeholder", success: "success", warning: "warning", danger: "danger",
  };
  const probes = demo.createElement("div");
  probes.hidden = true;
  demo.body.append(probes);
  const samples = Object.entries(colourNames).map(([key, name]) => {
    const probe = demo.createElement("span");
    probe.hidden = true;
    probe.style.color = `var(--sn-stylekit-${name}-color)`;
    probes.append(probe);
    return [key, probe];
  });

  function parseProject(text, draft = false) {
    const data = JSON.parse(text);
    const clean = parseVersion(data, draft);
    if (data.pair !== undefined) {
      const {active, other} = data.pair;
      if (!["light", "dark"].includes(active) || other?.pair !== undefined) throw Error();
      clean.pair = {active, other: parseVersion(other, draft)};
    }
    return clean;
  }
  function parseVersion(data, draft) {
    if (
      data?.version !== 1 ||
      typeof data.preset !== "string" ||
      (data.customCSS !== undefined &&
        (typeof data.customCSS !== "string" ||
          data.customCSS.length > 65536)) ||
      typeof data.name !== "string" ||
      data.name.length > 64
    )
      throw Error();
    if (typeof data.font !== "string" || !Object.hasOwn(fonts, data.font))
      throw Error();
    // Old projects predate version selection. Start at the last fixed export version.
    const { themeVersion = "1.0.2" } = data;
    // Tab drafts can contain a partially typed version.
    if (typeof themeVersion !== "string" || themeVersion.length > 50 ||
        (!draft && !validThemeVersion(themeVersion))) throw Error();
    const clean = {
      version: 1,
      themeVersion,
      name: data.name,
      contrastTarget: data.contrastTarget === "7" ? "7" : "4.5",
      preset: data.preset === "Blank (default)" ? "Blank" : data.preset,
      layers: builderLayers.parse(data.layers),
      customCSS: data.customCSS ?? "",
      font: data.font,
    };
    for (const key of Object.keys(fields)) {
      if (typeof data[key] !== "string" || !/^#[0-9a-f]{6}$/i.test(data[key]))
        throw Error();
      clean[key] = data[key];
    }
    for (const key of Object.keys(units)) {
      const n = data[key],
        field = el(key).cloneNode();
      field.value = n;
      if (
        !Number.isFinite(n) ||
        field.valueAsNumber !== n ||
        !field.validity.valid
      )
        throw Error();
      clean[key] = n;
    }
    // Older projects used gallery palettes. Preserve every saved colour.
    if (!themes.some((t) => t.name === clean.preset))
      clean.preset = luminance(clean.bg) < 0.18 ? "Dusk" : "Porcelain";
    return clean;
  }

  // History snapshots contain both versions. A switch changes the view,
  // while undo returns to the version where the last edit was made.
  function change(patch, key = null, replace = false) {
    const next = replace ? patch : { ...state, ...patch };
    if (key === null || key !== lastKey) {
      undo.push(state);
      if (undo.length > 100) undo.shift();
    }
    lastKey = key;
    redo.length = 0;
    state = next;
    compare = false;
    render();
    savedThemes.changed();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(state);
    state = from.pop();
    lastKey = null;
    compare = false;
    render();
    savedThemes.changed();
  }
  el("undo").onclick = () => travel(undo, redo);
  el("redo").onclick = () => travel(redo, undo);
  el("studio").addEventListener("focusout", () => (lastKey = null));
  el("studio").addEventListener("change", () => (lastKey = null));
  // A preset can have the opposite appearance to the slot being edited.
  // Reset, comparison and preset selection must agree on the same colours.
  function versionPalette(name) {
    const base = palette(name);
    if (!state.pair || (luminance(base.bg) < .18) === (state.pair.active === "dark")) return base;
    const match = matchingTheme({...base, name, contrastTarget:state.contrastTarget}, checks, builderPalettes);
    return Object.fromEntries(Object.keys(base).map(key => [key, match[key]]));
  }
  const presets = el("presets");
  for (const { name } of themes) {
    const colours = palette(name);
    const button = document.createElement("button");
    button.dataset.preset = name;
    const strip = document.createElement("span");
    strip.className = "strip";
    strip.setAttribute("aria-hidden", "true");
    for (const key of ["side", "bg", "line", "tone", "fg"]) {
      const sample = document.createElement("i");
      sample.style.backgroundColor = colours[key];
      strip.append(sample);
    }
    button.append(strip, name);
    button.onclick = () => change({ preset: name, ...versionPalette(name) });
    presets.append(button);
  }
  const custom = el("custom-css");
  custom.oninput = () => change({ customCSS: custom.value }, "customCSS");
  el("example-css").onclick = () => {
    const example = ":root {\n  --sn-stylekit-info-color: #d95f86;\n}";
    const value = (custom.value ? custom.value + "\n\n" : "") + example;
    if (value.length > custom.maxLength) {
      el("custom-status").textContent = "Not enough space for an example.";
      return;
    }
    change({ customCSS: value });
    custom.focus();
    custom.setSelectionRange(value.length, value.length);
  };
  el("theme-name").oninput = (e) => change({ name: e.target.value }, "name");
  const versionField = el("theme-version");
  const increaseVersion = el("increase-version");
  versionField.oninput = () => change({ themeVersion: versionField.value }, "themeVersion");
  increaseVersion.onclick = () => {
    const next = nextThemeVersion(state.themeVersion);
    if (!next) return;
    change({ themeVersion: next });
    el("version-feedback").textContent = "Theme version increased to " + next;
  };
  el("reset-palette").onclick = () => change(versionPalette(state.preset));
  el("generate").onclick = () => {
    const { tone } = state,
      dark = luminance(state.bg) < 0.18;
    const base = dark ? "#080912" : "#ffffff",
      text = dark ? "#ffffff" : "#10111b";
    change({
      bg: mix(base, tone, 0.07),
      side: mix(base, tone, 0.14),
      sel: mix(base, tone, 0.26),
      line: mix(base, tone, 0.36),
      fg: mix(text, tone, 0.13),
      body: mix(text, tone, 0.24),
      muted: mix(text, tone, 0.49),
    });
  };
  function selectColour(key) {
    selected = key;
    panel("colours");
    compare = false;
    render();
    revealSettings();
  }
  for (const target of document.querySelectorAll(
    "#studio [data-pick], #samples button",
  )) {
    target.onclick = () =>
      selectColour(target.dataset.pick || target.dataset.sample);
  }
  // Scale the RGB channels towards black or white from the gesture's
  // starting colour so dragging through either endpoint preserves its hue.
  const lightness = (rgb) => (Math.max(...rgb) + Math.min(...rgb)) / 510;
  let shadeBase;
  el("shade").oninput = () => {
    if (lastKey !== "shade") shadeBase = state[selected];
    const start = lightness(channels(shadeBase)),
      end = el("shade").valueAsNumber / 100;
    const value =
      end === start
        ? shadeBase
        : end < start
          ? mix(shadeBase, "#000000", 1 - end / start)
          : mix(shadeBase, "#ffffff", (end - start) / (1 - start));
    change({ [selected]: value }, "shade");
  };
  for (const [key, label] of Object.entries(fields)) {
    const row = document.createElement("div"),
      paint = document.createElement("span");
    row.className = "swatch";
    paint.className = "paint";
    const picker = document.createElement("input"),
      hex = document.createElement("input");
    picker.type = "color";
    picker.setAttribute("aria-label", label + " colour");
    hex.type = "text";
    hex.required = true;
    hex.pattern = "#?[a-fA-F0-9]{6}";
    hex.maxLength = 7;
    hex.setAttribute("aria-label", label + " hex value");
    hex.spellcheck = false;
    hex.title = "Enter six hex digits, for example #123abc";
    picker.oninput = () => change({ [key]: picker.value }, key);
    hex.oninput = () => {
      if (!hex.validity.valid) {
        savedThemes.incomplete();
        message.textContent =
          "Enter six hex digits for " + label.toLowerCase() + ".";
        return;
      }
      change({ [key]: "#" + hex.value.replace("#", "").toLowerCase() }, key);
    };
    const chip = document.createElement("button");
    chip.textContent = label;
    chip.onclick = () => selectColour(key);
    el("palette").append(chip);
    controls[key] = { picker, hex, row, chip };
    paint.append(picker, hex);
    row.append(label, paint);
    el("active-colour").append(row);
  }
  for (const name of Object.keys(fonts)) el("font").add(new Option(name, name));
  el("font").onchange = (e) => change({ font: e.target.value });
  for (const key of Object.keys(units))
    el(key).oninput = (e) => change({ [key]: e.target.valueAsNumber }, key);
  const checks = [
    ["Note body", "body", "bg", "Take the early train"],
    ["Note title", "fg", "bg", "Weekend in Cork"],
    ["Sidebar text", "fg", "side", "Notes"],
    ["Selected row", "fg", "sel", "★ Pinned"],
    ["Accent on editor", "tone", "bg", "# Travel"],
    ["Subtle text on editor", "muted", "bg", "Edited yesterday"],
    ["Subtle text on sidebar", "muted", "side", "Archive"],
  ];
  function previewPalette(preview, score, copy) {
    for (const key of ["bg", "side", "sel", "line", "tone", "fg", "body", "muted"])
      preview.style.setProperty("--match-" + key, copy[key]);
    preview.style.fontFamily = fonts[copy.font];
    preview.style.fontSize = copy.size + "px";
    preview.style.lineHeight = copy.leading;
    preview.style.setProperty("--match-radius", copy.radius + "px");
    const passed = checks.filter(([, fg, bg]) => ratio(copy[fg], copy[bg]) >= Number(copy.contrastTarget));
    score.textContent = passed.length + " of " + checks.length +
      " palette checks passed at " + copy.contrastTarget + ":1.";
  }
  setupImageTheme(el, () => state, checks, previewPalette, palette => {
    change(palette);
    message.textContent = "Image colours applied. Undo restores your previous colours.";
  }, valid);
  const matching = el("match-dialog");
  const matchButton = el("match-create");
  const matchName = el("match-name");
  const opposite = mode => mode === "light" ? "dark" : "light";
  const single = ({pair, ...theme}) => theme;
  for (const mode of ["light", "dark"]) {
    el("pair-" + mode).onclick = () => {
      if (!state.pair || state.pair.active === mode || !valid()) return;
      state = {...state.pair.other, pair: {active: mode, other: single(state)}};
      lastKey = null;
      compare = false;
      render();
      savedThemes.changed();
    };
  }
  el("pair-detach").onclick = () => {
    if (!valid()) return;
    change(single(state), null, true);
    message.textContent = "Kept this version. Undo restores the pair.";
    matchButton.focus();
  };
  el("match-close").onclick = () => matching.close();
  matchButton.onclick = () => {
    if (!valid()) return;
    const copy = matchingTheme(state, checks, builderPalettes);
    previewPalette(el("match-preview"), el("match-score"), copy);
    el("match-warning").hidden = !copy.customCSS.trim() && !Object.keys(copy.layers).length;
    el("match-heading").textContent = matchButton.textContent;
    el("match-error").textContent = "";
    matchName.value = copy.name;
    el("match-form").onsubmit = event => {
      event.preventDefault();
      if (event.submitter === el("pair-create")) {
        matching.close();
        const active = luminance(state.bg) < .18 ? "light" : "dark";
        change({...copy, name: matchName.value.trim(), pair: {active, other: state}}, null, true);
        el("pair-" + active).focus();
        message.textContent = "Both versions are in this draft. Switch between Light and Dark to edit each one.";
        return;
      }
      try {
        savedThemes.saveMatching(copy, matchName.value);
      } catch {
        el("match-error").textContent = "Couldn’t save this copy. Check browser storage and try again.";
        return;
      }
      matching.close();
      el("studio-message").textContent = "Open “" + matchName.value.trim() + "” in Saved themes to edit it.";
    };
    matching.showModal();
  };
  const target = el("target");
  const formatRatio = (r) => (Math.floor(r * 100) / 100).toFixed(2) + ":1";

  // A shared colour must work on every surface where we use it.
  function suggestion(fg, minimum) {
    const surfaces = checks
      .filter(([, key]) => key === fg)
      .map(([, , bg]) => state[bg]);
    for (let step = 1; step <= 100; step++) {
      for (const end of ["#ffffff", "#000000"]) {
        const candidate = mix(state[fg], end, step / 100);
        if (surfaces.every((bg) => ratio(candidate, bg) >= minimum))
          return candidate;
      }
    }
  }
  const audits = checks.map(([label, fg, bg, sample]) => {
    const row = document.createElement("div"),
      example = document.createElement("span"),
      value = document.createElement("strong"),
      fix = document.createElement("button"),
      edit = document.createElement("button");
    row.className = "audit-row";
    example.textContent = sample;
    edit.textContent = "Edit " + fields[bg].toLowerCase();
    edit.onclick = () => selectColour(bg);

    row.append(label, value, example, fix, edit);
    el("audit").append(row);
    return (r, minimum, patch) => {
      const low = r < minimum;
      const colour = patch[fg];
      example.style.color = state[fg];
      example.style.backgroundColor = state[bg];
      value.textContent = (low ? "Low · " : "") + formatRatio(r);
      fix.hidden = !low || !colour;
      edit.hidden = !low;
      if (low && colour) {
        fix.textContent = "Use " + colour;
        fix.setAttribute(
          "aria-label",
          "Use " + colour + " for " + fields[fg].toLowerCase(),
        );
        fix.onclick = () => change({ [fg]: colour });
      }
    };
  });
  function updateContrast() {
    const minimum = Number(target.value);
    const ratios = checks.map(([, fg, bg]) => ratio(state[fg], state[bg]));
    const link = el("pair-link");
    let weakest = -1;
    checks.forEach(([, fg, bg], i) => {
      if (
        (selected === fg || selected === bg) &&
        (weakest < 0 || ratios[i] < ratios[weakest])
      )
        weakest = i;
    });
    link.hidden = weakest < 0;
    if (weakest >= 0) {
      const r = ratios[weakest];
      link.textContent =
        checks[weakest][0] +
        " · " +
        formatRatio(r) +
        (r < minimum ? " · Low contrast" : " · View contrast");
    }
    const low = checks.filter((_, i) => ratios[i] < minimum);
    const patch = {};
    for (const [, fg] of low) {
      if (fg in patch) continue;
      const colour = suggestion(fg, minimum);
      if (colour) patch[fg] = colour;
    }
    audits.forEach((update, i) => update(ratios[i], minimum, patch));
    const count = Object.keys(patch).length;
    el("summary").textContent =
      `${checks.length - low.length} of ${checks.length} contrast checks passed`;
    el("report").classList.toggle("low", low.length > 0);
    const manual = low.some(([, fg]) => !patch[fg]);
    el("score").textContent = low.length
      ? low.length +
        (low.length === 1 ? " text sample falls" : " text samples fall") +
        " below " +
        minimum +
        ":1." +
        (manual
          ? " Where no text colour is suggested, try changing the background."
          : "")
      : "All sample text meets your " + minimum + ":1 target.";
    el("improve").hidden = el("fix-info").hidden = !count;
    el("improve").textContent =
      "Improve " + count + (count === 1 ? " text colour" : " text colours");
    el("improve").onclick = () => change(patch);
  }
  target.onchange = () => change({ contrastTarget: target.value });
  el("pair-link").onclick = () => {
    const tab = document.querySelector('[data-panel="access"]');
    tab.click();
    tab.focus({ preventScroll: true });
  };
  function previewHex(color, fallback) {
    if (/^#[0-9a-f]{6}$/i.test(color)) return color;
    const rgb = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    return rgb ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : fallback;
  }
  function showPreview() {
    el("compare-note").hidden = !compare;
    const s = compare ? {...initial(state.preset), ...versionPalette(state.preset)} : state;
    const css = compare ? stylesheet(s) : fullCSS();
    if (themeSheet.textContent !== css) {
      el("blocked-preview").hidden = !previewHasExternalLinks(css);
      themeSheet.textContent = css;
    }
    const mini = el("mini");
    // Plain palettes can render directly, even when the browser suspends hidden frames.
    // Custom rules still resolve inside the sandbox so overrides stay local to it.
    const customRules = Boolean(s.customCSS.trim() || (!compare && layerCSS));
    stage.classList.toggle("status-preview", ["success", "warning", "danger"].includes(selected));
    for (const [key, probe] of samples) {
      const color = customRules
        ? demo.defaultView.getComputedStyle(probe).color || s[key]
        : s[key];
      mini.style.setProperty("--" + key, color);
      const badge = el("samples").querySelector(`[data-sample="${key}"]`);
      if (!badge) continue;
      // A computed colour can be rgb(), hsl(), or a wide-gamut colour.
      const hex = previewHex(color, s[key]);
      badge.style.backgroundColor = color;
      badge.style.color = ink(hex);
      badge.style.borderRadius = s.radius + "px";
    }
    mini.style.setProperty("--editor-font", fonts[s.font]);
    for (const key of Object.keys(units))
      mini.style.setProperty("--" + (key === "size" ? "editor-size" : key), s[key] + units[key]);
    el("compare").setAttribute("aria-pressed", String(compare));
    el("compare").textContent = compare ? "Show custom" : "Show original";
    document.querySelector(".stage-bar h2").textContent = compare
      ? "Original"
      : "Live preview";
  }
  el("compare").onclick = () => {
    compare = !compare;
    showPreview();
  };
  function setPhonePreview(phone) {
    el("snKC").classList.toggle("phone", phone);
    el("compact").setAttribute("aria-pressed", String(phone));
    el("desktop").setAttribute("aria-pressed", String(!phone));
  }
  el("compact").onclick = () => setPhonePreview(true);
  el("desktop").onclick = () => setPhonePreview(false);
  el("report").onclick = () => {
    const tab = document.querySelector('[data-panel="access"]');
    tab.click();
    tab.focus();
  };
  let layerCSS = "";
  const renderLayers = setupLayers(el("layer-options"), () => state.layers, change,
    (id, css) => download(slug() + "-" + id + ".css", css, "text/css"), render, app);
  let previousMode;
  function render() {
    const mode = state.pair?.active;
    if (previousMode !== mode) {
      for (const button of presets.children) {
        const colours = versionPalette(button.dataset.preset);
        const keys = ["side", "bg", "line", "tone", "fg"];
        [...button.querySelectorAll(".strip i")].forEach((chip, i) => {
          chip.style.backgroundColor = colours[keys[i]];
        });
      }
      // Each published variant must have its own hosting folder.
      host.value = "";
      host.oninput();
      previousMode = mode;
    }
    el("pair-bar").hidden = el("pair-options").hidden = el("pair-files").hidden = !mode;
    matchButton.hidden = Boolean(mode);
    el("pair-name").textContent = el("pair-name").title = state.name.trim() || "My theme";
    for (const key of ["light", "dark"])
      el("pair-" + key).setAttribute("aria-pressed", String(mode === key));
    el("css-heading").textContent = mode ? (mode === "light" ? "Light" : "Dark") + " stylesheet" : "Stylesheet";
    el("save-project").textContent = mode ? "Export paired project" : "Export project";
    el("pair-status").textContent = "";
    matchButton.textContent = luminance(state.bg) < 0.18 ? "Create light version" : "Create dark version";
    const layers = renderLayers();
    layerCSS = layers.css;
    el("layer-warning").hidden = !layers.pending;
    for (const button of document.querySelectorAll("#publish, #package, #copy-css, #copy-combined, .theme-export .download"))
      button.disabled = layers.pending;
    for (const [key, { picker, hex, row, chip }] of Object.entries(controls)) {
      row.hidden = key !== selected;
      chip.style.setProperty("--chip", state[key]);
      chip.setAttribute("aria-pressed", String(key === selected));
      picker.value = state[key];
      if (document.activeElement !== hex || lastKey !== key)
        hex.value = state[key];
    }
    const shade = el("shade");
    if (lastKey !== "shade")
      shade.value = Math.round(lightness(channels(state[selected])) * 100);
    el("shade-value").textContent = shade.value + "%";
    shade.style.setProperty("--shade", state[selected]);
    shade.style.setProperty("--position", shade.value + "%");
    shade.setAttribute("aria-label", fields[selected] + " lightness");
    if (el("theme-name").value !== state.name)
      el("theme-name").value = state.name;
    if (versionField.value !== state.themeVersion)
      versionField.value = state.themeVersion;
    const versionOK = validThemeVersion(state.themeVersion);
    versionField.setCustomValidity(versionOK ? "" : "Use three numbers without leading zeros, such as 1.0.3.");
    versionField.setAttribute("aria-invalid", String(!versionOK));
    increaseVersion.disabled = !nextThemeVersion(state.themeVersion);
    el("version-feedback").textContent = versionOK ? "" : versionField.validationMessage;
    for (const button of presets.children) {
      const active = button.dataset.preset === state.preset;
      if (active && button.getAttribute("aria-pressed") !== "true") {
        presets.scrollLeft = button.offsetLeft - (presets.clientWidth - button.offsetWidth) / 2;
      }
      button.setAttribute("aria-pressed", String(active));
    }
    el("font").value = state.font;
    for (const key of Object.keys(units)) {
      el(key).value = state[key];
      document.querySelector('#studio output[for="' + key + '"]').textContent =
        state[key] + units[key];
    }
    el("undo").disabled = !undo.length;
    el("redo").disabled = !redo.length;
    target.value = state.contrastTarget;
    updateContrast();
    showPreview();
    if (custom.value !== state.customCSS) custom.value = state.customCSS;
    el("palette-only").hidden = !state.customCSS.trim() && !layerCSS;
    source.value = layers.pending ? "" : fullCSS();
    const combined = el("combined-css");
    combined.value = source.value;
    if (lastKey === "customCSS") combined.scrollTop = combined.scrollHeight;
    el("custom-status").textContent = el("package-status").textContent = "";
    message.textContent = status.textContent = "";
  }
  function valid() {
    const input = document.querySelector("#studio .paint input:invalid");
    if (!input) return true;
    panel("colours");
    input.reportValidity();
    return false;
  }
  function download(filename, data, type) {
    if (!valid()) return;
    const link = document.createElement("a");
    link.download = filename;
    link.href = URL.createObjectURL(new Blob([data], { type }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  setupThemeImport(el, custom.maxLength, parseProject, (patch, isCSS) => {
    change(patch, null, !isCSS);
    if (isCSS || patch.customCSS) panel("custom");
    message.textContent = (isCSS ? "CSS imported." : "Project opened.") +
      " Undo restores your previous theme.";
    stage.scrollIntoView({ block: "nearest" });
  });
  setupSpotlightSubmission(el, () => {
    if (!valid()) return;
    if (compare) el("compare").click();
    const bg = el("mini").style.getPropertyValue("--bg").trim();
    const appearance = luminance(previewHex(bg, state.bg)) < 0.18 ? "Dark" : "Light";
    return { state, appearance: state.pair ? (state.pair.active === "light" ? "Light" : "Dark") : appearance };
  }, () => state.pair ? exportPair(true) : download("theme.css", fullCSS(), "text/css"), window.open.bind(window));
  function validProject() {
    if (!valid() || !versionField.reportValidity()) return false;
    if (state.pair && !validThemeVersion(state.pair.other.themeVersion)) {
      el("pair-status").textContent = "Check the version number in the " + opposite(state.pair.active) + " theme.";
      return false;
    }
    return true;
  }
  el("save-project").onclick = () => {
    if (!validProject()) return;
    download(slug() + (state.pair ? "-pair.json" : ".json"), JSON.stringify(state, null, 2), "application/json");
  };
  el("pair-zip").onclick = () => exportPair(false);
  async function exportPair(publish) {
    if (!state.pair || (!publish && !validProject())) return;
    const project = state, {active, other} = project.pair;
    const button = el(publish ? "publish-export" : "pair-zip");
    const info = el(publish ? "publish-status" : "pair-status");
    button.disabled = true;
    info.textContent = "Preparing both stylesheets…";
    let mode = active;
    try {
      const files = {};
      if (!publish) files["project.json"] = fflate.strToU8(JSON.stringify(project, null, 2));
      for (const theme of [project, other]) {
        const layers = await builderLayers.exportCSS(theme.layers);
        if (state !== project) return;
        files[mode + ".css"] = fflate.strToU8(fullCSS(theme, layers));
        mode = opposite(mode);
      }
      download(slug() + (publish ? "-stylesheets.zip" : "-pair.zip"), fflate.zipSync(files), "application/zip");
      info.textContent = publish ? "Includes light.css and dark.css." : "Includes light.css, dark.css and project.json.";
    } catch (error) {
      if (state === project) info.textContent = "Couldn’t export the " + mode + " theme. " + error.message;
    } finally {
      button.disabled = false;
    }
  }
  document.querySelector(".theme-export .download").onclick = () =>
    download(slug() + ".css", source.value, "text/css");
  async function copyField(field, feedback, success) {
    const value = field.value;
    try {
      await navigator.clipboard.writeText(value);
      if (field.value === value) feedback.textContent = success;
    } catch {
      const details = field.closest("details");
      if (details) details.open = true;
      field.focus();
      field.select();
      feedback.textContent = "Text selected. Copy it manually.";
    }
  }
  el("copy-css").onclick = () => {
    if (valid()) copyField(source, status, "CSS copied.");
  };
  el("copy-combined").onclick = () =>
    copyField(el("combined-css"), el("custom-status"), "CSS copied.");
  const host = el("host-url"),
    link = el("install-link"),
    feedback = el("package-status");
  function folder() {
    try {
      const url = new URL(host.value);
      if (
        url.protocol !== "https:" ||
        /^(www\.)?github\.com$/i.test(url.hostname) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        /\.(css|json|zip)$/i.test(url.pathname)
      )
        return;
      if (!url.pathname.endsWith("/")) url.pathname += "/";
      return url;
    } catch {
      return;
    }
  }
  const testLink = el("test-install");
  const testStatus = el("test-status");
  let activeCheck;
  host.oninput = () => {
    activeCheck?.abort();
    activeCheck = null;
    const url = folder();
    link.value = url ? new URL("ext.json", url).href : "";
    testLink.disabled = el("copy-install").disabled = !url;
    el("host-error").textContent = host.value && !url
      ? "Paste the public HTTPS folder URL from your hosting service. For GitHub Pages, copy it from Settings → Pages."
      : "";
    feedback.textContent = testStatus.textContent = el("copy-status").textContent = "";
  };
  host.oninput();
  testLink.onclick = async () => {
    if (!link.value || activeCheck) return;
    const check = new AbortController();
    activeCheck = check;
    const timer = setTimeout(() => check.abort(), 15000);
    testLink.disabled = true;
    testStatus.textContent = "Checking the manifest, stylesheet and ZIP…";
    try {
      await checkInstallLink(link.value, check.signal);
      if (activeCheck === check)
        testStatus.textContent = "The manifest links match and all three files are reachable. Copy the install link.";
    } catch (error) {
      if (activeCheck !== check) return;
      testStatus.textContent = check.signal.aborted
        ? "The check timed out. Try again when deployment finishes."
        : error instanceof TypeError
          ? "Couldn’t read the files. Check your connection, folder capitalisation and public access. Your host must allow cross-origin requests (CORS)."
          : error.message;
    } finally {
      clearTimeout(timer);
      check.abort();
      if (activeCheck === check) {
        activeCheck = null;
        testLink.disabled = false;
      }
    }
  };
  el("copy-install").onclick = () =>
    copyField(link, el("copy-status"), "Install link copied.");
  el("package").onclick = async () => {
    if (!valid() || !versionField.reportValidity()) return;
    host.oninput();
    const url = folder();
    if (!url) {
      feedback.textContent =
        "Enter an HTTPS folder URL such as https://example.org/theme/.";
      host.focus();
      return;
    }
    const css = source.value,
      name = state.name.trim() || "My theme";
    const latest = link.value, version = state.themeVersion;
    try {
      const { strToU8 } = fflate;
      const bytes = await crypto.subtle.digest("SHA-256", strToU8(latest));
      if (
        latest !== link.value ||
        version !== state.themeVersion ||
        css !== source.value ||
        name !== (state.name.trim() || "My theme")
      )
        return;
      const id = Array.from(new Uint8Array(bytes, 0, 12), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const bundle = createThemeBundle(css, name, id, url, version, {
        type: "circle",
        background_color: state.tone,
        foreground_color: ink(state.tone),
        border_color: state.line,
      });
      const filename = hostingZipFilename(name);
      download(filename, bundle, "application/zip");
      feedback.textContent = `Extract ${filename} from your downloads, then follow step 4.`;
    } catch {
      feedback.textContent =
        "Could not create the ZIP. Reload the builder over HTTPS and try again.";
    }
  };
  const savedThemes = setupSavedThemes(el, parseProject, () => state, project => change(project, null, true), valid);
  state = savedThemes.restore() || state;
  render();
}
