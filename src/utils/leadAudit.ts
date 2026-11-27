import {
  AuditMetrics,
  CategorySummary,
  CompoundLeadIssue,
  DuplicateGroup,
  EmailClassification,
  EmailHygieneIssue,
  Lead,
  OUTREACH_STATUSES,
} from '../types/lead';

const ROLE_BASED_PREFIXES = new Set([
  'info',
  'contact',
  'press',
  'support',
  'hello',
  'sales',
  'marketing',
  'investors',
  'investorservices',
  'investor',
  'admin',
  'office',
  'hr',
  'careers',
  'team',
  'enquiries',
  'enquiry',
  'help',
  'billing',
  'media',
  'pr',
  'marcom',
  'flexicare',
  'faridabad',
]);

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
}

export function getRootDomain(domain: string): string {
  const clean = normalizeDomain(domain);
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join('.');
  // Handle two-part country TLDs like .co.in, .org.in, .co.uk
  if (/^(co|org|net|gov|ac)\.[a-z]{2}$/.test(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function extractEmailParts(email: string): { local: string; domain: string } | null {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return null;
  return {
    local: trimmed.slice(0, atIndex),
    domain: trimmed.slice(atIndex + 1),
  };
}

export function isRoleBasedLocalPart(local: string): boolean {
  const normalized = local.toLowerCase().trim();
  if (ROLE_BASED_PREFIXES.has(normalized)) return true;
  const firstSegment = normalized.split(/[._-]/)[0];
  return ROLE_BASED_PREFIXES.has(firstSegment);
}

export function classifyEmail(email: string, companyDomain: string): EmailClassification {
  const trimmed = email.trim();
  if (!trimmed) return 'missing';

  const parts = extractEmailParts(trimmed);
  if (!parts) return 'domain_mismatch';

  if (isRoleBasedLocalPart(parts.local)) {
    return 'role_based';
  }

  const companyRoot = getRootDomain(companyDomain);
  const emailRoot = getRootDomain(parts.domain);

  if (companyRoot && emailRoot && companyRoot !== emailRoot) {
    return 'domain_mismatch';
  }

  return 'direct';
}

export function getEmailClassificationLabel(classification: EmailClassification): string {
  switch (classification) {
    case 'direct':
      return 'Direct';
    case 'role_based':
      return 'Role-based';
    case 'domain_mismatch':
      return 'Domain mismatch';
    case 'missing':
      return 'Missing';
  }
}

export function getEffectiveOutreachStatus(lead: Lead): Exclude<Lead['outreachStatus'], ''> {
  return lead.outreachStatus || 'Not Started';
}

export function getDuplicateKey(lead: Lead): string {
  const domainKey = normalizeDomain(lead.domain) || lead.company.trim().toLowerCase();
  const nameKey = lead.fullName.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${domainKey}::${nameKey}`;
}

export function detectDuplicateGroups(leads: Lead[]): DuplicateGroup[] {
  const map = new Map<string, Lead[]>();
  for (const lead of leads) {
    const key = getDuplicateKey(lead);
    const group = map.get(key);
    if (group) {
      group.push(lead);
    } else {
      map.set(key, [lead]);
    }
  }

  const groups: DuplicateGroup[] = [];
  for (const [key, groupLeads] of map.entries()) {
    if (groupLeads.length > 1) {
      const emails = new Set(groupLeads.map((l) => l.email.trim().toLowerCase()));
      const nonEmptyEmails = groupLeads.map((l) => l.email.trim()).filter(Boolean);
      groups.push({
        key,
        company: groupLeads[0].company,
        fullName: groupLeads[0].fullName,
        domain: groupLeads[0].domain,
        leads: groupLeads,
        hasEmailAsymmetry: emails.size > 1,
        bestEmail: nonEmptyEmails[0] ?? '',
      });
    }
  }

  return groups.sort((a, b) => {
    if (a.hasEmailAsymmetry !== b.hasEmailAsymmetry) {
      return a.hasEmailAsymmetry ? -1 : 1;
    }
    return a.leads[0].sourceRow - b.leads[0].sourceRow;
  });
}

export function mergeLeadGroup(groupLeads: Lead[]): Lead {
  const [first, ...rest] = groupLeads;
  const pickFirstNonEmpty = <K extends keyof Lead>(field: K): Lead[K] => {
    for (const item of groupLeads) {
      const val = item[field];
      if (typeof val === 'string' && val.trim() !== '') {
        return val;
      }
    }
    return first[field];
  };

  const mergedNotes = groupLeads
    .map((l) => l.notes?.trim())
    .filter((n): n is string => Boolean(n))
    .join(' | ');

  return {
    ...first,
    outreachStatus: pickFirstNonEmpty('outreachStatus'),
    fullName: pickFirstNonEmpty('fullName'),
    title: pickFirstNonEmpty('title'),
    company: pickFirstNonEmpty('company'),
    email: pickFirstNonEmpty('email'),
    emailStatus: pickFirstNonEmpty('emailStatus'),
    linkedin: pickFirstNonEmpty('linkedin'),
    leadLocation: pickFirstNonEmpty('leadLocation'),
    domain: pickFirstNonEmpty('domain'),
    category: pickFirstNonEmpty('category'),
    serviceFitReason:
      [first, ...rest]
        .map((l) => l.serviceFitReason.trim())
        .sort((a, b) => b.length - a.length)[0] ?? first.serviceFitReason,
    notes: mergedNotes || undefined,
  };
}

export function deduplicateLeads(leads: Lead[], targetGroupKey?: string): Lead[] {
  const groups = new Map<string, Lead[]>();
  for (const lead of leads) {
    const key = getDuplicateKey(lead);
    const list = groups.get(key);
    if (list) list.push(lead);
    else groups.set(key, [lead]);
  }

  const emitted = new Set<string>();
  const result: Lead[] = [];

  for (const lead of leads) {
    const key = getDuplicateKey(lead);
    const group = groups.get(key)!;
    const shouldMerge =
      group.length > 1 && (!targetGroupKey || targetGroupKey === key);

    if (shouldMerge) {
      if (!emitted.has(key)) {
        emitted.add(key);
        result.push(mergeLeadGroup(group));
      }
    } else {
      result.push(lead);
    }
  }

  return result;
}

export function detectCompoundLeads(leads: Lead[]): CompoundLeadIssue[] {
  const issues: CompoundLeadIssue[] = [];

  for (const lead of leads) {
    if (lead.fullName.includes(';')) {
      const names = lead.fullName
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      const titles = lead.title
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      const hasTransitionNote = /successor|resigned|not announced/i.test(
        `${lead.fullName} ${lead.title}`
      );
      if (names.length > 1) {
        issues.push({
          lead,
          names,
          titles,
          hasTransitionNote,
        });
      }
    }
  }

  return issues;
}

export function splitCompoundLead(leads: Lead[], leadId: string): Lead[] {
  const result: Lead[] = [];

  for (const lead of leads) {
    if (lead.id !== leadId || !lead.fullName.includes(';')) {
      result.push(lead);
      continue;
    }

    const rawNames = lead.fullName
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    const rawTitles = lead.title
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    // Filter out non-person transition notes like "Global CEO successor not announced"
    const personNames = rawNames.filter(
      (n) => !/successor not announced|vacant|tbd/i.test(n)
    );
    const finalNames = personNames.length > 0 ? personNames : rawNames;

    finalNames.forEach((name, idx) => {
      const matchedTitle =
        rawTitles.length === finalNames.length
          ? rawTitles[idx]
          : rawTitles[idx] || rawTitles[0] || lead.title;

      result.push({
        ...lead,
        id: `${lead.id}-split-${idx + 1}`,
        fullName: name,
        title: matchedTitle,
        // Keep shared email on first split or role-based inbox on both
        email:
          idx === 0 || classifyEmail(lead.email, lead.domain) === 'role_based'
            ? lead.email
            : '',
      });
    });
  }

  return result;
}

export function detectEmailHygieneIssues(leads: Lead[]): EmailHygieneIssue[] {
  const issues: EmailHygieneIssue[] = [];

  for (const lead of leads) {
    const classification = classifyEmail(lead.email, lead.domain);
    if (classification === 'direct') continue;

    const parts = extractEmailParts(lead.email);
    const emailDomain = parts?.domain ?? '';
    const companyDomain = normalizeDomain(lead.domain);

    let reason = 'No email address listed for this decision-maker.';
    if (classification === 'role_based') {
      reason = `Shared or generic inbox (${parts?.local ?? ''}@) rather than a direct executive email.`;
    } else if (classification === 'domain_mismatch') {
      reason = `Email domain (${emailDomain || 'invalid'}) differs from listed company domain (${companyDomain}).`;
    }

    issues.push({
      lead,
      classification,
      emailDomain,
      companyDomain,
      reason,
    });
  }

  return issues;
}

export function computeAuditMetrics(leads: Lead[]): AuditMetrics {
  const duplicateGroups = detectDuplicateGroups(leads);
  const duplicateIds = new Set<string>();
  for (const group of duplicateGroups) {
    group.leads.slice(1).forEach((l) => duplicateIds.add(l.id));
  }

  const outreachBreakdown: Record<string, number> = {};
  for (const status of OUTREACH_STATUSES) {
    outreachBreakdown[status] = 0;
  }

  const categoryMap = new Map<string, Lead[]>();
  let withEmail = 0;
  let directEmails = 0;
  let roleBasedEmails = 0;
  let domainMismatchEmails = 0;
  let missingEmails = 0;
  let missingLinkedin = 0;
  let missingLocation = 0;
  let missingEmailStatus = 0;

  for (const lead of leads) {
    const cls = classifyEmail(lead.email, lead.domain);
    if (cls === 'missing') {
      missingEmails++;
    } else {
      withEmail++;
      if (cls === 'direct') directEmails++;
      else if (cls === 'role_based') roleBasedEmails++;
      else if (cls === 'domain_mismatch') domainMismatchEmails++;
    }

    if (!lead.linkedin.trim()) missingLinkedin++;
    if (!lead.leadLocation.trim()) missingLocation++;
    if (!lead.emailStatus.trim()) missingEmailStatus++;

    const status = getEffectiveOutreachStatus(lead);
    outreachBreakdown[status] = (outreachBreakdown[status] ?? 0) + 1;

    const cat = lead.category.trim() || 'Uncategorized';
    const arr = categoryMap.get(cat);
    if (arr) arr.push(lead);
    else categoryMap.set(cat, [lead]);
  }

  const categoryBreakdown: CategorySummary[] = Array.from(categoryMap.entries())
    .map(([category, catLeads]) => {
      const uniqueKeys = new Set(catLeads.map(getDuplicateKey));
      let catWithEmail = 0;
      let catDirect = 0;
      let catRole = 0;
      let catMismatch = 0;
      let catMissing = 0;
      let catContacted = 0;

      for (const l of catLeads) {
        const cls = classifyEmail(l.email, l.domain);
        if (cls === 'missing') catMissing++;
        else {
          catWithEmail++;
          if (cls === 'direct') catDirect++;
          else if (cls === 'role_based') catRole++;
          else if (cls === 'domain_mismatch') catMismatch++;
        }
        const st = getEffectiveOutreachStatus(l);
        if (st === 'Contacted' || st === 'Replied' || st === 'Meeting Booked') {
          catContacted++;
        }
      }

      return {
        category,
        totalRows: catLeads.length,
        uniqueAccounts: uniqueKeys.size,
        duplicateRows: catLeads.length - uniqueKeys.size,
        withEmail: catWithEmail,
        directEmails: catDirect,
        roleBasedEmails: catRole,
        domainMismatchEmails: catMismatch,
        missingEmails: catMissing,
        contactedCount: catContacted,
      };
    })
    .sort((a, b) => b.totalRows - a.totalRows);

  const uniqueAccountKeys = new Set(leads.map(getDuplicateKey));
  const compoundRows = detectCompoundLeads(leads).length;

  return {
    totalRows: leads.length,
    uniqueAccounts: uniqueAccountKeys.size,
    duplicateRows: leads.length - uniqueAccountKeys.size,
    duplicateGroupCount: duplicateGroups.length,
    asymmetricDuplicateGroups: duplicateGroups.filter((g) => g.hasEmailAsymmetry).length,
    withEmail,
    directEmails,
    roleBasedEmails,
    domainMismatchEmails,
    missingEmails,
    compoundRows,
    missingLinkedin,
    missingLocation,
    missingEmailStatus,
    outreachBreakdown,
    categoryBreakdown,
  };
}

export interface LeadFilterOptions {
  search: string;
  category: string;
  emailFilter: 'all' | EmailClassification | 'has_email';
  outreachFilter: string;
  duplicatesOnly: boolean;
  sortBy: 'sourceRow' | 'company' | 'fullName' | 'category' | 'outreachStatus';
  sortDir: 'asc' | 'desc';
}

export function filterAndSortLeads(leads: Lead[], options: LeadFilterOptions): Lead[] {
  const duplicateKeys = new Set<string>();
  if (options.duplicatesOnly) {
    detectDuplicateGroups(leads).forEach((g) => duplicateKeys.add(g.key));
  }

  const query = options.search.trim().toLowerCase();

  const filtered = leads.filter((lead) => {
    if (options.category && options.category !== 'all' && lead.category !== options.category) {
      return false;
    }

    if (options.outreachFilter && options.outreachFilter !== 'all') {
      if (getEffectiveOutreachStatus(lead) !== options.outreachFilter) {
        return false;
      }
    }

    if (options.emailFilter !== 'all') {
      const cls = classifyEmail(lead.email, lead.domain);
      if (options.emailFilter === 'has_email') {
        if (cls === 'missing') return false;
      } else if (cls !== options.emailFilter) {
        return false;
      }
    }

    if (options.duplicatesOnly && !duplicateKeys.has(getDuplicateKey(lead))) {
      return false;
    }

    if (query) {
      const haystack = [
        lead.fullName,
        lead.title,
        lead.company,
        lead.email,
        lead.domain,
        lead.category,
        lead.leadLocation,
        lead.serviceFitReason,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const dir = options.sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'sourceRow') {
      return (a.sourceRow - b.sourceRow) * dir;
    }
    const valA =
      options.sortBy === 'outreachStatus'
        ? getEffectiveOutreachStatus(a)
        : a[options.sortBy];
    const valB =
      options.sortBy === 'outreachStatus'
        ? getEffectiveOutreachStatus(b)
        : b[options.sortBy];
    return valA.localeCompare(valB) * dir;
  });
}

export function buildOutreachTemplate(lead: Lead): { subject: string; body: string } {
  const primaryFirstName =
    lead.fullName.split(';')[0].trim().split(' ')[0] || 'there';
  const company = lead.company || 'your team';
  const fitReason = lead.serviceFitReason
    ? lead.serviceFitReason.charAt(0).toLowerCase() + lead.serviceFitReason.slice(1)
    : 'verified B2B account research and contact enrichment may support your growth pipeline.';

  const subject = `Prospect research & verified account data for ${company}`;
  const body = `Hi ${primaryFirstName},

I was reviewing ${company} (${lead.domain || 'your website'}) and noted your role as ${lead.title || 'a leader on the team'}.

Given your focus in ${lead.category || 'B2B growth'}, I thought it might be relevant to share how we help teams with ${fitReason}

Would you be open to a brief 10-minute look at a verified sample list tailored for ${company}?

Best regards,`;

  return { subject, body };
}
