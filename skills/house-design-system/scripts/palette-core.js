/*
 * Palette recipe of the house design system: one brand color -> every color role, light and dark,
 * plus contrast checks. Implements references/theme-and-art.md ("Making a palette from one brand
 * color"); the mixing amounts below are the typical values of that recipe, measured from the
 * reference implementation's eight hand-made palettes.
 *
 * Works in Node (require) and in the browser (window.HousePalette). docs/index.html inlines this
 * file, so the docs and scripts/make-palette.js always produce the same palette.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HousePalette = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------- color math ----------
  function parse(hex) {
    let h = String(hex).trim().replace(/^#/, "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error("Not a #RRGGBB color: " + hex);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const toHex = (rgb) => "#" + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("").toUpperCase();
  function toHsl(hex) {
    const [r, g, b] = parse(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
  }
  /** Solid color that looks like `top` laid over `base` at `amount` (0..1). */
  function mix(top, base, amount) {
    const a = parse(top), b = parse(base);
    return toHex(b.map((v, i) => v + (a[i] - v) * amount));
  }
  function rgba(hex, alpha) {
    const [r, g, b] = parse(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  function luminance(hex) {
    const c = parse(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  /** Moves lightness (step -1 darker / +1 lighter) until `fg` on `bg` reaches `min`. */
  function tune(h, s, l, bg, min, step, fgFixed) {
    let c = hsl(h, s, l);
    for (let i = 0; i < 80; i += 1) {
      const ratio = fgFixed ? contrast(fgFixed, c) : contrast(c, bg);
      if (ratio >= min) return c;
      l += step;
      if (l <= 3 || l >= 97) break;
      c = hsl(h, s, l);
    }
    return c;
  }

  const isRed = (h, s) => s >= 35 && (h >= 340 || h <= 12);
  const isWarm = (h) => h <= 70 || h >= 330;

  // ---------- the recipe ----------
  function make(brand, opts) {
    opts = opts || {};
    const [bh, bs, bl] = toHsl(brand);
    const notes = [];
    let H = bh, S = clamp(bs, 30, 90);
    let brandAsHighlight = null;
    if (bs < 12) {
      S = Math.max(bs, 8);
      notes.push("Brand color is almost grey: a neutral palette; status colors keep their own hues.");
    }
    if (isRed(bh, bs)) {
      // A red action color would compete with negative / danger: move the action to gold and keep
      // the brand red as the highlight (attention marks), as the Lunar New Year palette does.
      brandAsHighlight = brand;
      H = 38; S = 88;
      notes.push("Brand color is red: the action color moves to gold so it never competes with red negatives; the brand red becomes the highlight.");
    }

    // ---- light ----
    const L = {};
    const onAccent = hsl(H, 60, 98);
    // Keep the brand color itself when text on it already reads; otherwise darken it until it does.
    L.accent = !brandAsHighlight && contrast(onAccent, brand) >= 4.5 ? toHex(parse(brand)) : tune(H, S, brandAsHighlight ? 45 : bl, null, 4.5, -1, onAccent);
    const accL = toHsl(L.accent)[2];
    L.accentStrong = hsl(H, S, accL - 8);
    L.onAccent = onAccent;
    L.surfaceRaised = "#FFFFFF";
    L.surface = mix(L.accent, "#FFFFFF", 0.012);
    L.background = mix(L.accent, "#FFFFFF", 0.05);
    L.accentSoft = mix(L.accent, L.surface, 0.15);
    L.surfaceSoft = mix(L.accent, L.surface, 0.08);
    L.text = tune(H, Math.min(S, 45), 13, L.surface, 12, -1);
    L.surfaceSunken = mix(L.text, L.surfaceSoft, 0.035);
    L.control = mix(L.text, L.surfaceSoft, 0.05);
    L.controlStrong = mix(L.text, L.surface, 0.18);
    L.border = mix(L.text, L.surface, 0.14);
    L.borderStrong = mix(L.text, L.surface, 0.25);
    L.divider = mix(L.text, L.surface, 0.08);
    L.subtle = mix(L.text, L.surface, 0.84);
    L.muted = mix(L.text, L.surface, 0.65);
    for (let a = 0.66; contrast(L.muted, L.surface) < 4.5 && a <= 0.9; a += 0.02) L.muted = mix(L.text, L.surface, a);
    L.placeholder = mix(L.text, L.surface, 0.41);
    const hiHue = brandAsHighlight ? toHsl(brandAsHighlight)[0] : isWarm(H) ? 205 : 14;
    L.highlight = brandAsHighlight ? tune(hiHue, 80, toHsl(brandAsHighlight)[2], null, 4.5, -1, "#FFFFFF") : tune(hiHue, 85, 50, null, 3.5, -1, "#FFFFFF");
    L.highlightSoft = mix(L.highlight, L.surface, 0.14);
    L.onHighlight = "#FFFFFF";
    const status = { positive: [152, 72, 34], negative: [350, 72, 46], warning: [33, 92, 38], info: [196, 85, 36], tertiary: [272, 48, 50] };
    for (const [k, [h, s, l]] of Object.entries(status)) {
      L[k] = tune(h, s, l, L.surface, 4.6, -1);
      L[k + "Soft"] = mix(L[k], L.surface, 0.13);
    }
    L.neutral = L.subtle;
    L.neutralSoft = L.control;
    L.danger = L.negative;
    L.dangerSoft = L.negativeSoft;
    L.dangerText = hsl(toHsl(L.negative)[0], toHsl(L.negative)[1], toHsl(L.negative)[2] - 12);
    L.onSignal = "#FFFFFF";
    L.selection = L.accentSoft;
    L.segmentTrack = L.control;
    L.segmentActive = L.accent;
    L.onSegmentActive = L.onAccent;
    L.onHero = hsl(H, 60, 97);
    L.heroStart = tune(H, S, accL - 3, null, 4.5, -1, L.onHero);
    L.heroEnd = tune(H + 6, S, accL + 7, null, 4.5, -1, L.onHero);
    L.onHeroMuted = rgba(L.onHero, 0.74);
    L.heroChip = rgba(L.onHero, 0.14);
    L.onHeroPositive = "#9EF5B8";
    L.onHeroNegative = "#FFB3B3";
    L.tabBar = rgba(L.surface, 0.97);
    L.tabBarBorder = mix(L.text, L.surface, 0.12);
    L.tabActive = L.accent;
    L.tabActiveBackground = L.accentSoft;
    L.tabInactive = mix(L.text, L.surface, 0.58);
    const darkTint = hsl(H, 40, 10);
    L.overlay = rgba(darkTint, 0.38);
    L.confirmOverlay = rgba(darkTint, 0.46);
    L.floatingSurface = rgba(L.surface, 0.97);
    L.floatingBorder = rgba(mix(L.text, L.surface, 0.3), 0.5);
    L.fadeStart = rgba(L.surface, 0);
    L.fadeEnd = L.surface;
    L.badgeRing = L.surface;
    L.shadow = hsl(H, 40, 14);
    L.frosted = rgba(L.surface, 0.55);
    L.heroFrosted = rgba(L.onHero, 0.16);
    L.blurBackdrop = rgba(darkTint, 0.22);

    // ---- dark ----
    const D = {};
    const DS = clamp(S, 45, 72);
    D.background = hsl(H, Math.min(S, 45), 6);
    D.surface = hsl(H, Math.min(S, 35), 10);
    D.surfaceRaised = hsl(H, Math.min(S, 35), 12.5);
    const onAccentD = hsl(H, 70, 8);
    D.accent = tune(H, DS, 58, null, 6.5, +1, onAccentD);
    const accD = toHsl(D.accent)[2];
    D.accentStrong = hsl(H, DS, Math.min(accD + 10, 90));
    D.onAccent = onAccentD;
    D.accentSoft = mix(D.accent, D.surface, 0.15);
    D.surfaceSoft = mix(D.accent, D.surface, 0.07);
    D.text = hsl(H, 30, 94);
    D.surfaceSunken = hsl(H, Math.min(S, 35), 8);
    D.control = mix(D.accent, D.surface, 0.11);
    D.controlStrong = mix(D.text, D.surface, 0.22);
    D.border = mix(D.text, D.surface, 0.1);
    D.borderStrong = mix(D.text, D.surface, 0.19);
    D.divider = mix(D.text, D.surface, 0.06);
    D.subtle = mix(D.text, D.surface, 0.84);
    D.muted = mix(D.text, D.surface, 0.63);
    for (let a = 0.64; contrast(D.muted, D.surface) < 6 && a <= 0.9; a += 0.02) D.muted = mix(D.text, D.surface, a);
    D.placeholder = mix(D.text, D.surface, 0.4);
    D.highlight = tune(toHsl(L.highlight)[0], 90, 64, D.surface, 6, +1);
    D.highlightSoft = mix(D.highlight, D.surface, 0.16);
    D.onHighlight = hsl(toHsl(L.highlight)[0], 60, 10);
    const statusD = { positive: [150, 55, 60], negative: [350, 100, 74], warning: [43, 85, 62], info: [186, 60, 58], tertiary: [270, 70, 80] };
    for (const [k, [h, s, l]] of Object.entries(statusD)) {
      D[k] = tune(h, s, l, D.surface, 7, +1);
      D[k + "Soft"] = mix(D[k], D.surface, 0.15);
    }
    D.neutral = D.subtle;
    D.neutralSoft = D.control;
    D.danger = D.negative;
    D.dangerSoft = D.negativeSoft;
    D.dangerText = hsl(toHsl(D.negative)[0], 100, 86);
    D.onSignal = "#FFFFFF";
    D.selection = D.accentSoft;
    D.segmentTrack = D.surfaceSoft;
    D.segmentActive = D.accent;
    D.onSegmentActive = D.onAccent;
    D.onHero = hsl(H, 60, 96);
    D.heroStart = tune(H, DS * 0.7, 16, null, 7, -1, D.onHero);
    D.heroEnd = tune(H + 6, DS * 0.7, 25, null, 6, -1, D.onHero);
    D.onHeroMuted = rgba(D.onHero, 0.7);
    D.heroChip = rgba(D.onHero, 0.1);
    D.onHeroPositive = D.positive;
    D.onHeroNegative = "#FF8F8F";
    D.tabBar = rgba(D.surface, 0.97);
    D.tabBarBorder = mix(D.text, D.surface, 0.14);
    D.tabActive = D.accent;
    D.tabActiveBackground = D.accentSoft;
    D.tabInactive = mix(D.text, D.surface, 0.5);
    const darkBase = hsl(H, 50, 3);
    D.overlay = rgba(darkBase, 0.66);
    D.confirmOverlay = rgba(darkBase, 0.72);
    D.floatingSurface = rgba(D.surfaceRaised, 0.97);
    D.floatingBorder = rgba(mix(D.text, D.surface, 0.3), 0.5);
    D.fadeStart = rgba(D.surface, 0);
    D.fadeEnd = D.surface;
    D.badgeRing = D.surface;
    D.shadow = "#000000";
    D.frosted = rgba(D.surface, 0.55);
    D.heroFrosted = rgba(D.onHero, 0.1);
    D.blurBackdrop = rgba(darkBase, 0.4);

    // ---- label palette: accent first, then fixed hues spread around the wheel ----
    // Fixed hues around the wheel; the ones too close to the accent hue are skipped so labels stay distinct.
    const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    const labelHues = [[350, 70], [33, 90], [272, 48], [196, 85], [hiHue, 80], [95, 50], [320, 48], [212, 62], [44, 70], [165, 60], [240, 55], [10, 75]]
      .filter(([h]) => hueGap(h, H) >= 25)
      .slice(0, 9);
    const labelLight = [L.accent, ...labelHues.map(([h, s]) => tune(h, s, 44, L.surface, 4.5, -1))];
    const labelDark = [D.accent, ...labelHues.map(([h, s]) => tune(h, s, 66, D.surface, 6, +1))];

    const palette = {
      brand: toHex(parse(brand)),
      light: { colors: order(L), labelPalette: labelLight, decor: { backdropOpacity: 0.7, heroOpacity: 0.22 } },
      dark: { colors: order(D), labelPalette: labelDark, decor: { backdropOpacity: 0.8, heroOpacity: 0.24 } },
      notes
    };
    palette.checks = check(palette);
    return palette;
  }

  const ROLE_ORDER = "background surface surfaceRaised surfaceSoft surfaceSunken control controlStrong border borderStrong divider text muted subtle placeholder accent accentStrong accentSoft onAccent highlight highlightSoft onHighlight positive positiveSoft negative negativeSoft neutral neutralSoft warning warningSoft tertiary tertiarySoft danger dangerSoft dangerText info infoSoft onSignal selection segmentTrack segmentActive onSegmentActive heroStart heroEnd onHero onHeroMuted heroChip onHeroPositive onHeroNegative tabBar tabBarBorder tabActive tabActiveBackground tabInactive overlay confirmOverlay floatingSurface floatingBorder fadeStart fadeEnd badgeRing shadow frosted heroFrosted blurBackdrop".split(" ");
  function order(c) {
    const out = {};
    for (const k of ROLE_ORDER) out[k] = c[k];
    return out;
  }

  /** The thresholds from theme-and-art.md ("Checks"). */
  function check(p) {
    const rows = [];
    const add = (scheme, name, fg, bg, min) => {
      const ratio = contrast(fg, bg);
      rows.push({ scheme, name, fg, bg, ratio: Math.round(ratio * 100) / 100, min, pass: ratio >= min });
    };
    for (const scheme of ["light", "dark"]) {
      const c = p[scheme].colors;
      add(scheme, "text on surface", c.text, c.surface, 12);
      add(scheme, "text on background", c.text, c.background, 12);
      add(scheme, "muted on surface", c.muted, c.surface, 4.5);
      add(scheme, "onAccent on accent", c.onAccent, c.accent, 4.5);
      add(scheme, "accent on surface", c.accent, c.surface, 3);
      add(scheme, "accent on accentSoft", c.accent, c.accentSoft, 3.5);
      for (const k of ["positive", "negative", "warning", "info", "tertiary"]) {
        add(scheme, `${k} on surface`, c[k], c.surface, 4.5);
        add(scheme, `${k} on ${k}Soft`, c[k], c[k + "Soft"], 3.5);
      }
      add(scheme, "dangerText on dangerSoft", c.dangerText, c.dangerSoft, 4.5);
      add(scheme, "onHero on heroStart", c.onHero, c.heroStart, 4.5);
      add(scheme, "onHero on heroEnd", c.onHero, c.heroEnd, 4.5);
      add(scheme, "onHighlight on highlight", c.onHighlight, c.highlight, 3);
      add(scheme, "tabActive on tabActiveBackground", c.tabActive, c.tabActiveBackground, 3.5);
    }
    return rows;
  }

  // ---------- output ----------
  const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const SHADOWS = { card: [4, 16, 0.07], raised: [8, 24, 0.1], floating: [14, 36, 0.16] };
  /** CSS custom properties for one scheme, without selector. */
  function vars(p, scheme) {
    const s = p[scheme];
    const dark = scheme === "dark";
    const out = {};
    for (const [k, v] of Object.entries(s.colors)) out[`--ds-${kebab(k)}`] = v;
    s.labelPalette.forEach((v, i) => { out[`--ds-label-${i + 1}`] = v; });
    out["--ds-decor-backdrop-opacity"] = String(s.decor.backdropOpacity);
    out["--ds-decor-hero-opacity"] = String(s.decor.heroOpacity);
    for (const [k, [y, blur, o]] of Object.entries(SHADOWS)) out[`--ds-shadow-${k}`] = `0 ${y}px ${blur}px ${rgba(s.colors.shadow, +(dark ? Math.min(1, o * 1.6) : o).toFixed(3))}`;
    out["--ds-hero-gradient"] = `linear-gradient(to bottom right, ${s.colors.heroStart}, ${s.colors.heroEnd})`;
    out["--ds-tint"] = dark ? "20%" : "12%";
    out["--ds-focus-ring-alpha"] = dark ? "42%" : "24%";
    out["--ds-focus-fill"] = dark ? "12%" : "6%";
    out["color-scheme"] = scheme;
    return out;
  }
  function block(selector, v, indent) {
    const pad = indent || "";
    return `${pad}${selector} {\n${Object.entries(v).map(([k, x]) => `${pad}  ${k}: ${x};`).join("\n")}\n${pad}}`;
  }
  /** A CSS block for tokens.css: [data-palette="name"], light by default, dark by OS or data-scheme. */
  function toCss(p, name) {
    const sel = `[data-palette="${name}"]`;
    return [
      `/* ${name}: generated by make-palette from brand ${p.brand}. */`,
      block(`${sel}, ${sel}[data-scheme="light"]`, vars(p, "light")),
      `@media (prefers-color-scheme: dark) {\n${block(`${sel}:not([data-scheme="light"])`, vars(p, "dark"), "  ")}\n}`,
      block(`${sel}[data-scheme="dark"]`, vars(p, "dark"))
    ].join("\n") + "\n";
  }
  function toJson(p, name) {
    return { id: name, brand: p.brand, generatedBy: "scripts/make-palette.js", light: p.light, dark: p.dark, notes: p.notes, checks: p.checks };
  }

  return { make, check, contrast, mix, toCss, toJson, vars, toHsl, hsl };
});
