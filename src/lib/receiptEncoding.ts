import { Order } from './types';

export function encodeOrderPayload(order: Order): string {
  const compact = {
    id: order.id,
    n: order.customerName,
    p: order.customerPhone,
    a: order.customerAddress,
    t: order.totalAmount,
    s: order.status,
    c: order.channel,
    pm: order.paymentMethod,
    dt: order.createdAt,
    i: order.items.map(item => ({
      id: item.productId,
      nm: item.productName,
      q: item.quantity,
      u: item.unitPrice,
      tp: item.totalPrice ?? item.unitPrice * item.quantity
    }))
  };

  const json = JSON.stringify(compact);
  if (typeof window === 'undefined') {
    return Buffer.from(json, 'utf-8').toString('base64url');
  }

  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeOrderPayload(encoded: string | null | undefined): Order | null {
  if (!encoded) return null;
  try {
    let json = '';
    if (typeof window === 'undefined') {
      json = Buffer.from(encoded, 'base64url').toString('utf-8');
    } else {
      const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
      const padLen = (4 - (padded.length % 4)) % 4;
      const binary = atob(padded + '='.repeat(padLen));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    }

    const compact = JSON.parse(json);
    if (!compact || !compact.id || !Array.isArray(compact.i)) return null;

    return {
      id: String(compact.id),
      customerName: String(compact.n || 'Customer'),
      customerPhone: String(compact.p || ''),
      customerAddress: String(compact.a || ''),
      totalAmount: Number(compact.t || 0),
      currency: 'USD',
      status: compact.s || 'CONFIRMED',
      channel: compact.c || 'telegram',
      paymentMethod: compact.pm || 'COD',
      createdAt: compact.dt || new Date().toISOString(),
      updatedAt: compact.dt || new Date().toISOString(),
      items: compact.i.map((item: any) => ({
        productId: String(item.id || ''),
        productName: String(item.nm || 'Item'),
        quantity: Number(item.q || 1),
        unitPrice: Number(item.u || 0),
        totalPrice: Number(item.tp ?? Number(item.u || 0) * Number(item.q || 1))
      }))
    };
  } catch {
    return null;
  }
}
