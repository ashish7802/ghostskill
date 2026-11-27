import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Menu, Plus } from 'lucide-react';
import {
  DEFAULT_CSV_PATH,
  Lead,
  OutreachStatus,
  WorkspaceView,
} from './types/lead';
import { parseLeadsFromCsv, serializeLeadsToCsv } from './utils/csv';
import {
  computeAuditMetrics,
  deduplicateLeads,
  detectCompoundLeads,
  LeadFilterOptions,
  splitCompoundLead,
} from './utils/leadAudit';
import { Sidebar } from './components/Sidebar';
import { MetricStrip } from './components/MetricStrip';
import { ProspectsView } from './components/ProspectsView';
import { AuditSubTab, AuditView } from './components/AuditView';
import { OutreachBoardView } from './components/OutreachBoardView';
import { CategoriesView } from './components/CategoriesView';
import { LeadInspectorDrawer } from './components/LeadInspectorDrawer';
import { AddLeadModal } from './components/AddLeadModal';

const STORAGE_KEY = 'leadledger_indian_b2b_leads_v1';
const SOURCE_META_KEY = 'leadledger_source_label_v1';
const DEFAULT_SOURCE_LABEL = 'Indian B2B 100 Audit CSV';

const INITIAL_FILTERS: LeadFilterOptions = {
  search: '',
  category: 'all',
  emailFilter: 'all',
  outreachFilter: 'all',
  duplicatesOnly: false,
  sortBy: 'sourceRow',
  sortDir: 'asc',
};

const VIEW_TITLES: Record<WorkspaceView, string> = {
  prospects: 'Prospects',
  audit: 'Data Audit',
  outreach: 'Outreach Board',
  categories: 'Categories',
};

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>(DEFAULT_SOURCE_LABEL);
  const [hasLocalChanges, setHasLocalChanges] = useState<boolean>(false);

  const [activeView, setActiveView] = useState<WorkspaceView>('prospects');
  const [auditTab, setAuditTab] = useState<AuditSubTab>('duplicates');
  const [filters, setFilters] = useState<LeadFilterOptions>(INITIAL_FILTERS);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [undoSnapshot, setUndoSnapshot] = useState<{
    leads: Lead[];
    label: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');

  const flashNotice = useCallback((message: string) => {
    setStatusNotice(message);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  const loadDefaultCsv = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch(DEFAULT_CSV_PATH);
      if (!response.ok) {
        throw new Error(`Unable to load source CSV (HTTP ${response.status}).`);
      }
      const text = await response.text();
      const parsed = parseLeadsFromCsv(text);
      if (parsed.length === 0) {
        throw new Error('The source CSV did not contain any prospect rows.');
      }
      setLeads(parsed);
      setSourceLabel(DEFAULT_SOURCE_LABEL);
      setHasLocalChanges(false);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load prospect CSV.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Lead[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLeads(parsed);
          setSourceLabel(
            window.localStorage.getItem(SOURCE_META_KEY) || DEFAULT_SOURCE_LABEL
          );
          setHasLocalChanges(true);
          setLoading(false);
          return;
        }
      }
    } catch {
      // Ignore storage read errors and fall back to source CSV
    }
    void loadDefaultCsv();
  }, [loadDefaultCsv]);

  const persistLeads = useCallback(
    (nextLeads: Lead[], nextLabel?: string) => {
      setLeads(nextLeads);
      setHasLocalChanges(true);
      const labelToSave = nextLabel ?? sourceLabel;
      if (nextLabel) setSourceLabel(nextLabel);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLeads));
        window.localStorage.setItem(SOURCE_META_KEY, labelToSave);
      } catch {
        // Storage quota fallback: keep working in memory
      }
    },
    [sourceLabel]
  );

  const metrics = useMemo(() => computeAuditMetrics(leads), [leads]);

  const categories = useMemo(
    () =>
      Array.from(
        new Set(leads.map((l) => l.category).filter((c) => c.trim() !== ''))
      ).sort(),
    [leads]
  );

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const handleUpdateOutreachStatus = useCallback(
    (leadId: string, status: OutreachStatus) => {
      const next = leads.map((l) =>
        l.id === leadId ? { ...l, outreachStatus: status } : l
      );
      persistLeads(next);
    },
    [leads, persistLeads]
  );

  const handleBulkUpdateStatus = useCallback(
    (leadIds: string[], status: OutreachStatus) => {
      const idSet = new Set(leadIds);
      const next = leads.map((l) =>
        idSet.has(l.id) ? { ...l, outreachStatus: status } : l
      );
      persistLeads(next);
      flashNotice(`Updated ${leadIds.length} leads to ${status}.`);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleBulkDelete = useCallback(
    (leadIds: string[]) => {
      const idSet = new Set(leadIds);
      setUndoSnapshot({ leads, label: `delete (${leadIds.length} rows)` });
      const next = leads.filter((l) => !idSet.has(l.id));
      persistLeads(next);
      flashNotice(`Removed ${leadIds.length} selected leads.`);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleSaveLead = useCallback(
    (updated: Lead) => {
      const next = leads.map((l) => (l.id === updated.id ? updated : l));
      persistLeads(next);
      flashNotice(`Saved changes for ${updated.company}.`);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleDeleteLead = useCallback(
    (leadId: string) => {
      const target = leads.find((l) => l.id === leadId);
      setUndoSnapshot({ leads, label: 'delete' });
      const next = leads.filter((l) => l.id !== leadId);
      persistLeads(next);
      if (target) {
        flashNotice(`Deleted ${target.company}.`);
      }
    },
    [leads, persistLeads, flashNotice]
  );

  const handleAddLead = useCallback(
    (newLead: Lead) => {
      persistLeads([newLead, ...leads]);
      flashNotice(`Added ${newLead.fullName} (${newLead.company}).`);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleMergeAllDuplicates = useCallback(() => {
    const deduped = deduplicateLeads(leads);
    const removed = leads.length - deduped.length;
    if (removed <= 0) return;
    setUndoSnapshot({ leads, label: `merge (${removed} duplicates)` });
    persistLeads(deduped);
    flashNotice(
      `Merged ${removed} duplicate rows into ${deduped.length} unique accounts.`
    );
  }, [leads, persistLeads, flashNotice]);

  const handleMergeDuplicateGroup = useCallback(
    (groupKey: string) => {
      const deduped = deduplicateLeads(leads, groupKey);
      const removed = leads.length - deduped.length;
      if (removed <= 0) return;
      setUndoSnapshot({ leads, label: 'group merge' });
      persistLeads(deduped);
      flashNotice(`Merged duplicate group (${removed} redundant row removed).`);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleSplitCompoundRow = useCallback(
    (leadId: string) => {
      const next = splitCompoundLead(leads, leadId);
      setUndoSnapshot({ leads, label: 'row split' });
      persistLeads(next);
      flashNotice('Split compound contact row into individual records.');
    },
    [leads, persistLeads, flashNotice]
  );

  const handleSplitAllCompoundRows = useCallback(() => {
    const issues = detectCompoundLeads(leads);
    if (issues.length === 0) return;
    setUndoSnapshot({ leads, label: `split (${issues.length} rows)` });
    let next = leads;
    for (const issue of issues) {
      next = splitCompoundLead(next, issue.lead.id);
    }
    persistLeads(next);
    flashNotice(`Split ${issues.length} compound rows into clean single-contact leads.`);
  }, [leads, persistLeads, flashNotice]);

  const handleQuickUpdateEmail = useCallback(
    (leadId: string, email: string) => {
      const next = leads.map((l) =>
        l.id === leadId
          ? {
              ...l,
              email,
              emailStatus: email ? l.emailStatus || 'Unverified' : 'Missing',
            }
          : l
      );
      persistLeads(next);
      flashNotice('Updated email address.');
    },
    [leads, persistLeads, flashNotice]
  );

  const handleUndo = useCallback(() => {
    if (!undoSnapshot) return;
    persistLeads(undoSnapshot.leads);
    flashNotice(`Restored state before ${undoSnapshot.label}.`);
    setUndoSnapshot(null);
  }, [undoSnapshot, persistLeads, flashNotice]);

  const handleImportCsvFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseLeadsFromCsv(text);
        if (parsed.length === 0) {
          flashNotice('Could not find valid prospect rows in that CSV file.');
          return;
        }
        setUndoSnapshot({ leads, label: 'CSV import' });
        persistLeads(parsed, file.name);
        setFilters(INITIAL_FILTERS);
        setActiveView('prospects');
        flashNotice(`Imported ${parsed.length} rows from ${file.name}.`);
      };
      reader.readAsText(file);
    },
    [leads, persistLeads, flashNotice]
  );

  const handleResetToSource = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(SOURCE_META_KEY);
    } catch {
      // Ignore storage errors
    }
    setUndoSnapshot(null);
    setFilters(INITIAL_FILTERS);
    void loadDefaultCsv();
    flashNotice('Restored original Indian B2B 100 Audit CSV.');
  }, [loadDefaultCsv, flashNotice]);

  const handleExportCsv = useCallback(() => {
    const csvContent = serializeLeadsToCsv(leads);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `indian-b2b-prospects-clean-${leads.length}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    flashNotice(`Exported ${leads.length} rows to CSV.`);
  }, [leads, flashNotice]);

  const handleJumpToAudit = useCallback((tab: AuditSubTab) => {
    setAuditTab(tab);
    setActiveView('audit');
  }, []);

  const handleInspectCategory = useCallback((category: string) => {
    setFilters({
      ...INITIAL_FILTERS,
      category,
    });
    setActiveView('prospects');
  }, []);

  const handleJumpToFilteredProspects = useCallback(
    (preset: 'missing_email' | 'role_based' | 'domain_mismatch') => {
      setFilters({
        ...INITIAL_FILTERS,
        emailFilter: preset === 'missing_email' ? 'missing' : preset,
      });
      setActiveView('prospects');
    },
    []
  );

  const nextRowNumber = useMemo(
    () => leads.reduce((max, l) => Math.max(max, l.sourceRow), 1) + 1,
    [leads]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        metrics={metrics}
        sourceLabel={sourceLabel}
        hasLocalChanges={hasLocalChanges}
        onImportCsvFile={handleImportCsvFile}
        onResetToSource={handleResetToSource}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract (SaaS Dashboard): Breadcrumb left, 2 primary actions right */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Indian B2B Audit
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              aria-label="Add Prospect"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Prospect</span>
              <span className="sm:hidden">Add</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={leads.length === 0}
              aria-label="Export CSV"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
              <span className="sm:hidden">Export</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-md flex items-center justify-between gap-4"
            >
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice('')}
                className="text-slate-300 hover:text-white whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading prospect data">
              <div className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-96 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="bg-white border border-red-200 rounded-lg p-6 space-y-3"
            >
              <h2 className="text-base font-semibold text-[#B91C1C]">
                Could not load prospect audit CSV
              </h2>
              <p className="text-sm text-slate-600">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadDefaultCsv()}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF]"
              >
                Retry Loading CSV
              </button>
            </div>
          ) : (
            <>
              <MetricStrip metrics={metrics} onJumpToAudit={handleJumpToAudit} />

              {activeView === 'prospects' && (
                <ProspectsView
                  leads={leads}
                  categories={categories}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onSelectLead={setSelectedLeadId}
                  onUpdateOutreachStatus={handleUpdateOutreachStatus}
                  onBulkUpdateStatus={handleBulkUpdateStatus}
                  onBulkDelete={handleBulkDelete}
                  onOpenAddModal={() => setAddModalOpen(true)}
                />
              )}

              {activeView === 'audit' && (
                <AuditView
                  leads={leads}
                  metrics={metrics}
                  activeTab={auditTab}
                  onChangeTab={setAuditTab}
                  canUndo={Boolean(undoSnapshot)}
                  undoLabel={undoSnapshot?.label ?? ''}
                  onUndo={handleUndo}
                  onMergeAllDuplicates={handleMergeAllDuplicates}
                  onMergeDuplicateGroup={handleMergeDuplicateGroup}
                  onSplitCompoundRow={handleSplitCompoundRow}
                  onSplitAllCompoundRows={handleSplitAllCompoundRows}
                  onQuickUpdateEmail={handleQuickUpdateEmail}
                  onSelectLead={setSelectedLeadId}
                  onJumpToFilteredProspects={handleJumpToFilteredProspects}
                />
              )}

              {activeView === 'outreach' && (
                <OutreachBoardView
                  leads={leads}
                  categories={categories}
                  onSelectLead={setSelectedLeadId}
                  onUpdateStatus={handleUpdateOutreachStatus}
                />
              )}

              {activeView === 'categories' && (
                <CategoriesView
                  metrics={metrics}
                  onInspectCategory={handleInspectCategory}
                />
              )}
            </>
          )}
        </main>
      </div>

      <LeadInspectorDrawer
        lead={selectedLead}
        categories={categories}
        onClose={() => setSelectedLeadId(null)}
        onSave={handleSaveLead}
        onDelete={handleDeleteLead}
      />

      <AddLeadModal
        open={addModalOpen}
        categories={categories}
        nextRowNumber={nextRowNumber}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddLead}
      />
    </div>
  );
}
