import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AuditMetrics } from '../types/lead';

interface CategoriesViewProps {
  metrics: AuditMetrics;
  onInspectCategory: (category: string) => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  metrics,
  onInspectCategory,
}) => {
  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-0.5">
          <h2 className="text-base font-semibold text-slate-900">
            Vertical breakdown &amp; email readiness
          </h2>
          <p className="text-xs text-slate-500">
            Comparison across all {metrics.categoryBreakdown.length} Indian B2B industry verticals in the active list.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3 min-w-[240px]">Industry Category</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Total Rows</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Unique Accounts</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Duplicates</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Direct Emails</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Role-based</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Missing</th>
                <th className="px-4 py-3 min-w-[180px]">Email Mix</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {metrics.categoryBreakdown.map((cat) => {
                const denom = Math.max(cat.totalRows, 1);
                const directPct = (cat.directEmails / denom) * 100;
                const rolePct =
                  ((cat.roleBasedEmails + cat.domainMismatchEmails) / denom) * 100;
                const coveragePct = Math.round((cat.withEmail / denom) * 100);

                return (
                  <tr
                    key={cat.category}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{cat.category}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {cat.contactedCount} active in outreach · {coveragePct}% have email
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {cat.totalRows}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {cat.uniqueAccounts}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums ${
                        cat.duplicateRows > 0 ? 'text-[#B45309] font-medium' : 'text-slate-400'
                      }`}
                    >
                      {cat.duplicateRows}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#15803D] font-medium tabular-nums">
                      {cat.directEmails}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-[#B45309] tabular-nums">
                      {cat.roleBasedEmails}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {cat.missingEmails}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                          <div
                            className="h-full bg-[#15803D]"
                            style={{ width: `${directPct}%` }}
                            title={`Direct: ${cat.directEmails}`}
                          />
                          <div
                            className="h-full bg-[#D97706]"
                            style={{ width: `${rolePct}%` }}
                            title={`Role-based / Mismatch: ${cat.roleBasedEmails + cat.domainMismatchEmails}`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                          <span>Direct {Math.round(directPct)}%</span>
                          <span>Role {Math.round(rolePct)}%</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectCategory(cat.category)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        View leads
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D] inline-block" aria-hidden="true" />
            Direct executive email
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706] inline-block" aria-hidden="true" />
            Role-based or mismatched domain
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" aria-hidden="true" />
            Missing email
          </span>
        </div>
      </section>
    </div>
  );
};
