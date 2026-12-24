// Design tokens (UX-01, R-UX-06). Two guards: every token pair that carries text or a control meets
// its WCAG 2.2 contrast in both themes, and no stylesheet other than tokens.css sets a raw colour,
// font size, radius, or on-scale padding, margin, or gap (print rules excepted: paper has its own inks).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..", "..", "src");
const TOKENS = readFileSync(join(SRC, "ui", "tokens.css"), "utf8");

type Theme = Record<string, string>;

function declarations(block: string): Theme {
  const out: Theme = {};
  for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g))
    out[m[1] as string] = (m[2] as string).trim();
  return out;
}

function block(selector: string): string {
  const start = TOKENS.indexOf(selector + " {");
  if (start < 0) throw new Error(`no ${selector} block in tokens.css`);
  return TOKENS.slice(start, TOKENS.indexOf("}", start));
}

const light = declarations(block(":root"));
const darkExplicit = declarations(block(":root[data-theme='dark']"));
const darkSystem = declarations(block(":root:not([data-theme='light'])"));
const dark: Theme = { ...light, ...darkExplicit };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5;
const NON_TEXT = 3;

/** [foreground token, background token, minimum ratio] */
const PAIRS: ReadonlyArray<readonly [string, string, number]> = [
  ["--fg", "--bg", TEXT],
  ["--fg", "--surface", TEXT],
  ["--fg", "--surface-subtle", TEXT],
  ["--fg", "--surface-raised", TEXT],
  ["--muted", "--bg", TEXT],
  ["--muted", "--surface", TEXT],
  ["--muted", "--surface-subtle", TEXT],
  ["--link", "--bg", TEXT],
  ["--link", "--surface", TEXT],
  ["--fg", "--zebra", TEXT],
  ["--muted", "--zebra", TEXT],
  ["--link", "--zebra", TEXT],
  ["--link", "--surface-subtle", TEXT],
  ["--link", "--brand-tint", TEXT],
  ["--muted", "--brand-tint", TEXT],
  ["--focus", "--bg", NON_TEXT],
  ["--focus", "--surface", NON_TEXT],
  ["--focus", "--surface-subtle", NON_TEXT],
  ["--focus", "--brand-tint", NON_TEXT],
  ["--border-strong", "--bg", NON_TEXT],
  ["--border-strong", "--surface", NON_TEXT],
  ["--brand", "--bg", TEXT],
  ["--brand", "--surface", TEXT],
  ["--on-brand", "--brand", TEXT],
  ["--fg", "--brand-tint", TEXT],
  ["--brand", "--brand-tint", TEXT],
  ["--theme-agriculture", "--bg", NON_TEXT],
  ["--theme-agriculture", "--surface", NON_TEXT],
  ["--theme-food-security", "--bg", NON_TEXT],
  ["--theme-food-security", "--surface", NON_TEXT],
  ["--theme-trade", "--bg", NON_TEXT],
  ["--theme-trade", "--surface", NON_TEXT],
  ["--theme-climate", "--bg", NON_TEXT],
  ["--theme-climate", "--surface", NON_TEXT],
  ["--theme-agriculture", "--brand-tint", NON_TEXT],
  ["--theme-food-security", "--brand-tint", NON_TEXT],
  ["--theme-trade", "--brand-tint", NON_TEXT],
  ["--theme-climate", "--brand-tint", NON_TEXT],
  ["--info", "--info-tint", TEXT],
  ["--success", "--success-tint", TEXT],
  ["--warning", "--warning-tint", TEXT],
  ["--danger", "--danger-tint", TEXT],
  ["--fg", "--info-tint", TEXT],
  ["--fg", "--success-tint", TEXT],
  ["--fg", "--warning-tint", TEXT],
  ["--fg", "--danger-tint", TEXT],
];

describe("design tokens: contrast", () => {
  for (const [name, theme] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    it.each(PAIRS)(`${name}: %s on %s is at least %d:1`, (fg, bg, min) => {
      const a = theme[fg];
      const b = theme[bg];
      expect(a, fg).toMatch(/^#[0-9a-f]{6}$/);
      expect(b, bg).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(a as string, b as string)).toBeGreaterThanOrEqual(min);
    });
  }

  it("the contrast table in docs/ACCESSIBILITY_REVIEW.md lists every pair above with its ratio in both themes (UX-11)", () => {
    const doc = readFileSync(
      join(__dirname, "..", "..", "..", "docs", "ACCESSIBILITY_REVIEW.md"),
      "utf8",
    );
    const row = ([fg, bg, min]: readonly [string, string, number]) => {
      const cell = (theme: Theme) =>
        `**${contrast(theme[fg] as string, theme[bg] as string).toFixed(2)}:1** (\`${theme[fg]}\` on \`${theme[bg]}\`)`;
      return `| \`${fg}\` | \`${bg}\` | ${cell(light)} | ${cell(dark)} | ${min === TEXT ? "4.5:1" : "3:1"} |`;
    };
    const missing = PAIRS.map(row).filter((line) => !doc.includes(line));
    expect(missing, "rows to paste into the contrast table").toEqual([]);
  });

  it("the system-preference dark block and the explicit dark block are the same", () => {
    expect(darkSystem).toEqual(darkExplicit);
  });

  it("every colour token of the light theme has a dark value", () => {
    const colours = Object.keys(light).filter((k) =>
      /^#[0-9a-f]{6}$/.test(light[k] as string),
    );
    expect(colours.filter((k) => !(k in darkExplicit))).toEqual([]);
  });

  it("shadows are removed under forced colours", () => {
    const forced = TOKENS.slice(
      TOKENS.indexOf("@media (forced-colors: active)"),
    );
    expect(forced).toMatch(/--shadow-1:\s*none/);
    expect(forced).toMatch(/--shadow-2:\s*none/);
  });
});

function stylesheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return stylesheets(p);
    return e.name.endsWith(".css") && e.name !== "tokens.css" ? [p] : [];
  });
}

/** The stylesheet without its `@media print { … }` blocks. */
function withoutPrint(css: string): string {
  let out = "";
  let i = 0;
  for (;;) {
    const at = css.indexOf("@media print", i);
    if (at < 0) return out + css.slice(i);
    out += css.slice(i, at);
    let depth = 0;
    let j = css.indexOf("{", at);
    do {
      if (css[j] === "{") depth += 1;
      if (css[j] === "}") depth -= 1;
      j += 1;
    } while (depth > 0 && j < css.length);
    i = j;
  }
}

describe("design tokens: stylesheets use them", () => {
  const files = stylesheets(SRC);

  it("finds the stylesheets", () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it.each(files.map((f) => [f.slice(SRC.length + 1), f] as const))(
    "%s has no raw colour, font size, or radius",
    (_, file) => {
      const css = withoutPrint(readFileSync(file, "utf8")).replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );
      expect(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
      const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) =>
        (m[1] as string).trim(),
      );
      expect(
        sizes.filter(
          (v) =>
            !/^(var\(--text-[a-z0-9]+\)|inherit|[0-9.]+em|[0-9.]+%)$/.test(v),
        ),
      ).toEqual([]);
      const radii = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) =>
        (m[1] as string).trim(),
      );
      expect(
        radii.filter((v) => !/^(var\(--radius-[a-z]+\)|0|50%)$/.test(v)),
      ).toEqual([]);
    },
  );
});

// Spacing (UX-01): a padding, margin, or gap on the 4 px scale must use a --space-* token. A value off the
// scale stays raw only when it is listed here with its reason; anything else fails, so a new raw value is a
// decision, not an accident.
const ON_SCALE = new Set([
  "0.25rem",
  "0.5rem",
  "0.75rem",
  "1rem",
  "1.5rem",
  "2rem",
  "3rem",
  "4px",
  "8px",
  "12px",
  "16px",
  "24px",
  "32px",
  "48px",
]);
const OFF_SCALE_ALLOWED: Readonly<Record<string, string>> = {
  "0.05rem": "hairline offset inside a badge",
  "0.1rem": "hairline offset inside a badge or chip",
  "0.125rem": "half step (2 px): tight chip and code padding",
  "0.15rem": "tight chip and tag padding",
  "0.2rem": "tight inline-code padding",
  "0.35rem":
    "compact button and tab padding (5.6 px), shared by catalogue, build, and map controls",
  "0.375rem": "compact marker padding (6 px)",
  "0.4rem": "compact block margin under captions (6.4 px)",
  "0.45rem": "compact badge padding",
  "0.55rem": "compact card padding",
  "0.6rem": "compact row padding",
  "0.65rem": "compact card padding",
  "0.85rem": "card inset between steps 3 and 4",
  "0.9rem": "card inset between steps 3 and 4",
  "1.2rem": "list indent for numbered notes (19 px)",
  "1.25rem":
    "section rhythm (20 px), not a step of the 4 px scale used by tokens",
  "1.35rem": "list indent for bulleted notes",
  "-1px": "hairline overlap that hides a double border",
};

describe("design tokens: spacing", () => {
  const files = stylesheets(SRC);
  const SPACING =
    /(?:^|[;{\s])((?:padding|margin)(?:-[a-z]+)*|gap|row-gap|column-gap)\s*:\s*([^;}]+)[;}]/g;

  function rawValues(file: string): string[] {
    const css = withoutPrint(readFileSync(file, "utf8")).replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const out: string[] = [];
    for (const m of css.matchAll(SPACING)) {
      for (const t of (m[2] as string).trim().split(/\s+/)) {
        if (/^-?[0-9.]+(rem|px|em)$/.test(t)) out.push(t);
      }
    }
    return out;
  }

  it.each(files.map((f) => [f.slice(SRC.length + 1), f] as const))(
    "%s has no raw on-scale spacing",
    (_, file) => {
      expect(rawValues(file).filter((v) => ON_SCALE.has(v))).toEqual([]);
    },
  );

  it.each(files.map((f) => [f.slice(SRC.length + 1), f] as const))(
    "%s lists every off-scale spacing value it keeps",
    (_, file) => {
      expect(
        rawValues(file).filter(
          (v) => !ON_SCALE.has(v) && !(v in OFF_SCALE_ALLOWED),
        ),
      ).toEqual([]);
    },
  );

  it("every allowlisted off-scale value is still used somewhere", () => {
    const used = new Set(files.flatMap(rawValues));
    expect(Object.keys(OFF_SCALE_ALLOWED).filter((v) => !used.has(v))).toEqual(
      [],
    );
  });
});

describe("design tokens: focus and pressed states", () => {
  const files = stylesheets(SRC);
  const all = files.map((f) =>
    withoutPrint(readFileSync(f, "utf8")).replace(/\/\*[\s\S]*?\*\//g, ""),
  );

  it("every focus ring uses --focus (Highlight under forced colours) and is at least 2 px wide", () => {
    const rings: string[] = [];
    for (const css of all) {
      for (const m of css.matchAll(/:focus-visible[^{]*\{([^}]*)\}/g)) {
        const outline = (m[1] as string).match(/outline:\s*([^;]+);/);
        if (outline) rings.push((outline[1] as string).trim());
      }
    }
    expect(rings.length).toBeGreaterThan(10);
    for (const r of rings) {
      expect(r, r).toMatch(
        /^([2-9]|[1-9][0-9]+)px solid (var\(--focus\)|Highlight)( !important)?$/,
      );
    }
  });

  it("a focus ring that surrounds a pressed button sits outside it, so it never touches the brand fill", () => {
    const app = readFileSync(join(SRC, "app", "app.css"), "utf8");
    expect(app).toMatch(
      /button:focus-visible[^{]*\{[^}]*outline-offset:\s*2px/,
    );
    expect(app).toMatch(
      /button\[aria-pressed='true'\]:not\(\.stories__tab\):not\(\.link-button\):focus-visible\s*\{[^}]*inset 0 0 0 2px var\(--on-brand\)/,
    );
  });

  it("a pressed toggle takes the brand colours, carries a check mark, and maps to system colours when forced", () => {
    const app = readFileSync(join(SRC, "app", "app.css"), "utf8");
    const pressed = app.match(
      /button\[aria-pressed='true'\]:not\(\.stories__tab\):not\(\.link-button\)\s*\{([^}]*)\}/,
    );
    expect(pressed?.[1]).toMatch(/color:\s*var\(--on-brand\)/);
    expect(pressed?.[1]).toMatch(/background:\s*var\(--brand\)/);
    expect(app).toMatch(
      /button\[aria-pressed='true'\]:not\(\.stories__tab\):not\(\.link-button\):not\(\[data-testid='period-play'\]\)::before\s*\{[^}]*content:/,
    );
    const forced = app.slice(app.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(
      /button\[aria-pressed='true'\][^{]*\{[^}]*background:\s*Highlight[^}]*color:\s*HighlightText/,
    );
  });

  it("selection links in tables (.link-button) and the playback toggle keep their own look", () => {
    const app = readFileSync(join(SRC, "app", "app.css"), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    // every selector in app.css that styles a pressed button, with the rule's block
    const selectors = [
      ...app.matchAll(/([^{}]*aria-pressed='true'[^{}]*)\{/g),
    ].flatMap((m) =>
      (m[1] as string)
        .split(",")
        .map((x) => x.trim())
        .filter((x) => x.includes("aria-pressed")),
    );
    expect(selectors.length).toBeGreaterThanOrEqual(4);
    for (const sel of selectors) {
      expect(sel, sel).toContain(":not(.link-button)"); // a .link-button never matches the pressed rules
      if (sel.endsWith("::before"))
        expect(sel, sel).toContain(":not([data-testid='period-play'])"); // no check mark on play and pause
    }
    // and no stylesheet gives a pressed .link-button a fill of its own
    for (const css of all)
      expect(css).not.toMatch(
        /\.link-button\[aria-pressed[^{]*\{[^}]*background/,
      );
  });

  it("--on-brand against --brand clears 3:1 in both themes, so the inner focus ring on a pressed toggle shows", () => {
    for (const theme of [light, dark]) {
      expect(
        contrast(theme["--on-brand"] as string, theme["--brand"] as string),
      ).toBeGreaterThanOrEqual(NON_TEXT);
    }
  });

  it("no stylesheet still paints a pressed toggle in --fg", () => {
    for (const css of all)
      expect(css).not.toMatch(
        /aria-pressed='true'\][^{]*\{[^}]*background:\s*var\(--fg\)/,
      );
  });
});
