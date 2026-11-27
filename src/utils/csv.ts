import { CSV_HEADERS, EmailStatus, Lead, OutreachStatus } from '../types/lead';

/**
 * Parses an RFC-4180 compliant CSV string into rows of string cells.
 * Handles CRLF/LF line endings, UTF-8 BOM, quoted fields, and escaped double quotes.
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toOutreachStatus(raw: string): OutreachStatus {
  const cleaned = raw.trim();
  const allowed: OutreachStatus[] = [
    '',
    'Not Started',
    'Queued',
    'Contacted',
    'Replied',
    'Meeting Booked',
    'Disqualified',
  ];
  const match = allowed.find((s) => s.toLowerCase() === cleaned.toLowerCase());
  return match ?? '';
}

function toEmailStatus(raw: string): EmailStatus {
  const cleaned = raw.trim();
  const allowed: EmailStatus[] = [
    '',
    'Unverified',
    'Verified',
    'Catch-all',
    'Bounced',
    'Missing',
  ];
  const match = allowed.find((s) => s.toLowerCase() === cleaned.toLowerCase());
  return match ?? '';
}

export function parseLeadsFromCsv(rawText: string): Lead[] {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map(normalizeHeader);
  const colIndex = (candidates: string[], fallback: number): number => {
    for (const candidate of candidates) {
      const idx = headers.indexOf(normalizeHeader(candidate));
      if (idx !== -1) return idx;
    }
    return fallback;
  };

  const idxOutreach = colIndex(['Outreach status', 'Status'], 0);
  const idxFullName = colIndex(['Full Name', 'Name', 'Contact'], 1);
  const idxTitle = colIndex(['Title', 'Role', 'Designation'], 2);
  const idxCompany = colIndex(['Company', 'Account', 'Organization'], 3);
  const idxEmail = colIndex(['Email', 'Email Address'], 4);
  const idxEmailStatus = colIndex(['Email status'], 5);
  const idxLinkedin = colIndex(['Linkedin', 'LinkedIn', 'LinkedIn URL'], 6);
  const idxLocation = colIndex(['Lead Location', 'Location', 'City'], 7);
  const idxDomain = colIndex(['Domain', 'Website'], 8);
  const idxCategory = colIndex(['Category', 'Industry', 'Segment'], 9);
  const idxReason = colIndex(
    ['Potential service fit / reason', 'Service fit', 'Reason', 'Notes'],
    10
  );

  const leads: Lead[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (idx: number) => (idx >= 0 && idx < r.length ? r[idx].trim() : '');

    const fullName = get(idxFullName);
    const company = get(idxCompany);
    const domain = get(idxDomain);

    if (!fullName && !company && !domain) {
      continue;
    }

    leads.push({
      id: `lead-${i}-${domain.toLowerCase().replace(/[^a-z0-9]/g, '') || 'row'}`,
      sourceRow: i + 1,
      outreachStatus: toOutreachStatus(get(idxOutreach)),
      fullName,
      title: get(idxTitle),
      company,
      email: get(idxEmail),
      emailStatus: toEmailStatus(get(idxEmailStatus)),
      linkedin: get(idxLinkedin),
      leadLocation: get(idxLocation),
      domain,
      category: get(idxCategory),
      serviceFitReason: get(idxReason),
    });
  }

  return leads;
}

function escapeCsvCell(value: string): string {
  const safe = value ?? '';
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeLeadsToCsv(leads: Lead[]): string {
  const lines: string[] = [CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const lead of leads) {
    const cells = [
      lead.outreachStatus,
      lead.fullName,
      lead.title,
      lead.company,
      lead.email,
      lead.emailStatus,
      lead.linkedin,
      lead.leadLocation,
      lead.domain,
      lead.category,
      lead.serviceFitReason,
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n');
}
