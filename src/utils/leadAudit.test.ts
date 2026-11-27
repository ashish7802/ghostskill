import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseLeadsFromCsv, serializeLeadsToCsv } from './csv';
import {
  classifyEmail,
  computeAuditMetrics,
  deduplicateLeads,
  detectCompoundLeads,
  detectDuplicateGroups,
  filterAndSortLeads,
  splitCompoundLead,
} from './leadAudit';

const ATTACHED_CSV = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Indian_B2B_Prospect_Leads_100_Audit_-_100_Prospects_4617cd59.csv'
);

test('parses the attached Indian B2B audit CSV accurately with 99 prospect rows', () => {
  const raw = fs.readFileSync(ATTACHED_CSV, 'utf8');
  const leads = parseLeadsFromCsv(raw);

  assert.equal(leads.length, 99);
  assert.equal(leads[0].fullName, 'Jitendra Vaswani');
  assert.equal(leads[0].company, 'Digiexe');
  assert.equal(leads[0].email, 'jitendra@bloggersideas.com');
  assert.equal(leads[0].domain, 'digiexe.com');
  assert.equal(leads[0].category, 'Digital marketing & SEO agencies');

  // Verify quoted comma field parsed intact
  const kiaan = leads.find((l) => l.company === 'Kiaan Technology');
  assert.ok(kiaan);
  assert.equal(
    kiaan.serviceFitReason,
    'Software, SaaS and AI automation services; B2B lead research may support sales prospecting.'
  );
});

test('detects all 49 duplicate rows and email asymmetries in the attached CSV', () => {
  const raw = fs.readFileSync(ATTACHED_CSV, 'utf8');
  const leads = parseLeadsFromCsv(raw);

  const metrics = computeAuditMetrics(leads);
  assert.equal(metrics.totalRows, 99);
  assert.equal(metrics.uniqueAccounts, 50);
  assert.equal(metrics.duplicateRows, 49);
  assert.equal(metrics.duplicateGroupCount, 49);
  assert.ok(metrics.asymmetricDuplicateGroups >= 9);

  // Deduplicating preserves the richest email (e.g., JabitSoft retains baldeepsingh@jabitsoft.com)
  const deduped = deduplicateLeads(leads);
  assert.equal(deduped.length, 50);
  const jabit = deduped.find((l) => l.company === 'JabitSoft');
  assert.equal(jabit?.email, 'baldeepsingh@jabitsoft.com');
  const jsw = deduped.find((l) => l.company === 'JSW Steel');
  assert.equal(jsw?.email, 'jayant.acharya@jsw.in');
  assert.equal(detectDuplicateGroups(deduped).length, 0);
});

test('classifies direct, role-based, domain-mismatch, and missing emails accurately', () => {
  assert.equal(classifyEmail('subhash.desai@markiverse.com', 'markiverse.com'), 'direct');
  assert.equal(classifyEmail('harsha.kadam@schaeffler.co.in', 'schaeffler.co.in'), 'direct');
  assert.equal(classifyEmail('press@cannytechnology.com', 'cannytechnology.com'), 'role_based');
  assert.equal(classifyEmail('investors@coforge.com', 'coforge.com'), 'role_based');
  assert.equal(classifyEmail('marcom.india@gigroup.com', 'gigroupholding.com'), 'role_based');
  assert.equal(classifyEmail('jitendra@bloggersideas.com', 'digiexe.com'), 'domain_mismatch');
  assert.equal(classifyEmail('', 'newgensoft.com'), 'missing');
});

test('detects and cleanly splits compound semicolon-separated contacts', () => {
  const raw = fs.readFileSync(ATTACHED_CSV, 'utf8');
  const deduped = deduplicateLeads(parseLeadsFromCsv(raw));
  const compounds = detectCompoundLeads(deduped);

  assert.ok(compounds.length >= 10);
  const mmAgency = deduped.find((l) => l.company === 'MM AGENCY');
  assert.ok(mmAgency);

  const afterSplit = splitCompoundLead(deduped, mmAgency.id);
  assert.equal(afterSplit.length, deduped.length + 1);
  const mmLeads = afterSplit.filter((l) => l.company === 'MM AGENCY');
  assert.equal(mmLeads.length, 2);
  assert.equal(mmLeads[0].fullName, 'Sujal Bansal');
  assert.equal(mmLeads[1].fullName, 'Nish');
  // Role-based email support@mmagency.in is kept on both split rows
  assert.equal(mmLeads[0].email, 'support@mmagency.in');
  assert.equal(mmLeads[1].email, 'support@mmagency.in');

  // Dabur transition note filters out placeholder "Global CEO successor not announced"
  const dabur = deduped.find((l) => l.company === 'Dabur India');
  assert.ok(dabur);
  const afterDaburSplit = splitCompoundLead(deduped, dabur.id);
  const daburLeads = afterDaburSplit.filter((l) => l.company === 'Dabur India');
  assert.equal(daburLeads.length, 1);
  assert.equal(daburLeads[0].fullName, 'Herjit S. Bhalla');
});

test('filters, sorts, and round-trip serializes leads cleanly to CSV', () => {
  const raw = fs.readFileSync(ATTACHED_CSV, 'utf8');
  const deduped = deduplicateLeads(parseLeadsFromCsv(raw));

  const jswFiltered = filterAndSortLeads(deduped, {
    search: 'JSW Steel',
    category: 'all',
    emailFilter: 'all',
    outreachFilter: 'all',
    duplicatesOnly: false,
    sortBy: 'sourceRow',
    sortDir: 'asc',
  });
  assert.equal(jswFiltered.length, 1);
  assert.equal(jswFiltered[0].fullName, 'Jayant Acharya');

  const csvOut = serializeLeadsToCsv(deduped);
  const reparsed = parseLeadsFromCsv(csvOut);
  assert.equal(reparsed.length, 50);
  assert.equal(reparsed[0].company, deduped[0].company);
  assert.equal(reparsed[5].serviceFitReason, deduped[5].serviceFitReason);
});
