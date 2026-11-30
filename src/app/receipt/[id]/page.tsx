'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { useParams } from 'next/navigation';
import { Order } from '@/lib/types';
import { decodeOrderPayload } from '@/lib/receiptEncoding';
import OrderReceipt, { loadReceiptLocally, saveReceiptLocally } from '@/components/OrderReceipt';
import { ArrowLeft, Send, Smartphone } from 'lucide-react';

export default function ReceiptPage() {
  const params = useParams();
  const rawId = typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';
  const botUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'nova123456789_bot').replace(/^@/, '');

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp) {
      const tg = (window as any).Telegram.WebApp;
      try {
        tg.ready();
        tg.expand();
        tg.setHeaderColor?.('#0c0d12');
        tg.setBackgroundColor?.('#0c0d12');
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!rawId) {
      setError('Missing order receipt ID.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadOrder() {
      setLoading(true);
      setError('');

      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(rawId)}`, { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && data.success && data.order) {
          setOrder(data.order);
          saveReceiptLocally(data.order);
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to local receipt cache
      }

      const cached = loadReceiptLocally(rawId);
      const urlDecoded =
        typeof window !== 'undefined'
          ? decodeOrderPayload(new URLSearchParams(window.location.search).get('d'))
          : null;

      const fallbackOrder = cached || urlDecoded;
      if (!cancelled) {
        if (fallbackOrder) {
          setOrder(fallbackOrder);
          saveReceiptLocally(fallbackOrder);
        } else {
          setError(`Receipt #${rawId} could not be found.`);
        }
        setLoading(false);
      }
    }

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [rawId]);

  // Auto-open print dialog when opened with ?print=1
  useEffect(() => {
    if (!loading && order && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('print') === '1') {
        const timer = setTimeout(() => {
          window.print();
        }, 350);
        return () => clearTimeout(timer);
      }
    }
  }, [loading, order]);

  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />

      <div className="min-h-screen py-6 sm:py-10 px-4">
        <div className="max-w-lg mx-auto space-y-5">
          {/* Top Bar (hidden on print) */}
          <div className="print:hidden flex items-center justify-between gap-2 pb-3 border-b border-[var(--line)] font-mono text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[var(--muted)] hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to NovaMart</span>
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/telegram-app?tab=track"
                className="px-2.5 py-1 border border-[var(--line)] hover:border-white text-[11px] text-[var(--muted)] hover:text-white transition inline-flex items-center gap-1"
              >
                <Smartphone className="w-3 h-3 text-sky-400" />
                <span>Track</span>
              </Link>
              <a
                href={`https://t.me/${botUsername}?start=status_${encodeURIComponent(rawId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 border border-sky-400/30 bg-sky-950/20 text-sky-400 hover:border-sky-400 text-[11px] transition inline-flex items-center gap-1"
              >
                <Send className="w-3 h-3" />
                <span>Bot</span>
              </a>
            </div>
          </div>

          {loading ? (
            <div className="p-10 border border-[var(--line)] bg-[var(--card-bg)] text-center font-mono text-xs text-[var(--subtle)] animate-pulse">
              Loading official receipt #{rawId}...
            </div>
          ) : error || !order ? (
            <div className="p-8 border border-[var(--line)] bg-[var(--card-bg)] text-center space-y-4 font-mono">
              <p className="text-xs text-rose-400">[ RECEIPT_NOT_FOUND ]</p>
              <p className="text-xs text-[var(--muted)] font-sans">
                {error || `Order #${rawId} was not found.`}
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <Link
                  href="/"
                  className="px-4 py-2 bg-white text-black text-xs font-bold hover:bg-slate-200 transition"
                >
                  Return to Catalog
                </Link>
                <Link
                  href="/telegram-app?tab=track"
                  className="px-4 py-2 border border-[var(--line)] text-white text-xs hover:border-white transition"
                >
                  Track an Order
                </Link>
              </div>
            </div>
          ) : (
            <OrderReceipt order={order} compact={false} showKhqr={true} />
          )}
        </div>
      </div>
    </>
  );
}
