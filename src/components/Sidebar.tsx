import React, { useRef } from 'react';
import {
  FileSpreadsheet,
  GitMerge,
  Kanban,
  Layers,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { AuditMetrics, WorkspaceView } from '../types/lead';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  metrics: AuditMetrics;
  sourceLabel: string;
  hasLocalChanges: boolean;
  onImportCsvFile: (file: File) => void;
  onResetToSource: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  metrics,
  sourceLabel,
  hasLocalChanges,
  onImportCsvFile,
  onResetToSource,
  mobileOpen,
  onCloseMobile,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navItems: {
    id: WorkspaceView;
    label: string;
    count: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'prospects',
      label: 'Prospects',
      count: String(metrics.totalRows),
      icon: FileSpreadsheet,
    },
    {
      id: 'audit',
      label: 'Data Audit',
      count: String(metrics.duplicateRows + metrics.compoundRows),
      icon: GitMerge,
    },
    {
      id: 'outreach',
      label: 'Outreach Board',
      count: String(
        (metrics.outreachBreakdown['Queued'] ?? 0) +
          (metrics.outreachBreakdown['Contacted'] ?? 0) +
          (metrics.outreachBreakdown['Replied'] ?? 0) +
          (metrics.outreachBreakdown['Meeting Booked'] ?? 0)
      ),
      icon: Kanban,
    },
    {
      id: 'categories',
      label: 'Categories',
      count: String(metrics.categoryBreakdown.length),
      icon: Layers,
    },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportCsvFile(file);
      e.target.value = '';
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200 shrink-0">
        <span className="font-[var(--font-display)] text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          LeadLedger
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Workspace views" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                active
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              <span
                className={`font-mono text-xs tabular-nums shrink-0 ${
                  active ? 'text-[#1D4ED8] font-medium' : 'text-slate-400'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-slate-200 space-y-3 shrink-0">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-slate-900 truncate" title={sourceLabel}>
            {sourceLabel}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.uniqueAccounts} unique · {metrics.duplicateRows} duplicates
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Import prospect CSV file"
        />

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            Import CSV
          </button>

          {hasLocalChanges && (
            <button
              type="button"
              onClick={onResetToSource}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              Reset to Source CSV
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[264px] max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
