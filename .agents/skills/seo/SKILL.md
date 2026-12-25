---
name: seo
description: Search and sharing quality for this template — per-route titles and meta descriptions, canonical URLs, Open Graph/Twitter cards, JSON-LD structured data, sitemap/robots, semantic heading and link structure, and crawl/link checks in the browser audit. Use when adding routes, head metadata, public pages, or auditing discoverability and social previews.
---

# SEO and discoverability

Lighthouse SEO must stay at 1.0, and the audit enforces per-route checks (non-empty title and meta description, `lang`, one visible `h1`/`main`, `robots.txt`, internal link health). This skill covers what to put in place beyond the automated gate.

## Per-route metadata

Every route declares `head()` in its `createFileRoute`:

```ts
head: ({ params }) => ({
  meta: [
    { title: `User ${params.id} - Solid App` },
    { name: 'description', content: `Profile page for user ${params.id}.` },
  ],
  links: [{ rel: 'canonical', href: `https://example.com/users/${params.id}` }],
});
```

- Title: unique per route, descriptive, front-loaded; keep under ~60 characters where possible.
- Description: unique, concrete, 120–160 characters; no keyword stuffing.
- Canonical: absolute URL for every indexable route; define the site origin in one place (env var or config) instead of hard-coding it across routes.
- 404/failure states: still have a title and description, and must return a real 404 status (the audit checks `/nope`).
- Defaults live in `src/Document.tsx`; per-route head options override them. Do not duplicate meta tags.

## Social sharing

In `src/Document.tsx` or route `head()` add `og:title`, `og:description`, `og:type`, `og:url`, `og:image` (1200×630, absolute URL), and `twitter:card` (`summary_large_image`). Generate/ship one real OG image; never point at an unreachable URL. The audit checks that `og:title`/`og:description` and the image URL respond when present.

## Structured data

Use JSON-LD (`<script type="application/ld+json">`) only where the content genuinely matches a schema.org type: `WebSite`, `Organization`, `Article`, `Product`, `BreadcrumbList`, `FAQPage`. Keep it in sync with visible content. Do not invent ratings, prices, or authors.

## Crawl surface

- `public/robots.txt` — allow crawling, point to the sitemap.
- `public/sitemap.xml` (or generated route) — every canonical public URL, no auth/private routes, no query-parameter duplicates.
- `public/site.webmanifest` — name, icons, theme/background color, start URL; link it from `Document.tsx`.
- `public/llms.txt` — optional concise map of the site for LLM/agent readers (title, one-line summary, key URLs). Keep it true.
- Internal links use real `<a href>` (server-rendered), not click-only handlers; route links via TanStack `Link` for client nav while keeping hrefs crawlable.
- One visible `<h1>` per page; heading levels follow document structure, not visual size. Avoid multiple `<h1>` or skipped levels.
- Every image has meaningful `alt`; the page language is declared on `<html lang>` and matches the content (update the audit's `lang` check if the site is not English).

## Audit expectations (`scripts/audit/axe.mjs`)

The browser audit checks: title, description, `lang`, one visible `h1`/`main`, `img[alt]`, duplicate ids, runtime errors, internal links (no 404/500), `robots.txt` 200, security headers, canonical/OG when present, `/api/users`, `/install.ts`, 404 status. Extend it when adding a new public surface.

## Content quality

- Write plain copy in the product's voice; no generic filler ("Elevate your workflow"), no repetitive keyword headers.
- Use `copy` / `technical-writing` for editing, and `korean` for Korean UI copy.
- A page's title/description should read like a sentence a person would write.

## Related

`design` (page composition/poster tests), `accessibility` (landmarks/headings), `web-standards` (metadata/HTML patterns and fallbacks), `testing` (audit extension).
