// Public Firebase web configuration.
// Never place payment API secrets here.

export const firebaseConfig = {
  apiKey: "AIzaSyBs7pRnnJKpY39oQ-8TUaTSi_3ZgYfnt8s",
  authDomain: "nexus-601bd.firebaseapp.com",
  projectId: "nexus-601bd",
  appId: "1:873657897341:web:f071a476f9372e3b523c14"
};

// Firebase Functions region
export const functionsRegion = "europe-west1";

// Firebase App Check
export const appCheckSiteKey = "6LcAZkYuAAAAAMwiKU-5bo7Pv1W3Lf_X4iVDj6uP";

// Payment environment
export const sandboxMode = true;

// Website authentication
export const webAuthEnabled = true;

// Phone authentication
export const webPhoneAuthEnabled = false;

// PayPal Sandbox checkout
export const paypalSandboxEnabled = false;

// Keep legacy checkout disabled
export const checkoutEnabled = false;