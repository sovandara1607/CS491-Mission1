import { NextResponse } from 'next/server';
import { getOrderById } from '@/lib/db';
import { decodeOrderPayload } from '@/lib/receiptEncoding';
import { renderReceiptImageResponse } from '@/lib/renderReceiptImage';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const id = decodeURIComponent(context.params.id || '');
    const { searchParams } = new URL(request.url);
    const encoded = searchParams.get('d');
    const isDownload = searchParams.get('download') === '1';

    const order = getOrderById(id) || decodeOrderPayload(encoded);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Receipt not found' }, { status: 404 });
    }

    const imgResponse = renderReceiptImageResponse(order);
    const pngBuffer = await imgResponse.arrayBuffer();
    const safeId = order.id.replace(/[^a-zA-Z0-9_-]/g, '');

    const headers: Record<string, string> = {
      'Content-Type': 'image/png',
      'Cache-Control': 'no-store'
    };

    if (isDownload) {
      headers['Content-Disposition'] = `attachment; filename="NovaMart-Receipt-${safeId}.png"`;
    } else {
      headers['Content-Disposition'] = `inline; filename="NovaMart-Receipt-${safeId}.png"`;
    }

    return new Response(pngBuffer, { status: 200, headers });
  } catch (err) {
    console.error('Receipt image generation error:', err);
    return NextResponse.json({ success: false, error: 'Failed to generate receipt image' }, { status: 500 });
  }
}
