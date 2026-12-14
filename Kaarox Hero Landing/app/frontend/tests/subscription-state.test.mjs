import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
// Load a browser ES module without changing the site's package.json.
const source = await readFile(
  new URL("../public/subscription-state.js", import.meta.url),
  "utf8",
);
const { classifySubscription: classify } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);
const uid = "customer-1",
  now = Date.UTC(2026, 11, 15),
  day = 86400000;
const valid = {
  uid,
  ownerUid: uid,
  isActive: true,
  subscriptionActive: true,
  subscriptionStatus: "active",
};
const free = { ...valid, plan: "free" };
const apple = {
  ...valid,
  plan: "standard",
  billingCycle: "monthly",
  store: "apple",
  environment: "Production",
  subscriptionEndDate: { toMillis: () => now + day },
  appleAutoRenewStatus: 1,
};
const google = {
  ...valid,
  plan: "premium",
  billingCycle: "annual",
  store: "google",
  environment: "production",
  subscriptionEndDate: { seconds: (now + day) / 1000 },
  autoRenewEnabled: false,
  googleSubscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
};
const paypal = {
  ...valid,
  plan: "basic",
  billingCycle: "monthly",
  store: "paypal",
  source: "paypal_web",
  environment: "production",
  productId: "kaarox_web_basic_monthly",
  paypalOrderId: "ORDER12345678",
  paypalCaptureId: "CAPTURE12345678",
  transactionId: "CAPTURE12345678",
  autoRenewEnabled: false,
  subscriptionEndDate: now + day,
  verifiedAt: now - day,
};
const expired = {
  ...apple,
  subscriptionEndDate: now - day,
  isActive: false,
  subscriptionActive: false,
  subscriptionStatus: "expired",
  sharingCleanupComplete: true,
};
const trial = {
  ...valid,
  plan: "trial",
  billingCycle: "trial",
  subscriptionStatus: undefined,
  trialEndDate: now + day,
};
const checks = [
  ["free", free, "free", true],
  ["active Apple", apple, "active", false],
  ["active Google", google, "active", false],
  ["active PayPal", paypal, "active", false],
  ["trial", trial, "active", false],
  ["expired trial", { ...trial, trialEndDate: now - day }, "ended", false],
  ["missing", null, "unknown", false],
  ["wrong owner", { ...apple, ownerUid: "different" }, "unknown", false],
  ["different UID", { ...apple, uid: "different" }, "unknown", false],
  ["unknown plan", { ...apple, plan: "other" }, "unknown", false],
  [
    "expired awaiting cleanup",
    { ...apple, subscriptionEndDate: now - day },
    "ended",
    false,
  ],
  ["expired cleaned", expired, "ended", true],
  [
    "Google recoverable state",
    {
      ...google,
      subscriptionEndDate: now - day,
      isActive: false,
      subscriptionActive: false,
      subscriptionStatus: "expired",
      sharingCleanupComplete: true,
    },
    "ended",
    false,
  ],
  [
    "Google expired and cleaned",
    {
      ...google,
      subscriptionEndDate: now - day,
      isActive: false,
      subscriptionActive: false,
      subscriptionStatus: "expired",
      sharingCleanupComplete: true,
      googleSubscriptionState: "SUBSCRIPTION_STATE_EXPIRED",
    },
    "ended",
    true,
  ],
  [
    "Sandbox PayPal rejected",
    { ...paypal, environment: "sandbox" },
    "review",
    false,
  ],
  ["Google test record", { ...google, environment: "test" }, "test", false],
  [
    "malformed PayPal identity",
    { ...paypal, transactionId: "OTHER1234567" },
    "review",
    false,
  ],
  ["pending", { ...paypal, subscriptionStatus: "on_hold" }, "pending", false],
  [
    "review grant",
    {
      ...valid,
      plan: "premium",
      reviewAccess: true,
      source: "app_review_demo",
    },
    "review",
    false,
  ],
  [
    "invalid expiration",
    { ...apple, subscriptionEndDate: "bad" },
    "review",
    false,
  ],
  [
    "free cleanup pending",
    { ...free, sharingCleanupPending: true },
    "free",
    false,
  ],
  [
    "partial refund",
    { ...paypal, subscriptionStatus: "refund_review" },
    "pending",
    false,
  ],
  [
    "refunded PayPal awaiting cleanup",
    {
      ...paypal,
      isActive: false,
      subscriptionActive: false,
      subscriptionStatus: "refunded",
    },
    "ended",
    false,
  ],
  [
    "refunded PayPal cleaned",
    {
      ...paypal,
      isActive: false,
      subscriptionActive: false,
      subscriptionStatus: "refunded",
      sharingCleanupComplete: true,
    },
    "ended",
    true,
  ],
  ["missing paid flags", { ...apple, isActive: undefined }, "review", false],
  [
    "expiry at boundary",
    { ...apple, subscriptionEndDate: now },
    "ended",
    false,
  ],
];
for (const [name, data, state, canPurchase] of checks) {
  const actual = classify(data, uid, now);
  assert.equal(actual.state, state, name);
  assert.equal(actual.canPurchase, canPurchase, name);
}
assert.equal(classify(apple, uid, now).renewal, true);
assert.equal(
  classify({ ...apple, appleAutoRenewStatus: 0 }, uid, now).renewal,
  false,
);
assert.equal(
  classify({ ...apple, appleAutoRenewStatus: undefined }, uid, now).renewal,
  null,
);
assert.equal(classify(google, uid, now).renewal, false);
assert.equal(classify(paypal, uid, now).renewal, false);
console.log(
  `PASS: ${checks.length} subscription classification cases and 5 renewal checks.`,
);
