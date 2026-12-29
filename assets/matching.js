// Change OKLCH lightness while keeping the source hue. Reduce chroma
// along the same hue until the result fits the sRGB hex colour controls.
function matchingColour(hex, lightness, limit, channels) {
  const [r,g,b] = channels(hex).map(n => n / 255)
    .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  const l = Math.cbrt(.41222147*r + .53633254*g + .05144599*b);
  const m = Math.cbrt(.21190350*r + .68069955*g + .10739696*b);
  const s = Math.cbrt(.08830246*r + .28171884*g + .62997870*b);
  const a = 1.9779985*l - 2.4285922*m + .4505937*s;
  const y = .025904*l + .7827718*m - .8086758*s;
  function rgb(scale) {
    const L = (lightness + scale*(.39633778*a + .21580376*y)) ** 3;
    const M = (lightness - scale*(.10556135*a + .06385417*y)) ** 3;
    const S = (lightness - scale*(.08948418*a + 1.29148555*y)) ** 3;
    return [4.07674166*L - 3.30771159*M + .23096993*S,
      -1.268438*L + 2.6097574*M - .3413194*S,
      -.00419609*L - .70341861*M + 1.7076147*S];
  }
  let high = Math.min(1, limit / (Math.hypot(a,y) || 1)), low = 0;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (rgb(mid).every(x => x >= 0 && x <= 1)) low = mid;
    else high = mid;
  }
  return "#" + rgb(low).map(x => x <= .0031308 ? 12.92*x : 1.055*x**(1/2.4) - .055)
    .map(x => Math.round(x*255).toString(16).padStart(2,"0")).join("");
}

function matchingTheme(source, checks, {channels, luminance, ratio}) {
  const dark = luminance(source.bg) >= .18;
  const suffix = dark ? " Dark" : " Light";
  const base = source.name.trim().replace(/\s+(dark|light)$/i, "") || source.preset;
  const name = base.slice(0, 64 - suffix.length).replace(/[\uD800-\uDBFF]$/, "").trimEnd() + suffix;
  return {...source, name, ...adjustedPalette(source, checks, {channels, ratio}, dark)};
}

function adjustedPalette(source, checks, {channels, ratio}, dark) {
  const copy = {};
  // Each role keeps its own hue, including separately tinted sidebars.
  for (const [key, day, night, cap] of [
    ["bg", .982, .225, .035], ["side", .948, .18, .045],
    ["sel", .885, .335, .075], ["line", .84, .40, .055],
    ["fg", .24, .95, .05], ["body", .35, .87, .055],
    ["muted", .54, .69, .065], ["tone", .54, .78, .25],
    ["success", .5, .8, .21], ["warning", .56, .84, .21], ["danger", .52, .75, .23],
  ]) {
    const surfaces = checks.filter(([,fg]) => fg === key).map(([, ,bg]) => copy[bg]);
    let lightness = dark ? night : day;
    for (;;) {
      copy[key] = matchingColour(source[key], lightness, cap, channels);
      if (surfaces.every(bg => ratio(copy[key], bg) >= Number(source.contrastTarget))) break;
      if (lightness <= .01 || lightness >= .99) break;
      lightness += dark ? .01 : -.01;
    }
  }
  return copy;
}
