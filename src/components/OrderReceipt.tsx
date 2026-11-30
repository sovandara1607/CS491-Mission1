'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Order } from '@/lib/types';
import { encodeOrderPayload } from '@/lib/receiptEncoding';
import KhqrCard from '@/components/KhqrCard';
import {
  Printer,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Receipt,
  Send,
  X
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
      timeZone: 'Asia/Phnom_Penh',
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

function getTelegramWebApp(): any | null {
  if (typeof window === 'undefined') return null;
  const tg = (window as any).Telegram?.WebApp;
  if (tg && tg.initData && tg.initData.length > 0) {
    return tg;
  }
  return null;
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
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [sendingTg, setSendingTg] = useState(false);
  const [tgSentMsg, setTgSentMsg] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isTgWebView, setIsTgWebView] = useState(false);
  const [tgChatId, setTgChatId] = useState<string>('');

  useEffect(() => {
    const tg = getTelegramWebApp();
    if (tg) {
      setIsTgWebView(true);
      if (tg.initDataUnsafe?.user?.id) {
        setTgChatId(String(tg.initDataUnsafe.user.id));
      }
    }
  }, []);

  const totalKhr = Math.round(order.totalAmount * KHR_RATE).toLocaleString();
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const encodedPayload = encodeOrderPayload(order);
  const receiptPath = `/receipt/${encodeURIComponent(order.id)}?d=${encodeURIComponent(encodedPayload)}`;
  const imageInlinePath = `/api/receipt/${encodeURIComponent(order.id)}/image?d=${encodeURIComponent(encodedPayload)}`;
  const imageDownloadPath = `/api/receipt/${encodeURIComponent(order.id)}/image?download=1&d=${encodeURIComponent(encodedPayload)}`;

  const handleCopy = async () => {
    const text = formatPlainTextReceipt(order);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendToTelegram = async () => {
    const targetChatId = tgChatId || order.channelUserId;
    if (!targetChatId) return;

    setSendingTg(true);
    setTgSentMsg('');
    try {
      const res = await fetch(`/api/receipt/${encodeURIComponent(order.id)}/send-telegram`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: targetChatId, order })
      });
      const data = await res.json();
      if (data.success) {
        setTgSentMsg('Receipt image sent to your Telegram chat!');
      } else {
        setTgSentMsg(data.error || 'Could not send to Telegram chat.');
      }
    } catch {
      setTgSentMsg('Network error sending receipt to Telegram.');
    } finally {
      setSendingTg(false);
    }
  };

  const handleSaveReceipt = async () => {
    saveReceiptLocally(order);
    setSaving(true);
    setSavedToast('');

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const fullDownloadUrl = `${origin}${imageDownloadPath}`;
    const safeFilename = `NovaMart-Receipt-${order.id}.png`;
    const tg = getTelegramWebApp();

    try {
      // Inside Telegram Mini App WebView, <a download> is blocked by WKWebView.
      // Try Telegram native downloadFile (Bot API 8.0+) AND show preview modal with 1-tap Send-to-Chat + Browser Download.
      if (tg) {
        if (typeof tg.downloadFile === 'function' && tg.isVersionAtLeast?.('8.0')) {
          try {
            tg.downloadFile({ url: fullDownloadUrl, file_name: safeFilename });
          } catch {
            // fallback to preview modal below
          }
        }
        setPreviewOpen(true);
        setSavedToast('Receipt ready');
        return;
      }

      // Standard desktop/mobile browser: fetch real PNG blob and trigger attached <a download>
      const res = await fetch(imageDownloadPath, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Image fetch failed');
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = safeFilename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
      setSavedToast('Saved PNG');
      setTimeout(() => setSavedToast(''), 2500);
    } catch {
      // Direct server attachment fallback
      window.location.href = imageDownloadPath;
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    saveReceiptLocally(order);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const printUrl = `${origin}/receipt/${encodeURIComponent(order.id)}?print=1&d=${encodeURIComponent(encodedPayload)}`;
    const tg = getTelegramWebApp();

    if (tg && typeof tg.openLink === 'function') {
      // Open in system browser (Safari/Chrome) because Telegram WebView disables window.print()
      tg.openLink(printUrl);
      return;
    }

    if (compact) {
      window.open(printUrl, '_blank');
    } else {
      window.print();
    }
  };

  const handleOpenBrowserDownload = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const fullDownloadUrl = `${origin}${imageDownloadPath}`;
    const tg = getTelegramWebApp();
    if (tg && typeof tg.openLink === 'function') {
      tg.openLink(fullDownloadUrl);
    } else {
      window.open(fullDownloadUrl, '_blank');
    }
  };

  const canSendToTelegram = Boolean(tgChatId || order.channelUserId);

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

      {/* Feedback Banner for Telegram Send */}
      {tgSentMsg && (
        <div className="print:hidden p-2.5 border border-sky-400/40 bg-sky-950/30 text-sky-300 text-[11px] font-mono">
          {tgSentMsg}
        </div>
      )}

      {/* Receipt Actions (hidden when printing) */}
      <div className="print:hidden grid grid-cols-2 gap-2 font-mono text-[11px]">
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveReceipt}
          className="py-2 px-3 bg-white text-black font-bold hover:bg-slate-200 transition flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          {savedToast ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          <span>{saving ? 'Generating...' : savedToast || 'Save Receipt'}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="py-2 px-3 border border-[var(--line-strong)] bg-[var(--card-bg-subtle)] text-white hover:border-white transition flex items-center justify-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{isTgWebView ? 'Print in Browser' : 'Print / PDF'}</span>
        </button>

        {canSendToTelegram && (
          <button
            type="button"
            disabled={sendingTg}
            onClick={handleSendToTelegram}
            className="col-span-2 py-2 px-3 border border-sky-400/40 bg-sky-950/25 text-sky-300 hover:border-sky-400 hover:text-white transition flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sendingTg ? 'Sending PNG to Telegram...' : 'Send Receipt Image to My Telegram Chat'}</span>
          </button>
        )}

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
            href={receiptPath}
            onClick={() => saveReceiptLocally(order)}
            className="py-2 px-3 border border-[var(--line)] text-sky-400 hover:text-white hover:border-sky-400 transition flex items-center justify-center gap-1.5"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Full Receipt</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        )}
      </div>

      {/* Receipt Image Preview Modal (for Telegram WebView where <a download> is restricted) */}
      {previewOpen && (
        <div
          className="print:hidden fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0c0d12] border border-[var(--line-strong)] max-h-[90vh] overflow-y-auto p-4 space-y-3 font-mono"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
              <span className="text-xs font-bold text-white">Receipt #{order.id} (PNG)</span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1 border border-[var(--line)] text-[var(--muted)] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white p-1 border border-[var(--line)]">
              <img
                src={imageInlinePath}
                alt={`NovaMart Receipt #${order.id}`}
                className="w-full h-auto block"
              />
            </div>

            <p className="text-[10px] text-[var(--muted)] text-center leading-relaxed">
              Long-press or right-click the receipt image to save directly, or choose an option below:
            </p>

            <div className="space-y-2 text-xs">
              {canSendToTelegram && (
                <button
                  type="button"
                  disabled={sendingTg}
                  onClick={handleSendToTelegram}
                  className="w-full py-2.5 bg-white text-black font-bold hover:bg-slate-200 transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTg ? 'Sending to Chat...' : 'Send PNG to My Telegram Chat'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenBrowserDownload}
                className="w-full py-2.5 border border-[var(--line-strong)] text-white hover:border-white transition flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG in Browser</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
