// Work on a small, local canvas. Weight partially transparent pixels by coverage.
function extractImageColours(pixels) {
  const bins = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    if (!alpha) continue;
    const key = (pixels[i] >> 4) * 256 + (pixels[i+1] >> 4) * 16 + (pixels[i+2] >> 4);
    if (!bins.has(key)) bins.set(key, {rgb:[0,0,0], weight:0});
    const bin = bins.get(key);
    bin.weight += alpha;
    for (let n = 0; n < 3; n++) bin.rgb[n] += pixels[i+n] * alpha;
  }
  const colours = [...bins.values()].sort((a,b) => b.weight - a.weight);
  for (const bin of colours) bin.rgb = bin.rgb.map(x => x / bin.weight);
  if (!colours.length) return [];

  // Spread the seeds across distinct colours, then refine using weighted means.
  const distance = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
  const centres = [colours[0].rgb];
  while (centres.length < 6) {
    let best, score = 0;
    for (const bin of colours) {
      const d = Math.min(...centres.map(rgb => distance(rgb, bin.rgb)));
      const rank = d * Math.sqrt(bin.weight);
      if (d > 32**2 && rank > score) { best = bin.rgb; score = rank; }
    }
    if (!best) break;
    centres.push(best);
  }
  let groups;
  for (let step = 0; step < 8; step++) {
    groups = centres.map(() => ({rgb:[0,0,0], weight:0}));
    for (const bin of colours) {
      let index = 0, min = Infinity;
      for (let j = 0; j < centres.length; j++) {
        const d = distance(bin.rgb, centres[j]);
        if (d < min) { min = d; index = j; }
      }
      const group = groups[index];
      group.weight += bin.weight;
      for (let n = 0; n < 3; n++) group.rgb[n] += bin.rgb[n] * bin.weight;
    }
    groups.forEach(({rgb, weight}, i) => {
      if (weight) centres[i] = rgb.map(x => x / weight);
    });
  }
  const total = groups.reduce((sum,g) => sum + g.weight, 0);
  return centres.map((rgb,i) => ({
    hex: "#" + rgb.map(x => Math.round(x).toString(16).padStart(2,"0")).join(""),
    share: groups[i].weight / total,
    colourfulness: Math.max(...rgb) - Math.min(...rgb),
  })).filter(c => c.share).sort((a,b) => b.share - a.share);
}

function imagePalette(colours, accent, dark, contrastTarget, checks, palettes) {
  const {mix, luminance} = palettes;
  const sorted = colours.map(c => c.hex).sort((a,b) => luminance(a) - luminance(b));
  const surface = dark ? sorted[0] : sorted.at(-1);
  const ink = dark ? sorted.at(-1) : sorted[0];
  const dominant = colours[0].hex;
  const source = {
    bg: mix(surface, dominant, .35), side: dominant,
    line: mix(dominant, accent, .45), sel: accent, tone: accent,
    fg: ink, body: mix(ink, dominant, .2), muted: mix(ink, dominant, .55),
    success: "#159963", warning: "#db8a14", danger: "#de4056", contrastTarget,
  };
  const patch = adjustedPalette(source, checks, palettes, dark);
  // Preserve the exact source swatch when it already reads well as a link.
  if (palettes.ratio(accent, patch.bg) >= Number(contrastTarget)) patch.tone = accent;
  return patch;
}

function setupImageTheme(el, current, checks, preview, apply, valid) {
  const dialog = el("image-dialog"), file = el("image-file"), thumb = el("image-thumb");
  const result = el("image-result"), options = el("image-swatches"), error = el("image-error");
  const modes = el("image-modes"), submit = el("image-apply");
  let colours, accent, dark, palette, url, request = 0;
  function clear() {
    request++;
    file.value = "";
    palette = colours = null;
    thumb.removeAttribute("src");
    if (url) URL.revokeObjectURL(url);
    url = null;
    options.replaceChildren();
    error.textContent = "";
    result.hidden = thumb.hidden = true;
    submit.disabled = true;
    el("image-choose").textContent = "Choose image";
  }
  function render() {
    const state = current();
    palette = imagePalette(colours, accent, dark, state.contrastTarget, checks, builderPalettes);
    for (const button of options.children)
      button.setAttribute("aria-pressed", String(button.dataset.colour === accent));
    for (const button of modes.children)
      button.setAttribute("aria-pressed", String(button.dataset.mode === (dark ? "dark" : "light")));
    modes.hidden = Boolean(state.pair);
    el("image-tone-label").textContent = palette.tone === accent ? "Original" : "Adjusted";
    el("image-tone").textContent = palette.tone.toUpperCase();
    preview(el("image-preview"), el("image-score"), {...state, ...palette});
    el("image-warning").hidden = !state.customCSS.trim() && !Object.values(state.layers).some(item => item.on);
    submit.textContent = state.pair ? "Apply to " + state.pair.active + " version" : "Apply colours";
  }
  async function load(image) {
    clear();
    const token = request;
    // Some file pickers leave the MIME type empty. Decoding still verifies the file.
    if (!image || !(image.type ? /^image\/(jpeg|png|webp|avif|gif)$/i.test(image.type)
        : /\.(jpe?g|png|webp|avif|gif)$/i.test(image.name))) {
      error.textContent = "Choose a JPEG, PNG, WebP, AVIF or GIF image.";
      return;
    }
    error.textContent = "Reading colours…";
    try {
      url = URL.createObjectURL(image);
      thumb.src = url;
      await thumb.decode();
      if (token !== request) return;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 144 / Math.max(thumb.naturalWidth, thumb.naturalHeight));
      canvas.width = Math.max(1, Math.round(thumb.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(thumb.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(thumb, 0, 0, canvas.width, canvas.height);
      colours = extractImageColours(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    } catch {
      if (token !== request) return;
      clear();
      error.textContent = "Couldn’t read that image. Try a different file.";
      return;
    }
    if (!colours.length) {
      clear();
      error.textContent = "This image is fully transparent. Choose one with visible colours.";
      return;
    }
    const rank = c => c.colourfulness * Math.sqrt(c.share);
    accent = colours.reduce((a,b) => rank(a) >= rank(b) ? a : b).hex;
    const pair = current().pair;
    dark = pair ? pair.active === "dark" :
      colours.reduce((sum,c) => sum + c.share * builderPalettes.luminance(c.hex), 0) < .18;
    for (const {hex} of colours) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.colour = hex;
      button.style.backgroundColor = hex;
      button.title = "Use " + hex.toUpperCase() + " as the accent";
      button.setAttribute("aria-label", button.title);
      button.onclick = () => { accent = hex; render(); };
      options.append(button);
    }
    error.textContent = "";
    el("image-choose").textContent = "Change image";
    render();
    thumb.hidden = result.hidden = submit.disabled = false;
  }
  el("image-create").onclick = () => {
    if (!valid()) return;
    clear();
    dialog.showModal();
  };
  el("image-close").onclick = () => dialog.close();
  dialog.onclose = clear;
  el("image-choose").onclick = () => file.click();
  file.onchange = () => { if (file.files.length) load(file.files[0]); };
  dialog.ondragover = event => event.preventDefault();
  dialog.ondrop = event => { event.preventDefault(); load(event.dataTransfer.files[0]); };
  for (const button of modes.children)
    button.onclick = () => { dark = button.dataset.mode === "dark"; render(); };
  submit.onclick = () => {
    if (!palette) return;
    const patch = palette;
    dialog.close();
    apply(patch);
  };
}
