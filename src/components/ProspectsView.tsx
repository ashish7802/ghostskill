import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  EmailClassification,
  Lead,
  OUTREACH_STATUSES,
  OutreachStatus,
} from '../types/lead';
import {
  classifyEmail,
  detectDuplicateGroups,
  filterAndSortLeads,
  getDuplicateKey,
  getEffectiveOutreachStatus,
  getEmailClassificationLabel,
  LeadFilterOptions,
} from '../utils/leadAudit';

interface ProspectsViewProps {
  leads: Lead[];
  categories: string[];
  filters: LeadFilterOptions;
  onChangeFilters: (next: LeadFilterOptions) => void;
  onSelectLead: (leadId: string) => void;
  onUpdateOutreachStatus: (leadId: string, status: OutreachStatus) => void;
  onBulkUpdateStatus: (leadIds: string[], status: OutreachStatus) => void;
  onBulkDelete: (leadIds: string[]) => void;
  onOpenAddModal: () => void;
}

const EMAIL_CLASS_TEXT_STYLE: Record<EmailClassification, string> = {
  direct: 'text-[#15803D]',
  role_based: 'text-[#B45309]',
  domain_mismatch: 'text-[#B91C1C]',
  missing: 'text-slate-400',
};

const OUTREACH_TEXT_STYLE: Record<string, string> = {
  'Not Started': 'text-slate-600',
  Queued: 'text-[#1D4ED8]',
  Contacted: 'text-[#0369A1]',
  Replied: 'text-[#B45309]',
  'Meeting Booked': 'text-[#15803D]',
  Disqualified: 'text-[#B91C1C]',
};

export const ProspectsView: React.FC<ProspectsViewProps> = ({
  leads,
  categories,
  filters,
  onChangeFilters,
  onSelectLead,
  onUpdateOutreachStatus,
  onBulkUpdateStatus,
  onBulkDelete,
  onOpenAddModal,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<Exclude<OutreachStatus, ''>>('Queued');

  const duplicateKeys = useMemo(() => {
    const set = new Set<string>();
    detectDuplicateGroups(leads).forEach((g) => set.add(g.key));
    return set;
  }, [leads]);

  const filteredLeads = useMemo(
    () => filterAndSortLeads(leads, filters),
    [leads, filters]
  );

  const visibleSelectedIds = useMemo(
    () => filteredLeads.filter((l) => selectedIds.has(l.id)).map((l) => l.id),
    [filteredLeads, selectedIds]
  );

  const allVisibleSelected =
    filteredLeads.length > 0 && visibleSelectedIds.length === filteredLeads.length;

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.category !== 'all' ||
    filters.emailFilter !== 'all' ||
    filters.outreachFilter !== 'all' ||
    filters.duplicatesOnly;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLeads.map((l) => l.id)));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSort = (col: LeadFilterOptions['sortBy']) => {
    if (filters.sortBy === col) {
      onChangeFilters({
        ...filters,
        sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onChangeFilters({
        ...filters,
        sortBy: col,
        sortDir: 'asc',
      });
    }
  };

  const clearFilters = () => {
    onChangeFilters({
      ...filters,
      search: '',
      category: 'all',
      emailFilter: 'all',
      outreachFilter: 'all',
      duplicatesOnly: false,
    });
  };

  const renderSortIcon = (col: LeadFilterOptions['sortBy']) => {
    if (filters.sortBy !== col) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    }
    return filters.sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900 shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900 shrink-0" />
    );
  };

  return (
    <section aria-label="Prospects table" className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Filter Toolbar */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.search}
            onChange={(e) =>
              onChangeFilters({ ...filters, search: e.target.value })
            }
            placeholder="Search company, name, email, domain, or service fit..."
            aria-label="Search prospects"
            className="w-full h-9 pl-9 pr-8 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, search: '' })}
              aria-label="Clear search query"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) =>
            onChangeFilters({ ...filters, category: e.target.value })
          }
          className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:border-[#1D4ED8] focus:outline-none max-w-[230px]"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by email quality"
          value={filters.emailFilter}
          onChange={(e) =>
            onChangeFilters({
              ...filters,
              emailFilter: e.target.value as LeadFilterOptions['emailFilter'],
            })
          }
          className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All email types</option>
          <option value="has_email">Has email</option>
          <option value="direct">Direct executive</option>
          <option value="role_based">Role-based inbox</option>
          <option value="domain_mismatch">Domain mismatch</option>
          <option value="missing">Missing email</option>
        </select>

        <select
          aria-label="Filter by outreach status"
          value={filters.outreachFilter}
          onChange={(e) =>
            onChangeFilters({ ...filters, outreachFilter: e.target.value })
          }
          className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="all">All outreach stages</option>
          {OUTREACH_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            onChangeFilters({
              ...filters,
              duplicatesOnly: !filters.duplicatesOnly,
            })
          }
          aria-pressed={filters.duplicatesOnly}
          className={`h-9 px-3 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
            filters.duplicatesOnly
              ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Duplicates only
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 px-2.5 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Bulk Action Bar or Row Count Subheader */}
      {visibleSelectedIds.length > 0 ? (
        <div className="px-4 py-2.5 bg-[#EFF6FF] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#1D4ED8] tabular-nums">
            {visibleSelectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Choose bulk outreach status"
              value={bulkStatus}
              onChange={(e) =>
                setBulkStatus(e.target.value as Exclude<OutreachStatus, ''>)
              }
              className="h-8 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800"
            >
              {OUTREACH_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                onBulkUpdateStatus(visibleSelectedIds, bulkStatus);
                setSelectedIds(new Set());
              }}
              className="h-8 px-3 text-xs font-medium bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              Apply Status
            </button>
            <button
              type="button"
              onClick={() => {
                onBulkDelete(visibleSelectedIds);
                setSelectedIds(new Set());
              }}
              className="h-8 px-3 text-xs font-medium bg-white border border-slate-300 text-[#B91C1C] rounded-md hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
            >
              Remove Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="h-8 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="px-4 py-2 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span data-testid="prospects-showing-count" className="tabular-nums">
            Showing {filteredLeads.length} of {leads.length} records
          </span>
          <span className="hidden sm:inline text-slate-400">
            Click any company or contact to edit fields and draft outreach
          </span>
        </div>
      )}

      {/* High-Density Data Grid */}
      {filteredLeads.length === 0 ? (
        <div className="px-6 py-16 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            No prospects match your current filters
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {leads.length === 0
              ? 'Your prospect list is empty. Import a CSV or add your first B2B prospect record.'
              : 'Try broadening your search query or resetting the active category and email filters.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] whitespace-nowrap"
            >
              Add Prospect
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                <th className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible prospects"
                    className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                </th>
                <th className="w-12 px-2 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('sourceRow')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Row {renderSortIcon('sourceRow')}
                  </button>
                </th>
                <th className="px-3 py-2.5 min-w-[180px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('company')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Company &amp; Domain {renderSortIcon('company')}
                  </button>
                </th>
                <th className="px-3 py-2.5 min-w-[170px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('fullName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Decision-maker {renderSortIcon('fullName')}
                  </button>
                </th>
                <th className="px-3 py-2.5 min-w-[195px]">Email &amp; Audit</th>
                <th className="px-3 py-2.5 min-w-[160px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Category {renderSortIcon('category')}
                  </button>
                </th>
                <th className="px-3 py-2.5 w-[142px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('outreachStatus')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Outreach Status {renderSortIcon('outreachStatus')}
                  </button>
                </th>
                <th className="w-10 px-2 py-2.5 text-right">
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredLeads.map((lead) => {
                const emailCls = classifyEmail(lead.email, lead.domain);
                const isDup = duplicateKeys.has(getDuplicateKey(lead));
                const isCompound = lead.fullName.includes(';');
                const effectiveStatus = getEffectiveOutreachStatus(lead);
                const isSelected = selectedIds.has(lead.id);

                return (
                  <tr
                    key={lead.id}
                    className={`transition-colors duration-100 ${
                      isSelected ? 'bg-[#EFF6FF]/60' : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <td className="px-3 py-3 align-top">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(lead.id)}
                        aria-label={`Select ${lead.fullName} at ${lead.company}`}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                    </td>
                    <td className="px-2 py-3 align-top font-mono text-xs text-slate-400 tabular-nums">
                      {lead.sourceRow}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead.id)}
                        className="text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded max-w-[205px]"
                      >
                        <div className="font-medium text-slate-900 group-hover:text-[#1D4ED8] transition-colors leading-snug truncate">
                          {lead.company || 'Unnamed company'}
                        </div>
                        <div className="mt-0.5 flex items-center gap-x-1.5 text-xs text-slate-500 whitespace-nowrap">
                          <span className="font-mono truncate max-w-[130px]" title={lead.domain}>
                            {lead.domain || '—'}
                          </span>
                          {lead.leadLocation && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[90px]">{lead.leadLocation}</span>
                            </>
                          )}
                          {isDup && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#B45309] font-medium shrink-0">Duplicate</span>
                            </>
                          )}
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead.id)}
                        className="text-left block w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded max-w-[185px]"
                      >
                        <div className="font-medium text-slate-800 leading-snug truncate" title={lead.fullName}>
                          {lead.fullName || '—'}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 truncate" title={lead.title}>
                          {lead.title || 'Title missing'}
                          {isCompound && (
                            <span className="text-[#B45309] font-medium"> · Multi-contact</span>
                          )}
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div
                        className="font-mono text-xs text-slate-800 truncate max-w-[215px] leading-snug"
                        title={lead.email || 'No email'}
                      >
                        {lead.email || <span className="text-slate-400 font-sans">No email</span>}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs whitespace-nowrap">
                        <span className={`font-medium ${EMAIL_CLASS_TEXT_STYLE[emailCls]}`}>
                          {getEmailClassificationLabel(emailCls)}
                        </span>
                        {lead.emailStatus && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500">{lead.emailStatus}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top max-w-[190px]">
                      <div className="text-xs text-slate-700 leading-snug truncate" title={lead.category}>
                        {lead.category || 'Uncategorized'}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400 truncate" title={lead.serviceFitReason}>
                        {lead.serviceFitReason}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <select
                        aria-label={`Outreach status for ${lead.fullName} at ${lead.company}`}
                        value={effectiveStatus}
                        onChange={(e) =>
                          onUpdateOutreachStatus(
                            lead.id,
                            e.target.value as OutreachStatus
                          )
                        }
                        className={`h-8 w-[126px] px-2 text-xs font-medium bg-white border border-slate-200 rounded-md focus:border-[#1D4ED8] focus:outline-none ${
                          OUTREACH_TEXT_STYLE[effectiveStatus] ?? 'text-slate-700'
                        }`}
                      >
                        {OUTREACH_STATUSES.map((st) => (
                          <option key={st} value={st} className="text-slate-800">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead.id)}
                        aria-label={`Inspect ${lead.fullName} at ${lead.company}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
