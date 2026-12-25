---
name: landing-page
description: Build a scroll-native landing or one-page site — concept, section order, hero, composition variety, section pacing, copy, asset placement, scroll choreography, and the finish checklist. Use for a marketing home page, launch page, campaign page, or portfolio one-pager with an existing DESIGN.md or design direction.
---

# Landing page

A landing page is one idea carried from the hero to the call to action, not a stack of cards. Derive the concept from the subject and the project's `DESIGN.md`; never from a style menu.

## 1. Start from the page's job

Write three lines before designing:

1. Who arrives here and what do they already know?
2. What must they feel and what must they do next (one primary action)?
3. What is the single most characteristic thing in this subject's world to open with?

If the brief is missing, decide concrete answers and state them as assumptions; don't block.

## 2. Concept and storyboard

Write `concept.md` (one-sentence concept, mood, palette usage, asset direction, forbidden list) and `storyboard.md` (section-by-section: purpose, approximate viewport height, composition, asset, motion, copy skeleton) in a run folder or design notes, not scattered in chat.

Section rhythm (adapt to content, don't paste headers):

- **Hero** — the characteristic thing at real scale, headline in the product's voice, one or two actions, no secondary heading peeking below the fold. One entrance, not a fade-up on every section.
- **Proof / what it is** — the concrete product, place, or work; real UI, photographs, or real artifacts; the strongest proof early.
- **How it works / what's included** — vary composition every section (split, full-bleed, vertical stack, editorial type, diagram); never two sections with the same layout.
- **Trust / details / objections** — numbers, specifics, people, guarantees; no invented stats.
- **Final action** — restate the promise, one clear next step, footer with real links.

One section per screen on a marketing page; alternate density and scale; one signature moment (motion, type treatment, or interactive element) rather than many.

## 3. Composition rules

- Equal left/right content edges; content anchored to a grid, not centered because it's easier.
- Asymmetry with intent (e.g. 60/40, type-led) instead of three equal cards.
- Whitespace is a material: keep hero content ≤ ~5 pieces, one focus ≥ 2× the next, body text ≥ 16px, measure ≤ 75ch.
- Type: one or two families, a clear scale, deliberate weight/size contrast; avoid single-word accent colors, all-caps labels without a reason, numbered eyebrows that aren't a real sequence.
- Color: token roles from DESIGN.md, one accent; avoid generic gradients and second-order AI palettes (cream + terracotta, near-black + acid green, one-hue cool slate) unless the brand truly calls for it.
- Imagery: real product UI/photos over stock; every visual must render at all breakpoints; meaningful `alt`; dimensions to prevent CLS; licensed stand-ins okay when the client has none.
- Motion: restrained, purposeful, compositor-only (transform/opacity), reduced-motion aware; no scroll-jacking, parallax that hurts scroll, or decorative loops on reading surfaces. See `animation`, `animation-performance`.
- Interactions: hover lift/zoom/underline micro-feedback, pressed states, focus-visible everywhere; nothing important hidden behind hover only.

## 4. Copy

- Plain sentences in the product's voice; concrete nouns and verbs; no "elevate", "unlock", "seamlessly", "next-generation".
- Hero headline: the promise, not the category. Subhead: what it is and for whom. CTA: the literal action ("Book a table", "Start free").
- Write the real page copy, not lorem ipsum. Use `copy` / `technical-writing`; for Korean follow `korean`.

## 5. Build in this template

- Landing route in `src/routes/index.tsx` (or a route file); head metadata with unique title/description/canonical/OG (`seo`).
- Stay within no-webfont/no-icon-library/no-animation-library policy; inline SVG, CSS, WAAPI. `src/App.css` holds tokens and styles; keep it lean.
- SSG/SSR-friendly: content is in SSR HTML; images dimensions; LCP image not lazy.
- Finish with `bun run audit` (a11y, mobile, Lighthouse budgets) and `design-review`/`restraint` audit; open it at 1440, 1024, 768, 390.

## Checklist

- [ ] Hero fits the first screen with one clear next action.
- [ ] Every section has a different, content-driven composition.
- [ ] One focus per screen; no filler cards; no duplicated facts.
- [ ] Real copy, real links, real imagery; metadata complete.
- [ ] Focus/keyboard, reduced motion, mobile targets, contrast pass.
- [ ] `bun run audit` green; bundle budget green.

## Related

`design`, `design-direction`, `design-system`, `restraint`, `interface-feel`, `animation`, `seo`, `performance`, `accessibility`, `copy`, `3d-hero`, `type-effect`.
