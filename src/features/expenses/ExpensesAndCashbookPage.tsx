import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Download,
  Landmark,
  Pencil,
  Plus,
  Search,
  Smartphone,
} from 'lucide-react';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import {
  EXPENSE_CATEGORIES,
  type CashbookAccount,
  type CashbookEntry,
  type ExpenseRecord,
} from '@/types/finance';
import {
  computeCashbookBalances,
  exportExpensesToCsv,
  listCashbookEntries,
  listExpenses,
} from './financeService';
import { PageHeader } from '@/components/layout/PageHeader';
import { KPICard } from '@/components/dashboard/KPICard';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge } from '@/components/common/Card';
import { ResponsiveTable, type TableColumn } from '@/components/tables/ResponsiveTable';
import { ExpenseFormModal } from './ExpenseFormModal';
import { DailyClosingPanel } from '@/features/cashbook/DailyClosingPanel';

type FinanceTab = 'expenses' | 'cashbook' | 'closing';

export function ExpensesAndCashbookPage() {
  const [activeTab, setActiveTab] = useState<FinanceTab>('expenses');
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [cashbook, setCashbook] = useState<CashbookEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [expenseSearch, setExpenseSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState<'all' | CashbookAccount>('all');

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [expList, cbList] = await Promise.all([listExpenses(), listCashbookEntries()]);
      setExpenses(expList);
      setCashbook(cbList);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const balances = useMemo(() => computeCashbookBalances(cashbook), [cashbook]);

  const filteredExpenses = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q)
      );
    });
  }, [expenses, expenseSearch, categoryFilter]);

  const filteredCashbook = useMemo(() => {
    if (accountFilter === 'all') return cashbook;
    return cashbook.filter((c) => c.account === accountFilter);
  }, [cashbook, accountFilter]);

  const expenseColumns: TableColumn<ExpenseRecord>[] = [
    {
      key: 'title',
      header: 'Expense',
      render: (e) => (
        <div>
          <p className="font-semibold">{e.title}</p>
          <p className="text-xs text-ink-muted">
            {e.category} • {formatDateIN(e.expenseDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'mode',
      header: 'Mode',
      render: (e) => <Badge variant="neutral">{e.mode}</Badge>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (e) => (
        <div>
          <span className="font-bold text-status-danger tabular-nums">
            {formatINR(e.amountPaise)}
          </span>
          {e.correctionHistory.length > 0 && (
            <p className="text-[11px] text-ink-muted">Edited {e.correctionHistory.length}×</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Edit',
      align: 'right',
      render: (e) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setEditingExpense(e);
            setExpenseModalOpen(true);
          }}
        >
          <Pencil className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  const cashbookColumns: TableColumn<CashbookEntry>[] = [
    {
      key: 'date',
      header: 'Date & Source',
      render: (c) => (
        <div>
          <p className="font-medium">{c.description}</p>
          <p className="text-xs text-ink-muted">
            {formatDateIN(c.createdAt)} {formatTime12h(c.createdAt)} • {c.sourceType}
          </p>
        </div>
      ),
    },
    {
      key: 'account',
      header: 'Account',
      render: (c) => <Badge variant="yellow">{c.account}</Badge>,
    },
    {
      key: 'amount',
      header: 'In / Out',
      align: 'right',
      render: (c) => (
        <span
          className={cn(
            'font-bold tabular-nums',
            c.direction === 'In' ? 'text-status-success' : 'text-status-danger',
          )}
        >
          {c.direction === 'In' ? '+' : '-'} {formatINR(c.amountPaise)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses, Cashbook & Daily Closing"
        subtitle="Track operating expenses, Cash/UPI/Bank balances, and daily reconciliation"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              disabled={expenses.length === 0}
              onClick={() => exportExpensesToCsv(filteredExpenses)}
            >
              Export CSV
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              Add Expense
            </Button>
          </div>
        }
      />

      {/* Live Cashbook Account Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard
          label="Cash Balance"
          value={formatINR(balances.cashPaise)}
          icon={<Banknote className="w-5 h-5" />}
          tone="yellow"
        />
        <KPICard
          label="UPI Balance"
          value={formatINR(balances.upiPaise)}
          icon={<Smartphone className="w-5 h-5" />}
          tone="success"
        />
        <KPICard
          label="Bank Balance"
          value={formatINR(balances.bankPaise)}
          icon={<Landmark className="w-5 h-5" />}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'expenses', label: `Expenses (${expenses.length})` },
            { key: 'cashbook', label: `Cashbook Ledger (${cashbook.length})` },
            { key: 'closing', label: 'Daily Closing' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-3.5 py-1.5 rounded-control text-xs font-medium',
              activeTab === tab.key
                ? 'bg-brand-yellow text-brand-black font-semibold'
                : 'text-ink-secondary hover:bg-surface-muted',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'expenses' && (
        <>
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="w-full sm:max-w-sm">
              <Input
                placeholder="Search expense title or notes..."
                leftIcon={<Search className="w-4 h-4" />}
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            >
              <option value="all">All 11 Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <ResponsiveTable
            data={filteredExpenses}
            columns={expenseColumns}
            keyExtractor={(e) => e.id}
            isLoading={isLoading}
            emptyTitle="No expenses recorded"
            emptyDescription="Record shop rent, electricity, salaries, or other operating expenses."
          />
        </>
      )}

      {activeTab === 'cashbook' && (
        <>
          <div className="flex gap-2">
            {(['all', 'Cash', 'UPI', 'Bank'] as const).map((acc) => (
              <button
                key={acc}
                type="button"
                onClick={() => setAccountFilter(acc)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border',
                  accountFilter === acc
                    ? 'bg-brand-yellow text-brand-black border-brand-yellow font-semibold'
                    : 'bg-surface-card text-ink-secondary border-border-subtle',
                )}
              >
                {acc === 'all' ? 'All Accounts' : acc}
              </button>
            ))}
          </div>

          <ResponsiveTable
            data={filteredCashbook}
            columns={cashbookColumns}
            keyExtractor={(c) => c.id}
            isLoading={isLoading}
            emptyTitle="Cashbook is empty"
            emptyDescription="Customer payments, refunds, expenses, and supplier payments appear here automatically."
          />
        </>
      )}

      {activeTab === 'closing' && <DailyClosingPanel />}

      <ExpenseFormModal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        editingExpense={editingExpense}
        onSaved={() => void loadAll()}
      />
    </div>
  );
}

