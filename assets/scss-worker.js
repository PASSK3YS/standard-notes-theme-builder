// Each compilation has an isolated virtual filesystem. Never resolve external files.
function compile(Sass, data, postMessage) {
  if (/@(?:use|forward)\b/i.test(data.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ""))) {
    postMessage({ error: "This compiler needs a single SCSS file without @use or @forward." });
    return;
  }
  Sass.compile(data, result => {
    if (result.status !== 0) {
      const location = result.line ? " at line " + result.line + ", column " + result.column : "";
      postMessage({ error: "SCSS error" + location + ": " + result.message });
    } else if (result.text.length > 262144) {
      postMessage({ error: "Compiled CSS is too large. Reduce the number of generated rules." });
    } else {
      postMessage({ css: result.text });
    }
  });
}

if (typeof module !== "undefined") {
  module.exports = compile;
} else {
  importScripts("sass.sync.js");
  self.onmessage = ({ data }) => compile(Sass, data, result => self.postMessage(result));
}
