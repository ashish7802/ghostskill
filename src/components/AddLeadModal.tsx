import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Lead, OUTREACH_STATUSES, OutreachStatus } from '../types/lead';

interface AddLeadModalProps {
  open: boolean;
  categories: string[];
  nextRowNumber: number;
  onClose: () => void;
  onAdd: (lead: Lead) => void;
}

export const AddLeadModal: React.FC<AddLeadModalProps> = ({
  open,
  categories,
  nextRowNumber,
  onClose,
  onAdd,
}) => {
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [domain, setDomain] = useState('');
  const [leadLocation, setLeadLocation] = useState('');
  const [category, setCategory] = useState(
    categories[0] || 'Digital marketing & SEO agencies'
  );
  const [outreachStatus, setOutreachStatus] = useState<OutreachStatus>('Not Started');
  const [serviceFitReason, setServiceFitReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (categories.length > 0 && !categories.includes(category)) {
      setCategory(categories[0]);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, categories, category, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !company.trim()) {
      setError('Full Name and Company are required.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    const cleanDomain =
      domain.trim() ||
      (email.includes('@') ? email.split('@')[1].trim().toLowerCase() : '');

    onAdd({
      id: `lead-custom-${Date.now()}`,
      sourceRow: nextRowNumber,
      outreachStatus,
      fullName: fullName.trim(),
      title: title.trim(),
      company: company.trim(),
      email: email.trim(),
      emailStatus: email.trim() ? 'Unverified' : 'Missing',
      linkedin: '',
      leadLocation: leadLocation.trim(),
      domain: cleanDomain,
      category,
      serviceFitReason: serviceFitReason.trim(),
    });

    setFullName('');
    setTitle('');
    setCompany('');
    setEmail('');
    setDomain('');
    setLeadLocation('');
    setServiceFitReason('');
    setOutreachStatus('Not Started');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/35"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-lead-title"
        className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="add-lead-title" className="text-base font-semibold text-slate-900">
            Add B2B prospect
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add prospect modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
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
              <label htmlFor="add-fullname" className="block text-xs font-medium text-slate-700">
                Full Name *
              </label>
              <input
                id="add-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rohan Mehta"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="add-company" className="block text-xs font-medium text-slate-700">
                Company *
              </label>
              <input
                id="add-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Apex Precision Pvt Ltd"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="add-title" className="block text-xs font-medium text-slate-700">
                Title
              </label>
              <input
                id="add-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Managing Director"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="add-location" className="block text-xs font-medium text-slate-700">
                Lead Location
              </label>
              <input
                id="add-location"
                type="text"
                value={leadLocation}
                onChange={(e) => setLeadLocation(e.target.value)}
                placeholder="e.g. Bengaluru, Karnataka"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="add-email" className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="add-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rohan@apexprecision.in"
                className="w-full h-9 px-3 font-mono text-xs border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="add-domain" className="block text-xs font-medium text-slate-700">
                Domain
              </label>
              <input
                id="add-domain"
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="apexprecision.in"
                className="w-full h-9 px-3 font-mono text-xs border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="add-category" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="add-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="add-status" className="block text-xs font-medium text-slate-700">
                Outreach status
              </label>
              <select
                id="add-status"
                value={outreachStatus}
                onChange={(e) => setOutreachStatus(e.target.value as OutreachStatus)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                {OUTREACH_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="add-reason" className="block text-xs font-medium text-slate-700">
              Potential service fit / reason
            </label>
            <textarea
              id="add-reason"
              rows={2}
              value={serviceFitReason}
              onChange={(e) => setServiceFitReason(e.target.value)}
              placeholder="Why this account fits prospect research or enrichment services..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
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
              Add Prospect
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
