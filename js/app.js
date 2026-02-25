/**
 * Coffee CEO Financial Control — App Controller
 * Wires DOM events to the db (data) and ui (render) modules.
 * All state lives here; all data access goes through db.js.
 */

import * as db from './db.js';
import * as ui from './ui.js';

// ── Month labels ─────────────────────────────────────────────────────────────
const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December'
];

// ── App state ────────────────────────────────────────────────────────────────
let currentMonth;   // 0-indexed
let currentYear;

// Transaction modal state
let activeToggle    = 'income';   // 'income' | 'expense'
let selectedCat     = null;
let editingRecord   = null;       // { id, recordType: 'transaction'|'construction' } | null

// Outlet creation state
let newOutletStatus = 'live';     // 'live' | 'construction'

// ── Bootstrap ────────────────────────────────────────────────────────────────
function init() {
  db.init();
  const now  = new Date();
  currentMonth = now.getMonth();
  currentYear  = now.getFullYear();
  refreshDashboard();
  wireHeader();
  wireFAB();
  wireMonthNav();
}

// ── Dashboard ────────────────────────────────────────────────────────────────
function refreshDashboard() {
  const summary = db.getDashboardSummary(currentMonth, currentYear);
  document.getElementById('month-label').textContent =
    `${MONTHS[currentMonth]} ${currentYear}`;
  document.getElementById('summary-cards').innerHTML =
    ui.renderSummaryCards(summary);
  document.getElementById('construction-list').innerHTML =
    ui.renderConstructionList(summary.constructionOutlets);
  document.getElementById('live-list').innerHTML =
    ui.renderLiveOutletList(summary.liveOutlets);

  // Wire outlet detail chevrons
  document.querySelectorAll('.btn-view-outlet').forEach(btn =>
    btn.addEventListener('click', () => openOutletDetail(btn.dataset.outletId))
  );
}

// ── Month navigation ─────────────────────────────────────────────────────────
function wireMonthNav() {
  document.getElementById('btn-prev-month').addEventListener('click', () => {
    if (currentMonth === 0) { currentMonth = 11; currentYear--; }
    else currentMonth--;
    refreshDashboard();
  });
  document.getElementById('btn-next-month').addEventListener('click', () => {
    if (currentMonth === 11) { currentMonth = 0; currentYear++; }
    else currentMonth++;
    refreshDashboard();
  });
}

// ── Header ───────────────────────────────────────────────────────────────────
function wireHeader() {
  document.getElementById('btn-add-outlet').addEventListener('click', openOutletModal);
  document.getElementById('btn-settings').addEventListener('click', openSettingsModal);
}

// ── FAB ──────────────────────────────────────────────────────────────────────
function wireFAB() {
  document.getElementById('fab').addEventListener('click', openAddModal);
}

// ════════════════════════════════════════════════════════════════════════════
// Modal shell helpers
// ════════════════════════════════════════════════════════════════════════════

/** Open the bottom sheet with the given HTML content. */
function openModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  const overlay = document.getElementById('modal-overlay');
  const sheet   = document.getElementById('modal-sheet');
  overlay.classList.add('open');
  // Double rAF ensures CSS transition fires after display update
  requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('open')));
  overlay.addEventListener('click', closeModal, { once: true });
  document.body.style.overflow = 'hidden';
}

/** Replace modal content without closing/reopening (avoids flicker). */
function setModalContent(html) {
  document.getElementById('modal-content').innerHTML = html;
}

/** Close the bottom sheet and reset all transient state. */
function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  const sheet   = document.getElementById('modal-sheet');
  overlay.classList.remove('open');
  sheet.classList.remove('open');
  document.body.style.overflow = '';

  // Reset state
  editingRecord   = null;
  activeToggle    = 'income';
  selectedCat     = null;
  newOutletStatus = 'live';

  // Clear content after animation
  setTimeout(() => {
    if (!sheet.classList.contains('open')) {
      document.getElementById('modal-content').innerHTML = '';
    }
  }, 320);
}

/** Wire the standard Cancel button present in every modal. */
function wireCancel() {
  document.getElementById('btn-cancel-modal')
    ?.addEventListener('click', closeModal);
}

// ════════════════════════════════════════════════════════════════════════════
// Transaction Modal
// ════════════════════════════════════════════════════════════════════════════

function openAddModal() {
  const { outlets } = db.getData();
  if (!outlets.length) {
    ui.showToast('Add an outlet first', 'error');
    return;
  }
  editingRecord = null;
  activeToggle  = 'income';
  selectedCat   = null;
  renderAndOpenTransactionModal(null, null);
}

function openEditModal(id, recordType) {
  const data = db.getData();
  let record, outlet;

  if (recordType === 'construction') {
    record = data.construction_expenses.find(r => r.id === id);
    outlet = data.outlets.find(o => o.id === record?.outlet_id);
    activeToggle = 'expense';
  } else {
    record = data.daily_transactions.find(r => r.id === id);
    outlet = data.outlets.find(o => o.id === record?.outlet_id);
    activeToggle = record?.type || 'income';
  }

  if (!record || !outlet) { ui.showToast('Record not found', 'error'); return; }
  editingRecord = { id, recordType };
  selectedCat   = record.category;
  renderAndOpenTransactionModal(outlet, record);
}

/**
 * Build and show the transaction modal HTML.
 * Called on first open and on outlet-change to refresh content in place.
 */
function renderAndOpenTransactionModal(selOutlet, tx) {
  const data = db.getData();
  const categories = getCategoriesFor(selOutlet);
  // Default selection if nothing is selected yet
  if (!selectedCat || !categories.includes(selectedCat)) {
    selectedCat = categories[0] || null;
  }

  const html = ui.renderTransactionModal(
    data.outlets, selOutlet, tx, activeToggle, selectedCat, categories
  );

  if (document.getElementById('modal-sheet').classList.contains('open')) {
    // Already open — just swap content
    setModalContent(html);
  } else {
    openModal(html);
  }
  wireTransactionModalEvents(selOutlet);
}

/** Determine which category list to show based on outlet and toggle. */
function getCategoriesFor(outlet) {
  if (!outlet) return [];
  const { categories } = db.getData();
  if (outlet.status === 'construction') return categories.construction;
  return categories[activeToggle] || [];
}

function wireTransactionModalEvents(selOutlet) {
  wireCancel();

  // Outlet selector
  const outletSel = document.getElementById('modal-outlet');
  if (outletSel && !outletSel.disabled) {
    outletSel.addEventListener('change', () => {
      const outlet = db.getData().outlets.find(o => o.id === outletSel.value);
      if (!outlet) return;

      // Save amount/date so they survive the re-render
      const savedAmount = document.getElementById('modal-amount')?.value || '';
      const savedDate   = document.getElementById('modal-date')?.value   || '';

      activeToggle = outlet.status === 'construction' ? 'expense' : 'income';
      selectedCat  = null;
      renderAndOpenTransactionModal(outlet, null);

      // Restore amount/date
      const amountEl = document.getElementById('modal-amount');
      const dateEl   = document.getElementById('modal-date');
      if (amountEl) amountEl.value = savedAmount;
      if (dateEl)   dateEl.value   = savedDate;
    });
  }

  // Toggle buttons
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.toggle === activeToggle) return; // no-op
      activeToggle = btn.dataset.toggle;
      selectedCat  = null;

      // Re-render only toggle + category grid
      updateToggleUI();
      const categories = getCategoriesFor(selOutlet);
      selectedCat = categories[0] || null;
      updateCategoryGrid(categories);
    });
  });

  // Category buttons
  wireCategoryButtons();

  // Submit / delete
  document.getElementById('btn-submit-tx')
    ?.addEventListener('click', () => handleFormSubmit(selOutlet));
  document.getElementById('btn-delete-tx')
    ?.addEventListener('click', handleDeleteTx);
}

/** Sync toggle button active classes without re-rendering. */
function updateToggleUI() {
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.classList.remove('active-in', 'active-out');
    if (btn.dataset.toggle === activeToggle) {
      btn.classList.add(activeToggle === 'income' ? 'active-in' : 'active-out');
    }
  });
}

/** Replace only the category grid HTML and re-wire buttons. */
function updateCategoryGrid(categories) {
  const wrap = document.getElementById('category-grid-wrap');
  if (wrap) {
    wrap.innerHTML = ui.renderCategoryGrid(categories, selectedCat);
    wireCategoryButtons();
  }
}

/** Wire click events on category buttons (event delegation friendly). */
function wireCategoryButtons() {
  document.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedCat = btn.dataset.category;
      document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });
}

/** Validate and persist the transaction form. */
function handleFormSubmit(selOutlet) {
  const data     = db.getData();
  const amountEl = document.getElementById('modal-amount');
  const dateEl   = document.getElementById('modal-date');
  const amount   = parseFloat(amountEl?.value);
  const date     = dateEl?.value;

  // Determine outletId
  let outletId;
  if (editingRecord) {
    const arr = editingRecord.recordType === 'construction'
      ? data.construction_expenses : data.daily_transactions;
    outletId = arr.find(r => r.id === editingRecord.id)?.outlet_id;
  } else {
    outletId = document.getElementById('modal-outlet')?.value;
  }

  const outlet = data.outlets.find(o => o.id === outletId);
  if (!outlet)       { ui.showToast('Select an outlet', 'error');          return; }
  if (!selectedCat)  { ui.showToast('Select a category', 'error');         return; }
  if (!amount || amount <= 0) { ui.showToast('Enter a valid amount', 'error'); return; }
  if (!date)         { ui.showToast('Select a date', 'error');             return; }

  if (editingRecord) {
    const updates = { amount, category: selectedCat, date };
    if (editingRecord.recordType === 'transaction') updates.type = activeToggle;
    db.updateTransaction(editingRecord.id, editingRecord.recordType, updates);
    ui.showToast('Entry updated');
  } else {
    if (outlet.status === 'construction') {
      db.addConstructionExpense(outletId, amount, selectedCat, date);
    } else {
      db.addTransaction(outletId, amount, selectedCat, activeToggle, date);
    }
    ui.showToast('Entry saved');
  }

  closeModal();
  refreshDashboard();
}

/** Delete the currently-editing record after confirmation. */
function handleDeleteTx() {
  if (!editingRecord) return;
  if (!confirm('Delete this entry? This cannot be undone.')) return;
  db.deleteTransaction(editingRecord.id, editingRecord.recordType);
  ui.showToast('Entry deleted');
  closeModal();
  refreshDashboard();
}

// ════════════════════════════════════════════════════════════════════════════
// Outlet Detail (transaction history)
// ════════════════════════════════════════════════════════════════════════════

function openOutletDetail(outletId) {
  const data   = db.getData();
  const outlet = data.outlets.find(o => o.id === outletId);
  if (!outlet) return;

  const transactions = outlet.status === 'construction'
    ? data.construction_expenses.filter(e => e.outlet_id === outletId)
    : data.daily_transactions.filter(t => t.outlet_id === outletId);

  openModal(ui.renderOutletTransactions(outlet, transactions, currentMonth, currentYear));
  wireCancel();

  // Wire edit buttons inside the transaction list
  document.querySelectorAll('.btn-edit-tx').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal();
      // Small delay so the close animation starts before reopening
      setTimeout(() => openEditModal(btn.dataset.id, btn.dataset.recordType), 300);
    });
  });
}

// ════════════════════════════════════════════════════════════════════════════
// Add Outlet Modal
// ════════════════════════════════════════════════════════════════════════════

function openOutletModal() {
  newOutletStatus = 'live';
  openModal(ui.renderOutletModal());
  wireCancel();

  document.querySelectorAll('.status-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      newOutletStatus = btn.dataset.status;
      document.querySelectorAll('.status-toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.getElementById('btn-submit-outlet')
    .addEventListener('click', handleOutletSubmit);
}

function handleOutletSubmit() {
  const name     = document.getElementById('outlet-name')?.value.trim();
  const location = document.getElementById('outlet-location')?.value.trim();
  if (!name) { ui.showToast('Enter outlet name', 'error'); return; }
  db.addOutlet(name, location || '—', newOutletStatus);
  ui.showToast('Outlet added');
  closeModal();
  refreshDashboard();
}

// ════════════════════════════════════════════════════════════════════════════
// Settings / Category Rename Modal
// ════════════════════════════════════════════════════════════════════════════

function openSettingsModal() {
  openModal(ui.renderSettingsModal(db.getData().categories));
  wireCancel();
  wireRenameButtons();
}

function wireRenameButtons() {
  document.querySelectorAll('.rename-save-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type  = btn.dataset.type;
      const idx   = parseInt(btn.dataset.index, 10);
      const input = document.querySelector(
        `.rename-input[data-type="${type}"][data-index="${idx}"]`
      );
      if (!input) return;
      const oldName = input.dataset.old;
      const newName = input.value.trim();
      if (!newName)          { ui.showToast('Name cannot be empty', 'error'); return; }
      if (newName === oldName) { ui.showToast('No change', 'error');           return; }

      db.renameCategory(type, oldName, newName);
      // Update data-old so subsequent saves work correctly
      input.dataset.old = newName;
      ui.showToast('Category renamed');
      refreshDashboard();
    });
  });
}

// ── Start ────────────────────────────────────────────────────────────────────
init();
