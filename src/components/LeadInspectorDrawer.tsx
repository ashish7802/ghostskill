import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, Trash2, X } from 'lucide-react';
import {
  EMAIL_STATUSES,
  EmailStatus,
  Lead,
  OUTREACH_STATUSES,
  OutreachStatus,
} from '../types/lead';
import {
  buildOutreachTemplate,
  classifyEmail,
  getEmailClassificationLabel,
} from '../utils/leadAudit';

interface LeadInspectorDrawerProps {
  lead: Lead | null;
  categories: string[];
  onClose: () => void;
  onSave: (updated: Lead) => void;
  onDelete: (leadId: string) => void;
}

export const LeadInspectorDrawer: React.FC<LeadInspectorDrawerProps> = ({
  lead,
  categories,
  onClose,
  onSave,
  onDelete,
}) => {
  const [form, setForm] = useState<Lead | null>(lead);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  useEffect(() => {
    setForm(lead);
    setError('');
    setCopied(false);
    setConfirmDelete(false);
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lead, onClose]);

  if (!lead || !form) return null;

  const emailCls = classifyEmail(form.email, form.domain);
  const template = buildOutreachTemplate(form);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.company.trim()) {
      setError('Full Name and Company are required.');
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid email address or leave the email field empty.');
      return;
    }
    setError('');
    onSave({
      ...form,
      fullName: form.fullName.trim(),
      company: form.company.trim(),
      title: form.title.trim(),
      email: form.email.trim(),
      linkedin: form.linkedin.trim(),
      leadLocation: form.leadLocation.trim(),
      domain: form.domain.trim(),
      serviceFitReason: form.serviceFitReason.trim(),
      notes: form.notes?.trim() || undefined,
    });
    onClose();
  };

  const handleCopyDraft = async () => {
    const fullText = `Subject: ${template.subject}\n\n${template.body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleMarkContacted = () => {
    const updated: Lead = {
      ...form,
      outreachStatus: 'Contacted',
    };
    setForm(updated);
    onSave(updated);
  };

  const websiteHref = form.domain
    ? form.domain.startsWith('http')
      ? form.domain
      : `https://${form.domain}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/30"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inspector-title"
        className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-xs text-slate-400 tabular-nums">
              Source Row {form.sourceRow} · {form.domain || 'No domain'}
            </p>
            <h2
              id="inspector-title"
              className="mt-0.5 text-lg font-semibold text-slate-900 truncate"
            >
              {form.company || 'Edit Prospect'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prospect inspector"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Wrapper */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-md"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="edit-outreach-status"
                  className="block text-xs font-medium text-slate-700"
                >
                  Outreach status
                </label>
                <select
                  id="edit-outreach-status"
                  value={form.outreachStatus || 'Not Started'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      outreachStatus: e.target.value as OutreachStatus,
                    })
                  }
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {OUTREACH_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="edit-email-status"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email status
                </label>
                <select
                  id="edit-email-status"
                  value={form.emailStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      emailStatus: e.target.value as EmailStatus,
                    })
                  }
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">Not set</option>
                  {EMAIL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="edit-full-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="edit-full-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="edit-company"
                  className="block text-xs font-medium text-slate-700"
                >
                  Company
                </label>
                <input
                  id="edit-company"
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="edit-title"
                className="block text-xs font-medium text-slate-700"
              >
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="edit-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <span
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
                  </span>
                </div>
                <input
                  id="edit-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="executive@company.com"
                  className="w-full h-9 px-3 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="edit-domain"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Domain
                  </label>
                  {websiteHref && (
                    <a
                      href={websiteHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline"
                    >
                      Visit
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <input
                  id="edit-domain"
                  type="text"
                  value={form.domain}
                  onChange={(e) => setForm({ ...form, domain: e.target.value })}
                  className="w-full h-9 px-3 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="edit-location"
                  className="block text-xs font-medium text-slate-700"
                >
                  Lead Location
                </label>
                <input
                  id="edit-location"
                  type="text"
                  value={form.leadLocation}
                  onChange={(e) =>
                    setForm({ ...form, leadLocation: e.target.value })
                  }
                  placeholder="e.g. Mumbai, Maharashtra"
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="edit-linkedin"
                  className="block text-xs font-medium text-slate-700"
                >
                  LinkedIn URL
                </label>
                <input
                  id="edit-linkedin"
                  type="url"
                  value={form.linkedin}
                  onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="edit-category"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="edit-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                {Array.from(new Set([...categories, form.category].filter(Boolean))).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="edit-service-fit"
                className="block text-xs font-medium text-slate-700"
              >
                Potential service fit / reason
              </label>
              <textarea
                id="edit-service-fit"
                rows={3}
                value={form.serviceFitReason}
                onChange={(e) =>
                  setForm({ ...form, serviceFitReason: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {/* Tailored Outreach Draft */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Outreach email draft
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Draft
                      </>
                    )}
                  </button>
                  {form.email && (
                    <a
                      href={`mailto:${encodeURIComponent(form.email)}?subject=${encodeURIComponent(
                        template.subject
                      )}&body=${encodeURIComponent(template.body)}`}
                      onClick={handleMarkContacted}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Open Mail &amp; Mark Contacted
                    </a>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs text-slate-700">
                <p className="font-medium text-slate-900">
                  Subject: {template.subject}
                </p>
                <pre className="whitespace-pre-wrap font-sans leading-relaxed text-slate-600">
                  {template.body}
                </pre>
              </div>
            </div>
          </div>

          {/* Pinned Footer Actions */}
          <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#B91C1C] font-medium">
                  Delete this record?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(lead.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#B91C1C] rounded-md hover:bg-red-800 whitespace-nowrap"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Lead
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
