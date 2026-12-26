# Project skills

This folder is the template's project-local skill library (OpenCode and other
agents discover `.agents/skills/<id>/SKILL.md` automatically). It was assembled
from the global skill collection (`~/.agents/skills`) and the website
environments (`websites/`, `socket-marketing/`, `iresolved_co/`), then renamed
to plain descriptive IDs and cleaned up for this template.

The goal: a generated project inherits the full website-quality playbook —
design, motion, accessibility, performance, SEO, security, testing, copy,
research, and agent workflow — without depending on one machine's global setup.

## Rules for this library

- One folder per skill, `SKILL.md` with `name` = folder name and a trigger-rich
  `description`. Supporting files live beside it (`references/`, `scripts/`,
  `assets/`).
- IDs are basic and descriptive. No vendor prefixes, author names, or
  environment names (`omd-*`, `emil-*`, `gpt-*`, `tinyfish-*`, `principle-*`,
  `ask-*`, `design-taste-frontend`).
- Fix references between skills when renaming; don't leave dangling links or
  references to tooling that isn't installed.
- Keep binary assets lean. The two large source asset libraries were left out:
  `design/assets` (~38 MB starter, system CSS/JS, layout/components and photo/icon
  libraries that the design kit requires) and `logo/assets` (~14 MB logo catalog).
  Everything text/scripts-based is included; restore those from
  `~/.agents/skills/<origin>` before using the corresponding kit.
- When adding a skill, prefer editing an existing one when the trigger overlaps;
  a duplicated playbook confuses discovery. Update this README's map.

## Start here by task

| Need                                        | Skill                                                                                                    |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Ship a change with proof                    | `quality-gate`                                                                                           |
| Write/fix tests, pick a layer               | `testing`                                                                                                |
| Accessibility review or fix                 | `accessibility`                                                                                          |
| Performance / CWV / budget failure          | `performance`, `animation-performance`, `layout-shift`                                                   |
| SEO, metadata, sharing                      | `seo`                                                                                                    |
| Auth, sessions, headers, CSRF, secrets      | `security`                                                                                               |
| Forms and validation                        | `forms`                                                                                                  |
| Persistence / data model                    | `data`                                                                                                   |
| Solid 2 / TanStack / single-flight patterns | `solid`                                                                                                  |
| Bun commands and environment rules          | `bun`                                                                                                    |
| Deploy to Cloudflare                        | `deploy`                                                                                                 |
| One-page marketing / landing site        | `design` (single page only), `landing-page`                                                              |
| Visual direction / multi-page or app UI  | `design-system`, `design-direction`, `design-review`                                                     |
| Style directions (opt-in)                   | `minimalist`, `high-end`, `brutalist`, `bold`                                                            |
| Remove AI-default design                    | `design-review`, `restraint`, `interface-feel`                                                           |
| Animation / motion review                   | `animation`, `animation-review`, `animation-vocabulary`, `interface-design`                              |
| Mobile / touch                              | `mobile`                                                                                                 |
| Edge-case stress test                       | `break-ui`                                                                                               |
| Copy, locale, Korean                        | `copy`, `korean`, `technical-writing`                                                                    |
| Logo, themes, effects                       | `logo`, `themes`, `3d-hero`, `type-effect`                                                               |
| Research (web / UI / product)               | `research`, `ui-research`, `web-search`, `ui-library`, `prototype`                                       |
| Browser automation                          | `browser-automation`, `browser-auth`, `browser-session`, `datasets`, `monitors`                          |
| Modern web platform guidance                | `web-standards`                                                                                          |
| Code quality / debugging                    | `code-review`, `debugging`, `typescript`, `docs`, `pr`, `principles`                                     |
| Planning / process                          | `grilling`, `to-spec`, `to-tickets`, `implement`, `handoff`, `retro`, `triage`, `wizard`, `verification` |
| Authoring skills                            | `skill-creator`, `agent-docs`, `skill-creator`                                                           |

## Rename map (source → this template)

Copied from `~/.agents/skills` unless noted:

| Source                                                                                   | Now                                                                                                                          | Notes                                                                                     |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `design-taste-frontend`                                                                  | `design`                                                                                                                     | scoped to single-page landing/marketing sites (not app UI or multi-route products); Claude Stop-hook frontmatter removed; `node` invocations → `bun`; 38 MB `assets/` omitted |
| `avoid-ai-design`                                                                        | `design-review`                                                                                                              | docs images/README omitted; references + `scripts/detect.mjs` kept                        |
| `frontend-design` (socket-marketing)                                                     | `design-direction`                                                                                                           |                                                                                           |
| `stitch-design-taste`                                                                    | `design-system`                                                                                                              | source authored DESIGN.md; combined with new design-system instructions + references      |
| `omd-feel`                                                                               | `interface-feel`                                                                                                             | Korean reference files kept                                                               |
| `omd-restraint`                                                                          | `restraint`                                                                                                                  |                                                                                           |
| `minimalist-ui`                                                                          | `minimalist`                                                                                                                 | opt-in invocation flag removed; auto-discoverable                                         |
| `high-end-visual-design`                                                                 | `high-end`                                                                                                                   | same                                                                                      |
| `industrial-brutalist-ui`                                                                | `brutalist`                                                                                                                  | same                                                                                      |
| `gpt-taste`                                                                              | `bold`                                                                                                                       | same                                                                                      |
| `animate` (+ `choreograph`, `interrupt-ui`, `gestures`)                                  | `animation`                                                                                                                  | companions under `references/`                                                            |
| `review-animations` (+ `improve-`, `find-`, `remove-animations`)                         | `animation-review`                                                                                                           | modes under `references/`                                                                 |
| `animation-performance`                                                                  | `animation-performance`                                                                                                      |                                                                                           |
| `animation-vocabulary`                                                                   | `animation-vocabulary`                                                                                                       |                                                                                           |
| `fix-layout-shift`                                                                       | `layout-shift`                                                                                                               |                                                                                           |
| `mobile-native`                                                                          | `mobile`                                                                                                                     |                                                                                           |
| `apple-design`                                                                           | `interface-design`                                                                                                           |                                                                                           |
| `modern-web-guidance`                                                                    | `web-standards`                                                                                                              | CLI name (`modern-web-guidance`) kept; `bun guides/` kept for offline use                 |
| `tdd` (+ `tests.md`, `mocking.md`)                                                       | `testing`                                                                                                                    | new template-specific SKILL.md; source guides in `references/`                            |
| `create-verification-skill` (+ maintain/formal variants)                                 | `verification`                                                                                                               | variants in `references/`; broken pstack adapter link removed                             |
| `diagnosing-bugs`                                                                        | `debugging`                                                                                                                  |                                                                                           |
| `code-review`                                                                            | `code-review`                                                                                                                |                                                                                           |
| `typescript-best-practices`                                                              | `typescript`                                                                                                                 |                                                                                           |
| `research` / `ui-research`                                                               | `research` / `ui-research`                                                                                                   |                                                                                           |
| `technical-writing`                                                                      | `technical-writing`                                                                                                          |                                                                                           |
| `writing-for-agents`                                                                     | `agent-docs`                                                                                                                 |                                                                                           |
| `perfect-docs`                                                                           | `docs`                                                                                                                       |                                                                                           |
| `pr`                                                                                     | `pr`                                                                                                                         |                                                                                           |
| `hangul`                                                                                 | `korean`                                                                                                                     |                                                                                           |
| `omd-humanize`                                                                           | `copy`                                                                                                                       |                                                                                           |
| `break-ui`                                                                               | `break-ui`                                                                                                                   |                                                                                           |
| `prototype`                                                                              | `prototype`                                                                                                                  |                                                                                           |
| `pick-ui-library`                                                                        | `ui-library`                                                                                                                 |                                                                                           |
| `logo-design`                                                                            | `logo`                                                                                                                       | 14 MB `assets/` catalog omitted; references/scripts kept                                  |
| `tinyfish-websearch`                                                                     | `web-search`                                                                                                                 |                                                                                           |
| `tinyfish-automation` / `-browser` / `-authenticated` / `-datasets` / `-monitor`         | `browser-automation` / `browser-session` / `browser-auth` / `datasets` / `monitors`                                          |                                                                                           |
| `omd-3d-hero` / `omd-cjk-type-shader`                                                    | `3d-hero` / `type-effect`                                                                                                    |                                                                                           |
| `grilling`, `to-spec`, `to-tickets`, `implement`, `handoff`, `retro`, `triage`, `wizard` | same                                                                                                                         | already plain IDs                                                                         |
| `principle-*` (24)                                                                       | `principles`                                                                                                                 | each principle under `references/`, router SKILL.md                                       |
| `skill-creator` (socket-marketing)                                                       | `skill-creator`                                                                                                              |                                                                                           |
| `theme-factory` (socket-marketing)                                                       | `themes`                                                                                                                     |                                                                                           |
| — new —                                                                                  | `accessibility`, `performance`, `seo`, `security`, `forms`, `data`, `bun`, `quality-gate`, `solid`, `deploy`, `landing-page` | written for this template                                                                 |

## Website-environment skills folded in / adapted

- `websites/.agents/skills/*` (Laravel for Go): framework-specific (auth,
  database, inertia, queues, testing, upgrading, validation, writing) — not
  applicable to the Solid template, so their durable ideas were adapted into
  `security`, `forms`, `data`, `testing`, and `deploy` rather than copied
  verbatim. The shared design/style skills there were already duplicates of
  the global ones (same sources).
- `exagent.id/.agents/skills/*` (`octane`, `octane-build`, `octane-components`,
  `skill-creator`): Octane-framework specific; `skill-creator` was adopted.
- `websites/iresolved_co/.agents/skills/*`: copies of the same design skills
  plus `depot-*` (Depot CI/container product) — not copied.
- `socket-marketing/.agents/skills/*`: `frontend-design`, `skill-creator`,
  `theme-factory` adopted; `canvas-design` (PNG/PDF poster art) left out as
  non-web.

## Global skills intentionally not copied

- Non-web / other-runtime: `animate-expo`, `write-swift`, `scaffold-exercises`,
  `make-bot-ui`, `ask-sonner` (React toast library), `migrate-to-shoehorn`
  (TypeScript test assertions), `setup-ts-deep-modules`, `software-factory`.
- Vendor-specific: `depot-ci`, `depot-container-builds`, `depot-github-runners`,
  `depot-general`.
- Opinionated process routers / people-specific: `ask-emil`, `ask-matt`,
  `setup-matt-pocock-skills`, `chief-of-staff`, `loop-me`, `teach`, `ketchup`,
  `wayfinder`, `claude-handoff`, `grill-me`, `grill-with-docs`, `sharpen`,
  `implement-spec`, `writing-beats`, `writing-fragments`, `writing-shape`,
  `in-your-own-words`, `wait-what`, `figure-it-out`, `how`, `learn-taste`,
  `omd-autopilot`, `omd-init`, `omd-apply`, `omd-slop-audit`, `omd-landing`,
  `omd-shader-hero`, `create-formal-verification-skill` (copied as reference
  instead), `git-guardrails-claude-code` (Claude-specific hooks — the safety
  rules are simple enough to follow directly).
- Their useful ideas were folded into `principles`, `design-system`,
  `quality-gate`, `testing`, `verification`, and `principles`.

These remain available globally via `~/.agents/skills` when needed; only the
website-quality core ships with the template.
