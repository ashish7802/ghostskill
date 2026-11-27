import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Lead, OUTREACH_STATUSES, OutreachStatus } from '../types/lead';
import { classifyEmail, getEffectiveOutreachStatus, getEmailClassificationLabel } from '../utils/leadAudit';

interface OutreachBoardViewProps {
  leads: Lead[];
  categories: string[];
  onSelectLead: (leadId: string) => void;
  onUpdateStatus: (leadId: string, status: OutreachStatus) => void;
}

const NEXT_STAGE: Partial<Record<Exclude<OutreachStatus, ''>, Exclude<OutreachStatus, ''>>> = {
  'Not Started': 'Queued',
  Queued: 'Contacted',
  Contacted: 'Replied',
  Replied: 'Meeting Booked',
};

const STAGE_LABEL_COLOR: Record<Exclude<OutreachStatus, ''>, string> = {
  'Not Started': 'text-slate-700',
  Queued: 'text-[#1D4ED8]',
  Contacted: 'text-[#0369A1]',
  Replied: 'text-[#B45309]',
  'Meeting Booked': 'text-[#15803D]',
  Disqualified: 'text-[#B91C1C]',
};

export const OutreachBoardView: React.FC<OutreachBoardViewProps> = ({
  leads,
  categories,
  onSelectLead,
  onUpdateStatus,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [withEmailOnly, setWithEmailOnly] = useState<boolean>(false);

  const visibleLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (categoryFilter !== 'all' && lead.category !== categoryFilter) {
        return false;
      }
      if (withEmailOnly && !lead.email.trim()) {
        return false;
      }
      return true;
    });
  }, [leads, categoryFilter, withEmailOnly]);

  const columns = useMemo(() => {
    const grouped = new Map<Exclude<OutreachStatus, ''>, Lead[]>();
    for (const status of OUTREACH_STATUSES) {
      grouped.set(status, []);
    }
    for (const lead of visibleLeads) {
      const status = getEffectiveOutreachStatus(lead);
      grouped.get(status)?.push(lead);
    }
    return OUTREACH_STATUSES.map((status) => ({
      status,
      items: grouped.get(status) ?? [],
    }));
  }, [visibleLeads]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter board by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setWithEmailOnly((prev) => !prev)}
            aria-pressed={withEmailOnly}
            className={`h-9 px-3 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              withEmailOnly
                ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Email-ready only
          </button>
        </div>

        <p className="text-xs text-slate-500 tabular-nums">
          {visibleLeads.length} leads across {OUTREACH_STATUSES.length} outreach stages
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        {columns.map((col) => {
          const nextStage = NEXT_STAGE[col.status];
          return (
            <section
              key={col.status}
              aria-label={`${col.status} stage`}
              data-testid={`board-col-${col.status.toLowerCase().replace(/\s+/g, '-')}`}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                <h2 className={`text-sm font-semibold ${STAGE_LABEL_COLOR[col.status]}`}>
                  {col.status}
                </h2>
                <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-slate-400">
                    No leads in {col.status}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-[520px] overflow-y-auto">
                  {col.items.map((lead) => {
                    const emailCls = classifyEmail(lead.email, lead.domain);
                    return (
                      <div
                        key={lead.id}
                        className="px-4 py-3 hover:bg-slate-50/70 transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead.id)}
                            className="text-left min-w-0 flex-1 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded"
                          >
                            <p className="text-sm font-medium text-slate-900 group-hover:text-[#1D4ED8] truncate">
                              {lead.company}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              {lead.fullName} · {lead.title}
                            </p>
                          </button>
                        </div>

                        <div className="flex items-end justify-between gap-2 pt-0.5">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p
                              className="font-mono text-[11px] text-slate-600 truncate"
                              title={lead.email || 'No email on file'}
                            >
                              {lead.email || 'No email on file'}
                            </p>
                            <p
                              className={`text-[11px] font-medium ${
                                emailCls === 'direct'
                                  ? 'text-[#15803D]'
                                  : emailCls === 'role_based'
                                  ? 'text-[#B45309]'
                                  : emailCls === 'domain_mismatch'
                                  ? 'text-[#B91C1C]'
                                  : 'text-slate-400'
                              }`}
                            >
                              {getEmailClassificationLabel(emailCls)}
                            </p>
                          </div>

                          {nextStage && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(lead.id, nextStage)}
                              aria-label={`Move ${lead.fullName} at ${lead.company} to ${nextStage}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] rounded transition-colors whitespace-nowrap shrink-0"
                            >
                              {nextStage}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
