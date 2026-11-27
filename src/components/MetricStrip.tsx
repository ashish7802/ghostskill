import React from 'react';
import { AuditMetrics } from '../types/lead';

interface MetricStripProps {
  metrics: AuditMetrics;
  onJumpToAudit: (tab: 'duplicates' | 'compound' | 'email' | 'enrichment') => void;
}

export const MetricStrip: React.FC<MetricStripProps> = ({ metrics, onJumpToAudit }) => {
  const emailCoveragePct =
    metrics.totalRows > 0
      ? Math.round((metrics.withEmail / metrics.totalRows) * 100)
      : 0;

  const activeOutreach =
    (metrics.outreachBreakdown['Queued'] ?? 0) +
    (metrics.outreachBreakdown['Contacted'] ?? 0) +
    (metrics.outreachBreakdown['Replied'] ?? 0) +
    (metrics.outreachBreakdown['Meeting Booked'] ?? 0);

  return (
    <section
      aria-label="Prospect list summary"
      className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 space-y-1 border-b border-r lg:border-b-0 border-slate-200">
        <p className="text-xs font-medium text-slate-500">Total records</p>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            data-testid="metric-total-rows"
            className="font-mono text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {metrics.totalRows}
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {metrics.uniqueAccounts} unique accounts
          </span>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-4 space-y-1 border-b lg:border-b-0 lg:border-r border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">Duplicate rows</p>
          {metrics.duplicateRows > 0 && (
            <button
              type="button"
              onClick={() => onJumpToAudit('duplicates')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              Review
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            data-testid="metric-duplicate-rows"
            className={`font-mono text-2xl font-semibold tabular-nums ${
              metrics.duplicateRows > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
            }`}
          >
            {metrics.duplicateRows}
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {metrics.asymmetricDuplicateGroups > 0
              ? `${metrics.asymmetricDuplicateGroups} with missing email copy`
              : 'All accounts deduplicated'}
          </span>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-4 space-y-1 border-r border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">Reachable emails</p>
          <button
            type="button"
            onClick={() => onJumpToAudit('email')}
            className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
          >
            Audit
          </button>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            data-testid="metric-email-count"
            className="font-mono text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {metrics.withEmail}
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {emailCoveragePct}% · {metrics.directEmails} direct · {metrics.roleBasedEmails} role
            {metrics.domainMismatchEmails > 0
              ? ` · ${metrics.domainMismatchEmails} mismatch`
              : ''}
          </span>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-4 space-y-1">
        <p className="text-xs font-medium text-slate-500">Outreach pipeline</p>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            data-testid="metric-outreach-active"
            className="font-mono text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {activeOutreach}
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {metrics.outreachBreakdown['Contacted'] ?? 0} contacted ·{' '}
            {metrics.outreachBreakdown['Meeting Booked'] ?? 0} booked
          </span>
        </div>
      </div>
    </section>
  );
};
