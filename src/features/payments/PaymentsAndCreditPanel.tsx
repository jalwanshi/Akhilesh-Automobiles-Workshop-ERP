import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import type { Invoice } from '@/types/billing';
import type { Customer } from '@/types/customer';
import type {
  CustomerDueSummary,
  InvoiceDueSummary,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  RefundRecord,
} from '@/types/payment';
import {
  editPayment,
  getOutstandingReports,
  issueRefund,
  listPayments,
  listRefunds,
  recordPayment,
} from './paymentService';
import { downloadPaymentReceiptPdf } from './receiptPdf';
import { listCustomersAndBikes } from '@/features/customers/customerService';
import { listInvoices } from '@/features/billing/billingService';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Modal } from '@/components/common/Modal';
import { ResponsiveTable, type TableColumn } from '@/components/tables/ResponsiveTable';
import { useToast } from '@/components/common/Toast';

export function PaymentsAndCreditPanel({
  activeView,
}: {
  activeView: 'payments' | 'outstanding' | 'refunds';
}) {
  const { showToast } = useToast();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [invoiceDues, setInvoiceDues] = useState<InvoiceDueSummary[]>([]);
  const [customerDues, setCustomerDues] = useState<CustomerDueSummary[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Record Payment Modal
  const [payOpen, setPayOpen] = useState(false);
  const [payCustomerId, setPayCustomerId] = useState('');
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payType, setPayType] = useState<PaymentType>('Partial');
  const [payNotes, setPayNotes] = useState('');
  const [paySaving, setPaySaving] = useState(false);

  // Edit Payment Modal
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [editAmountRupees, setEditAmountRupees] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('Cash');
  const [editReason, setEditReason] = useState('');

  // Refund Modal
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);
  const [refundType, setRefundType] = useState<'Full' | 'Partial'>('Partial');
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundMethod, setRefundMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer'>('Cash');
  const [refundReason, setRefundReason] = useState('');

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [payList, refList, dues, custData, invList] = await Promise.all([
        listPayments(),
        listRefunds(),
        getOutstandingReports(),
        listCustomersAndBikes(),
        listInvoices(),
      ]);
      setPayments(payList);
      setRefunds(refList);
      setInvoiceDues(dues.invoiceDues);
      setCustomerDues(dues.customerDues);
      setCustomers(custData.customers.filter((c) => !c.isDeleted));
      setInvoices(invList);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === payCustomerId);
    if (!cust) return;
    const inv = invoices.find((i) => i.id === payInvoiceId) ?? null;
    const amtPaise = Math.round((Number(payAmountRupees) || 0) * 100);
    setPaySaving(true);
    try {
      const created = await recordPayment({
        invoiceId: inv?.id ?? null,
        invoiceNumber: inv?.invoiceNumber ?? null,
        customerId: cust.id,
        customerName: cust.name,
        customerMobile: cust.mobile,
        amountPaise: amtPaise,
        method: payMethod,
        paymentType: payType,
        notes: payNotes,
      });
      showToast(`Receipt ${created.receiptNumber} recorded!`, 'success');
      setPayOpen(false);
      setPayAmountRupees('');
      setPayNotes('');
      await loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    } finally {
      setPaySaving(false);
    }
  };

  const handleEditPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    setPaySaving(true);
    try {
      await editPayment(
        editingPayment,
        Math.round((Number(editAmountRupees) || 0) * 100),
        editMethod,
        editReason,
      );
      showToast('Payment updated with correction history preserved.', 'success');
      setEditingPayment(null);
      await loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to edit payment.', 'error');
    } finally {
      setPaySaving(false);
    }
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setPaySaving(true);
    try {
      await issueRefund({
        payment: refundTarget,
        refundType,
        amountPaise: Math.round((Number(refundAmountRupees) || 0) * 100),
        method: refundMethod,
        reason: refundReason,
      });
      showToast('Refund recorded and linked to cashbook.', 'success');
      setRefundTarget(null);
      await loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to issue refund.', 'error');
    } finally {
      setPaySaving(false);
    }
  };

  const shareReceiptWhatsApp = (p: PaymentRecord) => {
    const phone = (p.customerMobile ?? '').replace(/\D/g, '');
    const msg =
      `Namaste ${p.customerName ?? 'Customer'},\n` +
      `Payment Receipt from ${BUSINESS_INFO.name}\n` +
      `Receipt #: ${p.receiptNumber}\n` +
      `Amount: ${formatINR(p.amountPaise)}\n` +
      `Mode: ${p.method}\n` +
      `Date: ${formatDateIN(p.paidAt)}`;
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const shareOverdueWhatsApp = (name: string, mobile: string, duePaise: number, invNo?: string) => {
    const phone = mobile.replace(/\D/g, '');
    const msg =
      `Namaste ${name},\n` +
      `Friendly reminder from ${BUSINESS_INFO.name}: Your balance of ${formatINR(duePaise)}` +
      `${invNo ? ` for Invoice ${invNo}` : ''} is due. Please clear it at your convenience.\n` +
      `Contact: ${BUSINESS_INFO.phone}`;
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const paymentColumns: TableColumn<PaymentRecord>[] = [
    {
      key: 'receipt',
      header: 'Receipt #',
      render: (p) => (
        <div>
          <p className="font-bold tabular-nums">{p.receiptNumber}</p>
          <p className="text-xs text-ink-muted">
            {formatDateIN(p.paidAt)} {formatTime12h(p.paidAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer / Invoice',
      render: (p) => (
        <div>
          <p className="font-medium">{p.customerName ?? '—'}</p>
          <p className="text-xs text-ink-muted tabular-nums">
            {p.invoiceNumber ?? p.paymentType} • {p.method}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (p) => (
        <div>
          <span className="font-bold text-status-success tabular-nums">
            {formatINR(p.amountPaise)}
          </span>
          {p.correctionHistory.length > 0 && (
            <p className="text-[11px] text-ink-muted">
              Edited {p.correctionHistory.length}×
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Receipt & Actions',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            title="Download Receipt PDF"
            onClick={() => downloadPaymentReceiptPdf(p)}
          >
            <Download className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Print Receipt"
            onClick={() => downloadPaymentReceiptPdf(p)}
          >
            <Printer className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Share via WhatsApp"
            onClick={() => shareReceiptWhatsApp(p)}
          >
            <MessageCircle className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Edit Payment"
            onClick={() => {
              setEditingPayment(p);
              setEditAmountRupees(String(p.amountPaise / 100));
              setEditMethod(p.method);
              setEditReason('');
            }}
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Issue Refund"
            onClick={() => {
              setRefundTarget(p);
              setRefundType('Partial');
              setRefundAmountRupees(String(p.amountPaise / 100));
              setRefundReason('');
            }}
          >
            <RotateCcw className="w-4 h-4 text-status-danger" />
          </Button>
        </div>
      ),
    },
  ];

  if (activeView === 'payments') {
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setPayOpen(true)}>
            Record Payment
          </Button>
        </div>
        <ResponsiveTable
          data={payments}
          columns={paymentColumns}
          keyExtractor={(p) => p.id}
          isLoading={isLoading}
          emptyTitle="No payments recorded yet"
          emptyDescription="Record advance, partial, full, or due collection payments."
        />

        {/* Record Payment Modal */}
        <Modal
          isOpen={payOpen}
          onClose={() => setPayOpen(false)}
          title="Record Customer Payment"
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setPayOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="record-pay-form" isLoading={paySaving}>
                Save &amp; Generate Receipt
              </Button>
            </>
          }
        >
          <form id="record-pay-form" onSubmit={handleRecordPayment} className="space-y-4">
            <Select
              label="Customer"
              placeholder="Select customer..."
              value={payCustomerId}
              onChange={(e) => {
                setPayCustomerId(e.target.value);
                setPayInvoiceId('');
              }}
              options={customers.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.mobile})`,
              }))}
              required
            />
            <Select
              label="Linked Invoice (Optional)"
              placeholder="Opening Due / Advance (No Invoice)"
              value={payInvoiceId}
              onChange={(e) => setPayInvoiceId(e.target.value)}
              options={invoices
                .filter((i) => i.customerId === payCustomerId && i.outstandingPaise > 0)
                .map((i) => ({
                  value: i.id,
                  label: `${i.invoiceNumber} — Due ${formatINR(i.outstandingPaise)}`,
                }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Payment Type"
                value={payType}
                onChange={(e) => setPayType(e.target.value as PaymentType)}
                options={[
                  { value: 'Advance', label: 'Advance' },
                  { value: 'Partial', label: 'Partial Payment' },
                  { value: 'Full', label: 'Full Payment' },
                  { value: 'DueCollection', label: 'Due Collection' },
                ]}
              />
              <Select
                label="Payment Method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                options={[
                  { value: 'Cash', label: 'Cash' },
                  { value: 'UPI', label: 'UPI' },
                  { value: 'Google Pay', label: 'Google Pay' },
                  { value: 'PhonePe', label: 'PhonePe' },
                  { value: 'Paytm', label: 'Paytm' },
                  { value: 'Bank Transfer', label: 'Bank Transfer' },
                ]}
              />
            </div>
            <Input
              label="Amount (₹)"
              type="number"
              step="0.01"
              min="1"
              value={payAmountRupees}
              onChange={(e) => setPayAmountRupees(e.target.value)}
              required
            />
            <Input
              label="Notes (Optional)"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
            />
          </form>
        </Modal>

        {/* Edit Payment Modal */}
        <Modal
          isOpen={Boolean(editingPayment)}
          onClose={() => setEditingPayment(null)}
          title={`Edit Payment — ${editingPayment?.receiptNumber ?? ''}`}
          description="Previous amount and method are preserved in correction history."
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setEditingPayment(null)}>
                Cancel
              </Button>
              <Button type="submit" form="edit-pay-form" isLoading={paySaving}>
                Save Correction
              </Button>
            </>
          }
        >
          <form id="edit-pay-form" onSubmit={handleEditPayment} className="space-y-4">
            <Input
              label="Corrected Amount (₹)"
              type="number"
              step="0.01"
              min="1"
              value={editAmountRupees}
              onChange={(e) => setEditAmountRupees(e.target.value)}
              required
            />
            <Select
              label="Payment Method"
              value={editMethod}
              onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Google Pay', label: 'Google Pay' },
                { value: 'PhonePe', label: 'PhonePe' },
                { value: 'Paytm', label: 'Paytm' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
              ]}
            />
            <Textarea
              label="Correction Reason"
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              required
            />
          </form>
        </Modal>

        {/* Refund Modal */}
        <Modal
          isOpen={Boolean(refundTarget)}
          onClose={() => setRefundTarget(null)}
          title={`Issue Refund — ${refundTarget?.receiptNumber ?? ''}`}
          description="Linked to original payment and recorded in Cashbook."
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setRefundTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" form="refund-form" variant="danger" isLoading={paySaving}>
                Confirm Refund
              </Button>
            </>
          }
        >
          <form id="refund-form" onSubmit={handleIssueRefund} className="space-y-4">
            <Select
              label="Refund Type"
              value={refundType}
              onChange={(e) => {
                const rt = e.target.value as 'Full' | 'Partial';
                setRefundType(rt);
                if (rt === 'Full' && refundTarget) {
                  setRefundAmountRupees(String(refundTarget.amountPaise / 100));
                }
              }}
              options={[
                { value: 'Partial', label: 'Partial Refund' },
                { value: 'Full', label: 'Full Refund' },
              ]}
            />
            <Input
              label="Refund Amount (₹)"
              type="number"
              step="0.01"
              min="1"
              max={(refundTarget?.amountPaise ?? 0) / 100}
              value={refundAmountRupees}
              onChange={(e) => setRefundAmountRupees(e.target.value)}
              required
            />
            <Select
              label="Refund Mode"
              value={refundMethod}
              onChange={(e) =>
                setRefundMethod(e.target.value as 'Cash' | 'UPI' | 'Bank Transfer')
              }
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
              ]}
            />
            <Textarea
              label="Refund Reason"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              required
            />
          </form>
        </Modal>
      </div>
    );
  }

  if (activeView === 'outstanding') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
            Customer-Wise Outstanding Dues ({customerDues.length})
          </h3>
          {customerDues.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">No customer dues pending.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {customerDues.map((c) => (
                <li key={c.customerId} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{c.customerName}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {c.customerMobile}
                      {c.maxOverdueDays > 0 && ` • ${c.maxOverdueDays}d overdue`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-status-danger tabular-nums">
                      {formatINR(c.totalDuePaise)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Send WhatsApp Reminder"
                      onClick={() =>
                        shareOverdueWhatsApp(c.customerName, c.customerMobile, c.totalDuePaise)
                      }
                    >
                      <MessageCircle className="w-4 h-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
            Invoice-Wise Dues &amp; Overdue Days ({invoiceDues.length})
          </h3>
          {invoiceDues.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">No unpaid invoices.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {invoiceDues.map((inv) => (
                <li key={inv.invoiceId} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums">{inv.invoiceNumber}</span>
                      {inv.overdueDays > 0 && (
                        <Badge variant="danger">{inv.overdueDays}d overdue</Badge>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">{inv.customerName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-status-danger tabular-nums">
                      {formatINR(inv.outstandingPaise)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        shareOverdueWhatsApp(
                          inv.customerName,
                          inv.customerMobile,
                          inv.outstandingPaise,
                          inv.invoiceNumber,
                        )
                      }
                    >
                      <MessageCircle className="w-4 h-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    );
  }

  return (
    <Card className="space-y-3">
      <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
        Refund History ({refunds.length})
      </h3>
      {refunds.length === 0 ? (
        <p className="text-xs text-ink-muted py-8 text-center">No refunds issued.</p>
      ) : (
        <ul className="divide-y divide-border-subtle text-sm">
          {refunds.map((r) => (
            <li key={r.id} className="py-2.5 flex items-center justify-between">
              <div>
                <p className="font-semibold">
                  {r.customerName ?? 'Customer'} ({r.refundType})
                </p>
                <p className="text-xs text-ink-muted">
                  {r.method} • {formatDateIN(r.refundedAt)} • {r.reason}
                </p>
              </div>
              <span className="font-bold text-status-danger tabular-nums">
                - {formatINR(r.amountPaise)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

