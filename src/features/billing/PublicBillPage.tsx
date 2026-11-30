import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN, formatINR } from '@/utils/format';
import logoImg from '@/assets/logo.png';
import type { CreditNote, Invoice } from '@/types/billing';
import { getPublicInvoiceByToken } from './billingService';
import { downloadInvoicePdf } from './invoicePdf';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Feedback';

export function PublicBillPage() {
  const { token } = useParams<{ token: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    void getPublicInvoiceByToken(token)
      .then((res) => {
        if (!active) return;
        if (res) {
          setInvoice(res.invoice);
          setCreditNotes(res.creditNotes ?? []);
        } else {
          setInvoice(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0c0e] p-4 sm:p-8 flex justify-center">
        <div className="w-full max-w-3xl space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-[#0b0c0e] text-white p-6 flex items-center justify-center">
        <div className="max-w-md w-full rounded-2xl bg-[#13151a] border border-neutral-800 p-6 text-center space-y-3">
          <img src={logoImg} alt={BUSINESS_INFO.name} className="h-10 mx-auto object-contain" />
          <h1 className="font-heading text-xl font-bold">Bill Link Not Found or Expired</h1>
          <p className="text-xs text-neutral-400">
            This invoice link is invalid or has been removed. Please contact {BUSINESS_INFO.name}{' '}
            ({BUSINESS_INFO.phone}) for an updated copy.
          </p>
        </div>
      </div>
    );
  }

  const creditTotalPaise = creditNotes.reduce((s, cn) => s + cn.amountPaise, 0);
  const correctedGrandTotal = Math.max(0, invoice.grandTotalPaise - creditTotalPaise);
  const correctedOutstanding = Math.max(0, correctedGrandTotal - invoice.paidAmountPaise);

  return (
    <div className="min-h-screen bg-[#0b0c0e] py-4 px-3 sm:py-8 sm:px-6 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-4 print:space-y-0">
        {/* Customer Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-[#13151a] border border-neutral-800 rounded-xl px-4 py-3 text-white">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <ShieldCheck className="w-4 h-4 text-[#F5C400] shrink-0" />
            <span>
              Verified Digital Bill • <strong className="font-mono">{invoice.invoiceNumber}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={() => window.print()}
            >
              Print
            </Button>
            <Button
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => downloadInvoicePdf(invoice, creditNotes)}
            >
              Download PDF
            </Button>
          </div>
        </div>

        {/* Printable White Ink-Efficient Invoice Sheet */}
        <div className="invoice-print-sheet bg-white text-[#171717] border border-neutral-300 rounded-card overflow-hidden shadow-card">
          <div className="h-2 bg-[#F5C400]" />
          <div className="h-1 bg-[#171717]" />

          <div className="p-5 sm:p-8 print:p-2 space-y-5 print:space-y-3">
            <div className="flex flex-col sm:flex-row justify-between gap-4 pb-4 border-b border-neutral-200">
              <div>
                <div className="inline-block bg-[#101113] px-3 py-1.5 rounded-md mb-2">
                  <img
                    src={logoImg}
                    alt={BUSINESS_INFO.name}
                    className="h-10 w-auto object-contain"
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
                <p className="text-lg font-extrabold uppercase tracking-wider text-[#171717]">
                  {invoice.isGst ? 'Tax Invoice' : 'Invoice'}
                </p>
                <p className="font-semibold font-mono tabular-nums">No: {invoice.invoiceNumber}</p>
                <p>Date: {formatDateIN(invoice.createdAt)}</p>
                {invoice.jobCardNumber && (
                  <p className="font-mono tabular-nums">Job Card: {invoice.jobCardNumber}</p>
                )}
                <Badge variant={correctedOutstanding === 0 ? 'success' : 'warning'}>
                  {correctedOutstanding === 0 ? 'Paid' : `Due: ${formatINR(correctedOutstanding)}`}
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
                <p className="font-bold text-sm mt-1 font-mono tabular-nums">
                  {invoice.bikeRegNumber ?? '—'}
                </p>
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
                      <td className="p-2.5 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="p-2.5 text-right font-mono tabular-nums">
                        {formatINR(item.ratePaise)}
                      </td>
                      {invoice.isGst && (
                        <td className="p-2.5 text-right font-mono tabular-nums">
                          {item.gstRatePercent}% ({formatINR(item.gstAmountPaise)})
                        </td>
                      )}
                      <td className="p-2.5 text-right font-semibold font-mono tabular-nums">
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
                  <span className="font-mono tabular-nums">{formatINR(invoice.subtotalPaise)}</span>
                </div>
                {invoice.isGst && (
                  <div className="flex justify-between">
                    <span>GST Total</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(invoice.taxTotalPaise)}
                    </span>
                  </div>
                )}
                {invoice.discountPaise > 0 && (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">
                      - {formatINR(invoice.discountPaise)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
                  <span>Invoice Total</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(invoice.grandTotalPaise)}
                  </span>
                </div>
                {creditTotalPaise > 0 && (
                  <>
                    <div className="flex justify-between text-red-700">
                      <span>Credit Notes</span>
                      <span className="font-mono tabular-nums">
                        - {formatINR(creditTotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Corrected Total</span>
                      <span className="font-mono tabular-nums">
                        {formatINR(correctedGrandTotal)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <span>Paid Amount</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(invoice.paidAmountPaise)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(correctedOutstanding)}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 print:pt-2 border-t border-neutral-200 text-xs text-neutral-600 space-y-2 print-avoid-break">
              {invoice.termsAndConditions && (
                <p>
                  <strong>Terms &amp; Conditions:</strong> {invoice.termsAndConditions}
                </p>
              )}
              <p className="text-center font-bold text-[#171717] pt-2">
                {invoice.thankYouMessage || 'Thank you for choosing Akhilesh Automobiles!'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

