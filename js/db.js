/**
 * Coffee CEO Financial Control — Data Layer
 * All localStorage access, CRUD operations, and business calculations live here.
 * UI code must never calculate totals directly.
 */

const DB_KEY = 'coffeeceo_db';

const DEFAULTS = {
  outlets: [],
  daily_transactions: [],
  construction_expenses: [],
  categories: {
    income: ['GPay Sales', 'Cash Sales'],
    expense: ['Kitchen Supplies', 'Rent', 'Wages'],
    construction: ['Civil', 'Electrical', 'Kitchen Setup']
  }
};

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/** Seed localStorage with default schema on first run. */
export function init() {
  if (!localStorage.getItem(DB_KEY)) {
    localStorage.setItem(DB_KEY, JSON.stringify(DEFAULTS));
  }
}

/** Return the full data object from localStorage. */
export function getData() {
  return JSON.parse(localStorage.getItem(DB_KEY));
}

/** Persist the full data object to localStorage. */
export function saveData(data) {
  localStorage.setItem(DB_KEY, JSON.stringify(data));
}

/** Add a new outlet. Returns the created outlet object. */
export function addOutlet(name, location, status) {
  const data = getData();
  const outlet = {
    id: genId(),
    name,
    location,
    status, // 'live' | 'construction'
    created_at: new Date().toISOString()
  };
  data.outlets.push(outlet);
  saveData(data);
  return outlet;
}

/** Add a live outlet transaction (income or expense). */
export function addTransaction(outletId, amount, category, type, date) {
  const data = getData();
  const tx = {
    id: genId(),
    outlet_id: outletId,
    amount: parseFloat(amount),
    category,
    type, // 'income' | 'expense'
    date  // YYYY-MM-DD
  };
  data.daily_transactions.push(tx);
  saveData(data);
  return tx;
}

/** Add a construction expense. */
export function addConstructionExpense(outletId, amount, category, date) {
  const data = getData();
  const exp = {
    id: genId(),
    outlet_id: outletId,
    amount: parseFloat(amount),
    category,
    date // YYYY-MM-DD
  };
  data.construction_expenses.push(exp);
  saveData(data);
  return exp;
}

/**
 * Update an existing record by id.
 * @param {string} id
 * @param {'transaction'|'construction'} recordType
 * @param {object} updates - fields to merge into the record
 */
export function updateTransaction(id, recordType, updates) {
  const data = getData();
  const arr = recordType === 'construction'
    ? data.construction_expenses
    : data.daily_transactions;
  const idx = arr.findIndex(r => r.id === id);
  if (idx === -1) return null;
  arr[idx] = { ...arr[idx], ...updates };
  saveData(data);
  return arr[idx];
}

/** Delete a record by id. */
export function deleteTransaction(id, recordType) {
  const data = getData();
  if (recordType === 'construction') {
    data.construction_expenses = data.construction_expenses.filter(r => r.id !== id);
  } else {
    data.daily_transactions = data.daily_transactions.filter(r => r.id !== id);
  }
  saveData(data);
}

/**
 * Rename a category globally.
 * Updates the category list and rewrites all historical record category fields.
 * @param {'income'|'expense'|'construction'} type
 * @param {string} oldName
 * @param {string} newName
 */
export function renameCategory(type, oldName, newName) {
  const data = getData();
  const list = data.categories[type];
  const idx = list.indexOf(oldName);
  if (idx !== -1) list[idx] = newName;

  if (type === 'construction') {
    data.construction_expenses.forEach(r => {
      if (r.category === oldName) r.category = newName;
    });
  } else {
    // income or expense: match on the type field in daily_transactions
    data.daily_transactions.forEach(r => {
      if (r.type === type && r.category === oldName) r.category = newName;
    });
  }
  saveData(data);
}

/**
 * Compute the full dashboard summary.
 * - Global KPI cards (Net, Income, Expense) → filtered by selected month
 * - Total Construction Spend → all-time cumulative (project budget tracking)
 * - Per-outlet breakdowns → filtered by selected month
 *
 * @param {number} month - 0-indexed (0 = January)
 * @param {number} year  - full year e.g. 2025
 */
export function getDashboardSummary(month, year) {
  const data = getData();
  const liveOutlets = data.outlets.filter(o => o.status === 'live');
  const constructionOutlets = data.outlets.filter(o => o.status === 'construction');
  const liveIds = new Set(liveOutlets.map(o => o.id));

  // Parse YYYY-MM-DD without timezone shifting
  const inMonth = dateStr => {
    const [y, m] = dateStr.split('-').map(Number);
    return m - 1 === month && y === year;
  };

  // Monthly live totals for KPI cards
  const liveTxMonth = data.daily_transactions.filter(
    t => liveIds.has(t.outlet_id) && inMonth(t.date)
  );
  const totalIncome  = liveTxMonth.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = liveTxMonth.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalNetProfit = totalIncome - totalExpense;

  // All-time construction spend (cumulative project budget)
  const totalConstruction = data.construction_expenses.reduce((s, e) => s + e.amount, 0);

  // Per live outlet: monthly income / expense / net
  const liveOutletsData = liveOutlets.map(outlet => {
    const tx = data.daily_transactions.filter(
      t => t.outlet_id === outlet.id && inMonth(t.date)
    );
    const monthlyIncome  = tx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const monthlyExpense = tx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { outlet, monthlyIncome, monthlyExpense, monthlyNet: monthlyIncome - monthlyExpense };
  });

  // Per construction outlet: all-time total + this-month spend
  const constructionOutletsData = constructionOutlets.map(outlet => {
    const exps = data.construction_expenses.filter(e => e.outlet_id === outlet.id);
    const totalSpend      = exps.reduce((s, e) => s + e.amount, 0);
    const thisMonthSpend  = exps.filter(e => inMonth(e.date)).reduce((s, e) => s + e.amount, 0);
    return { outlet, totalSpend, thisMonthSpend };
  });

  return {
    totalIncome,
    totalExpense,
    totalNetProfit,
    totalConstruction,
    liveOutlets: liveOutletsData,
    constructionOutlets: constructionOutletsData
  };
}
