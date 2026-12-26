const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const read = path => readFileSync(require.resolve("../" + path), "utf8");
const setup = runInNewContext(read("assets/builder.js") + "\nsetupSpotlightSubmission", { URL });

function builder() {
  const elements = {};
  const el = id => elements[id] ??= {
    setCustomValidity(message) { this.message = message; },
    reportValidity() { return !this.message; },
    showModal() { this.open = true; },
    close() { this.open = false; },
  };
  const project = { state: { name: "Sea Glass", customCSS: "private" }, appearance: "Dark" };
  const tabs = [], downloads = [];
  setup(el, () => project, () => downloads.push(true), (...args) => tabs.push(args));
  const click = id => el(id).onclick();
  click("publish");
  for (const id of Object.keys(elements)) assert.ok(read("builder/index.html").includes('id="' + id + '"'));
  return { el, project, tabs, downloads, click };
}

test("opening, exporting and closing stay local, changing projects clears the draft", () => {
  const { el, project, tabs, downloads, click } = builder();
  assert.equal(el("publish-name").value, "Sea Glass");
  assert.equal(el("publish-appearance").textContent, "Dark");
  el("publish-description").value = "Mint accents";
  click("publish-export");
  click("close-publish");
  assert.equal(el("theme-publish").open, false);
  click("publish");
  assert.equal(el("publish-description").value, "Mint accents");
  click("close-publish");
  project.state = { name: "Snow" };
  project.appearance = "Light";
  click("publish");
  assert.equal(el("publish-description").value, "");
  assert.equal(el("publish-appearance").textContent, "Light");
  assert.equal(downloads.length, 1);
  assert.equal(tabs.length, 0);
});

test("only a completed title and description reach the GitHub issue form", () => {
  const { el, tabs, click } = builder();
  click("publish-submit");
  el("publish-description").value = "  Light + dark? #1 & 2 🌊 ";
  el("publish-name").value = "   ";
  click("publish-submit");
  assert.equal(tabs.length, 0);
  el("publish-name").value = " Mint & café ";
  click("publish-submit");
  assert.equal(tabs.length, 1);
  const [href, target, flags] = tabs[0];
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, "https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    template: "theme.yml", title: "Mint & café", description: "Light + dark? #1 & 2 🌊"
  });
  for (const field of ["description", "appearance"]) assert.ok(read(".github/ISSUE_TEMPLATE/theme.yml").includes("id: " + field));
  assert.equal(target, "_blank");
  assert.equal(flags, "noopener,noreferrer");
});
