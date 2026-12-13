import {firebaseConfig, functionsRegion, checkoutEnabled, sandboxMode} from './subscribe-config.js';
const $ = id => document.getElementById(id);
let lang = 'en';
let auth, api, sdk, busy = false;
const requestedPlan = new URL(location.href).searchParams.get('plan');
if (['basic', 'standard', 'premium'].includes(requestedPlan)) {
  const selected = document.querySelector(`input[name="plan"][value="${requestedPlan}"]`);
  if (selected) selected.checked = true;
}
const setStatus = (en, fr = en) => { $('status').textContent = lang === 'fr' ? fr : en; };
const orderFromUrl = () => new URL(location.href).searchParams.get('order');
function savedOrder(){ return orderFromUrl() || localStorage.getItem('kaaroxWebOrder') || ''; }
function render(){
  const user = auth?.currentUser;
  $('login').hidden = !!user; $('account').hidden = !user;
  $('accountEmail').textContent = user?.email || '';
  $('signin').disabled = !api || busy;
  $('pay').disabled = !api || !user || busy || !!savedOrder();
  $('check').disabled = !api || !user || busy || !savedOrder();
}
$('lang').onclick=()=>{ lang=lang==='en'?'fr':'en';document.documentElement.lang=lang;$('lang').textContent=lang==='en'?'FR':'EN';document.querySelectorAll('[data-en]').forEach(el=>{el.textContent=el.dataset[lang]}); if(!api)setStatus('Checkout is not configured yet.','Le paiement n’est pas encore configuré.');};
async function run(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){setStatus(e.message||'Request failed.');}finally{busy=false;render();}}
$('login').onsubmit=e=>{e.preventDefault();run(async()=>{await sdk.signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';setStatus('Signed in.','Connexion réussie.');});};
$('signout').onclick=()=>run(async()=>{await sdk.signOut(auth);setStatus('Signed out.','Déconnexion réussie.');});
function clearOrder(){localStorage.removeItem('kaaroxWebOrder');const u=new URL(location.href);u.searchParams.delete('order');history.replaceState(null,'',u);location.reload();}
$('pay').onclick=()=>run(async()=>{const plan=document.querySelector('[name=plan]:checked').value;const {data}=await api.start({plan,language:lang.toUpperCase()});localStorage.setItem('kaaroxWebOrder',data.orderId);if(data.redirectUrl){location.assign(data.redirectUrl);}else{setStatus('Existing payment found. Check its status.','Un paiement existe déjà. Vérifiez son statut.');}});
$('check').onclick=()=>run(async()=>{const {data}=await api.check({orderId:savedOrder()}); if(['paid','sandbox_paid','failed'].includes(data.status)){const msg=data.status==='paid'?'Payment verified.':data.status==='sandbox_paid'?'Sandbox payment verified. No real subscription activated.':'Payment failed.';setStatus(msg);localStorage.removeItem('kaaroxWebOrder');const u=new URL(location.href);u.searchParams.delete('order');history.replaceState(null,'',u);render();}else{setStatus('Payment is pending. Check again later.','Paiement en attente. Vérifiez à nouveau.');}});
if(checkoutEnabled && !Object.values(firebaseConfig).includes('REPLACE_ME')){
  try{
    const [appSdk, authSdk, functionsSdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js')]);
    sdk=authSdk;const app=appSdk.initializeApp(firebaseConfig);auth=sdk.getAuth(app);const functions=functionsSdk.getFunctions(app,functionsRegion);api={start:functionsSdk.httpsCallable(functions,'createKaaroxWebCheckout'),check:functionsSdk.httpsCallable(functions,'checkKaaroxWebCheckout')};sdk.onAuthStateChanged(auth,()=>{render();});setStatus(sandboxMode?'TEST MODE — no real payment or subscription.':'Sign in to continue.',sandboxMode?'MODE TEST — aucun paiement ni abonnement réel.':'Connectez-vous pour continuer.');render();
  }catch(e){setStatus('Checkout setup error.');}
}
