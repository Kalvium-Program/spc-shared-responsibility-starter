'use strict';

const ticket = {
  label: 'Certificate review ticket',
  file: 'sample-certificate.txt',
  reader: 'reviewer',
  other: 'visitor',
  trusted: 'campus',
  untrusted: 'outside',
  readerOptions: [['reviewer', 'Certificate reviewer only'], ['visitor', 'Practice visitor only']],
  sourceOptions: [['campus', 'Campus network only'], ['outside', 'Outside network only']],
  task: 'Only the certificate reviewer should receive sample-certificate.txt. Only requests from the campus network should reach the portal application.'
};

// Closed simulation: tests use synthetic identities and source labels only.
// These controls do not change browser networking or enforce real access.
const defaults = Object.freeze({access: 'all', network: 'all'});
const allows = (rule, value) => rule === 'all' || rule === value;
const sample = Object.freeze({name: ticket.file, text: 'Synthetic certificate. For classroom practice only.'});

function request(settings, actor, source) {
  if (!allows(settings.network, source)) return {reachedApp: false, document: null};
  if (!allows(settings.access, actor)) return {reachedApp: true, document: null};
  return {reachedApp: true, document: sample};
}

function observe(settings) {
  return [
    ['A1', `${ticket.reader} from ${ticket.trusted}`, request(settings, ticket.reader, ticket.trusted)],
    ['A2', `${ticket.other} from ${ticket.trusted}`, request(settings, ticket.other, ticket.trusted)],
    ['N1', `${ticket.reader} from ${ticket.trusted}`, request(settings, ticket.reader, ticket.trusted)],
    ['N2', `${ticket.reader} from ${ticket.untrusted}`, request(settings, ticket.reader, ticket.untrusted)]
  ];
}

function check(records) {
  const [a1, a2, n1, n2] = records.map(row => row[2]);
  return {
    access: a1.reachedApp && a1.document?.name === sample.name && a1.document?.text === sample.text && a2.reachedApp && a2.document === null,
    network: n1.reachedApp && !n2.reachedApp && n2.document === null
  };
}

const $ = id => document.getElementById(id);
let applied, baseline, current, passed;
const scopes = ['Patching (storage software)', 'Network rules (portal ingress)', 'Access settings (document readers)', 'Encryption (stored documents)', 'Backups (retention and recovery)'];
const layouts = ['A: VM-hosted store', 'B: Managed store'];
const prompts = [['why-access', 'Access reasoning'], ['why-network', 'Network reasoning'], ['limit', 'Evidence limit'], ['ai', 'AI assistance']];
const ownership = [];
const labels = {
  access: {all: 'Any test account', ...Object.fromEntries(ticket.readerOptions)},
  network: {all: 'Any source', ...Object.fromEntries(ticket.sourceOptions)}
};

function status(text, kind = '') {
  $('status').textContent = text;
  $('status').dataset.kind = kind;
}

function showApplied() {
  for (const key of ['access', 'network']) $(`applied-${key}`).textContent = `Applied: ${labels[key][applied[key]]}`;
}

function reset() {
  applied = {...defaults};
  baseline = current = null;
  passed = false;
  for (const key of ['access', 'network']) $(key).value = defaults[key];
  showApplied();
  $('output').hidden = true;
  $('output').textContent = '';
  status('Run the baseline check to begin.');
}

function apply(key) {
  if (!baseline) {
    status('Run the baseline check first. This change was not applied.', 'fail');
    return;
  }
  const next = $(key).value;
  if (applied[key] === next) {
    status('That setting is already applied. Change the selection if needed.');
    return;
  }
  applied[key] = next;
  current = null;
  passed = false;
  showApplied();
  $('output').hidden = true;
  status('Setting applied. Run the result check again before saving evidence.');
}

function describe({reachedApp, document}) {
  if (!reachedApp) return 'Blocked before app';
  return document ? `Reached app; returned ${document.name}` : 'Reached app; file denied';
}
const report = rows => rows.map(([id, probe, outcome]) => `${id} | ${probe} | ${describe(outcome)}`).join('\n');
const verdict = pass => pass ? 'Pass' : 'Fail';

function run() {
  const observed = observe(applied);
  if (!baseline) {
    baseline = observed;
    $('output').textContent = `BASELINE (before changes)\n${report(baseline)}`;
    $('output').hidden = false;
    status('Baseline recorded. Apply each setting, then run the check again.');
    return;
  }
  const results = check(observed);
  current = [
    'Portal Change Desk | Result check v1',
    'Evidence type: local result (synthetic portal; not a cloud test)',
    `Ticket: ${ticket.label}`,
    `Target: ${ticket.file}`,
    `Checked (UTC): ${new Date().toISOString()}`,
    '', 'BASELINE',
    `Access setting: ${labels.access[defaults.access]}`,
    `Network rule: ${labels.network[defaults.network]}`,
    report(baseline),
    '', 'AFTER APPLYING SETTINGS',
    `Access setting: ${labels.access[applied.access]}`,
    `Network rule: ${labels.network[applied.network]}`,
    report(observed),
    '', `Access check (A1 and A2): ${verdict(results.access)}`,
    `Network check (N1 and N2): ${verdict(results.network)}`,
    `Overall: ${verdict(results.access && results.network)}`, ''
  ].join('\n');
  $('output').textContent = current;
  $('output').hidden = false;
  passed = results.access && results.network;
  if (passed) status('Both checks passed. Finish your explanations, then save one PDF.', 'pass');
  else if (!results.network) status('Network Fail: one source should reach the app and one should stop before it. Check N1 and N2.', 'fail');
  else status('Access Fail: both access probes must reach the app, but only the intended reader should get the file. Check A1 and A2.', 'fail');
}

function node(tag, value = '') {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

function buildOwnership() {
  scopes.forEach((scope, i) => {
    const group = node('fieldset'), grid = node('div');
    grid.className = 'owner-grid';
    group.append(node('legend', scope), grid);
    ownership.push(layouts.map((layout, j) => {
      const cell = node('div'), label = node('label', layout), select = node('select');
      const details = node('div'), detailsLabel = node('label', 'Provider’s job and customer’s job'), note = node('textarea');
      select.id = `owner-${i}-${j}`;
      label.htmlFor = select.id;
      note.id = `shared-${i}-${j}`;
      note.maxLength = 240;
      detailsLabel.htmlFor = note.id;
      details.hidden = true;
      for (const value of ['', 'Provider', 'Customer', 'Shared']) select.add(new Option(value || 'Choose an owner', value));
      select.addEventListener('change', () => {details.hidden = select.value !== 'Shared';});
      details.append(detailsLabel, note);
      cell.append(label, select, details);
      grid.append(cell);
      return {select, note};
    }));
    $('owners').append(group);
  });
}

function printSubmission() {
  const feedback = $('print-status');
  if (!current || !passed) {
    feedback.textContent = 'Run the current result check and get both passes before saving the PDF.';
    return;
  }
  for (const row of ownership) for (const {select, note} of row) {
    if (!select.value || (select.value === 'Shared' && !note.value.trim())) {
      feedback.textContent = 'Choose an owner for every cell and describe both jobs for each Shared choice.';
      (select.value ? note : select).focus();
      return;
    }
  }
  for (const [id, label] of prompts) if (!$(id).value.trim()) {
    feedback.textContent = `Complete this field: ${label}.`;
    $(id).focus();
    return;
  }

  const out = $('print-report'), table = node('table'), head = node('thead'), body = node('tbody');
  const header = node('tr');
  for (const heading of ['Scoped task', ...layouts]) header.append(node('th', heading));
  head.append(header);
  ownership.forEach((cells, i) => {
    const row = node('tr');
    row.append(node('th', scopes[i]));
    for (const {select, note} of cells) row.append(node('td', select.value + (select.value === 'Shared' ? `: ${note.value.trim()}` : '')));
    body.append(row);
  });
  table.append(head, body);
  out.replaceChildren(node('h1', 'Shared Responsibility | Portal Change Desk'), node('p', ticket.label), node('h2', 'Ownership table | Static review'), table, node('h2', 'Reasoning'));
  for (const [id, label] of prompts) out.append(node('p', `${label}: ${$(id).value.trim()}`));
  out.append(node('h2', 'Before and after checks | Local result'), node('pre', current));
  feedback.textContent = 'Choose Save as PDF, then open the saved file to check every section.';
  const title = document.title;
  document.title = 'shared-responsibility';
  out.hidden = false;
  try { window.print(); } finally { out.hidden = true; document.title = title; }
}

$('ticket-label').textContent = ticket.label;
$('ticket').textContent = ticket.task;
for (const key of ['access', 'network']) {
  for (const [value, label] of Object.entries(labels[key])) $(key).add(new Option(label, value));
  $(`save-${key}`).addEventListener('click', () => apply(key));
}
$('reset').addEventListener('click', reset);
$('run').addEventListener('click', run);
$('print').addEventListener('click', printSubmission);
buildOwnership();
reset();
