// Public Firebase web configuration only. Never place payment API secrets here.
export const firebaseConfig = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME",
  projectId: "REPLACE_ME",
  appId: "REPLACE_ME"
};
export const functionsRegion = "us-central1";
// Enable only after deploying backend to a sandbox Firebase project and testing.
export const checkoutEnabled = false;
export const sandboxMode = true;
