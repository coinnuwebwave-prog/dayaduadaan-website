// POST /api/verify - confirms that a payment result really came from Razorpay.
const crypto = require('crypto');
const { keys, send, readBody } = require('./_lib');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed' });
  }
  const k = keys();
  if (!k) return send(res, 503, { error: 'Not configured' });

  const b = readBody(req) || {};
  const pay = String(b.razorpay_payment_id || '');
  const order = String(b.razorpay_order_id || '');
  const sub = String(b.razorpay_subscription_id || '');
  const sig = String(b.razorpay_signature || '');
  if (!/^pay_\w+$/.test(pay) || !/^[0-9a-f]{64}$/.test(sig) || !(/^order_\w+$/.test(order) || /^sub_\w+$/.test(sub))) {
    return send(res, 400, { verified: false });
  }
  // Razorpay signs the two kinds of payment with the ids in opposite order.
  const payload = sub ? pay + '|' + sub : order + '|' + pay;
  const expected = crypto.createHmac('sha256', k.secret).update(payload).digest();
  const ok = crypto.timingSafeEqual(expected, Buffer.from(sig, 'hex'));
  return send(res, ok ? 200 : 400, { verified: ok });
};
