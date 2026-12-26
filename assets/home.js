// Reuse the builder's default note and responsive layout as a static sample.
const frame = document.querySelector("#sample-frame");
const link = document.querySelector("#themeLink");
const buttons = document.querySelectorAll(".dots button");
const error = document.querySelector("#sample-error");
const sheets = new Map();
let selected = buttons[0];
let sheet;
let entries;

async function show(button) {
  selected = button;
  const id = button.dataset.id;
  for (const other of buttons) other.setAttribute("aria-pressed", String(button === other));
  link.textContent = button.title + " →";
  link.href = "preview/" + id + "/";
  frame.parentElement.style.setProperty("--accentNote", button.dataset.palette.split(" ")[3]);
  try {
    entries ??= catalogue().catch(err => { entries = null; throw err; });
    const item = (await entries).find(theme => theme.id === id);
    if (button !== selected) return;
    if (!item) throw Error("Unknown sample");
    if (!sheets.has(id)) sheets.set(id, await themeCSS(item));
    if (button !== selected || !sheet) return;
    sheet.textContent = sheets.get(id);
    frame.title = button.title + " preview · Weekend in Cork";
    frame.hidden = false;
    error.hidden = true;
  } catch {
    if (button !== selected) return;
    frame.hidden = true;
    error.hidden = false;
  }
}

for (const button of buttons) button.onclick = () => show(button);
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
  layout.textContent = ".app * {scrollbar-width:none!important} #note-text-editor {padding-right:var(--gutter,16px)}";
  doc.head.append(sheet, layout);
  const desktop = matchMedia("(min-width:981px)");
  function adjustCrop() {
    doc.documentElement.style.setProperty("--gutter", desktop.matches ? "92px" : "16px");
  }
  desktop.addEventListener("change", adjustCrop);
  adjustCrop();
  show(selected);
});
