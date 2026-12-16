// POST /api/create-order - creates a Razorpay order (one-time) or subscription (monthly / yearly).
const { MIN_RUPEES, MAX_RUPEES, PROGRAMMES, keys, send, readBody, razorpay } = require('./_lib');

// Number of payments in a recurring donation: ten years. The donor can stop it at any time.
const RECURRING = { monthly: 120, yearly: 10 };

const text = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

function validate(b) {
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < MIN_RUPEES) return { error: 'Please enter a whole amount of ₹100 or more.' };
  if (amount > MAX_RUPEES) return { error: 'For gifts above ₹5,00,000 please contact us for a bank transfer.' };
  if (!Object.prototype.hasOwnProperty.call(PROGRAMMES, b.programme)) return { error: 'Please choose a programme.' };
  if (!['once', 'monthly', 'yearly'].includes(b.frequency)) return { error: 'Please choose how often you want to give.' };

  const name = text(b.name, 100);
  const email = text(b.email, 120).toLowerCase();
  const phone = text(b.phone, 20).replace(/[\s-]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');
  const pan = text(b.pan, 10).toUpperCase();
  const address = text(b.address, 250);
  if (name.length < 2) return { error: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: 'Please enter a valid email address.' };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: 'Please enter a valid 10-digit Indian mobile number.' };
  if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) return { error: 'Please check your PAN. It should look like ABCDE1234F.' };
  if (pan && address.length < 10) return { error: 'Please enter your address. It is needed for an 80G receipt.' };
  if (b.indian !== true) return { error: 'Please confirm that you are an Indian citizen giving from an Indian account.' };
  return { amount, programme: b.programme, frequency: b.frequency, name, email, phone, pan, address };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed' });
  }
  const body = readBody(req);
  if (!body) return send(res, 400, { error: 'Invalid request.' });
  const d = validate(body);
  if (d.error) return send(res, 400, { error: d.error });

  const k = keys();
  if (!k) return send(res, 503, { error: 'Online payment is not available right now. Please write to hello@dayaduadaan.com to give by bank transfer.' });

  const label = PROGRAMMES[d.programme];
  const notes = { programme: label, frequency: d.frequency, donor_name: d.name, donor_email: d.email, donor_phone: d.phone, indian_donor: 'declared' };
  if (d.pan) { notes.pan = d.pan; notes.address = d.address; }
  const out = { key: k.id, amount: d.amount * 100, currency: 'INR', description: label, prefill: { name: d.name, email: d.email, contact: '+91' + d.phone } };

  try {
    if (d.frequency === 'once') {
      const order = await razorpay(k, 'POST', '/orders', {
        amount: out.amount,
        currency: 'INR',
        notes,
        payment: { capture: 'automatic', capture_options: { automatic_expiry_period: 30, manual_expiry_period: 7200, refund_speed: 'normal' } }
      });
      return send(res, 200, Object.assign(out, { order_id: order.id }));
    }
    const plan = await razorpay(k, 'POST', '/plans', {
      period: d.frequency,
      interval: 1,
      item: { name: ('Donation - ' + label).slice(0, 100), amount: out.amount, currency: 'INR' }
    });
    const sub = await razorpay(k, 'POST', '/subscriptions', { plan_id: plan.id, total_count: RECURRING[d.frequency], customer_notify: true, notes });
    return send(res, 200, Object.assign(out, { subscription_id: sub.id }));
  } catch (e) {
    console.error('create-order failed:', d.frequency, e.status || '', e.message);
    // ref is Razorpay's HTTP status only (401 = keys refused); never the keys or their message.
    return send(res, 502, {
      ref: 'RZP-' + (e.status || 'NET'),
      error: d.frequency === 'once'
        ? 'We could not start the payment. Please try again in a few minutes.'
        : 'We could not set up a repeating donation. Please try again, or choose "Once" for now.'
    });
  }
};
