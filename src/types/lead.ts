export type OutreachStatus =
  | ''
  | 'Not Started'
  | 'Queued'
  | 'Contacted'
  | 'Replied'
  | 'Meeting Booked'
  | 'Disqualified';

export type EmailStatus =
  | ''
  | 'Unverified'
  | 'Verified'
  | 'Catch-all'
  | 'Bounced'
  | 'Missing';

export type EmailClassification =
  | 'missing'
  | 'direct'
  | 'role_based'
  | 'domain_mismatch';

export interface Lead {
  id: string;
  sourceRow: number;
  outreachStatus: OutreachStatus;
  fullName: string;
  title: string;
  company: string;
  email: string;
  emailStatus: EmailStatus;
  linkedin: string;
  leadLocation: string;
  domain: string;
  category: string;
  serviceFitReason: string;
  notes?: string;
}

export interface DuplicateGroup {
  key: string;
  company: string;
  fullName: string;
  domain: string;
  leads: Lead[];
  hasEmailAsymmetry: boolean;
  bestEmail: string;
}

export interface CompoundLeadIssue {
  lead: Lead;
  names: string[];
  titles: string[];
  hasTransitionNote: boolean;
}

export interface EmailHygieneIssue {
  lead: Lead;
  classification: EmailClassification;
  emailDomain: string;
  companyDomain: string;
  reason: string;
}

export interface CategorySummary {
  category: string;
  totalRows: number;
  uniqueAccounts: number;
  duplicateRows: number;
  withEmail: number;
  directEmails: number;
  roleBasedEmails: number;
  domainMismatchEmails: number;
  missingEmails: number;
  contactedCount: number;
}

export interface AuditMetrics {
  totalRows: number;
  uniqueAccounts: number;
  duplicateRows: number;
  duplicateGroupCount: number;
  asymmetricDuplicateGroups: number;
  withEmail: number;
  directEmails: number;
  roleBasedEmails: number;
  domainMismatchEmails: number;
  missingEmails: number;
  compoundRows: number;
  missingLinkedin: number;
  missingLocation: number;
  missingEmailStatus: number;
  outreachBreakdown: Record<string, number>;
  categoryBreakdown: CategorySummary[];
}

export type WorkspaceView = 'prospects' | 'audit' | 'outreach' | 'categories';

export const OUTREACH_STATUSES: Exclude<OutreachStatus, ''>[] = [
  'Not Started',
  'Queued',
  'Contacted',
  'Replied',
  'Meeting Booked',
  'Disqualified',
];

export const EMAIL_STATUSES: Exclude<EmailStatus, ''>[] = [
  'Unverified',
  'Verified',
  'Catch-all',
  'Bounced',
  'Missing',
];

export const CSV_HEADERS = [
  'Outreach status',
  'Full Name',
  'Title',
  'Company',
  'Email',
  'Email status',
  'Linkedin',
  'Lead Location',
  'Domain',
  'Category',
  'Potential service fit / reason',
] as const;

export const DEFAULT_CSV_PATH =
  '/assets/aistudio/Indian_B2B_Prospect_Leads_100_Audit_-_100_Prospects_4617cd59.csv';
