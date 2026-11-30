import { NextResponse } from 'next/server';
import { getOrderById } from '@/lib/db';
import { renderReceiptImageResponse } from '@/lib/renderReceiptImage';
import { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Telegram bot token is not configured on the server.' },
        { status: 500 }
      );
    }

    const id = decodeURIComponent(context.params.id || '');
    const body = await request.json();
    const chatId = body?.chatId ? String(body.chatId) : '';
    const clientOrder = body?.order as Order | undefined;

    if (!chatId) {
      return NextResponse.json({ success: false, error: 'Missing Telegram chat ID.' }, { status: 400 });
    }

    const order = getOrderById(id) || clientOrder;
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    }

    const imgResponse = renderReceiptImageResponse(order);
    const pngBuffer = await imgResponse.arrayBuffer();
    const safeId = order.id.replace(/[^a-zA-Z0-9_-]/g, '');

    const formData = new FormData();
    formData.append('chat_id', chatId);
    formData.append('caption', `🧾 Official Sales Receipt #${order.id} — $${order.totalAmount.toFixed(2)}`);
    formData.append(
      'photo',
      new Blob([pngBuffer], { type: 'image/png' }),
      `NovaMart-Receipt-${safeId}.png`
    );

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: 'POST',
      body: formData
    });
    const tgData = await tgRes.json();

    if (!tgData.ok) {
      return NextResponse.json(
        { success: false, error: tgData.description || 'Telegram could not deliver receipt photo.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Send Telegram receipt error:', err);
    return NextResponse.json({ success: false, error: 'Failed to send receipt to Telegram.' }, { status: 500 });
  }
}
