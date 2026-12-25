---
name: design-system
description: Establish and apply a project design system — a DESIGN.md contract (palette roles, type scale, spacing, radius, motion, component states, voice), tokens in src/App.css, and consistent use across pages. Includes a DESIGN.md template, an example, and the restraint/feel audits. Use when starting a project's visual identity, making a multi-page site coherent, adding tokens/components, or when a brief says "make it feel like one system".
---

# Design system

The site's visual authority is its design tokens plus a written contract. Without one, every new page reinvents colors, spacing, and voice and the site drifts into a template of itself.

## 1. Write `DESIGN.md` at the project root

Keep it short, specific, and enforceable. Read `references/design-md-template.md` for the full structure and `references/stitch.md` for the source method. It should state:

- **Subject & audience** — what the site is, who it serves, one line of positioning.
- **Voice** — three adjectives and three anti-patterns; sample headline, button, empty state, error.
- **Color** — 4–6 named tokens with roles (canvas, surface, ink, muted, line, accent) and exact values; one accent only; contrast targets. Light/dark: both sets if supported.
- **Type** — one or two families (prefer system stacks; no webfonts in this template), a modular scale (≤ 4 sizes per screen), line-height and measure rules (45–75ch body).
- **Space & layout** — spacing scale, max widths, grid/edges, radius scale (concentric radii).
- **Motion** — duration/easing tokens, what animates, what never does, reduced-motion behavior.
- **Components** — states for buttons, links, inputs, cards, nav, dialogs (default/hover/active/focus-visible/disabled/loading/error/empty).
- **Hard rules** — what is forbidden (e.g. gradients, extra accent, shadows, emoji, caps labels) and the 3–5 signature moves that make the site recognizable.

Use real values, not adjectives. If a value isn't decided, decide it here first.

## 2. Encode tokens in code

- `src/App.css` owns tokens under `:root` (`--bg`, `--ink`, `--muted`, `--line`, `--accent`, `--space-*`, `--radius-*`, `--ease-*`, `--dur-*`) and component classes use them; no raw color literals in components or one-off CSS.
- Keep tokens semantic (`--surface-raised`), not literal (`--gray-100`), so themes can change.
- Mirror the palette/type/radius checks in the browser audit or component tests when practical; contrast is enforced by axe/Lighthouse, but token pairs you never render can still be wrong.
- Dark theme: `color-scheme` and `theme-color` are set in `src/Document.tsx`; respect `prefers-color-scheme`/`prefers-contrast` if supporting both.

## 3. Apply and audit

- Every new UI piece starts by reading `DESIGN.md`; if the system has no answer, extend `DESIGN.md` in the same change rather than inventing locally.
- Consistency tests across pages: same nav/footer/type scale/buttons; one interaction language; same spacing rhythm. Vary across projects, never within one.
- Use `restraint` to measure quantity/hierarchy (one focus, ≤ 5 first-screen pieces, ≤ 4 type sizes, hero ≤ 2 lines, empty space ≥ 65% if applicable) and `interface-feel` for micro-physics (focus rings, target sizes, radius concentricity, tabular numbers).
- Use `design-review` to catch AI-default patterns; use `design` for composition/finish; use `bold`, `minimalist`, `high-end`, `brutalist` as optional style directions chosen deliberately, not defaults.

## 4. Token change procedure

1. Change `DESIGN.md` and `:root`.
2. Search for removed/renamed token usage.
3. Run `bun run audit:a11y` (contrast/focus) and `bun run audit` if visual weight changed.
4. Update component/route tests that assert copy or states.

## References

- `references/design-md-example.md` — example DESIGN.md from the original design-system method.
- `references/stitch.md` — DESIGN.md authoring method (rules, color, type, component specs).
- `../restraint/SKILL.md`, `../interface-feel/SKILL.md`, `../design-review/SKILL.md`, `../design/SKILL.md`, `../design-direction/SKILL.md`.
