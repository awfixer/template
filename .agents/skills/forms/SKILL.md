---
name: forms
description: Forms, inputs, and validation — typed validation with valibot at the server edge, native HTML constraints and autofill/inputmode, accessible labels and error messages, pending/disabled/aria-busy states, no-JS fallback, and contract tests for server-side rules. Use when building or reviewing any form, input, mutation body, query/route param validation, or API payload.
---

# Forms and validation

A form is a boundary: validate on the client for UX, always re-validate on the server for truth. The UI must say what failed and how to recover, in text, without color alone.

## Markup and UX

- Every control has a visible `<label for>`; placeholders are hints, not labels. Group related controls with `<fieldset>` + `<legend>`.
- Choose the right `type` (`email`, `url`, `number`, `search`, `tel`), and add `autocomplete`, `inputmode`, `enterkeyhint`, `spellcheck=false` where appropriate (`name`, `username`, `new-password`, `one-time-code`).
- Set constraints (`required`, `minlength`, `pattern`, `min`, `max`) and style `:user-invalid` (not `:invalid` on load). Keep a visible text error; use `aria-describedby` to connect help/error text and `aria-invalid` when needed.
- Submit button shows pending (`disabled` + `aria-busy` or status text); do not rely on disabled alone for feedback. Prevent double-submit at the handler level too (idempotency / in-flight check).
- Async errors use `role="alert"`, stay near the control, and say what happened and what to do. Success is not only a color change.
- Keep form state while pending/error; never wipe user input on failure.
- One primary action per form; buttons are `type="button"` unless submitting.
- Where practical, support a no-JS fallback: a real `<form method="post" action=...>` or server action path. When JS is required, SSR should still render the fields and an explanation.
- On mobile, inputs ≥16px font-size to avoid iOS zoom; 44px touch targets; avoid `position: fixed` submit bars colliding with keyboards.

## Validation with valibot

Use one schema per payload; derive TypeScript types from it instead of hand-writing duplicates. Validate at the trust edge (server function args, API body/query, env) and fail closed.

```ts
import * as v from 'valibot';

const RenameSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, 'Enter a name.'),
    v.maxLength(80, 'Use 80 characters or fewer.'),
  ),
});

const parsed = v.safeParse(RenameSchema, input);
if (!parsed.success)
  return {
    error: v.flatten(parsed.issues).nested?.name?.[0] ?? 'Check the form.',
  };
```

- Server functions and API routes must validate even when the client already did; return a typed error result or throw a safe message (never raw schema internals).
- For PATCH-like inputs, use `v.partial` deliberately; do not let absent fields overwrite data.
- Normalize (trim, Unicode normalization) before length checks where the UI expects it.
- File uploads: validate type by content sniffing, size, count, and store outside app code; never trust extensions.

## Tests

- Unit-test schema rules (valid/invalid/edge: empty, whitespace, max, emoji/non-Latin, prototype keys).
- Drive the server function with a real `Request` + request event; assert rejection when unauthenticated (don't just assert the UI hides the form).
- Component test: label association, error text, pending state, `expectNoAxeViolations`.
- Browser audit: sign-in and rename flows already run axe after mutation; extend when adding fields/errors.

## Common defects

- Placeholder-only labels; `<div>` submit buttons; click handlers on `span`.
- Validation only on the client; server accepts arbitrary strings (`renameUser` currently does — add schema).
- Errors announced visually only; no `role="alert"`; error disappears on next keystroke before it can be read.
- Button stays enabled in flight → double submit; or form clears on error.
- Test IDs instead of accessible names; error text not connected to the input.

## Related

`accessibility` (labels, errors, targets), `security` (CSRF, rate limits, boundary validation), `data` (persisting validated input), `testing`, `web-standards` (form/autofill/validation guidance).
