import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileMinus,
  MessageCircle,
  Printer,
  Trash2,
} from 'lucide-react';
import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN, formatINR } from '@/utils/format';
import logoImg from '@/assets/logo.png';
import type { CreditNote, Invoice } from '@/types/billing';
import {
  finalizeInvoice,
  getInvoiceWithDetails,
  issueCreditNote,
  softDeleteInvoice,
} from './billingService';
import { downloadInvoicePdf, getInvoicePdfFile } from './invoicePdf';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { useToast } from '@/components/common/Toast';

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [finalizing, setFinalizing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Credit Note Modal
  const [cnModalOpen, setCnModalOpen] = useState(false);
  const [cnReason, setCnReason] = useState('');
  const [cnAmountRupees, setCnAmountRupees] = useState('');
  const [cnSubmitting, setCnSubmitting] = useState(false);

  // WhatsApp Share Modal
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waMessage, setWaMessage] = useState('');

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await getInvoiceWithDetails(id);
      if (data) {
        setInvoice(data.invoice);
        setCreditNotes(data.creditNotes);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <EmptyState
        title="Invoice not found"
        description="The requested invoice does not exist."
        action={
          <Button variant="outline" onClick={() => navigate('/billing')}>
            Back to Billing
          </Button>
        }
      />
    );
  }

  const creditTotalPaise = creditNotes.reduce((s, c) => s + c.amountPaise, 0);
  const correctedGrandTotal = Math.max(0, invoice.grandTotalPaise - creditTotalPaise);
  const correctedOutstanding = Math.max(0, correctedGrandTotal - invoice.paidAmountPaise);

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      const updated = await finalizeInvoice(invoice);
      setInvoice(updated);
      showToast(`Invoice ${updated.invoiceNumber} finalized!`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to finalize.', 'error');
    } finally {
      setFinalizing(false);
    }
  };

  const handleCreateCreditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const amtPaise = Math.round((Number(cnAmountRupees) || 0) * 100);
    setCnSubmitting(true);
    try {
      await issueCreditNote(invoice, cnReason, amtPaise);
      showToast('Credit Note issued. Original invoice preserved.', 'success');
      setCnModalOpen(false);
      setCnReason('');
      setCnAmountRupees('');
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to issue Credit Note.', 'error');
    } finally {
      setCnSubmitting(false);
    }
  };

  const openWhatsAppShare = () => {
    setWaMessage(
      `Namaste ${invoice.customerName ?? 'Customer'},\n` +
        `Here is your invoice summary from ${BUSINESS_INFO.name}:\n` +
        `Invoice #: ${invoice.invoiceNumber}\n` +
        `Vehicle: ${invoice.bikeRegNumber ?? '—'}\n` +
        `Total Amount: ${formatINR(correctedGrandTotal)}\n` +
        `Paid: ${formatINR(invoice.paidAmountPaise)}\n` +
        `Balance Due: ${formatINR(correctedOutstanding)}\n` +
        `Contact: ${BUSINESS_INFO.phone}`,
    );
    setWaModalOpen(true);
  };

  const handleShareWhatsAppWithPdf = async () => {
    const phone = (invoice.customerMobile ?? '').replace(/\D/g, '');
    const waUrl = `https://wa.me/91${phone}?text=${encodeURIComponent(waMessage)}`;
    const isTouchDevice =
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

    if (isTouchDevice) {
      try {
        const pdfFile = getInvoicePdfFile(invoice, creditNotes);
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [pdfFile] })
        ) {
          await navigator.share({
            title: `Invoice ${invoice.invoiceNumber}`,
            text: waMessage,
            files: [pdfFile],
          });
          showToast('Shared invoice PDF!', 'success');
          setWaModalOpen(false);
          return;
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Desktop & direct customer-number flow: download PDF + open customer's WhatsApp chat
    downloadInvoicePdf(invoice, creditNotes);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast(
      `PDF (${invoice.invoiceNumber}.pdf) downloaded & WhatsApp chat opened — attach the PDF in chat!`,
      'success',
    );
    setWaModalOpen(false);
  };

  return (
    <div className="space-y-6 print:space-y-0">
      <div className="no-print">
        <PageHeader
          title={invoice.invoiceNumber}
          subtitle={`${invoice.isGst ? 'GST Tax Invoice' : 'Non-GST Invoice'} • ${formatDateIN(invoice.createdAt)}`}
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => navigate('/billing')}
              >
                Back
              </Button>
              {!invoice.isFinalized && (
                <Button
                  size="sm"
                  isLoading={finalizing}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => void handleFinalize()}
                >
                  Finalize Invoice
                </Button>
              )}
              {invoice.isFinalized && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<FileMinus className="w-4 h-4" />}
                  onClick={() => setCnModalOpen(true)}
                >
                  Credit Note
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => downloadInvoicePdf(invoice, creditNotes)}
              >
                Download PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<MessageCircle className="w-4 h-4" />}
                onClick={openWhatsAppShare}
              >
                WhatsApp
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="w-4 h-4" />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            </>
          }
        />
      </div>

      {/* Printable White Ink-Efficient Invoice Sheet (Adaptive A4: half-page, 1-page, or multi-page) */}
      <div className="invoice-print-sheet bg-white text-[#171717] border border-neutral-300 rounded-card overflow-hidden shadow-card max-w-4xl mx-auto">
        <div className="h-2 bg-[#F5C400]" />
        <div className="h-1 bg-[#171717]" />

        <div className="p-6 sm:p-8 print:p-2 space-y-6 print:space-y-3">
          <div className="flex flex-col sm:flex-row justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <div className="inline-block bg-[#101113] px-3 py-1.5 rounded-md mb-2">
                <img
                  src={logoImg}
                  alt={BUSINESS_INFO.name}
                  className="h-11 w-auto object-contain"
                />
              </div>
              <p className="text-xs text-neutral-600 mt-1">
                {BUSINESS_INFO.address} ({BUSINESS_INFO.landmark})
              </p>
              <p className="text-xs text-neutral-600">
                Phone: {BUSINESS_INFO.phone} | Email: {BUSINESS_INFO.email}
              </p>
              {invoice.isGst && invoice.gstin && (
                <p className="text-xs font-bold mt-1">
                  GSTIN: {invoice.gstin} ({invoice.gstLegalName})
                </p>
              )}
            </div>

            <div className="sm:text-right text-xs space-y-1">
              <p className="text-base font-extrabold uppercase">
                {invoice.isGst ? 'Tax Invoice' : 'Invoice'}
              </p>
              <p className="font-semibold tabular-nums">No: {invoice.invoiceNumber}</p>
              <p>Date: {formatDateIN(invoice.createdAt)}</p>
              {invoice.jobCardNumber && (
                <p className="tabular-nums">Job Card: {invoice.jobCardNumber}</p>
              )}
              <Badge variant={invoice.isFinalized ? 'success' : 'warning'}>
                {invoice.isFinalized ? 'Finalized' : 'Draft Preview'}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-bold uppercase text-neutral-500">Billed To</p>
              <p className="font-bold text-sm mt-1">{invoice.customerName ?? '—'}</p>
              {invoice.customerMobile && (
                <p className="tabular-nums text-neutral-700">{invoice.customerMobile}</p>
              )}
              {invoice.customerAddress && (
                <p className="text-neutral-600 mt-0.5">{invoice.customerAddress}</p>
              )}
            </div>
            <div>
              <p className="font-bold uppercase text-neutral-500">Vehicle Details</p>
              <p className="font-bold text-sm mt-1 tabular-nums">{invoice.bikeRegNumber ?? '—'}</p>
              {invoice.bikeModelLabel && (
                <p className="text-neutral-700">
                  {invoice.bikeModelLabel}
                  {invoice.bikeColor ? ` • ${invoice.bikeColor}` : ''}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-neutral-700">
                {invoice.odometerKm != null && (
                  <span className="tabular-nums">
                    <strong>Odometer:</strong> {invoice.odometerKm.toLocaleString('en-IN')} km
                  </span>
                )}
                {invoice.fuelLevel && (
                  <span>
                    <strong>Fuel:</strong> {invoice.fuelLevel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {(invoice.complaintSummary ||
            invoice.accessories ||
            invoice.existingDamage ||
            invoice.deliveredBy) && (
            <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
              {invoice.complaintSummary && (
                <div className="sm:col-span-2">
                  <span className="font-bold text-neutral-600 uppercase text-[10px]">
                    Complaint / Work Requested:{' '}
                  </span>
                  <span className="text-neutral-800">{invoice.complaintSummary}</span>
                </div>
              )}
              {invoice.accessories && (
                <div>
                  <span className="font-bold text-neutral-600 uppercase text-[10px]">
                    Accessories:{' '}
                  </span>
                  <span className="text-neutral-800">{invoice.accessories}</span>
                </div>
              )}
              {invoice.existingDamage && (
                <div>
                  <span className="font-bold text-neutral-600 uppercase text-[10px]">
                    Existing Condition:{' '}
                  </span>
                  <span className="text-neutral-800">{invoice.existingDamage}</span>
                </div>
              )}
              {invoice.deliveredBy && (
                <div>
                  <span className="font-bold text-neutral-600 uppercase text-[10px]">
                    Delivered By:{' '}
                  </span>
                  <span className="text-neutral-800">
                    {invoice.deliveredBy}
                    {invoice.deliveredAt ? ` (${formatDateIN(invoice.deliveredAt)})` : ''}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#171717] text-white">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5 text-right">Qty</th>
                  <th className="p-2.5 text-right">Rate</th>
                  {invoice.isGst && <th className="p-2.5 text-right">GST</th>}
                  <th className="p-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {invoice.lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5">{idx + 1}</td>
                    <td className="p-2.5 font-medium">{item.name}</td>
                    <td className="p-2.5 capitalize">{item.type}</td>
                    <td className="p-2.5 text-right tabular-nums">{item.qty}</td>
                    <td className="p-2.5 text-right tabular-nums">{formatINR(item.ratePaise)}</td>
                    {invoice.isGst && (
                      <td className="p-2.5 text-right tabular-nums">
                        {item.gstRatePercent}% ({formatINR(item.gstAmountPaise)})
                      </td>
                    )}
                    <td className="p-2.5 text-right font-semibold tabular-nums">
                      {formatINR(item.totalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end print-avoid-break">
            <div className="w-full sm:w-72 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(invoice.subtotalPaise)}</span>
              </div>
              {invoice.isGst && (
                <div className="flex justify-between">
                  <span>GST Total</span>
                  <span className="tabular-nums">{formatINR(invoice.taxTotalPaise)}</span>
                </div>
              )}
              {invoice.discountPaise > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(invoice.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
                <span>Invoice Total</span>
                <span className="tabular-nums">{formatINR(invoice.grandTotalPaise)}</span>
              </div>
              {creditTotalPaise > 0 && (
                <>
                  <div className="flex justify-between text-red-700">
                    <span>Credit Notes</span>
                    <span className="tabular-nums">- {formatINR(creditTotalPaise)}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span>Corrected Total</span>
                    <span className="tabular-nums">{formatINR(correctedGrandTotal)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span>Paid Amount</span>
                <span className="tabular-nums">{formatINR(invoice.paidAmountPaise)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatINR(correctedOutstanding)}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 print:pt-2 border-t border-neutral-200 text-xs text-neutral-600 space-y-2 print-avoid-break">
            <p>
              <strong>Terms &amp; Conditions:</strong> {invoice.termsAndConditions}
            </p>
            <p className="text-center font-bold text-[#171717] pt-2">
              {invoice.thankYouMessage}
            </p>
          </div>
        </div>
      </div>

      {/* Credit Notes History */}
      {creditNotes.length > 0 && (
        <Card className="max-w-4xl mx-auto space-y-3 no-print">
          <h3 className="text-sm font-semibold">Credit Notes &amp; Adjustments</h3>
          <ul className="divide-y divide-border-subtle text-sm">
            {creditNotes.map((cn) => (
              <li key={cn.id} className="py-2 flex justify-between">
                <div>
                  <span className="font-semibold tabular-nums">{cn.creditNoteNumber}</span>
                  <p className="text-xs text-ink-muted">{cn.reason}</p>
                </div>
                <span className="font-bold text-status-danger tabular-nums">
                  - {formatINR(cn.amountPaise)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Credit Note Modal */}
      <Modal
        isOpen={cnModalOpen}
        onClose={() => setCnModalOpen(false)}
        title="Issue Credit Note / Adjustment"
        description="Original finalized invoice is preserved. Balance is adjusted safely."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCnModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="cn-form" isLoading={cnSubmitting}>
              Issue Credit Note
            </Button>
          </>
        }
      >
        <form id="cn-form" onSubmit={handleCreateCreditNote} className="space-y-4">
          <Input
            label="Adjustment Amount (₹)"
            type="number"
            min="1"
            step="0.01"
            max={invoice.grandTotalPaise / 100}
            value={cnAmountRupees}
            onChange={(e) => setCnAmountRupees(e.target.value)}
            required
          />
          <Textarea
            label="Reason for Credit Note"
            placeholder="e.g. Post-delivery discount / billing correction"
            value={cnReason}
            onChange={(e) => setCnReason(e.target.value)}
            required
          />
        </form>
      </Modal>

      {/* WhatsApp Share Modal (with PDF Attachment) */}
      <Modal
        isOpen={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title="Share Invoice on WhatsApp"
        description="On mobile, shares the PDF file + message directly. On desktop, downloads the PDF and opens WhatsApp chat."
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setWaModalOpen(false)}>
              Close
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const phone = (invoice.customerMobile ?? '').replace(/\D/g, '');
                const url = `https://wa.me/91${phone}?text=${encodeURIComponent(waMessage)}`;
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
            >
              Text Only
            </Button>
            <Button
              leftIcon={<MessageCircle className="w-4 h-4" />}
              onClick={() => void handleShareWhatsAppWithPdf()}
            >
              Share with PDF
            </Button>
          </>
        }
      >
        <Textarea
          label="Editable WhatsApp Message"
          rows={7}
          value={waMessage}
          onChange={(e) => setWaMessage(e.target.value)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await softDeleteInvoice(invoice);
            showToast(`Invoice ${invoice.invoiceNumber} deleted.`, 'success');
            navigate('/billing');
          } catch (err: unknown) {
            showToast(
              err instanceof Error ? err.message : 'Unable to delete invoice.',
              'error',
            );
          } finally {
            setDeleting(false);
          }
        }}
        title="Delete Invoice"
        message={`Delete invoice ${invoice.invoiceNumber} (${invoice.customerName ?? 'Customer'})?`}
        confirmLabel="Delete Invoice"
        isLoading={deleting}
      />
    </div>
  );
}

