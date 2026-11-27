import React, { useMemo, useState } from 'react';
import { Check, GitMerge, RotateCcw, Split } from 'lucide-react';
import { AuditMetrics, Lead } from '../types/lead';
import {
  detectCompoundLeads,
  detectDuplicateGroups,
  detectEmailHygieneIssues,
  getEmailClassificationLabel,
} from '../utils/leadAudit';

export type AuditSubTab = 'duplicates' | 'compound' | 'email' | 'enrichment';

interface AuditViewProps {
  leads: Lead[];
  metrics: AuditMetrics;
  activeTab: AuditSubTab;
  onChangeTab: (tab: AuditSubTab) => void;
  canUndo: boolean;
  undoLabel: string;
  onUndo: () => void;
  onMergeAllDuplicates: () => void;
  onMergeDuplicateGroup: (groupKey: string) => void;
  onSplitCompoundRow: (leadId: string) => void;
  onSplitAllCompoundRows: () => void;
  onQuickUpdateEmail: (leadId: string, email: string) => void;
  onSelectLead: (leadId: string) => void;
  onJumpToFilteredProspects: (preset: 'missing_email' | 'role_based' | 'domain_mismatch') => void;
}

export const AuditView: React.FC<AuditViewProps> = ({
  leads,
  metrics,
  activeTab,
  onChangeTab,
  canUndo,
  undoLabel,
  onUndo,
  onMergeAllDuplicates,
  onMergeDuplicateGroup,
  onSplitCompoundRow,
  onSplitAllCompoundRows,
  onQuickUpdateEmail,
  onSelectLead,
  onJumpToFilteredProspects,
}) => {
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [emailScope, setEmailScope] = useState<'all' | 'domain_mismatch' | 'role_based' | 'missing'>('all');

  const duplicateGroups = useMemo(() => detectDuplicateGroups(leads), [leads]);
  const compoundIssues = useMemo(() => detectCompoundLeads(leads), [leads]);
  const emailIssues = useMemo(() => detectEmailHygieneIssues(leads), [leads]);

  const filteredEmailIssues = useMemo(() => {
    if (emailScope === 'all') return emailIssues;
    return emailIssues.filter((item) => item.classification === emailScope);
  }, [emailIssues, emailScope]);

  const tabs: { id: AuditSubTab; label: string; count: number }[] = [
    { id: 'duplicates', label: 'Duplicate Records', count: metrics.duplicateRows },
    { id: 'compound', label: 'Compound Contacts', count: compoundIssues.length },
    { id: 'email', label: 'Email Hygiene', count: emailIssues.length },
    { id: 'enrichment', label: 'Enrichment Gaps', count: 4 },
  ];

  const handleSaveInlineEmail = (leadId: string, fallbackEmail: string) => {
    const val = (emailDrafts[leadId] ?? fallbackEmail).trim();
    onQuickUpdateEmail(leadId, val);
  };

  const enrichmentRows = [
    {
      field: 'Email address',
      populated: metrics.withEmail,
      missing: metrics.missingEmails,
      note: `${metrics.directEmails} direct executive, ${metrics.roleBasedEmails} role-based, ${metrics.domainMismatchEmails} domain mismatch`,
      actionLabel: 'View missing emails',
      onAction: () => onJumpToFilteredProspects('missing_email'),
    },
    {
      field: 'Email verification status',
      populated: metrics.totalRows - metrics.missingEmailStatus,
      missing: metrics.missingEmailStatus,
      note: 'Blank in source audit sheet; verify before launching sequences',
      actionLabel: 'Inspect role-based',
      onAction: () => onJumpToFilteredProspects('role_based'),
    },
    {
      field: 'LinkedIn profile URL',
      populated: metrics.totalRows - metrics.missingLinkedin,
      missing: metrics.missingLinkedin,
      note: 'Needed for multi-channel executive outreach alongside email',
      actionLabel: null,
      onAction: null,
    },
    {
      field: 'Lead location',
      populated: metrics.totalRows - metrics.missingLocation,
      missing: metrics.missingLocation,
      note: 'City/state enrichment enables regional segmentation across India',
      actionLabel: null,
      onAction: null,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-navigation + Undo control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Data audit sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo {undoLabel}
          </button>
        )}
      </div>

      {/* TAB 1: DUPLICATES */}
      {activeTab === 'duplicates' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900">
                Duplicate account &amp; contact audit
              </h2>
              <p className="text-xs text-slate-500">
                {duplicateGroups.length > 0
                  ? `${metrics.duplicateRows} redundant rows across ${duplicateGroups.length} accounts (${metrics.asymmetricDuplicateGroups} pairs where the duplicate row dropped the email address). Merging preserves the most complete fields.`
                  : 'Zero duplicate rows remain in the current working dataset.'}
              </p>
            </div>
            {duplicateGroups.length > 0 && (
              <button
                type="button"
                onClick={onMergeAllDuplicates}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <GitMerge className="w-3.5 h-3.5" />
                Merge All {metrics.duplicateRows} Duplicates
              </button>
            )}
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-emerald-50 text-[#15803D] mx-auto">
                <Check className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-slate-900">
                All {metrics.totalRows} records are unique
              </p>
              <p className="text-xs text-slate-500">
                No duplicate domain and contact pairs were detected.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {duplicateGroups.map((group) => (
                <div
                  key={group.key}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {group.company}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-sm text-slate-700">{group.fullName}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-slate-500">
                        {group.domain}
                      </span>
                      {group.hasEmailAsymmetry && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-[#B45309]">
                            Email dropped on duplicate row
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                      {group.leads.map((item) => (
                        <span key={item.id}>
                          Row {item.sourceRow}:{' '}
                          <span className={item.email ? 'text-slate-800' : 'text-slate-400'}>
                            {item.email || '(empty email)'}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {group.bestEmail && (
                      <span className="hidden xl:inline font-mono text-xs text-[#15803D]">
                        Keeps {group.bestEmail}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onMergeDuplicateGroup(group.key)}
                      aria-label={`Merge ${group.leads.length} duplicate rows for ${group.company}`}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                    >
                      Merge {group.leads.length} Rows
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: COMPOUND CONTACTS */}
      {activeTab === 'compound' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900">
                Compound multi-contact rows
              </h2>
              <p className="text-xs text-slate-500">
                Rows combining multiple executives in one cell with semicolons (or leadership transition notes). Split them into clean single-contact CRM records before exporting.
              </p>
            </div>
            {compoundIssues.length > 0 && (
              <button
                type="button"
                onClick={onSplitAllCompoundRows}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
              >
                <Split className="w-3.5 h-3.5" />
                Split All {compoundIssues.length} Rows
              </button>
            )}
          </div>

          {compoundIssues.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-emerald-50 text-[#15803D] mx-auto">
                <Check className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-slate-900">
                Every row maps to a single contact
              </p>
              <p className="text-xs text-slate-500">
                No semicolon-delimited multi-contact cells remain.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {compoundIssues.map((issue) => (
                <div
                  key={issue.lead.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        Row {issue.lead.sourceRow}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {issue.lead.company}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-slate-500">
                        {issue.lead.domain}
                      </span>
                      {issue.hasTransitionNote && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-[#B91C1C]">
                            Leadership transition note in name cell
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-slate-700">
                      <span className="text-slate-500">Names:</span> {issue.lead.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span>Titles:</span> {issue.lead.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectLead(issue.lead.id)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md whitespace-nowrap"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => onSplitCompoundRow(issue.lead.id)}
                      aria-label={`Split row for ${issue.lead.company}`}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      Split Row
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: EMAIL HYGIENE */}
      {activeTab === 'email' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900">
                Email deliverability &amp; domain hygiene
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {metrics.directEmails} direct · {metrics.roleBasedEmails} role-based ·{' '}
                {metrics.domainMismatchEmails} domain mismatch · {metrics.missingEmails} missing
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  ['all', 'All Issues'],
                  ['domain_mismatch', 'Domain Mismatch'],
                  ['role_based', 'Role-based'],
                  ['missing', 'Missing'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEmailScope(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    emailScope === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {filteredEmailIssues.map((issue) => {
              const draftVal = emailDrafts[issue.lead.id] ?? issue.lead.email;
              const isDirty = draftVal.trim() !== issue.lead.email.trim();
              return (
                <div
                  key={issue.lead.id}
                  className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm">
                      <button
                        type="button"
                        onClick={() => onSelectLead(issue.lead.id)}
                        className="font-medium text-slate-900 hover:text-[#1D4ED8] text-left"
                      >
                        {issue.lead.company}
                      </button>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-600">{issue.lead.fullName}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span
                        className={`text-xs font-medium ${
                          issue.classification === 'domain_mismatch'
                            ? 'text-[#B91C1C]'
                            : issue.classification === 'role_based'
                            ? 'text-[#B45309]'
                            : 'text-slate-500'
                        }`}
                      >
                        {getEmailClassificationLabel(issue.classification)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{issue.reason}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="email"
                      value={draftVal}
                      onChange={(e) =>
                        setEmailDrafts((prev) => ({
                          ...prev,
                          [issue.lead.id]: e.target.value,
                        }))
                      }
                      placeholder={`name@${issue.companyDomain || 'company.com'}`}
                      aria-label={`Email for ${issue.lead.fullName} at ${issue.lead.company}`}
                      className="h-8 w-56 sm:w-64 px-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!isDirty}
                      onClick={() =>
                        handleSaveInlineEmail(issue.lead.id, issue.lead.email)
                      }
                      className={`h-8 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isDirty
                          ? 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: ENRICHMENT GAPS */}
      {activeTab === 'enrichment' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 space-y-0.5">
            <h2 className="text-base font-semibold text-slate-900">
              Column completeness &amp; enrichment gaps
            </h2>
            <p className="text-xs text-slate-500">
              Field fill rates across all {metrics.totalRows} active rows in the workspace.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {enrichmentRows.map((row) => {
              const pct =
                metrics.totalRows > 0
                  ? Math.round((row.populated / metrics.totalRows) * 100)
                  : 0;
              return (
                <div
                  key={row.field}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-slate-900">
                        {row.field}
                      </span>
                      <span className="font-mono text-xs text-slate-700 tabular-nums">
                        {row.populated} / {metrics.totalRows} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] rounded-full transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">{row.note}</p>
                  </div>

                  {row.actionLabel && row.onAction && (
                    <button
                      type="button"
                      onClick={row.onAction}
                      className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-md transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
                    >
                      {row.actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
