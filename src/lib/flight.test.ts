/**
 * Contract tests for the userland single-flight extension (src/lib/flight.ts).
 * These functions are the bespoke core of this template: the client report
 * encoder, the server collection plan, and the per-request skip gate. They are
 * pure enough to test without a browser or a running server, so the failure
 * modes that degrade onto the client-side query sweep stay pinned here.
 */
import { describe, expect, it } from 'bun:test';
import { QueryClient, QueryObserver, hashKey } from '@tanstack/solid-query';
import { SINGLE_FLIGHT_HEADER } from '@solidjs/web/server-functions';

import {
  flightGateSkips,
  flightReporter,
  planFlightCollection,
  serverQueryFn,
  setFlightGate,
} from './flight';

const FLIGHT_HEADER = 'X-Query-Flight';

function flightInit(init: RequestInit = {}) {
  return { ...init, headers: { [SINGLE_FLIGHT_HEADER]: 'sq' } };
}

function reportOf(init: RequestInit): { i: string[]; r: unknown[] } {
  const headers = init.headers as Record<string, string>;
  const raw = headers[FLIGHT_HEADER];
  expect(typeof raw).toBe('string');
  // Header values are latin1: every character must be printable ASCII.
  expect([...raw].every((c) => c >= ' ' && c <= '~')).toBe(true);
  return JSON.parse(raw) as { i: string[]; r: unknown[] };
}

describe('flightReporter (client -> server report)', () => {
  it('leaves non-flight requests untouched', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['users'], [{ id: '1' }]);
    const reporter = flightReporter(queryClient);

    const plain = { method: 'POST' };
    expect(reporter(plain)).toBe(plain);

    const read = flightInit({ method: 'GET' });
    // A GET read is marked with the flight header too unless it is a GET
    // server function; the reporter only looks at the header, so emulate the
    // non-flight shape explicitly here.
    const nonFlight = { method: 'POST', headers: {} };
    expect(reporter(nonFlight)).toBe(nonFlight);
    void read;
  });

  it('ships the hashes of successful queries as the inventory', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['users'], [{ id: '1' }]);
    queryClient.setQueryData(['users', '1'], { id: '1', name: 'Ada' });
    queryClient.setQueryData(['users', '2'], { id: '2', name: 'Grace' });

    const out = flightReporter(queryClient)(flightInit());
    const report = reportOf(out);
    expect(report.i.sort()).toEqual(
      [
        hashKey(['users']),
        hashKey(['users', '1']),
        hashKey(['users', '2']),
      ].sort(),
    );
    expect(report.r).toEqual([]);
  });

  it('omits queries that are not successful yet (pending/error hold no inventory)', () => {
    const queryClient = new QueryClient();
    // A failed query is remembered by the cache but is not data the client holds.
    const cache = queryClient.getQueryCache();
    cache.build(queryClient, { queryKey: ['broken'] });
    cache.find({ queryKey: ['broken'] })!.setState({
      status: 'error',
      error: new Error('nope'),
      fetchStatus: 'idle',
    });

    const report = reportOf(flightReporter(queryClient)(flightInit()));
    expect(report.i).toEqual([]);
  });

  it('escapes non-ASCII keys into valid ASCII JSON', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['café', '日本語', '🎉'], 'ok');

    const out = flightReporter(queryClient)(flightInit());
    const report = reportOf(out);
    expect(report.i).toEqual([hashKey(['café', '日本語', '🎉'])]);
  });

  it('attaches only active, recipe-declared queries', async () => {
    const queryClient = new QueryClient();
    const observer = new QueryObserver(queryClient, {
      queryKey: ['current-user'],
      queryFn: async () => ({ id: '1' }),
      meta: { flight: { id: 'getCurrentUser', args: [] } },
    });
    const unsubscribe = observer.subscribe(() => {});
    await observer.refetch();

    // An inactive declared query must not ride the report: only mounted
    // observers need their data refreshed.
    const inactive = new QueryObserver(queryClient, {
      queryKey: ['inactive'],
      queryFn: async () => 'x',
      meta: { flight: { id: 'inactiveFn', args: [] } },
    });
    void inactive;

    const report = reportOf(flightReporter(queryClient)(flightInit()));
    expect(report.r).toEqual([
      [['current-user'], { id: 'getCurrentUser', args: [] }],
    ]);
    unsubscribe();
  });

  it('drops the whole report when it exceeds the 4KB header cap', () => {
    const queryClient = new QueryClient();
    for (let i = 0; i < 200; i++) {
      queryClient.setQueryData(['users', `long-key-${i}-${'x'.repeat(40)}`], i);
    }

    const out = flightReporter(queryClient)(flightInit());
    const headers = out.headers as Record<string, string>;
    // Whole-report drop, never a partial inventory: the server then collects
    // everything and the client sweep stays correct.
    expect(headers[FLIGHT_HEADER]).toBeUndefined();
  });

  it('keeps unrelated init fields and headers', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['a'], 1);
    const out = flightReporter(queryClient)(
      flightInit({ method: 'POST', credentials: 'same-origin' }),
    );
    expect(out.method).toBe('POST');
    expect(out.credentials).toBe('same-origin');
    expect((out.headers as Record<string, string>)[SINGLE_FLIGHT_HEADER]).toBe(
      'sq',
    );
  });
});

describe('planFlightCollection (server collection plan)', () => {
  const requestWith = (raw?: string) =>
    new Request('http://localhost/_server', {
      method: 'POST',
      headers: raw === undefined ? {} : { [FLIGHT_HEADER]: raw },
    });

  it('has no plan without declared keys (full collection, as before)', () => {
    const held = hashKey(['users']);
    const request = requestWith(JSON.stringify({ i: [held], r: [] }));

    for (const keys of [undefined, []]) {
      const plan = planFlightCollection(request, keys);
      expect(plan.skip(['users'])).toBe(false);
      expect(plan.recipes).toEqual([]);
    }
  });

  it('skips held data the mutation did not declare, keeps declared keys', () => {
    const report = {
      i: [hashKey(['users']), hashKey(['current-user'])],
      r: [],
    };
    const plan = planFlightCollection(requestWith(JSON.stringify(report)), [
      'current-user',
    ]);

    expect(plan.skip(['users'])).toBe(true);
    expect(plan.skip(['current-user'])).toBe(false);
    // Data the client does not hold is always collected.
    expect(plan.skip(['users', '3'])).toBe(false);
  });

  it('treats a malformed report as no report', () => {
    for (const raw of ['{not json', 'null', '[]', '"string"', '42']) {
      const plan = planFlightCollection(requestWith(raw), ['users']);
      expect(plan.skip(['users'])).toBe(false);
      expect(plan.recipes).toEqual([]);
    }
  });

  it('filters recipes to declared keys with a valid shape', () => {
    const report = {
      i: [],
      r: [
        [['current-user'], { id: 'getCurrentUser', args: [] }],
        [['users'], { id: 'getUsers', args: [] }],
        [['current-user'], { id: 123, args: [] }],
        [['current-user'], { id: 'noArgs' }],
        [['current-user'], { id: 'badArgs', args: 'nope' }],
        [['current-user'], null],
      ],
    };
    const plan = planFlightCollection(requestWith(JSON.stringify(report)), [
      'current-user',
    ]);
    expect(plan.recipes).toEqual([
      [['current-user'], { id: 'getCurrentUser', args: [] }],
    ]);
  });

  it('keeps the top-level key match rule (key[0] as string)', () => {
    const report = {
      i: [hashKey(['current-user'])],
      r: [],
    };
    const plan = planFlightCollection(requestWith(JSON.stringify(report)), [
      'current-user',
    ]);
    // A nested key shares the top-level name and is therefore declared too.
    expect(plan.skip(['current-user', 'nested'])).toBe(false);
  });

  it('with declared keys but no report, skips nothing and has no recipes', () => {
    const plan = planFlightCollection(requestWith(), ['users']);
    expect(plan.skip(['users'])).toBe(false);
    expect(plan.recipes).toEqual([]);
  });
});

describe('serverQueryFn', () => {
  it('builds queryFn + recipe meta from one declaration', async () => {
    const calls: Array<Array<unknown>> = [];
    const fn = Object.assign(
      async (id: string, n: number) => {
        calls.push([id, n]);
        return `${id}:${n}`;
      },
      { id: 'getThing' },
    );

    const declared = serverQueryFn(fn, 'user_1', 3);
    expect(declared.meta).toEqual({
      flight: { id: 'getThing', args: ['user_1', 3] },
    });
    expect(await declared.queryFn()).toBe('user_1:3');
    expect(calls).toEqual([['user_1', 3]]);
  });
});

describe('flight gate (per QueryClient)', () => {
  it('consults only the gate registered for that client', () => {
    const a = new QueryClient();
    const b = new QueryClient();

    expect(flightGateSkips(a, ['users'])).toBe(false);
    setFlightGate(a, (key) => key[0] === 'users');
    expect(flightGateSkips(a, ['users'])).toBe(true);
    expect(flightGateSkips(a, ['current-user'])).toBe(false);
    expect(flightGateSkips(b, ['users'])).toBe(false);
  });
});
