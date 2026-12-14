// Read-only display and conservative checkout eligibility. The backend must
// independently check eligibility before creating/capturing a Live order.
const paid = ['basic','standard','premium'];
const ended = ['expired','revoked','refunded','reversed','inactive','cancelled','canceled'];
const held = ['pending','on_hold','paused','refund_review','dispute_review','partially_refunded','suspended'];
const normalize = v => typeof v === 'string' ? v.trim().toLowerCase() : '';
function millis(v) {
  if (v == null || v === '') return null;
  const n = typeof v?.toMillis === 'function' ? v.toMillis() :
    typeof v?.seconds === 'number' ? v.seconds*1000 :
    typeof v === 'number' ? v : Date.parse(v);
  return Number.isFinite(n) && n > 0 && n <= 8640000000000000 ? n : null;
}
export function classifySubscription(data, uid, now = Date.now()) {
  const unknown = {state:'unknown',plan:null,period:null,provider:null,end:null,renewal:null,canPurchase:false};
  if (!data || !uid || data.ownerUid !== uid || (data.uid != null && data.uid !== uid)) return unknown;
  const plan = normalize(data.plan), period = normalize(data.billingCycle || data.type);
  if (!['free','trial',...paid].includes(plan)) return unknown;
  const raw = normalize(data.store || data.provider);
  const provider = ['apple','app_store','appstore','ios'].includes(raw) ? 'apple' :
    ['google','google_play','play_store','android'].includes(raw) ? 'google' : raw === 'paypal' ? 'paypal' : null;
  const end = millis(data.subscriptionEndDate ?? data.expiresAt ?? data.expirationDate ?? data.trialEndDate);
  const status = normalize(data.subscriptionStatus || data.status);
  const activeFlags = data.isActive === true && data.subscriptionActive === true;
  const inactiveFlags = data.isActive === false && data.subscriptionActive === false;
  const base = {...unknown,plan,period:period || null,provider,end,renewal:provider === 'apple' ? ([0,1].includes(data.appleAutoRenewStatus) ? data.appleAutoRenewStatus === 1 : null) : (provider && typeof data.autoRenewEnabled === 'boolean' ? data.autoRenewEnabled : null)};
  if (data.reviewAccess === true) return {...base,state:'review',renewal:null};
  if (provider === 'paypal') {
    // Same identity contract as the Stage 4 mobile/backend helper. Never
    // recognize a simulated payment as real paid access.
    if (data.source !== 'paypal_web' || data.environment !== 'production' || data.uid !== uid || !paid.includes(plan) || !['monthly','annual'].includes(period) || data.productId !== `kaarox_web_${plan}_${period}` || data.autoRenewEnabled !== false || !/^[A-Z0-9]{10,32}$/.test(data.paypalOrderId || '') || !/^[A-Z0-9]{10,32}$/.test(data.paypalCaptureId || '') || data.transactionId !== data.paypalCaptureId || !millis(data.verifiedAt) || !end) return {...base,state:'review',renewal:null};
  }
  if (['sandbox','test'].includes(normalize(data.environment))) return {...base,state:'test',renewal:null};
  if (held.includes(status)) return {...base,state:'pending'};
  if (plan === 'free') {
    if (!activeFlags || (status && status !== 'active') || (end && end <= now)) return {...base,state:'review'};
    return {...base,state:'free',provider:null,period:null,end:null,renewal:null,canPurchase:data.sharingCleanupPending !== true};
  }
  if (plan === 'trial') {
    if (!end) return {...base,state:'review',renewal:null};
    if (activeFlags && (!status || status === 'active') && end > now) return {...base,state:'active',provider:null,renewal:false};
    if (end <= now || (inactiveFlags && ended.includes(status))) return {...base,state:'ended',provider:null,renewal:false};
    return {...base,state:'review',renewal:null};
  }
  if (!provider || !end || !['monthly','annual','yearly'].includes(period)) return {...base,state:'review'};
  if (activeFlags && (!status || status === 'active') && end > now) return {...base,state:'active'};
  if (end <= now || (inactiveFlags && ended.includes(status))) {
    // Mirror the conservative Stage 5 replacement gate. Expiration alone is
    // not proof that an Apple/Google renewal or sharing cleanup has finished.
    const canPurchase = inactiveFlags && ['expired','revoked','refunded','reversed','inactive'].includes(status) && data.sharingCleanupComplete === true && data.sharingCleanupPending !== true && (end <= now || ['revoked','refunded','reversed'].includes(status)) && (provider !== 'google' || ['SUBSCRIPTION_STATE_EXPIRED','SUBSCRIPTION_STATE_CANCELED'].includes(data.googleSubscriptionState));
    return {...base,state:'ended',canPurchase};
  }
  return {...base,state:'review'};
}
