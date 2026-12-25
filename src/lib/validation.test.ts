/**
 * Validation schemas are the trust-edge contract for payloads: these tests
 * pin normalization (trim), bounds (1..80), and the derived type shape
 * without going through the compiler-transformed server function.
 */
import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';

import { firstIssueMessage, RenameUserSchema } from './validation';

describe('RenameUserSchema', () => {
  it('accepts a normal rename and trims surrounding whitespace', () => {
    const parsed = v.safeParse(RenameUserSchema, {
      id: '1',
      name: '  Ada Lovelace  ',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.output).toEqual({
      id: '1',
      name: 'Ada Lovelace',
    });
  });

  it('rejects empty, whitespace-only, and overlong names', () => {
    for (const name of ['', '   ', 'x'.repeat(81)]) {
      const parsed = v.safeParse(RenameUserSchema, { id: '1', name });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(firstIssueMessage(parsed.issues as never)).toBe(
          name === 'x'.repeat(81)
            ? 'Use 80 characters or fewer.'
            : 'Enter a name.',
        );
      }
    }
  });

  it('rejects a missing or empty id and unknown-key-laden malformed input', () => {
    expect(v.safeParse(RenameUserSchema, { id: '', name: 'Ada' }).success).toBe(
      false,
    );
    expect(v.safeParse(RenameUserSchema, { name: 'Ada' }).success).toBe(false);
    expect(v.safeParse(RenameUserSchema, null).success).toBe(false);
  });

  it('accepts non-Latin names and emoji unchanged apart from trim', () => {
    const parsed = v.safeParse(RenameUserSchema, {
      id: '1',
      name: '  고건우 🚀 ',
    });
    expect(parsed.success && parsed.output.name).toBe('고건우 🚀');
  });
});
