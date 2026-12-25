/**
 * Env schema contract (env.ts): SESSION_SECRET is required and at least 32
 * chars; VITE_APP_NAME is optional with a default. The server module reads
 * process.env live through test-env-server-stub.ts, mirroring the Vite
 * plugin's virtual:solid-env/server contract.
 */
import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';

import schema from './env';

describe('env schema', () => {
  const serverSecret = schema.server.SESSION_SECRET;
  const appName = schema.client.VITE_APP_NAME;

  it('rejects a missing or short SESSION_SECRET', () => {
    expect(v.safeParse(serverSecret, undefined).success).toBe(false);
    expect(v.safeParse(serverSecret, 'short').success).toBe(false);
    expect(v.safeParse(serverSecret, 'a'.repeat(31)).success).toBe(false);
  });

  it('accepts a 32+ character SESSION_SECRET (including a rotation list)', () => {
    expect(v.safeParse(serverSecret, 'a'.repeat(32)).success).toBe(true);
    expect(
      v.safeParse(serverSecret, `${'n'.repeat(32)},${'o'.repeat(32)}`).success,
    ).toBe(true);
  });

  it('defaults VITE_APP_NAME when unset and rejects an empty value', () => {
    expect(v.safeParse(appName, undefined)).toMatchObject({
      success: true,
      output: 'Solid App',
    });
    expect(v.safeParse(appName, 'Acme').output).toBe('Acme');
    expect(v.safeParse(appName, '').success).toBe(false);
  });
});
