export interface LighthouseAuditLike {
  audits?: Record<string, { numericValue?: number | null }>;
  runtimeError?: { message?: string };
}

export function incompleteReportReason(lhr: LighthouseAuditLike): string | null;
