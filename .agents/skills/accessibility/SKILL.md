---
name: accessibility
description: WCAG 2.2 AA accessibility engineering for this template — semantic HTML, landmarks and headings, keyboard and focus, forms and errors, target size, motion/contrast/forced-colors, screen-reader structure, and the automated + manual checks (`expectNoAxeViolations`, `bun run audit:a11y`). Use whenever building or reviewing any UI, form, dialog, menu, route, or CSS change.
---

# Accessibility

Accessibility is a hard requirement in this repo, not a polish pass. `AGENTS.md` "Design & accessibility memo" is the contract; this skill is how to satisfy and prove it.

## Non-negotiables

- One visible `<h1>` and one visible `<main>` per page; sequential headings; real landmarks (`header`, `nav`, `main`, `aside`, `footer`). Sectioning landmarks are labelled (`aria-labelledby`).
- Use native semantics first: `<dialog>`, `<form>` + `<label for>`, `<button type="button">` (never clickable divs), `<a href>` for navigation, `<time datetime>`, `<dl>` for spec sheets, `<figure>/<figcaption>`, `<search>`. No nested interactive controls.
- Every form control has a programmatic label. Errors are text (not color alone), say what failed and how to recover, and use `role="alert"` when announced asynchronously. Pending state uses `disabled` / `aria-busy` / status text.
- Every interactive element has an unremoved `:focus-visible` outline. Tabbing order follows visual order. Dialogs move focus inside, close on Escape, restore focus to the trigger, and keep hidden panes `inert`.
- Hit targets are at least 24×24 CSS px (WCAG 2.2 target size); aim for 44×44 on touch. Spacing may satisfy the criterion, but a real target is safer.
- Body/soft copy meets WCAG AA contrast (4.5:1 normal text, 3:1 large text and UI boundaries). Use tokens from `src/App.css`; never raw one-off color literals. Verify in a real browser with `prefers-contrast: more` and `forced-colors: active`.
- Icons are `aria-hidden="true"`; icon-only buttons carry `.sr-only` text or `aria-label`. Decorative dials/frames are hidden from AT. Images have meaningful `alt` (or `alt=""`) and `width`/`height`.
- Respect `prefers-reduced-motion` and `prefers-contrast`. Disable or shorten autonomous animation in CSS and JS; motion that only decorates should be removable.
- Never use `aria-label` where visible text already names the control; never override visible label text with an aria-label that contradicts it.

## Motion and interaction

- Feedback on press/hover/focus is immediate; do not gate state changes behind animation.
- No keyboard-initiated animation (menu open, shortcut toggles) — instant.
- Loading/skeleton state must not shift layout; announce async result changes in a live region when they are not obvious from focus movement.
- Error recovery must not rely on color alone.

## Verification ladder

1. Component fixture: render with `@solidjs/testing-library`, query by role/label, call `expectNoAxeViolations(container)` from `src/test/a11y.ts`.
2. Browser audit: `bun run audit:a11y` (or `bun run audit`). It runs axe with WCAG 2.2 + best-practice tags on every route and interactive state, desktop and mobile widths, keyboard focus traversal, no-JS rendering, reflow/overflow, and fails on any violation or custom check.
3. Manual pass for things axe cannot see: tab through the page with the keyboard only, check focus order and visibility, zoom to 200%/400% (WCAG 1.4.10 reflow), test `prefers-reduced-motion: reduce`, `forced-colors: active`, a screen reader or Playwright `ariaSnapshot`, and error/empty/loading states.

## Common defects in this template

- `main` or `h1` missing/duplicated when a route is added; fix in the route component.
- Form input without a `<label for>` or with placeholder-as-label.
- `<button>` inside `<a>` or click handlers on `<div>`/`<span>`.
- Hover styles with no `:focus-visible`, or `outline: none` without a replacement.
- Disabled button used as the only pending feedback.
- Interactive target smaller than 24px (often icon buttons or inline nav links).
- Color alone for selection/error state.
- Decorative dial hidden visually but left in the accessibility tree.
- `aria-hidden` on a focusable descendant.
- Animation not disabled under reduced motion.
- Horizontal overflow on 320–375px screens.

## Fix patterns

- Icon-only control: `<button type="button" class="..."><svg aria-hidden="true">…</svg><span class="sr-only">Close menu</span></button>`.
- Announce async error: `<p role="alert">Couldn't save. Check your connection and try again.</p>`.
- Dialog: native `<dialog>` with `showModal()`, `aria-labelledby`, Escape handling, focus restore. Use `inert` on background panes.
- Form field: `<label for="user-name">Name</label><input id="user-name" name="name" required :user-invalid ... />` plus text error.

## Commands

```sh
bun test                                     # includes fixture axe checks
bun run audit:a11y                           # build + full browser a11y sweep
bun run audit                                # + Lighthouse (a11y must be 1.0)
```

## Related skills

`design` and `interface-feel` for craft, `mobile` for phone ergonomics, `animation` for motion gating, `testing` for fixture/server tests.
