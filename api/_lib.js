// Shared helpers for the Razorpay functions. Files starting with "_" are not exposed as endpoints by Vercel.
// Keys come only from the environment: RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.
const API = 'https://api.razorpay.com/v1';

const MIN_RUPEES = 100;
const MAX_RUPEES = 500000;

// Must match the "Give to" options in the donation form.
const PROGRAMMES = {
  'general': 'Where it is needed most',
  'skills-and-vocational-training': 'Skills and vocational training',
  'ai-and-it-training': 'AI and IT training centres',
  'scholarships': 'Scholarships and student support',
  'skill-certification-for-informal-workers': 'Certifying informal workers',
  'entrepreneurship-and-self-help-groups': 'Enterprise and self-help groups',
  'yoga-and-ayush': 'Yoga, AYUSH and wellness',
  'health-camps-and-medical-care': 'Health camps and medical care',
  'mental-health-and-counselling': 'Mental health and counselling',
  'disability-and-assistive-devices': 'Disability support and assistive devices',
  'blood-and-organ-donation': 'Blood, platelet and organ donation',
  'mathadi-and-worker-welfare': 'Mathadi and worker welfare',
  'migrant-worker-support': 'Migrant worker support',
  'women-dignity-and-health': "Women's dignity and health",
  'senior-citizens': 'Senior citizens',
  'legal-aid-and-documentation': 'Legal aid and documentation',
  'gaushala': 'Gaushala and cattle protection',
  'stray-animal-care': 'Stray animal care',
  'water-and-environment': 'Water, trees and environment',
  'community-buildings': 'Community buildings and shelter',
  'yatra-sahayata': 'Assisted pilgrimage (Yatra Sahayata)',
  'nri-and-overseas-yatra': 'NRI and overseas devotee yatra',
  'festival-immersion-for-visitors': 'Festival immersion for visitors',
  'festivals-and-community': 'Festivals and community celebration',
  'heritage-and-crafts': 'Heritage, crafts and artisans',
  'disaster-rescue-and-relief': 'Disaster rescue and relief',
  'antim-sanskar': 'Dignity in last rites'
};

function keys() {
  const id = (process.env.RAZORPAY_KEY_ID || '').trim();
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!id || !secret) return null;
  // Never let test keys run on the public site: donors would see a practice payment.
  if (process.env.VERCEL_ENV === 'production' && !id.startsWith('rzp_live_')) {
    console.error('RAZORPAY_KEY_ID in Production is not a live key');
    return null;
  }
  return { id, secret };
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    return b && typeof b === 'object' ? b : null;
  } catch (e) {
    return null;
  }
}

async function razorpay(k, method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: {
      'Authorization': 'Basic ' + Buffer.from(k.id + ':' + k.secret).toString('base64'),
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error((data.error && data.error.description) || 'Razorpay error ' + r.status);
    err.status = r.status;
    throw err;
  }
  return data;
}

module.exports = { MIN_RUPEES, MAX_RUPEES, PROGRAMMES, keys, send, readBody, razorpay };
