import { cash, esc, form, goButton, heading, hero, link, pill, Problem, rows, text } from './ui.js';

const statuses = { draft: 'Draft', submitted: 'In review', changes: 'Changes requested', approved: 'Approved' };

function seed() {
  const pack = process.env.TREX_EXPENSE_POLICY;
  if (pack !== 'standard' && pack !== 'strict') throw new Error('Set TREX_EXPENSE_POLICY to standard or strict in the build environment.');
  return {
    pack, limit: pack === 'standard' ? 15_000 : 7500,
    initial: {
      role: 'submitter', nextId: 103,
      claims: [
        { id: 'PP-101', title: 'Client site visit', category: 'Travel', amount: 8400, memo: 'Train fare and local transit.', status: 'draft', note: '' },
        { id: 'PP-102', title: 'Supply run', category: 'Supplies', amount: 3200, memo: 'Printer paper and markers.', status: 'submitted', note: '' },
      ],
    },
  };
}

function account(state, path) {
  const reviewer = state.role === 'reviewer';
  return `<div class="account"><span>Viewing as ${reviewer ? 'reviewer' : 'submitter'}</span>
  ${form('switch', path, goButton(reviewer ? 'Switch to submitter' : 'Switch to reviewer', 'secondary'), 'inline')}</div>`;
}

function claimForm(claim, fields, path) {
  const values = key => esc(fields?.get(key) ?? claim?.[key] ?? '');
  const categories = ['Travel', 'Meals', 'Supplies'];
  return form(claim ? 'save' : 'create', path, `
    ${claim ? `<input type="hidden" name="id" value="${claim.id}">` : ''}
    <label>Claim title<input name="title" value="${values('title')}" maxlength="100" required></label>
    <label>Category<select name="category">${categories.map(category => `<option ${values('category') === category ? 'selected' : ''}>${category}</option>`).join('')}</select></label>
    <label>Amount in USD<input name="amount" inputmode="decimal" value="${esc(fields?.get('amount') ?? (claim ? (claim.amount / 100).toFixed(2) : ''))}" required></label>
    <label>Business purpose<textarea name="memo" maxlength="500" required>${values('memo')}</textarea></label>
    ${goButton(claim ? 'Save changes' : 'Save draft')}`);
}

function view({ path, state, fixtures, fields }) {
  const reviewer = state.role === 'reviewer';
  if (path === '/') {
    const visible = reviewer ? state.claims.filter(claim => claim.status !== 'draft') : state.claims;
    const approvedTotal = visible.reduce((total, claim) => total + (claim.status === 'approved' ? claim.amount : 0), 0);
    return { title: reviewer ? 'Review queue' : 'My claims', html: hero({
      title: reviewer ? 'Review expense claims.' : 'Expenses in good order.',
      lead: reviewer ? 'Review amounts, request a correction, or approve a completed claim.' : 'Save expenses as drafts and track them through review and approval.',
      action: reviewer ? link('/#claims', 'View review queue', 'button') : link('/claims/new', 'New claim', 'button'),
      detail: `<strong>${cash(fixtures.limit)}</strong><small>Per-claim policy limit</small>`,
    }) + `<section class="section" id="claims"><div class="row"><h2>${reviewer ? 'Review queue' : 'My claims'}</h2>
      ${reviewer ? `<p class="meta">Approved total: ${cash(approvedTotal)}</p>` : ''}</div><div class="stack">${visible.map(claim => `
      <article class="panel row"><div><h3>${esc(claim.title)}</h3><p>${claim.id} · ${esc(claim.category)} · ${cash(claim.amount)}</p></div>
      ${pill(statuses[claim.status], claim.status === 'changes' ? 'attention' : '')}${link('/claims/' + claim.id, 'Open ' + claim.title)}</article>`).join('')}</div></section>` };
  }

  if (path === '/claims/new' && !reviewer) {
    return { title: 'New claim', html: heading('New claim', 'Add a business expense and save it for review.', link('/', 'Back to claims')) +
      `<section class="panel">${claimForm(null, fields, path)}</section>` };
  }

  const claim = state.claims.find(entry => path === '/claims/' + entry.id);
  if (!claim || (reviewer && claim.status === 'draft')) return;
  const hidden = `<input type="hidden" name="id" value="${claim.id}">`;
  const editable = !reviewer && ['draft', 'changes'].includes(claim.status);
  const submit = editable ? form('submit', path, hidden + goButton(claim.status === 'changes' ? 'Resubmit for review' : 'Submit for review'), 'section') : '';
  const review = reviewer && claim.status === 'submitted' ? `<section class="panel"><h2>Review decision</h2>
    ${form('request-changes', path, hidden + `<label>Reviewer note<textarea name="note" required maxlength="400">${esc(fields?.get('note') ?? '')}</textarea></label>${goButton('Request changes')}`, 'section form-stack')}
    ${form('approve', path, hidden + goButton('Approve claim', 'secondary'), 'section')}</section>` : '';
  return { title: claim.title, html: heading(claim.title, 'Expense claim ' + claim.id, link('/', 'Back to claims')) +
    `<div class="layout"><section class="panel"><div class="row"><h2>Claim details</h2>${pill(statuses[claim.status], claim.status === 'changes' ? 'attention' : '')}</div>
    ${rows([['Amount', cash(claim.amount)], ['Category', claim.category], ['Policy limit', cash(fixtures.limit)]])}
    <p>${esc(claim.memo)}</p>
    ${claim.note ? `<div class="notice"><strong>Reviewer note</strong><p>${esc(claim.note)}</p></div>` : ''}
    ${submit}</section>${editable ? `<section class="panel"><h2>Edit claim</h2>${claimForm(claim, fields, path)}</section>` : review}</div>` };
}

function input(fields) {
  const title = text(fields, 'title', 'a title', 100);
  const memo = text(fields, 'memo', 'the business purpose', 500);
  const category = fields.get('category');
  if (!['Travel', 'Meals', 'Supplies'].includes(category)) throw new Problem('Choose an expense category.');
  const raw = fields.get('amount')?.trim() ?? '';
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) throw new Problem('Enter an amount in USD, such as 84.00.');
  return { title, memo, category, amount: Math.round(Number(raw) * 100) };
}

function act({ action, state, fixtures, fields }) {
  if (action === 'switch') {
    state.role = state.role === 'submitter' ? 'reviewer' : 'submitter';
    const path = fields.get('_return');
    const claim = state.claims.find(entry => path === '/claims/' + entry.id);
    return claim && (state.role === 'submitter' || claim.status !== 'draft') ? path : '/';
  }
  if (action === 'create' && state.role === 'submitter') {
    const claim = { ...input(fields), id: 'PP-' + state.nextId++, status: 'draft', note: '' };
    state.claims.unshift(claim);
    return '/claims/' + claim.id;
  }
  const claim = state.claims.find(entry => entry.id === fields.get('id'));
  if (!claim) throw new Problem('This claim is unavailable.', 404);
  const editable = state.role === 'submitter' && ['draft', 'changes'].includes(claim.status);
  const reviewable = state.role === 'reviewer' && claim.status === 'submitted';
  if (action === 'save' && editable) Object.assign(claim, input(fields));
  else if (action === 'submit' && editable) {
    if (claim.amount > fixtures.limit) throw new Problem(`This claim exceeds the ${cash(fixtures.limit)} policy limit.`);
    claim.status = 'submitted';
  } else if (action === 'request-changes' && reviewable) {
    claim.note = text(fields, 'note', 'a reviewer note', 400);
    claim.status = 'changes';
  } else if (action === 'approve' && reviewable) {
    claim.status = 'approved';
  } else throw new Problem('This action is unavailable for the current role and status.', 409);
  return '/claims/' + claim.id;
}

export const app = {
  slug: 'penny-post', name: 'Penny Post', mark: '¢', port: 3102, fixtureVersion: 1,
  setupHelp: 'Set TREX_EXPENSE_POLICY=standard and run npm run setup.',
  nav: [['/', 'Claims']], account, seed, view, act,
};
