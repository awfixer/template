import { describe, expect, test } from 'bun:test';

import { incompleteReportReason } from './lighthouse.mjs';

function report({
  audits = {},
  runtimeError = undefined,
}: {
  audits?: Record<string, { numericValue?: number }>;
  runtimeError?: { message: string };
} = {}) {
  return { audits, runtimeError };
}

const completeAudits = {
  'largest-contentful-paint': { numericValue: 700 },
  'total-blocking-time': { numericValue: 80 },
  'cumulative-layout-shift': { numericValue: 0 },
};

describe('incompleteReportReason', () => {
  test('returns null when all Core Web Vitals are present', () => {
    expect(incompleteReportReason(report({ audits: completeAudits }))).toBe(
      null,
    );
  });

  test('reports a runtime error', () => {
    expect(
      incompleteReportReason(
        report({
          audits: completeAudits,
          runtimeError: { message: 'The page did not load.' },
        }),
      ),
    ).toBe('runtime error: The page did not load.');
  });

  test('flags a report missing timing metrics', () => {
    expect(
      incompleteReportReason(
        report({
          audits: {
            ...completeAudits,
            'largest-contentful-paint': { numericValue: undefined },
          },
        }),
      ),
    ).toBe('LCP/TBT/CLS metric missing from the Lighthouse report');
  });

  test('flags a report with no audits at all', () => {
    expect(incompleteReportReason(report())).toBe(
      'LCP/TBT/CLS metric missing from the Lighthouse report',
    );
  });
});
