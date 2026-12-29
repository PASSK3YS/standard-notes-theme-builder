// Each preset produces a standalone stylesheet. Shared background slots let
// textures stack in the full theme and when loaded as individual files.
const builderLayers = (() => {
  const accent = "var(--sn-stylekit-info-color, #086dd6)";
  const ink = "var(--sn-stylekit-editor-foreground-color, #888)";
  const side = "var(--sn-stylekit-secondary-background-color, #888)";
  const tint = (colour, n) => `color-mix(in srgb, ${colour} ${n}%, transparent)`;
  const row = "#items-column .content-list-item";
  const selected = row + ":is(.selected, [aria-pressed=true], [aria-selected=true], .border-info)";
  const texture = (name, image, size) => `#editor-content {
  --snt-${name}: ${image};
  --snt-${name}-size: ${size};
  background-image: var(--snt-grid, none), var(--snt-paper, none), var(--snt-aurora, none);
  background-size: var(--snt-grid-size, auto), var(--snt-paper-size, auto), var(--snt-aurora-size, auto);
}`;
  const presets = [
    ["glass", "Frosted Glass", "Soften the sidebar and note list.", "Blur", 2, 24, 12, "px",
      n => `#navigation, #items-column {
  background: linear-gradient(140deg, ${tint(accent, 13)}, transparent 65%), ${tint(side, 84)};
  backdrop-filter: blur(${n}px);
}`],
    ["aurora", "Aurora", "Drift soft pools of colour across the editor.", "Intensity", 2, 24, 12, "%",
      n => texture("aurora", `radial-gradient(ellipse at 30% 30%, ${tint(accent, n)}, transparent 45%), radial-gradient(ellipse at 65% 70%, ${tint("var(--sn-stylekit-success-color, teal)", n)}, transparent 45%)`, "165% 165%, 165% 165%") + `
@media (prefers-reduced-motion: no-preference) {
  #editor-content { animation: snt-aurora 24s ease-in-out infinite alternate; }
  @keyframes snt-aurora {
    from { background-position: 0 0, 0 0, 0% 20%, 100% 80%; }
    to { background-position: 0 0, 0 0, 90% 100%, 10% 0%; }
  }
}`],
    ["paper", "Paper Texture", "Give the writing surface a fine grain.", "Grain", 2, 16, 7, "%",
      n => texture("paper", `repeating-conic-gradient(from 17deg, ${tint(ink,n)} 0deg 11deg, transparent 11deg 55deg)`, "3px 3px")],
    ["focus", "Focus Fade", "Dim side panes while typing on desktop.", "Dimming", 5, 45, 25, "%",
      n => `@media (min-width: 711px) {
  body:has(#editor-content:focus-within) :is(#navigation, #items-column):not(:hover, :focus-within) { opacity: ${(100-n)/100}; }
}`],
    ["grid", "Dot Grid", "Add a dotted notebook background.", "Spacing", 10, 36, 20, "px",
      n => texture("grid", `radial-gradient(circle, ${tint(ink,17)} 1px, transparent 1.2px)`, `${n}px ${n}px`)],
    ["glow", "Ambient Glow", "Highlight the selected note and active editor.", "Spread", 4, 32, 18, "px",
      n => `${selected}, #editor-content:focus-within { box-shadow: inset 0 0 ${n}px ${tint(accent,28)}; }`],
    ["cards", "Floating Cards", "Separate notes with soft, rounded edges.", "Corners", 2, 22, 12, "px",
      n => `${row} {
  box-sizing: border-box;
  width: calc(100% - 16px);
  margin: 6px 8px;
  border-radius: ${n}px;
  box-shadow: 0 2px 6px #0002, 0 0 0 1px ${tint(ink,12)};
}
${row}::after { display: none; }`],
    ["markers", "Margin Markers", "Mark the selected note with the accent colour.", "Width", 3, 10, 5, "px",
      n => `${selected} { border-inline-start: ${n}px solid ${accent}; }`],
  ];
  function parse(raw = {}) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error();
    const clean = {};
    for (const [id,,,,min,max] of [...presets, ["custom"]]) {
      if (!Object.hasOwn(raw,id)) continue;
      const item = raw[id];
      if (typeof item?.on !== "boolean") throw Error();
      if (id === "custom") {
        if (!["css","scss"].includes(item.syntax) || typeof item.code !== "string" || item.code.length > 12288) throw Error();
        clean.custom = {on:item.on, syntax:item.syntax, code:item.code};
      } else {
        if (!Number.isInteger(item.value) || item.value < min || item.value > max) throw Error();
        clean[id] = {on:item.on, value:item.value};
      }
    }
    return clean;
  }
  function stylesheet(layers, compiled) {
    let css = "";
    function append(name, rules) {
      if (rules.trim()) css += "\n/* " + name + " */\n" + rules + "\n";
    }
    for (const [id, name, , , , , , , generate] of presets) {
      if (layers[id]?.on) append(name, generate(layers[id].value));
    }
    const custom = layers.custom;
    if (custom?.on) append("Custom Layer", custom.syntax === "scss" ? compiled : custom.code);
    return css;
  }
  function scss(layers) {
    const item = layers.custom;
    return item?.on && item.syntax === "scss" && item.code.trim() ? item.code : null;
  }
  function compile(input, done) {
    let worker, timer;
    function cancel() {
      clearTimeout(timer);
      worker?.terminate();
    }
    function finish(result) {
      cancel();
      done(result);
    }
    try {
      worker = new Worker(new URL("assets/scss-worker.js", document.baseURI));
      worker.onmessage = e => finish(e.data);
      worker.onerror = () => finish({error:"Could not load the SCSS compiler."});
      timer = setTimeout(() => finish({error:"Compilation timed out."}), 8000);
      worker.postMessage(input);
    } catch {
      finish({error:"Open the builder over HTTPS or localhost for SCSS."});
    }
    return cancel;
  }
  async function exportCSS(layers) {
    const input = scss(layers);
    if (!input) return stylesheet(layers, "");
    const {css, error} = await new Promise(resolve => compile(input, resolve));
    if (error) throw Error(error);
    return stylesheet(layers, css);
  }
  return { presets, parse, stylesheet, scss, compile, exportCSS };
})();

function setupLayers(root, read, change, download, refresh, app) {
  const rows = [];
  let previous = null, compiled = "", notice = "", pending = false, timer, cancel;
  function compile(input) {
    if (previous === input) return;
    previous = input;
    clearTimeout(timer);
    cancel?.();
    compiled = "";
    pending = Boolean(input);
    notice = pending ? "Compiling locally…" : "";
    if (!pending) return;
    timer = setTimeout(() => {
      cancel = builderLayers.compile(input, ({css, error}) => {
        if (previous !== input) return;
        compiled = css || "";
        pending = Boolean(error);
        notice = error || "Compiled locally.";
        refresh();
      });
    }, 300);
  }
  for (const [id, name, hint, label, min, max, value, unit, generate] of [
    ...builderLayers.presets, ["custom", "Custom Layer", "Write a separate CSS or SCSS effect."],
  ]) {
    const custom = id === "custom";
    const defaults = custom ? { on:false, syntax:"css", code:"" } : { on:false, value };
    const current = () => read()[id] || defaults;
    const update = (patch, key) => change({ layers: {...read(), [id]: {...current(), ...patch}} }, key);
    const row = document.createElement("div");
    row.className = "layer-option";
    // All markup here comes from the fixed preset definitions.
    row.innerHTML = `<button type="button" aria-controls="layer-${id}">${name}</button>
      <p>${hint}</p>
      <div id="layer-${id}" hidden>
        ${custom ? `<label>Language<select><option value="css">CSS</option><option value="scss">SCSS</option></select></label>
          <label for="layer-code">Layer code</label>
          <textarea id="layer-code" spellcheck="false" rows="6" maxlength="12288" placeholder="#editor-content { border-radius: 12px; }"></textarea>
          <p role="status"></p>` :
        `<label for="range-${id}">${label}<output for="range-${id}"></output></label>
         <input type="range" id="range-${id}" min="${min}" max="${max}">`}
        <button type="button" aria-label="Download ${name} CSS">Download CSS</button>
      </div>`;
    root.append(row);
    const toggle = row.querySelector("button"), controls = row.querySelector("div");
    const save = controls.querySelector("button"), field = controls.querySelector("input,textarea");
    const language = controls.querySelector("select");
    toggle.onclick = () => {
      const on = !current().on;
      update({on});
      if (on) {
        app.classList.remove("showfolders");
        const list = ["glass","cards","markers","glow"].includes(id);
        if (list && app.classList.contains("focus")) app.querySelector(".expand").click();
        app.classList.toggle("showlist",list);
      }
    };
    if (custom) language.onchange = () => update({syntax:language.value});
    field.oninput = () => update(custom ? {code:field.value} : {value:field.valueAsNumber}, "layer-" + id);
    const css = () => custom ? (current().syntax === "scss" ? compiled : current().code) : generate(current().value);
    save.onclick = () => download(id, css());
    rows.push(() => {
      const item = current();
      toggle.setAttribute("aria-pressed", String(item.on));
      controls.hidden = !item.on;
      if (custom) {
        language.value = item.syntax;
        if (field.value !== item.code) field.value = item.code;
        compile(builderLayers.scss(read()));
        controls.querySelector("p").textContent = notice;
        save.disabled = pending || !css().trim();
      } else {
        field.value = item.value;
        controls.querySelector("output").value = item.value + unit;
      }
    });
  }
  return () => {
    rows.forEach(render => render());
    return { css: builderLayers.stylesheet(read(), compiled), pending };
  };
}
