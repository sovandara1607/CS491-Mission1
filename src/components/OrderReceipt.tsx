'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Order } from '@/lib/types';
import KhqrCard from '@/components/KhqrCard';
import {
  Printer,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Receipt
} from 'lucide-react';

const KHR_RATE = 4100;

export function saveReceiptLocally(order: Order) {
  if (typeof window === 'undefined' || !order?.id) return;
  try {
    localStorage.setItem(`novamart_receipt_${order.id.toUpperCase()}`, JSON.stringify(order));
  } catch {
    // ignore storage quota errors
  }
}

export function loadReceiptLocally(orderId: string): Order | null {
  if (typeof window === 'undefined' || !orderId) return null;
  try {
    const raw = localStorage.getItem(`novamart_receipt_${orderId.toUpperCase()}`);
    return raw ? (JSON.parse(raw) as Order) : null;
  } catch {
    return null;
  }
}

export function formatReceiptDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export function formatPaymentLabel(method: Order['paymentMethod']): string {
  if (method === 'BANK_TRANSFER') return 'ABA KHQR / Bakong';
  if (method === 'ONLINE_PAYMENT') return 'Online Payment';
  return 'Cash on Delivery (COD)';
}

export function formatPlainTextReceipt(order: Order): string {
  const totalKhr = Math.round(order.totalAmount * KHR_RATE).toLocaleString();
  const lines = [
    '========================================',
    '        NOVAMART HARDWARE KH            ',
    '         OFFICIAL SALES RECEIPT         ',
    '========================================',
    `Receipt No : #${order.id}`,
    `Date       : ${formatReceiptDate(order.createdAt)}`,
    `Status     : ${order.status}`,
    `Channel    : ${order.channel.toUpperCase()}`,
    '----------------------------------------',
    `Customer   : ${order.customerName}`,
    `Phone      : ${order.customerPhone || 'N/A'}`,
    `Address    : ${order.customerAddress || 'N/A'}`,
    '----------------------------------------',
    'ITEMS:'
  ];

  for (const item of order.items) {
    const lineTotal = (item.totalPrice ?? item.unitPrice * item.quantity).toFixed(2);
    lines.push(`- ${item.productName}`);
    lines.push(`  ${item.quantity} x $${item.unitPrice.toFixed(2)} = $${lineTotal}`);
  }

  lines.push(
    '----------------------------------------',
    `Subtotal   : $${order.totalAmount.toFixed(2)}`,
    `Delivery   : FREE`,
    `TOTAL DUE  : $${order.totalAmount.toFixed(2)} (~${totalKhr} KHR)`,
    `Payment    : ${formatPaymentLabel(order.paymentMethod)}`,
    '========================================',
    '1-Year Official Warranty | 7-Day Replace',
    'Track on Telegram: @nova123456789_bot',
    '========================================'
  );

  return lines.join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export function downloadReceiptPng(order: Order) {
  if (typeof document === 'undefined') return;

  const width = 560;
  const pad = 36;
  const contentW = width - pad * 2;
  const scale = 2;

  // Measure dynamic height first using a temporary canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return;

  mctx.font = '13px "Roboto Mono", Menlo, Consolas, monospace';
  const addressLines = wrapCanvasText(mctx, order.customerAddress || 'N/A', contentW - 110);

  let itemBlockHeight = 0;
  for (const item of order.items) {
    const nameLines = wrapCanvasText(mctx, item.productName, contentW - 110);
    itemBlockHeight += nameLines.length * 18 + 26;
  }

  const height = Math.max(660, 415 + addressLines.length * 18 + itemBlockHeight + 135);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Clean paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Top dark header strip
  ctx.fillStyle = '#0c0d12';
  ctx.fillRect(0, 0, width, 96);

  // Brand mark square
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(pad, 24, 34, 34);
  ctx.fillStyle = '#0c0d12';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ន', pad + 17, 48);

  // Brand text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('NovaMart Hardware KH', pad + 46, 39);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText('OFFICIAL SALES RECEIPT  •  PHNOM PENH & 25 PROVINCES', pad + 46, 57);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText('cs-491-mission1.vercel.app  •  @nova123456789_bot', pad + 46, 75);

  let y = 124;

  const drawDivider = (dashed = true) => {
    ctx.save();
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
    ctx.restore();
    y += 20;
  };

  const drawRow = (label: string, value: string, boldValue = false, valueColor = '#111827') => {
    ctx.font = '12px "Roboto Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'left';
    ctx.fillText(label, pad, y);
    ctx.font = `${boldValue ? 'bold ' : ''}12px "Roboto Mono", Menlo, Consolas, monospace`;
    ctx.fillStyle = valueColor;
    ctx.textAlign = 'right';
    ctx.fillText(value, width - pad, y);
    y += 22;
  };

  // Meta block
  drawRow('RECEIPT NO.', `#${order.id}`, true);
  drawRow('DATE / TIME', formatReceiptDate(order.createdAt));
  drawRow('ORDER STATUS', order.status, true, '#059669');
  drawRow('CHANNEL', order.channel.toUpperCase());

  y += 4;
  drawDivider(true);

  // Customer block
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6b7280';
  ctx.font = 'bold 11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText('CUSTOMER & DELIVERY', pad, y);
  y += 22;

  drawRow('RECIPIENT', order.customerName, true);
  drawRow('PHONE', order.customerPhone || 'N/A');

  ctx.font = '12px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = '#6b7280';
  ctx.textAlign = 'left';
  ctx.fillText('ADDRESS', pad, y);
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'right';
  for (const line of addressLines) {
    ctx.fillText(line, width - pad, y);
    y += 18;
  }

  y += 8;
  drawDivider(true);

  // Items header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6b7280';
  ctx.font = 'bold 11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText('ITEMIZED ORDER', pad, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', width - pad, y);
  y += 22;

  for (const item of order.items) {
    const lineTotal = item.totalPrice ?? item.unitPrice * item.quantity;
    ctx.font = 'bold 13px sans-serif';
    const nameLines = wrapCanvasText(ctx, item.productName, contentW - 110);

    ctx.fillStyle = '#111827';
    ctx.textAlign = 'left';
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, pad, y + idx * 18);
    });

    ctx.font = 'bold 13px "Roboto Mono", Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`$${lineTotal.toFixed(2)}`, width - pad, y);

    y += nameLines.length * 18;
    ctx.font = '11px "Roboto Mono", Menlo, Consolas, monospace';
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'left';
    ctx.fillText(`Qty ${item.quantity} × $${item.unitPrice.toFixed(2)}`, pad, y + 2);
    y += 24;
  }

  drawDivider(true);

  // Totals
  const totalKhr = Math.round(order.totalAmount * KHR_RATE).toLocaleString();
  drawRow('SUBTOTAL', `$${order.totalAmount.toFixed(2)}`);
  drawRow('EXPRESS DELIVERY', 'FREE', true, '#059669');
  drawRow('PAYMENT METHOD', formatPaymentLabel(order.paymentMethod));

  y += 4;
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(pad - 8, y - 14, contentW + 16, 48);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad - 8, y - 14, contentW + 16, 48);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 14px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText('TOTAL DUE (USD)', pad + 4, y + 8);
  ctx.font = '11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = '#4b5563';
  ctx.fillText(`Approx. ${totalKhr} KHR`, pad + 4, y + 25);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 20px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText(`$${order.totalAmount.toFixed(2)}`, width - pad - 4, y + 17);

  y += 62;

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText('1-YEAR OFFICIAL HARDWARE WARRANTY • 7-DAY REPLACEMENT', width / 2, y);
  y += 18;
  ctx.fillStyle = '#6b7280';
  ctx.font = '11px "Roboto Mono", Menlo, Consolas, monospace';
  ctx.fillText(`Keep Receipt #${order.id} for warranty & parcel verification.`, width / 2, y);
  y += 16;
  ctx.fillText('Thank you for shopping with NovaMart Cambodia.', width / 2, y);

  const link = document.createElement('a');
  link.download = `NovaMart-Receipt-${order.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

interface OrderReceiptProps {
  order: Order;
  compact?: boolean;
  showKhqr?: boolean;
}

export default function OrderReceipt({
  order,
  compact = false,
  showKhqr = true
}: OrderReceiptProps) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const totalKhr = Math.round(order.totalAmount * KHR_RATE).toLocaleString();
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(formatPlainTextReceipt(order));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    saveReceiptLocally(order);
    downloadReceiptPng(order);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  };

  const handlePrint = () => {
    saveReceiptLocally(order);
    if (compact) {
      window.open(`/receipt/${encodeURIComponent(order.id)}?print=1`, '_blank');
    } else {
      window.print();
    }
  };

  return (
    <div className="space-y-3 text-left">
      {/* Receipt Card */}
      <div className="receipt-sheet border border-[var(--line-strong)] bg-[#0c0d12] font-mono text-xs overflow-hidden">
        {/* Top Banner */}
        <div className="receipt-header px-4 py-3.5 bg-[#12141b] border-b border-dashed border-[var(--line-strong)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="receipt-mark w-7 h-7 bg-white text-black flex items-center justify-center font-khmer text-sm font-bold leading-none select-none flex-shrink-0">
              ន
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-sans font-bold text-sm text-white receipt-ink">NovaMart</span>
                <span className="text-[10px] text-[var(--accent-green)] font-bold receipt-status">
                  ● {order.status}
                </span>
              </div>
              <p className="text-[10px] text-[var(--subtle)] uppercase tracking-wider receipt-muted">
                Official Sales Receipt
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-[var(--subtle)] block receipt-muted">RECEIPT NO.</span>
            <span className="text-xs font-bold text-white receipt-ink">#{order.id}</span>
          </div>
        </div>

        {/* Receipt Body */}
        <div className={compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-5'}>
          {/* Meta Grid */}
          <div className="grid grid-cols-2 gap-2 pb-3 border-b border-dashed border-[var(--line)] text-[11px]">
            <div>
              <span className="text-[9px] text-[var(--subtle)] block uppercase receipt-muted">Date &amp; Time</span>
              <span className="text-white receipt-ink">{formatReceiptDate(order.createdAt)}</span>
            </div>
            <div className="text-right">
              <span className="text-[9px] text-[var(--subtle)] block uppercase receipt-muted">Channel</span>
              <span className="text-white uppercase receipt-ink">{order.channel}</span>
            </div>
          </div>

          {/* Customer & Shipping */}
          <div className="space-y-1 pb-3 border-b border-dashed border-[var(--line)] text-[11px]">
            <span className="text-[9px] text-[var(--subtle)] block uppercase tracking-wider receipt-muted">
              Billed &amp; Shipped To
            </span>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--subtle)] receipt-muted">Customer:</span>
              <span className="text-white font-bold text-right receipt-ink">{order.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--subtle)] receipt-muted">Phone:</span>
              <span className="text-white text-right receipt-ink">{order.customerPhone || 'N/A'}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--subtle)] flex-shrink-0 receipt-muted">Address:</span>
              <span className="text-[var(--muted)] text-right leading-snug receipt-ink">
                {order.customerAddress || 'N/A'}
              </span>
            </div>
          </div>

          {/* Itemized Line Items */}
          <div className="space-y-2 pb-3 border-b border-dashed border-[var(--line)]">
            <div className="flex justify-between text-[9px] text-[var(--subtle)] uppercase tracking-wider receipt-muted">
              <span>Items ({itemCount})</span>
              <span>Amount</span>
            </div>

            <div className="space-y-2">
              {order.items.map((item, idx) => {
                const lineTotal = item.totalPrice ?? item.unitPrice * item.quantity;
                return (
                  <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-3 text-[11px]">
                    <div className="min-w-0 flex-1">
                      <p className="font-sans font-semibold text-white leading-snug receipt-ink">
                        {item.productName}
                      </p>
                      <p className="text-[10px] text-[var(--subtle)] receipt-muted">
                        {item.quantity} × ${item.unitPrice.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-bold text-white flex-shrink-0 receipt-ink">
                      ${lineTotal.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between text-[var(--muted)] receipt-muted">
              <span>Subtotal</span>
              <span className="text-white receipt-ink">${order.totalAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[var(--muted)] receipt-muted">
              <span>Express Delivery</span>
              <span className="text-[var(--accent-green)] font-semibold receipt-status">FREE</span>
            </div>
            <div className="flex justify-between text-[var(--muted)] receipt-muted">
              <span>Payment Method</span>
              <span className="text-white receipt-ink">{formatPaymentLabel(order.paymentMethod)}</span>
            </div>

            <div className="pt-2.5 mt-2 border-t border-[var(--line-strong)] flex items-baseline justify-between">
              <div>
                <span className="text-xs font-bold text-white block receipt-ink">TOTAL DUE</span>
                <span className="text-[10px] text-[var(--subtle)] receipt-muted">
                  ≈ {totalKhr} KHR
                </span>
              </div>
              <span className="text-lg font-bold text-white receipt-ink">
                ${order.totalAmount.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Warranty Stamp */}
          <div className="p-2.5 border border-[var(--line)] bg-[var(--card-bg-subtle)] receipt-box text-[10px] text-[var(--muted)] flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-green)] flex-shrink-0" />
            <span className="leading-snug receipt-muted">
              1-Year Official Hardware Warranty &amp; 7-Day Replacement. Keep receipt{' '}
              <strong className="text-white receipt-ink">#{order.id}</strong> for courier verification.
            </span>
          </div>
        </div>
      </div>

      {/* ABA KHQR Payment Card if selected */}
      {showKhqr && order.paymentMethod === 'BANK_TRANSFER' && (
        <div className="print:hidden">
          <KhqrCard amountUsd={order.totalAmount} orderRef={order.id} />
        </div>
      )}

      {/* Receipt Actions (hidden when printing) */}
      <div className="print:hidden grid grid-cols-2 gap-2 font-mono text-[11px]">
        <button
          type="button"
          onClick={handleDownload}
          className="py-2 px-3 bg-white text-black font-bold hover:bg-slate-200 transition flex items-center justify-center gap-1.5"
        >
          {downloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          <span>{downloaded ? 'Saved PNG' : 'Save Receipt'}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="py-2 px-3 border border-[var(--line-strong)] bg-[var(--card-bg-subtle)] text-white hover:border-white transition flex items-center justify-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print / PDF</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className={`py-2 px-3 border border-[var(--line)] text-[var(--muted)] hover:text-white hover:border-[var(--line-strong)] transition flex items-center justify-center gap-1.5 ${
            compact ? '' : 'col-span-2'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-green)]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Receipt Copied' : 'Copy Text'}</span>
        </button>

        {compact && (
          <Link
            href={`/receipt/${encodeURIComponent(order.id)}`}
            onClick={() => saveReceiptLocally(order)}
            className="py-2 px-3 border border-[var(--line)] text-sky-400 hover:text-white hover:border-sky-400 transition flex items-center justify-center gap-1.5"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Full Receipt</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        )}
      </div>
    </div>
  );
}
