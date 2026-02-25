/**
 * Coffee CEO Financial Control — UI Render Layer
 * Pure render functions: accept data, return HTML strings.
 * No business logic, no localStorage access, no calculations.
 */

// ── Category icon map (Material Symbols names) ──────────────────────────────
export const CATEGORY_ICONS = {
  'GPay Sales':       'payments',
  'Cash Sales':       'money',
  'Kitchen Supplies': 'restaurant',
  'Rent':             'home',
  'Wages':            'group',
  'Civil':            'construction',
  'Electrical':       'bolt',
  'Kitchen Setup':    'kitchen',
  // Fallback for any user-renamed or custom category
  _default:           'label'
};

/** Return the Material Symbol icon name for a category. */
export function getIcon(name) {
  return CATEGORY_ICONS[name] || CATEGORY_ICONS._default;
}

/** Format a number as Indian currency string (₹ with abbreviation). */
function fmt(n) {
  const v = Math.abs(n);
  if (v >= 10000000) return '₹' + (v / 10000000).toFixed(1) + ' Cr';
  if (v >= 100000)   return '₹' + (v / 100000).toFixed(1) + ' L';
  if (v >= 1000)     return '₹' + (v / 1000).toFixed(1) + 'K';
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

// ── Dashboard Sections ──────────────────────────────────────────────────────

/**
 * Render the 2×2 KPI summary cards.
 * Net and Income/Expense are for the selected month; Construction is all-time.
 */
export function renderSummaryCards(summary) {
  const { totalNetProfit, totalIncome, totalExpense, totalConstruction } = summary;
  const netClass = totalNetProfit >= 0 ? 'text-net-pos' : 'text-net-neg';
  const netSign  = totalNetProfit < 0 ? '−' : '';

  return `
    <div class="kpi-card">
      <span class="material-symbols-outlined kpi-icon" style="color:#2563eb">trending_up</span>
      <div class="kpi-label">Total Net</div>
      <div class="kpi-value ${netClass}">${netSign}${fmt(totalNetProfit)}</div>
    </div>
    <div class="kpi-card">
      <span class="material-symbols-outlined kpi-icon" style="color:#059669">payments</span>
      <div class="kpi-label">Total Income</div>
      <div class="kpi-value text-income">${fmt(totalIncome)}</div>
    </div>
    <div class="kpi-card">
      <span class="material-symbols-outlined kpi-icon" style="color:#ef4444">money_off</span>
      <div class="kpi-label">Total Expense</div>
      <div class="kpi-value text-expense">${fmt(totalExpense)}</div>
    </div>
    <div class="kpi-card">
      <span class="material-symbols-outlined kpi-icon" style="color:#d97706">construction</span>
      <div class="kpi-label">Total Spend</div>
      <div class="kpi-value text-construction">${fmt(totalConstruction)}</div>
    </div>
  `;
}

/** Render the construction outlets list. */
export function renderConstructionList(constructionOutlets) {
  if (!constructionOutlets.length) {
    return `
      <div class="empty-state">
        <span class="material-symbols-outlined">construction</span>
        No outlets under construction
      </div>`;
  }

  return constructionOutlets.map(({ outlet, totalSpend, thisMonthSpend }) => `
    <div class="outlet-card">
      <div class="outlet-card-header">
        <div>
          <div class="outlet-name">${escHtml(outlet.name)}</div>
          <div class="outlet-location">${escHtml(outlet.location)}</div>
        </div>
        <button class="icon-btn btn-view-outlet" data-outlet-id="${outlet.id}" title="View expenses">
          <span class="material-symbols-outlined" style="font-size:18px">chevron_right</span>
        </button>
      </div>
      <div class="outlet-stats">
        <div class="stat-item">
          <div class="stat-label">Total Spend</div>
          <div class="stat-value text-construction">${fmt(totalSpend)}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">This Month</div>
          <div class="stat-value text-construction">${fmt(thisMonthSpend)}</div>
        </div>
      </div>
    </div>
  `).join('');
}

/** Render the live outlets performance list. */
export function renderLiveOutletList(liveOutlets) {
  if (!liveOutlets.length) {
    return `
      <div class="empty-state">
        <span class="material-symbols-outlined">storefront</span>
        No live outlets yet
      </div>`;
  }

  return liveOutlets.map(({ outlet, monthlyIncome, monthlyExpense, monthlyNet }) => {
    const netClass = monthlyNet >= 0 ? 'text-net-pos' : 'text-net-neg';
    const netSign  = monthlyNet < 0 ? '−' : '';
    return `
      <div class="outlet-card">
        <div class="outlet-card-header">
          <div>
            <div class="outlet-name">${escHtml(outlet.name)}</div>
            <div class="outlet-location">${escHtml(outlet.location)}</div>
          </div>
          <button class="icon-btn btn-view-outlet" data-outlet-id="${outlet.id}" title="View transactions">
            <span class="material-symbols-outlined" style="font-size:18px">chevron_right</span>
          </button>
        </div>
        <div class="outlet-stats">
          <div class="stat-item">
            <div class="stat-label">Money In</div>
            <div class="stat-value text-income">${fmt(monthlyIncome)}</div>
          </div>
          <div class="stat-item">
            <div class="stat-label">Money Out</div>
            <div class="stat-value text-expense">${fmt(monthlyExpense)}</div>
          </div>
          <div class="stat-item">
            <div class="stat-label">Monthly Net</div>
            <div class="stat-value ${netClass}">${netSign}${fmt(monthlyNet)}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ── Modal Content ───────────────────────────────────────────────────────────

/**
 * Render the category icon button grid.
 * @param {string[]} categories - list of category names
 * @param {string|null} selected - currently selected category name
 */
export function renderCategoryGrid(categories, selected) {
  if (!categories.length) return '<p style="color:#94a3b8;font-size:0.8rem">No categories found.</p>';
  return `
    <div class="category-grid">
      ${categories.map(cat => `
        <button class="category-btn${selected === cat ? ' selected' : ''}" data-category="${escAttr(cat)}">
          <span class="material-symbols-outlined">${getIcon(cat)}</span>
          <span>${escHtml(cat)}</span>
        </button>
      `).join('')}
    </div>
  `;
}

/**
 * Render the transaction entry / edit modal.
 * @param {object[]} outlets         - all outlets for the selector
 * @param {object|null} selOutlet    - pre-selected outlet (null for new entry)
 * @param {object|null} tx           - existing record (null for new entry)
 * @param {'income'|'expense'} toggle
 * @param {string|null} selectedCat
 * @param {string[]} categories      - categories to show in grid
 */
export function renderTransactionModal(outlets, selOutlet, tx, toggle, selectedCat, categories) {
  const isEdit = !!tx;
  const isConstruction = selOutlet?.status === 'construction';
  const today = new Date().toISOString().slice(0, 10);

  const outletOptions = outlets.map(o =>
    `<option value="${o.id}"${selOutlet?.id === o.id ? ' selected' : ''}>
      ${escHtml(o.name)} (${o.status === 'live' ? 'Live' : 'Construction'})
    </option>`
  ).join('');

  // Toggle: only shown for live outlets once an outlet is selected
  const showToggle = selOutlet && !isConstruction;
  const toggleHtml = showToggle ? `
    <div class="form-group" id="toggle-group">
      <label class="form-label">Type</label>
      <div class="toggle-wrap">
        <button class="toggle-btn${toggle === 'income'  ? ' active-in'  : ''}" data-toggle="income">Money In</button>
        <button class="toggle-btn${toggle === 'expense' ? ' active-out' : ''}" data-toggle="expense">Money Out</button>
      </div>
    </div>` : '';

  // Category grid: only shown once an outlet is selected
  const catHtml = selOutlet ? renderCategoryGrid(categories, selectedCat) : '';
  const catGroupStyle = selOutlet ? '' : ' style="display:none"';

  return `
    <div class="modal-title">${isEdit ? 'Edit Entry' : 'New Entry'}</div>

    <div class="form-group">
      <label class="form-label">Outlet</label>
      <select id="modal-outlet" class="form-input"${isEdit ? ' disabled' : ''}>
        <option value="">Select outlet…</option>
        ${outletOptions}
      </select>
    </div>

    ${toggleHtml}

    <div id="cat-section" class="form-group"${catGroupStyle}>
      <label class="form-label">Category</label>
      <div id="category-grid-wrap">${catHtml}</div>
    </div>

    <div class="form-group">
      <label class="form-label">Amount (₹)</label>
      <input
        type="number" id="modal-amount" class="form-input"
        placeholder="0" min="1" step="1"
        value="${tx ? tx.amount : ''}"
        inputmode="numeric"
      />
    </div>

    <div class="form-group">
      <label class="form-label">Date</label>
      <input type="date" id="modal-date" class="form-input" value="${tx ? tx.date : today}" />
    </div>

    <button id="btn-submit-tx" class="btn-primary">${isEdit ? 'Save Changes' : 'Save Entry'}</button>
    ${isEdit ? '<button id="btn-delete-tx" class="btn-danger">Delete Entry</button>' : ''}
    <button id="btn-cancel-modal" class="btn-secondary">Cancel</button>
  `;
}

/** Render the add-outlet modal. */
export function renderOutletModal() {
  return `
    <div class="modal-title">Add Outlet</div>

    <div class="form-group">
      <label class="form-label">Outlet Name</label>
      <input type="text" id="outlet-name" class="form-input" placeholder="e.g. MG Road Cafe" autocomplete="off" />
    </div>

    <div class="form-group">
      <label class="form-label">Location</label>
      <input type="text" id="outlet-location" class="form-input" placeholder="e.g. Bengaluru" autocomplete="off" />
    </div>

    <div class="form-group">
      <label class="form-label">Status</label>
      <div class="status-toggle-wrap">
        <button class="status-toggle-btn active" data-status="live">Live</button>
        <button class="status-toggle-btn" data-status="construction">Construction</button>
      </div>
    </div>

    <button id="btn-submit-outlet" class="btn-primary">Add Outlet</button>
    <button id="btn-cancel-modal" class="btn-secondary">Cancel</button>
  `;
}

/** Render the settings / rename categories modal. */
export function renderSettingsModal(categories) {
  const group = (type, label, items) => `
    <div class="cat-group-header">${label}</div>
    ${items.map((cat, i) => `
      <div class="rename-row">
        <input
          class="rename-input"
          data-type="${type}"
          data-index="${i}"
          data-old="${escAttr(cat)}"
          value="${escAttr(cat)}"
        />
        <button class="rename-save-btn" data-type="${type}" data-index="${i}">Save</button>
      </div>
    `).join('')}
  `;

  return `
    <div class="modal-title">Categories</div>
    ${group('income',       'Money In',       categories.income)}
    ${group('expense',      'Money Out',      categories.expense)}
    ${group('construction', 'Construction',   categories.construction)}
    <button id="btn-cancel-modal" class="btn-secondary" style="margin-top:16px">Close</button>
  `;
}

/**
 * Render the outlet transaction history modal.
 * Handles both live transactions and construction expenses.
 * @param {object}   outlet
 * @param {object[]} transactions - records for this outlet (already filtered to this outlet)
 * @param {number}   month  - 0-indexed
 * @param {number}   year
 */
export function renderOutletTransactions(outlet, transactions, month, year) {
  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const isConstruction = outlet.status === 'construction';

  // Filter to selected month
  const filtered = transactions.filter(t => {
    const [y, m] = t.date.split('-').map(Number);
    return m - 1 === month && y === year;
  });

  // Sort newest first
  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date));

  const rows = sorted.length
    ? sorted.map(t => {
        const isIncome = t.type === 'income';
        let colorClass, prefix, recordType;
        if (isConstruction) {
          colorClass = 'text-construction'; prefix = '−'; recordType = 'construction';
        } else {
          colorClass = isIncome ? 'text-income' : 'text-expense';
          prefix     = isIncome ? '+' : '−';
          recordType = 'transaction';
        }
        return `
          <div class="tx-item">
            <div class="tx-left">
              <div class="tx-cat">${escHtml(t.category)}</div>
              <div class="tx-date">${formatDisplayDate(t.date)}</div>
            </div>
            <div class="tx-right">
              <span class="tx-amount ${colorClass}">${prefix}${fmt(t.amount)}</span>
              <button class="icon-btn btn-edit-tx"
                data-id="${t.id}"
                data-record-type="${recordType}"
                title="Edit">
                <span class="material-symbols-outlined" style="font-size:18px">edit</span>
              </button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="empty-state">
         <span class="material-symbols-outlined">receipt_long</span>
         No entries for ${MONTH_NAMES[month]} ${year}
       </div>`;

  return `
    <div class="modal-title">${escHtml(outlet.name)}</div>
    <div class="outlet-location" style="margin-bottom:14px;font-size:0.78rem;color:#94a3b8">
      ${escHtml(outlet.location)} &middot; ${MONTH_NAMES[month]} ${year}
    </div>
    <div class="tx-list">${rows}</div>
    <button id="btn-cancel-modal" class="btn-secondary" style="margin-top:16px">Close</button>
  `;
}

// ── Toast ───────────────────────────────────────────────────────────────────

let _toastTimer = null;

/**
 * Show a temporary toast notification.
 * @param {string} msg
 * @param {'success'|'error'} type
 */
export function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (type === 'error' ? ' error' : '');
  // Force reflow so transition triggers correctly
  void el.offsetHeight;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Escape a string for safe HTML insertion. */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Escape a string for use inside an HTML attribute value. */
function escAttr(str) {
  return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Format YYYY-MM-DD to a readable date like "12 Feb 2025". */
function formatDisplayDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}
