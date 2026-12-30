// Shared by the homepage sample and Theme Builder.
const builderPalettes = (() => {
  const themes = [
    {
      // Standard Notes light defaults, mapped to the builder's editable colours.
      name: "Blank",
      bg: "#ffffff",
      side: "#eeeff1",
      fg: "#19191c",
      body: "#454545",
      tone: "#086dd6",
      line: "#dfe1e4",
      sel: "#fdfdfd",
      muted: "#72767e",
      success: "#007662",
      warning: "#ebad00",
      danger: "#cc2128",
    },
    {
      name: "Dusk",
      bg: "#191d2c",
      side: "#111523",
      fg: "#f4efff",
      body: "#d8dff2",
      tone: "#ffac95",
      line: "#3e445c",
    },
    {
      name: "Lagoon",
      bg: "#10252b",
      side: "#0b1b22",
      fg: "#e8fbff",
      body: "#cee5ea",
      tone: "#67def4",
      line: "#33545e",
    },
    {
      name: "Bramble",
      bg: "#291b29",
      side: "#201520",
      fg: "#fff2fb",
      body: "#ead4e4",
      tone: "#ff9bc7",
      line: "#56394e",
    },
    {
      name: "Porcelain",
      bg: "#fafbff",
      side: "#ebeff8",
      fg: "#20253d",
      body: "#363b54",
      tone: "#5037b6",
      line: "#cbd2e4",
    },
    {
      name: "Linen",
      bg: "#fffbef",
      side: "#f4ecd9",
      fg: "#352b22",
      body: "#504636",
      tone: "#963b17",
      line: "#dccfb7",
    },
    {
      name: "Willow",
      bg: "#f5fbf5",
      side: "#e4f1e5",
      fg: "#163c32",
      body: "#284b40",
      tone: "#00664e",
      line: "#c4d9ca",
    },
  ];
  const fonts = {
    System: "system-ui, sans-serif",
    Humanist: '"Trebuchet MS", sans-serif',
    Serif: "Georgia, serif",
    Monospace: 'ui-monospace, "Courier New", monospace',
  };
  const defaults = { font: "System", size: 14, leading: 1.65, radius: 5 };
  const channels = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
  const mix = (a, b, f) =>
    "#" +
    channels(a)
      .map((x, i) =>
        Math.round(x * (1 - f) + channels(b)[i] * f)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  function luminance(hex) {
    const [r, g, b] = channels(hex)
      .map((x) => x / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function ratio(a, b) {
    const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (hi + 0.05) / (lo + 0.05);
  }
  const ink = (bg) => (luminance(bg) > 0.17913 ? "#000000" : "#ffffff");
  function palette(name) {
    const t = themes.find((t) => t.name === name);
    const c = {};
    for (const key of ["bg", "side", "fg", "body", "tone", "line"]) {
      c[key] =
        t[key].length === 4 ? t[key].replace(/[a-f0-9]/gi, "$&$&") : t[key];
    }
    const dark = luminance(c.bg) < 0.18;
    return {
      ...c,
      sel: t.sel ?? mix(c.side, c.tone, 0.15),
      muted: t.muted ?? mix(c.bg, c.body, 0.78),
      success: t.success ?? (dark ? "#73dbab" : "#15754e"),
      warning: t.warning ?? (dark ? "#ffc071" : "#995304"),
      danger: t.danger ?? (dark ? "#ff8787" : "#b3263b"),
    };
  }
  // Keep both regular and selected rows visible against the mobile menu.
  // Recompute on each edit so restored projects need no stored menu colour.
  function menuBackground(bg, side, sel) {
    const contrast = color => Math.min(ratio(bg, color), ratio(sel, color));
    if (contrast(side) >= 1.25) return side;
    for (const amount of [0.16, 0.22, 0.28, 0.34, 0.4]) {
      const color = mix(bg, ink(bg), amount);
      if (contrast(color) >= 1.25) return color;
    }
    return contrast("#ffffff") > contrast("#000000") ? "#ffffff" : "#000000";
  }
  function stylesheet(s, themeName) {
    const { bg, side, fg, body, tone, line, sel, muted } = s;
    const v = {
      "theme-type": luminance(bg) < 0.18 ? "dark" : "light",
      "theme-name": themeName,
      "background-color": bg,
      "foreground-color": fg,
      "border-color": line,
      "shadow-color": line,
      "secondary-background-color": side,
      "secondary-foreground-color": fg,
      "secondary-border-color": line,
      "contrast-background-color": sel,
      "contrast-foreground-color": fg,
      "contrast-border-color": line,
      "secondary-contrast-background-color": sel,
      "secondary-contrast-foreground-color": fg,
      "secondary-contrast-border-color": line,
      "editor-background-color": bg,
      "editor-foreground-color": body,
      "paragraph-text-color": body,
      "editor-font-family": fonts[s.font],
      "general-border-radius": s.radius + "px",
      "info-backdrop-color": sel,
      "input-border-color": line,
      "input-placeholder-color": muted,
      "scrollbar-thumb-color": muted,
      "passive-color-0": muted,
      "passive-color-1": muted,
      "passive-color-2": tone,
      "passive-color-3": line,
      "passive-color-4": sel,
      "passive-color-5": menuBackground(bg, side, sel),
    };
    for (const [role, color] of Object.entries({
      neutral: body,
      info: tone,
      success: s.success,
      warning: s.warning,
      danger: s.danger,
    })) {
      v[role + "-color"] = color;
      v[role + "-contrast-color"] = ink(color);
    }
    return [
      ":root {",
      ...Object.entries(v).map(
        ([k, value]) => "  --sn-stylekit-" + k + ": " + value + ";",
      ),
      "  --navigation-item-selected-background-color: " + sel + ";",
      "}",
      "",
      // Standard Notes uses editor-specific accessory tints for the left border.
      // Change only the selection stripe so icons retain their original tints.
      ".content-list-item.selected {",
      "  border-left-color: var(--sn-stylekit-info-color);",
      "}",
      "",
      "#blocks-editor, #plain-editor, textarea#note-text-editor {",
      "  font-family: var(--sn-stylekit-editor-font-family);",
      "  font-size: " + s.size + "px;",
      "  line-height: " + s.leading + ";",
      "}",
      "",
    ].join("\n");
  }

  return { themes, fonts, defaults, channels, mix, luminance, ratio, ink, palette, stylesheet };
})();
