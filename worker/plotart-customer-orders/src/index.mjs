// Deploy as an internal service-binding target, with no public routes.
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function snapshotName(value, field) {
  try { return JSON.parse(value)?.[field] || ''; } catch { return ''; }
}

export default {
  async fetch(request, env) {
    if (request.url !== 'https://customer-orders.internal/history' || request.method !== 'POST') {
      return reply({ error: 'Not found' }, 404);
    }
    const { email, before, limit } = await request.json();
    if (typeof email !== 'string' || email.length > 254 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
      return reply({ error: 'Invalid request' }, 400);
    }
    const cursor = typeof before === 'string' ? before.split('|') : [];
    const [date, reference] = cursor;
    const { results } = await env.DB.prepare(`
      SELECT reference, enquiry_ref, status, payment_status, fulfilment_status, paid_at,
             currency, artwork_snapshot, seller, amount_received_cents
      FROM checkout_orders
      WHERE buyer_email = ? COLLATE NOCASE
        AND livemode = 1 AND paid_at IS NOT NULL
        AND (? IS NULL OR paid_at < ? OR (paid_at = ? AND reference < ?))
      ORDER BY paid_at DESC, reference DESC LIMIT ?
    `).bind(email, date ?? null, date ?? null, date ?? null, reference ?? null, limit + 1).all();
    const page = results.slice(0, limit);
    const last = page.at(-1);
    return reply({
      orders: page.map(row => ({
        reference: row.reference,
        basket: row.enquiry_ref?.startsWith('PA-B-') ? row.enquiry_ref : null,
        title: snapshotName(row.artwork_snapshot, 'title') || 'Original artwork',
        artist: snapshotName(row.seller, 'name'),
        paidAt: row.paid_at,
        paidAmount: row.amount_received_cents,
        currency: row.currency,
        paymentStatus: row.payment_status,
        deliveryStatus: row.fulfilment_status,
        status: row.status,
      })),
      next: results.length > limit ? `${last.paid_at}|${last.reference}` : null,
    });
  },
};
