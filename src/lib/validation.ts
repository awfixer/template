// Shared payload schemas for server functions and API inputs. One schema is
// the single source of truth for runtime validation and the TypeScript type
// derived from it (`v.InferOutput`), so client and server cannot drift.
import * as v from 'valibot';

/** Rename payload accepted by `renameUser` (server-side, authoritative). */
export const RenameUserSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, 'Enter a name.'),
    v.maxLength(80, 'Use 80 characters or fewer.'),
  ),
});

export type RenameUserInput = v.InferOutput<typeof RenameUserSchema>;

/** Human-readable first issue from a failed parse, safe to show to a user. */
export function firstIssueMessage(
  issues: [v.BaseIssue<unknown>, ...Array<v.BaseIssue<unknown>>],
): string {
  return issues[0]?.message ?? 'Check the form.';
}
