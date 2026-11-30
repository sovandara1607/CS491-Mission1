import React from 'react';
import { ImageResponse } from 'next/og';
import { Order } from './types';

const KHR_RATE = 4100;

function formatCambodiaDate(iso: string): string {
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

function formatPayment(method: Order['paymentMethod']): string {
  if (method === 'BANK_TRANSFER') return 'ABA KHQR / Bakong';
  if (method === 'ONLINE_PAYMENT') return 'Online Payment';
  return 'Cash on Delivery (COD)';
}

export function renderReceiptImageResponse(order: Order): ImageResponse {
  const totalKhr = Math.round(order.totalAmount * KHR_RATE).toLocaleString();
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const dynamicHeight = Math.max(760, 560 + order.items.length * 64);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          color: '#111827',
          fontFamily: 'sans-serif'
        }}
      >
        {/* Top Brand Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#0c0d12',
            color: '#ffffff',
            padding: '28px 36px'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  backgroundColor: '#ffffff',
                  color: '#0c0d12',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                  fontWeight: 800
                }}
              >
                N
              </div>
              <span style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                NovaMart Hardware KH
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#9ca3af', marginTop: '6px', letterSpacing: '0.08em' }}>
              OFFICIAL SALES RECEIPT  •  PHNOM PENH &amp; 25 PROVINCES
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '11px', color: '#9ca3af', letterSpacing: '0.1em' }}>RECEIPT NO.</span>
            <span style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', marginTop: '2px' }}>
              #{order.id}
            </span>
          </div>
        </div>

        {/* Main Body */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: '28px 36px',
            flex: 1,
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {/* Meta Row */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingBottom: '16px',
                borderBottom: '1px dashed #d1d5db'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '11px', color: '#6b7280' }}>DATE &amp; TIME (ICT)</span>
                <span style={{ fontSize: '14px', fontWeight: 600, marginTop: '3px' }}>
                  {formatCambodiaDate(order.createdAt)}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: '#6b7280' }}>CHANNEL</span>
                <span style={{ fontSize: '14px', fontWeight: 600, marginTop: '3px' }}>
                  {order.channel.toUpperCase()}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span style={{ fontSize: '11px', color: '#6b7280' }}>STATUS</span>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#059669', marginTop: '3px' }}>
                  {order.status}
                </span>
              </div>
            </div>

            {/* Customer Details */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                paddingTop: '18px',
                paddingBottom: '18px',
                borderBottom: '1px dashed #d1d5db',
                gap: '8px'
              }}
            >
              <span style={{ fontSize: '11px', color: '#6b7280', fontWeight: 700, letterSpacing: '0.08em' }}>
                CUSTOMER &amp; DELIVERY
              </span>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Recipient</span>
                <span style={{ fontWeight: 700 }}>{order.customerName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Phone</span>
                <span style={{ fontWeight: 600 }}>{order.customerPhone || 'N/A'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', gap: '20px' }}>
                <span style={{ color: '#6b7280' }}>Address</span>
                <span style={{ textAlign: 'right', maxWidth: '380px', color: '#1f2937' }}>
                  {order.customerAddress || 'N/A'}
                </span>
              </div>
            </div>

            {/* Items */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                paddingTop: '18px',
                paddingBottom: '18px',
                borderBottom: '1px dashed #d1d5db',
                gap: '12px'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                  color: '#6b7280',
                  fontWeight: 700,
                  letterSpacing: '0.08em'
                }}
              >
                <span>ITEMS ({itemCount})</span>
                <span>AMOUNT</span>
              </div>

              {order.items.map((item, idx) => {
                const lineTotal = item.totalPrice ?? item.unitPrice * item.quantity;
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '16px'
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '410px' }}>
                      <span style={{ fontSize: '15px', fontWeight: 700, color: '#111827' }}>
                        {item.productName}
                      </span>
                      <span style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>
                        Qty {item.quantity} × ${item.unitPrice.toFixed(2)}
                      </span>
                    </div>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#111827' }}>
                      ${lineTotal.toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                paddingTop: '18px',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Subtotal</span>
                <span style={{ fontWeight: 600 }}>${order.totalAmount.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Express Delivery</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>FREE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: '#6b7280' }}>Payment Method</span>
                <span style={{ fontWeight: 600 }}>{formatPayment(order.paymentMethod)}</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '12px',
                  padding: '16px 20px',
                  backgroundColor: '#f3f4f6',
                  border: '2px solid #111827'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '14px', fontWeight: 800 }}>TOTAL DUE (USD)</span>
                  <span style={{ fontSize: '12px', color: '#4b5563', marginTop: '2px' }}>
                    Approx. {totalKhr} KHR
                  </span>
                </div>
                <span style={{ fontSize: '26px', fontWeight: 800 }}>
                  ${order.totalAmount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              paddingTop: '20px',
              marginTop: '16px',
              borderTop: '1px solid #e5e7eb',
              gap: '4px'
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#111827' }}>
              1-YEAR OFFICIAL HARDWARE WARRANTY • 7-DAY REPLACEMENT
            </span>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>
              Keep Receipt #{order.id} for courier &amp; warranty verification • @nova123456789_bot
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 600,
      height: dynamicHeight
    }
  );
}
