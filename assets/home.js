// Use only built-in palettes. Community submissions belong in the Theme Directory.
const frame = document.querySelector("#sample-frame");
const nameLabel = document.querySelector("#palette-name");
const buttons = document.querySelectorAll(".dots button");
let selected = buttons[0];
let sheet;

function show(button) {
  selected = button;
  const name = button.dataset.preset;
  const colours = builderPalettes.palette(name);
  for (const other of buttons) other.setAttribute("aria-pressed", String(button === other));
  nameLabel.textContent = name;
  frame.parentElement.style.setProperty("--accentNote", colours.tone);
  frame.title = name + " preview · Weekend in Cork";
  if (sheet) sheet.textContent = builderPalettes.stylesheet(
    { ...builderPalettes.defaults, ...colours }, name.toLowerCase()
  );
}

for (const button of buttons) {
  const colours = builderPalettes.palette(button.dataset.preset);
  button.style.setProperty("--one", colours.bg);
  button.style.setProperty("--two", colours.tone);
  button.onclick = () => show(button);
}
mountSample(frame, app => {
  const doc = app.ownerDocument;
  doc.body.inert = true;
  // Cloning drops the demo's event handlers while preserving the initial note.
  const snapshot = app.cloneNode(true);
  snapshot.querySelectorAll("input, textarea").forEach(field => field.readOnly = true);
  snapshot.querySelector(".foot").childNodes.forEach(node => {
    if (node.nodeType === 3) node.textContent = " Sample notes";
  });
  app.replaceWith(snapshot);
  sheet = doc.createElement("style");
  const layout = doc.createElement("style");
  layout.textContent = `.app * {scrollbar-width:none!important}
#note-text-editor {padding-right:var(--gutter,16px)}
/* The home sample cannot scroll. Keep its text readable on short screens. */
@media(max-height:445px) {
  #note-text-editor {font-size:14px;line-height:1.4;padding-block:10px}
  .content-title-bar {padding-block:7px}
  .heading {flex-wrap:nowrap}
  .tools {display:none}
  .title {min-width:0}
  .category {margin-top:2px}
}
@media(max-width:370px) {
  .tools {display:none}
  #note-text-editor {padding-inline:10px;font-size:14px;line-height:1.4}
}`;
  doc.head.append(sheet, layout);
  const desktop = matchMedia("(min-width:981px)");
  function adjustCrop() {
    doc.documentElement.style.setProperty("--gutter", desktop.matches ? "92px" : "16px");
  }
  desktop.addEventListener("change", adjustCrop);
  adjustCrop();
  show(selected);
});
