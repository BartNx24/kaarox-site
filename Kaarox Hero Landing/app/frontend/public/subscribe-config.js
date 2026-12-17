// Public Firebase web configuration. Never put payment API secrets here.
export const firebaseConfig = {
  apiKey: "AIzaSyBs7pRnnJKpY39oQ-8TUaTSi_3ZgYfnt8s",
  authDomain: "nexus-601bd.firebaseapp.com",
  projectId: "nexus-601bd",
  appId: "1:873657897341:web:f071a476f9372e3b523c14"
};
export const functionsRegion = "europe-west1";
export const appCheckSiteKey = "6LcAZkYuAAAAAMwiKU-5bo7Pv1W3Lf_X4iVDj6uP";
export const webAuthEnabled = true;
export const webPhoneAuthEnabled = true;
// Preserve the existing Sandbox mode. Do not enable the Live pilot yet.
export const sandboxMode = true;
export const paypalSandboxEnabled = true;
export const paypalLiveEnabled = false;
// Legacy checkout remains disabled.
export const checkoutEnabled = false;
