import { classifySubscription } from './subscription-state.js?v=20261215-1';
// Load public configuration only after the checkout interface is initialized.
let config = {};
// Mode comes only from deployed configuration, never from return URLs.
const liveMode=()=>config.sandboxMode===false;
const liveEnabled=()=>liveMode()&&config.paypalLiveEnabled===true&&config.paypalSandboxEnabled===false;
const checkoutMode=()=>liveEnabled()?'Live':config.sandboxMode===true&&config.paypalSandboxEnabled===true&&config.paypalLiveEnabled!==true?'Sandbox':null;
const orderIdOK=id=>typeof id==='string'&&/^[A-Z0-9]{10,32}$/.test(id);
const returnNames=()=>liveMode()?['paypalLiveReturn','paypalLiveCancel']:['paypalReturn','paypalCancel'];
const returnMismatch=()=>{const q=new URL(location.href).searchParams;return (liveMode()?['paypalReturn','paypalCancel']:['paypalLiveReturn','paypalLiveCancel']).some(k=>q.has(k));};
const returnConflict=()=>{const q=new URL(location.href).searchParams;const [r,c]=returnNames();return returnMismatch()||(q.has(r)&&q.has(c));};
const $ = id => document.getElementById(id);
const plans = Object.freeze({basic:{monthly:9,annual:81,discount:25},standard:{monthly:19,annual:171,discount:25},premium:{monthly:39,annual:257.40,discount:45}});
let lang='en', auth, sdk, api, phoneCall, busy=false, authReady=false;
let autoCheckedReturn=false;
let paymentFeedback=null;
// Results are scoped to the signed-in account and never inferred from redirect flags.
function setPaymentFeedback(state,uid=null,details=null){
  if(uid && auth?.currentUser?.uid!==uid)return;
  paymentFeedback={state,uid,details};renderPaymentFeedback();
  if(state!=='verifying')$('paymentResult').focus?.();
}
function renderPaymentFeedback(){
  const uid=auth?.currentUser?.uid||null;
  if(paymentFeedback?.uid && paymentFeedback.uid!==uid)paymentFeedback=null;
  const result=paymentFeedback;
  $('paymentResult').hidden=!result;
  if(!result)return;
  const messages={
    signin:[t('Sign in to verify your payment','Connectez-vous pour vérifier votre paiement'),t('You returned from PayPal. Sign in to the same Kaarox account to verify the result.','Vous êtes revenu de PayPal. Connectez-vous au même compte Kaarox pour vérifier le résultat.')],
    verifying:[t('Verifying your payment…','Vérification de votre paiement…'),liveMode()?t('Kaarox is verifying your real PayPal payment.','Kaarox vérifie votre paiement réel PayPal.'):t('Please keep this page open while Kaarox checks your PayPal test payment.','Gardez cette page ouverte pendant la vérification de votre paiement test PayPal.')],
    success:liveMode()?[t('Membership activated!','Abonnement activé !'),t('Your real PayPal payment and active Kaarox membership have been verified.','Votre paiement réel PayPal et votre abonnement Kaarox actif ont été vérifiés.')]:[t('Test payment successful!','Paiement test réussi !'),t('Your PayPal test payment has been confirmed. Thank you! No real money was charged and no real Kaarox membership was activated.','Votre paiement test PayPal a été confirmé. Merci ! Aucun montant réel n’a été débité et aucun abonnement Kaarox réel n’a été activé.')],
    paid_review:[t('Payment received — access not yet confirmed','Paiement reçu — accès non confirmé'),t('Do not pay again. Kaarox has confirmed the payment but access is not yet confirmed. Check again or contact support with your order reference.','Ne payez pas à nouveau. Kaarox a confirmé le paiement, mais pas encore votre accès. Vérifiez à nouveau ou contactez le support avec la référence.')],
    refunded:[t('Refund or reversal recorded','Remboursement ou annulation enregistré'),t('PayPal reported a refund or reversal, which may be partial. Check your membership and contact support for assistance.','PayPal a signalé un remboursement ou une annulation, éventuellement partiel. Vérifiez votre abonnement et contactez le support.')],
    pending:[t('Payment pending','Paiement en attente'),liveMode()?t('PayPal has not confirmed completion. You can leave this page. Do not pay again; check this order later.','PayPal n’a pas confirmé le paiement. Vous pouvez quitter cette page. Ne payez pas à nouveau ; vérifiez cette commande plus tard.'):t('PayPal has not confirmed completion. Do not start another payment. Use the existing payment check to continue.','PayPal n’a pas confirmé la finalisation. Ne lancez pas un autre paiement. Vérifiez le paiement existant pour continuer.')],
    failed:[t('Payment unsuccessful','Paiement non abouti'),liveMode()?t('PayPal has reported an unsuccessful payment. Contact support before attempting another purchase.','PayPal a signalé un échec de paiement. Contactez le support avant un nouvel achat.'):t('This test payment is not confirmed as successful. No membership was activated. Check your PayPal account before trying again.','Ce paiement test n’est pas confirmé comme réussi. Aucun abonnement n’a été activé. Vérifiez votre compte PayPal avant de réessayer.')],
    cancelled:[t('Checkout cancelled','Paiement interrompu'),t('You left the PayPal checkout. This does not confirm that a payment was cancelled or refunded. Check any existing payment before starting another.','Vous avez quitté le paiement PayPal. Cela ne confirme ni l’annulation ni le remboursement d’un paiement. Vérifiez tout paiement existant avant d’en lancer un autre.')],
    unverified:[t('Payment could not be verified','Paiement non vérifié'),t('We could not confirm the result. Do not pay again yet. Check your existing payment or contact Kaarox support.','Nous n’avons pas pu confirmer le résultat. Ne payez pas à nouveau. Vérifiez votre paiement existant ou contactez le support Kaarox.')]
  };
  const [title,body]=messages[result.state];
  $('paymentResult').dataset.state=result.state;$('paymentResultTitle').textContent=title;$('paymentResultText').textContent=body;
  const d=result.details;const hasOrder=!!d?.orderId;
  $('paymentResultDetails').hidden=!hasOrder;$('paymentResultOrder').textContent=hasOrder?d.orderId:'';
  const hasPlan=!!d?.plan,hasAmount=!!d?.amount;
  $('paymentResultPlanLabel').hidden=$('paymentResultPlan').hidden=!hasPlan;
  $('paymentResultAmountLabel').hidden=$('paymentResultAmount').hidden=!hasAmount;
  $('paymentResultPlan').textContent=hasPlan?`${d.plan[0].toUpperCase()+d.plan.slice(1)} · ${d.period==='annual'?t('Annual','Annuel'):t('Monthly','Mensuel')}`:'';
  $('paymentResultAmount').textContent=hasAmount?`${money(Number(d.amount))} USD`:'';
  $('paymentResultCheck').hidden=!uid||!api||returnConflict()||!orderIdOK(savedOrder())||!['pending','cancelled','unverified','paid_review'].includes(result.state);
  $('paymentResultCheck').disabled=busy;
  $('paymentResultHome').hidden=result.state!=='success';
  $('paymentResultDismiss').hidden=['verifying','signin','pending','unverified','paid_review'].includes(result.state);
}
function verifiedDetails(data,id){
  // Only display amounts and plans returned by the authenticated backend.
  const result={orderId:id};
  if(data?.orderId===id && Object.hasOwn(plans,data.plan) && ['monthly','annual'].includes(data.period)){
    result.plan=data.plan;result.period=data.period;
    if(data.currency==='USD' && typeof data.value==='string' && /^\d+\.\d{2}$/.test(data.value))result.amount=data.value;
  }
  return result;
}
$('paymentResultCheck').onclick=()=>{if(!$('paymentResultCheck').disabled&&!$('paymentResultCheck').hidden)$('check').onclick();};
$('paymentResultDismiss').onclick=()=>{paymentFeedback=null;renderPaymentFeedback();};
let firestoreSdk, firestore, subscriptionData=null, subscriptionUid=null, subscriptionPhase='idle', subscriptionRequest=0, subscriptionRefreshing=false;
const SUBSCRIPTION_READ_TIMEOUT_MS=12000;
const currentSubscription=()=>subscriptionPhase==='ready' && subscriptionUid===auth?.currentUser?.uid ? classifySubscription(subscriptionData,subscriptionUid) : {state:subscriptionPhase,canPurchase:false};
// A timed-out read must never authorize payment, even if it resolves later.
function readWithDeadline(promise,ms){
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Subscription check timed out')),ms);})]).finally(()=>clearTimeout(timer));
}
async function refreshSubscription(user=auth?.currentUser,{background=false}={}){
  if(background && (busy||subscriptionRefreshing||!user))return false;
  const request=++subscriptionRequest;
  const sameAccount=!!user && subscriptionUid===user.uid;
  // Retain the verified display during a refresh of the same account. Never
  // retain another account's record. A checkout still performs its own read.
  if(!sameAccount || !['ready','error'].includes(subscriptionPhase)){
    subscriptionData=null;subscriptionPhase=user?'loading':'idle';
  }
  subscriptionUid=user?.uid||null;subscriptionRefreshing=!!user;render();
  if(!user)return false;
  try {
    if(!firestore || !firestoreSdk)throw Error('Firestore unavailable');
    const snap=await readWithDeadline(firestoreSdk.getDocFromServer(firestoreSdk.doc(firestore,'SubscriptionEntitlements',user.uid)),SUBSCRIPTION_READ_TIMEOUT_MS);
    if(request!==subscriptionRequest || auth?.currentUser?.uid!==user.uid)return false;
    subscriptionData=snap.exists()?snap.data():null;subscriptionPhase='ready';
    // Webhook/recovery may activate access while the customer is away. A fresh
    // matching canonical entitlement is sufficient to confirm activation.
    const stored=liveMode()&&!busy&&!returnConflict()&&orderKey()?localStorage.getItem(orderKey()):null;
    if(orderIdOK(stored)&&currentSubscription().state==='active'&&currentSubscription().provider==='paypal'&&subscriptionData?.paypalOrderId===stored){
      clearOrder();paymentFeedback={state:'success',uid:user.uid,details:{orderId:stored}};
    }
  } catch(e) {
    if(request!==subscriptionRequest || auth?.currentUser?.uid!==user.uid)return false;
    // Preserve the last displayed store-management information, but never
    // permit a new checkout on a failed or timed-out read.
    subscriptionPhase='error';console.warn('Subscription lookup failed:',e.code||'unknown');
  } finally {
    if(request===subscriptionRequest && auth?.currentUser?.uid===user.uid){subscriptionRefreshing=false;render();}
  }
  return request===subscriptionRequest && auth?.currentUser?.uid===user.uid && currentSubscription().canPurchase===true;
}
// A failed refresh may still show the last known plan for the same account,
// clearly labelled unavailable. Its eligibility is always false.
function displayedSubscription(){
  if(subscriptionPhase==='error' && subscriptionUid===auth?.currentUser?.uid && subscriptionData){
    return {...classifySubscription(subscriptionData,subscriptionUid),state:'error',canPurchase:false};
  }
  return currentSubscription();
}
// Keep store-managed subscriptions on their original payment provider.
function storeManaged(s){
  return ['basic','standard','premium'].includes(s.plan) && ['apple','google'].includes(s.provider) && !s.canPurchase && ['active','pending','review','ended','error'].includes(s.state);
}
function renderStoreManagement(user,s){
  const locked=!!user && storeManaged(s);
  $('storeManagement').hidden=!locked;
  $('planOptions').hidden=locked;
  $('changeStorePlan').disabled=true;
  const link=$('manageStoreSubscription');
  const apple=locked && s.provider==='apple';
  $('storeManagementTitle').textContent=!locked?'':apple?t('Managed by Apple','Géré par Apple'):t('Managed by Google Play','Géré par Google Play');
  $('storeManagementText').textContent=!locked?'':apple?t('Your subscription was purchased through the Apple App Store. To upgrade, downgrade or cancel your subscription, please manage it through Apple.','Votre abonnement a été acheté sur l’App Store. Pour changer d’offre ou résilier votre abonnement, gérez-le auprès d’Apple.'):t('Your subscription was purchased through Google Play. To upgrade, downgrade or cancel your subscription, please manage it through Google Play.','Votre abonnement a été acheté sur Google Play. Pour changer d’offre ou résilier votre abonnement, gérez-le auprès de Google Play.');
  link.textContent=!locked?'':apple?t('Manage Apple subscription','Gérer l’abonnement Apple'):t('Manage Google Play subscription','Gérer l’abonnement Google Play');
  if(locked)link.href=apple?'https://apps.apple.com/account/subscriptions':'https://play.google.com/store/account/subscriptions';
  else link.removeAttribute('href');
}
// Read-only pilot diagnostic. This result is not an authorization to pay,
// and is intentionally independent of the existing Sandbox controls.
let eligibilityCall, pilotDiagnostic=null, pilotRequest=0;
const pilotReasons={
  CONFIRMED_FREE_RECORD:['Your Free account record passed the initial production eligibility check.','Votre compte gratuit a réussi la vérification initiale d’éligibilité.'],
  ENTITLEMENT_MISSING:['Your subscription record is missing. Restore purchases in the Kaarox app if you have a store subscription, or contact support to recover your account. Do not delete other records.','Votre dossier d’abonnement est manquant. Restaurez vos achats dans Kaarox si vous avez un abonnement en boutique, ou contactez le support pour récupérer votre compte. Ne supprimez pas d’autres dossiers.'],
  ACTIVE_PAID_MEMBERSHIP:['You already have an active paid membership. Manage it with your original payment provider.','Vous avez déjà un abonnement payant actif. Gérez-le auprès de votre moyen de paiement d’origine.'],
  VERIFIED_EMAIL_REQUIRED:['A verified email account is required for the initial production pilot.','Un compte avec une adresse e-mail vérifiée est requis pour le test initial en production.'],
  VERIFIED_PHONE_REQUIRED:['A verified phone account is required. Sign in again or contact support.','Un compte téléphonique vérifié est requis. Reconnectez-vous ou contactez le support.'],
  PHONE_PILOT_NOT_ENABLED:['Your phone account is not enabled for the real payment pilot.','Votre compte téléphonique n’est pas autorisé pour le test de paiement réel.'],
  SIGN_IN_REQUIRED:['Sign in again to check eligibility.','Reconnectez-vous pour vérifier votre éligibilité.'],
  PROFILE_REVIEW_REQUIRED:['Your Kaarox profile needs verification. Contact support.','Votre profil Kaarox doit être vérifié. Contactez le support.'],
  ACCOUNT_RESTRICTED:['Your account is not currently eligible for checkout. Contact support.','Votre compte ne permet pas actuellement de payer. Contactez le support.'],
  ENTITLEMENT_REVIEW_REQUIRED:['Your subscription record needs review before a production purchase. Contact support.','Votre dossier d’abonnement doit être vérifié avant un paiement réel. Contactez le support.'],
  REVIEW_ACCESS:['This account has review access and is not eligible for the initial pilot.','Ce compte dispose d’un accès de vérification et ne peut pas participer au test initial.'],
  TRIAL_REVIEW_REQUIRED:['Your trial requires review before a production purchase.','Votre période d’essai doit être vérifiée avant un paiement réel.'],
  PROFILE_CONFLICT:['Your profile and subscription records disagree. Contact support to reconcile them.','Votre profil et votre dossier d’abonnement ne correspondent pas. Contactez le support.'],
  PAYMENT_HISTORY_REVIEW_REQUIRED:['Previous payment history requires verification before switching providers. Contact support.','Votre historique de paiement doit être vérifié avant de changer de fournisseur. Contactez le support.']
};
function renderPilotEligibility(user){
  $('pilotEligibility').hidden=!user;
  const d=pilotDiagnostic?.uid===user?.uid?pilotDiagnostic:null;
  $('checkPilotEligibility').disabled=!user||!eligibilityCall||d?.state==='loading';
  $('pilotEligibilityReason').hidden=true;$('pilotEligibilityReason').textContent='';
  let message;
  if(!eligibilityCall)message=t('Production eligibility service unavailable.','Service d’éligibilité au paiement réel indisponible.');
  else if(d?.state==='loading')message=t('Checking your account on the server…','Vérification de votre compte sur le serveur…');
  else if(d?.state==='error')message=t('The server check could not be completed. Retry or contact support.','La vérification serveur a échoué. Réessayez ou contactez le support.');
  else if(d?.state==='ready'){
    message=t(...(pilotReasons[d.reason]||["Account verification required.","Vérification du compte requise."]));
    $('pilotEligibilityReason').hidden=false;$('pilotEligibilityReason').textContent=t('Reference: ','Référence : ')+d.reason;
  }else message=t('Check your account to see the current eligibility result.','Vérifiez votre compte pour connaître son éligibilité actuelle.');
  $('pilotEligibilityStatus').textContent=message;
}
async function checkPilotEligibility(user=auth?.currentUser){
  const request=++pilotRequest;
  pilotDiagnostic=user&&eligibilityCall?{uid:user.uid,state:'loading'}:null;
  renderPilotEligibility(user);
  if(!pilotDiagnostic)return;
  try{
    const {data}=await readWithDeadline(eligibilityCall({}),SUBSCRIPTION_READ_TIMEOUT_MS);
    if(request!==pilotRequest||auth?.currentUser?.uid!==user.uid)return;
    if(!data||typeof data.eligibleForPilot!=='boolean'||!Object.hasOwn(pilotReasons,data.reason)||data.eligibleForPilot!==(data.reason==='CONFIRMED_FREE_RECORD'))throw Error('Invalid eligibility response');
    pilotDiagnostic={uid:user.uid,state:'ready',reason:data.reason};
  }catch(e){
    if(request!==pilotRequest||auth?.currentUser?.uid!==user.uid)return;
    pilotDiagnostic={uid:user.uid,state:'error'};
  }finally{
    if(request===pilotRequest&&auth?.currentUser?.uid===user.uid)render();
  }
  return request===pilotRequest&&auth?.currentUser?.uid===user.uid&&pilotDiagnostic?.state==='ready'&&pilotDiagnostic.reason==='CONFIRMED_FREE_RECORD';
}
$('checkPilotEligibility').onclick=()=>{if(!$('checkPilotEligibility').disabled)void checkPilotEligibility();};
function renderSubscription(user){
  renderPilotEligibility(user);
  $('currentSubscription').hidden=!user;
  const s=displayedSubscription();
  renderStoreManagement(user,s);
  if(!user)return;
  const planNames={free:t('Free','Gratuit'),trial:t('Trial','Essai'),basic:'Basic',standard:'Standard',premium:'Premium'};
  const labels={loading:t('Checking…','Vérification…'),error:t('Unavailable','Indisponible'),unknown:t('Not confirmed','Non confirmé'),idle:t('Checking…','Vérification…'),free:t('Free access','Accès gratuit'),active:t('Active','Actif'),ended:t('Ended','Terminé'),pending:t('Pending / on hold','En attente / suspendu'),review:t('Needs review','À vérifier'),test:t('Test record','Dossier de test')};
  $('currentPlanLabel').textContent=s.state==='ended'?t('Previous plan','Offre précédente'):['review','test','pending'].includes(s.state)?t('Recorded plan','Offre enregistrée'):t('Current plan','Offre actuelle');
  $('currentPlan').textContent=planNames[s.plan]||'—';
  $('currentState').textContent=labels[s.state]||labels.unknown;$('currentState').dataset.state=s.state;
  $('subscriptionDetails').hidden=!s.plan;
  $('currentProvider').textContent=({apple:'Apple App Store',google:'Google Play',paypal:'PayPal'})[s.provider]||'—';
  $('currentPeriod').textContent=s.period==='monthly'?t('Monthly','Mensuel'):['annual','yearly'].includes(s.period)?t('Annual','Annuel'):s.plan==='trial'?t('Trial','Essai'): '—';
  $('currentPlanMeta').hidden=!s.provider||!s.period;
  $('currentPlanMeta').textContent=!s.provider||!s.period?'':`${$('currentPeriod').textContent} · ${$('currentProvider').textContent}`;
  $('currentEnd').textContent=s.end?new Intl.DateTimeFormat(lang==='fr'?'fr-FR':'en-GB',{dateStyle:'long'}).format(new Date(s.end)):'—';
  $('currentRenewal').textContent=s.renewal===true?t('Enabled','Activé'):s.renewal===false?t('No','Non'):s.plan==='free'?'—':t('Not confirmed','Non confirmé');
  let note;
  if(s.state==='loading'||s.state==='idle')note=t('Checking your Kaarox membership securely…','Vérification sécurisée de votre abonnement Kaarox…');
  else if(s.canPurchase)note=liveMode()?t('Real checkout is restricted to authorized first-purchase pilot accounts.','Le paiement réel est réservé aux comptes autorisés pour un premier achat.'):t('You can select a plan for a Sandbox test. No real membership will be activated.','Vous pouvez choisir une offre pour un test Sandbox. Aucun abonnement réel ne sera activé.');
  else if(s.state==='active')note=s.provider==='apple'||s.provider==='google'?t('You already have an active subscription. Manage it with your original payment provider. New checkout is disabled.','Vous avez déjà un abonnement actif. Gérez-le auprès du fournisseur d’origine. Tout nouveau paiement est désactivé.'):t('You already have active access. New checkout is disabled until your account is eligible.','Vous disposez déjà d’un accès actif. Tout nouveau paiement est désactivé tant que votre compte n’est pas éligible.');
  else if(s.state==='ended')note=t('Your previous access has ended. Checkout remains disabled until subscription reconciliation is complete. Refresh to check again.','Votre accès précédent est terminé. Le paiement reste désactivé jusqu’à la fin de la vérification. Actualisez pour réessayer.');
  else note=t('Your subscription could not be confirmed as eligible for checkout. Refresh or contact Kaarox support.','Votre abonnement ne peut pas être confirmé comme éligible au paiement. Actualisez ou contactez le support Kaarox.');
  if(subscriptionRefreshing && s.state!=='loading')note+=' '+t('Refreshing in the background…','Actualisation en arrière-plan…');
  $('subscriptionNotice').textContent=note;
  $('refreshSubscription').disabled=busy||subscriptionRefreshing;
}
$('refreshSubscription').onclick=()=>{if(!busy&&!subscriptionRefreshing)void refreshSubscription();};
let statusMessage=['Checkout is not configured yet.','Le paiement n’est pas encore configuré.'];
const params=new URL(location.href).searchParams;
for(const [name, allowed] of [['plan',Object.keys(plans)],['period',['monthly','annual']]]){
  const value=params.get(name);
  if(allowed.includes(value)) document.querySelector(`input[name="${name}"][value="${value}"]`).checked=true;
}
const selected=name=>document.querySelector(`input[name="${name}"]:checked`).value;
const t=(en,fr)=>lang==='fr'?fr:en;
// ISO region -> international calling code (shared codes are intentional).
const countryCodes = Object.freeze({"AC":"247","AD":"376","AE":"971","AF":"93","AG":"1","AI":"1","AL":"355","AM":"374","AO":"244","AR":"54","AS":"1","AT":"43","AU":"61","AW":"297","AX":"358","AZ":"994","BA":"387","BB":"1","BD":"880","BE":"32","BF":"226","BG":"359","BH":"973","BI":"257","BJ":"229","BL":"590","BM":"1","BN":"673","BO":"591","BQ":"599","BR":"55","BS":"1","BT":"975","BW":"267","BY":"375","BZ":"501","CA":"1","CC":"61","CD":"243","CF":"236","CG":"242","CH":"41","CI":"225","CK":"682","CL":"56","CM":"237","CN":"86","CO":"57","CR":"506","CU":"53","CV":"238","CW":"599","CX":"61","CY":"357","CZ":"420","DE":"49","DJ":"253","DK":"45","DM":"1","DO":"1","DZ":"213","EC":"593","EE":"372","EG":"20","EH":"212","ER":"291","ES":"34","ET":"251","FI":"358","FJ":"679","FK":"500","FM":"691","FO":"298","FR":"33","GA":"241","GB":"44","GD":"1","GE":"995","GF":"594","GG":"44","GH":"233","GI":"350","GL":"299","GM":"220","GN":"224","GP":"590","GQ":"240","GR":"30","GT":"502","GU":"1","GW":"245","GY":"592","HK":"852","HN":"504","HR":"385","HT":"509","HU":"36","ID":"62","IE":"353","IL":"972","IM":"44","IN":"91","IO":"246","IQ":"964","IR":"98","IS":"354","IT":"39","JE":"44","JM":"1","JO":"962","JP":"81","KE":"254","KG":"996","KH":"855","KI":"686","KM":"269","KN":"1","KP":"850","KR":"82","KW":"965","KY":"1","KZ":"7","LA":"856","LB":"961","LC":"1","LI":"423","LK":"94","LR":"231","LS":"266","LT":"370","LU":"352","LV":"371","LY":"218","MA":"212","MC":"377","MD":"373","ME":"382","MF":"590","MG":"261","MH":"692","MK":"389","ML":"223","MM":"95","MN":"976","MO":"853","MP":"1","MQ":"596","MR":"222","MS":"1","MT":"356","MU":"230","MV":"960","MW":"265","MX":"52","MY":"60","MZ":"258","NA":"264","NC":"687","NE":"227","NF":"672","NG":"234","NI":"505","NL":"31","NO":"47","NP":"977","NR":"674","NU":"683","NZ":"64","OM":"968","PA":"507","PE":"51","PF":"689","PG":"675","PH":"63","PK":"92","PL":"48","PM":"508","PN":"64","PR":"1","PS":"970","PT":"351","PW":"680","PY":"595","QA":"974","RE":"262","RO":"40","RS":"381","RU":"7","RW":"250","SA":"966","SB":"677","SC":"248","SD":"249","SE":"46","SG":"65","SH":"290","SI":"386","SJ":"47","SK":"421","SL":"232","SM":"378","SN":"221","SO":"252","SR":"597","SS":"211","ST":"239","SV":"503","SX":"1","SY":"963","SZ":"268","TA":"290","TC":"1","TD":"235","TG":"228","TH":"66","TJ":"992","TK":"690","TL":"670","TM":"993","TN":"216","TO":"676","TR":"90","TT":"1","TV":"688","TW":"886","TZ":"255","UA":"380","UG":"256","US":"1","UY":"598","UZ":"998","VA":"39","VC":"1","VE":"58","VG":"1","VI":"1","VN":"84","VU":"678","WF":"681","WS":"685","XK":"383","YE":"967","YT":"262","ZA":"27","ZM":"260","ZW":"263"});
function renderCountryCodes(){
  const select=$('countryCode'), previous=select.value || 'CD';
  const names=new Intl.DisplayNames([lang],{type:'region'});
  const preferred=['CD','AE'];
  const sorted=Object.keys(countryCodes).filter(code=>!preferred.includes(code)).sort((a,b)=>names.of(a).localeCompare(names.of(b),lang));
  select.replaceChildren(...[...preferred,...sorted].map(region=>{
    const option=document.createElement('option');
    option.value=region;option.textContent=`${names.of(region)} (+${countryCodes[region]})`;
    return option;
  }));
  select.value=Object.hasOwn(countryCodes,previous)?previous:'CD';
}
function internationalPhone(region, value){
  const code=countryCodes[region];
  if(!code)return null;
  let digits=value.trim().replace(/[\s().-]/g,'');
  if(digits.startsWith('+'))return /^\+[1-9]\d{7,14}$/.test(digits)&&digits.startsWith('+'+code)&&digits.length>code.length+1?digits:null;
  if(!/^\d+$/.test(digits))return null;
  // DRC and UAE commonly use a leading domestic trunk zero; omit it for E.164.
  // For other countries do not guess: some (e.g. Italy) retain a leading zero.
  if((region==='CD'||region==='AE')&&digits.startsWith('0'))digits=digits.slice(1);
  const full='+'+code+digits;
  return /^\+[1-9]\d{7,14}$/.test(full)?full:null;
}
const money=n=>new Intl.NumberFormat(lang==='fr'?'fr-FR':'en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}).format(n);
function setStatus(en,fr=en){statusMessage=[en,fr];$('status').textContent=t(...statusMessage);}
function orderKey(){return auth?.currentUser ? `kaaroxPayPal${liveMode()?'Live':'Sandbox'}Order:${config.firebaseConfig?.projectId}:${auth.currentUser.uid}` : null;}
function savedOrder(){const key=orderKey();if(!key)return '';const stored=localStorage.getItem(key);if(stored)return stored;const q=new URL(location.href).searchParams;return !returnConflict()&&q.get(returnNames()[0])==='1'&&orderIdOK(q.get('token'))?q.get('token'):'';}
function liveAttempt(){const key=orderKey();return liveMode()&&key?localStorage.getItem(key+':attempt'):null;}
function clearReturn(){const u=new URL(location.href);for(const p of ['order','token','PayerID','paypalReturn','paypalCancel','paypalLiveReturn','paypalLiveCancel'])u.searchParams.delete(p);history.replaceState(null,'',u);}
function clearOrder(){const key=orderKey();if(key){localStorage.removeItem(key);if(liveMode())localStorage.removeItem(key+':attempt');}clearReturn();}
function pilotReady(user){return !liveMode()||!!user&&pilotDiagnostic?.uid===user.uid&&pilotDiagnostic.state==='ready'&&pilotDiagnostic.reason==='CONFIRMED_FREE_RECORD';}
function canStart(user){return !!api&&!!user&&!busy&&!returnConflict()&&!savedOrder()&&!liveAttempt()&&currentSubscription().canPurchase&&pilotReady(user);}
function renderMode(){
 const live=liveMode();
 $('paymentModeLabel').textContent=live?t('PayPal Live · real payments (limited pilot)','PayPal Live · paiements réels (test limité)'):t('PayPal Sandbox — test payments only','PayPal Sandbox — paiements de test uniquement');
 $('paypalMethod').textContent=live?'PayPal':'PayPal (Sandbox)';
 $('paymentResultMode').textContent=live?t('PayPal · Live payment','PayPal · Paiement réel'):t('PayPal · Sandbox test','PayPal · Test Sandbox');
 $('paymentTerms').textContent=live?t('One payment in USD. No automatic renewal. Only authorized pilot accounts can pay.','Un paiement en USD. Sans renouvellement automatique. Seuls les comptes autorisés peuvent payer.'):t('One payment. No automatic renewal. USD. Live payments are not available yet.','Un seul paiement. Sans renouvellement automatique. En USD. Les paiements réels ne sont pas encore disponibles.');
 $('pilotNote').textContent=live?t('Read-only account check. A successful check does not guarantee pilot access.','Vérification en lecture seule. Un résultat positif ne garantit pas l’accès au test.'):t('Read-only account check. Live payments are not available yet.','Vérification du compte en lecture seule. Les paiements réels ne sont pas encore disponibles.');
 $('pay').textContent=live?t('Continue with PayPal — real payment','Continuer avec PayPal — paiement réel'):t('Continue with PayPal (test)','Continuer avec PayPal (test)');
 $('check').textContent=live?t('Complete / check existing PayPal payment','Finaliser / vérifier le paiement PayPal existant'):t('Complete / check PayPal test payment','Finaliser / vérifier le paiement test');
 $('discard').hidden=live;
}
function render(){
  const period=selected('period'), plan=selected('plan'), annual=period==='annual', phone=selected('authMethod')==='phone',user=authReady?auth?.currentUser:null;
  for(const [id,p] of Object.entries(plans)){
    $(id+'Price').textContent=money(p[period]);$(id+'Period').textContent=annual?t(' / year',' / an'):t(' / 30 days',' / 30 jours');
    $(id+'Saving').hidden=!annual;$(id+'Saving').textContent=t(`Save ${p.discount}%`,`Économisez ${p.discount} %`);
  }
  renderMode();
  renderSubscription(user);
  const membership=displayedSubscription();
  for(const id of Object.keys(plans)){
    const marker=$(id+'Current'), isCurrent=!!user&&membership.state==='active'&&membership.plan===id;
    marker.hidden=!isCurrent;marker.textContent=t('Current plan','Offre actuelle');marker.closest('.plan').dataset.current=String(isCurrent);
  }
  $('billingSummary').textContent=user&&storeManaged(membership)?t('Your plan is managed by your original app store. Website plan changes are unavailable.','Votre offre est gérée par la boutique d’origine. Les changements d’offre sur le site sont indisponibles.'):t(`Selected: ${plan} · ${money(plans[plan][period])} USD · ${annual?'365 days':'30 days'}`,`Sélection : ${plan} · ${money(plans[plan][period])} USD · ${annual?'365 jours':'30 jours'}`);
  $('authChoices').hidden=!!user;$('login').hidden=!!user||phone;$('phoneLogin').hidden=!!user||!phone;$('account').hidden=!user;
  $('accountEmail').textContent=user?.email||user?.phoneNumber||'';
  $('signin').disabled=!authReady||busy;$('phoneSignin').disabled=!authReady||!phoneCall||busy;
  $('phoneNotice').hidden=!!phoneCall;$('signout').disabled=busy;
  $('pay').disabled=!canStart(user);$('check').disabled=!api||!user||busy||returnConflict()||!orderIdOK(savedOrder());$('discard').disabled=liveMode()||returnConflict()||!user||busy||!savedOrder();
  $('checkoutAvailability').textContent=busy?t('A request is in progress. Please keep this page open.','Une demande est en cours. Gardez cette page ouverte.'):!authReady?t('Connecting to Kaarox…','Connexion à Kaarox…'):!user?t('Sign in to continue.','Connectez-vous pour continuer.'):returnConflict()?t('This return belongs to a different payment environment or is ambiguous. Contact support before paying again.','Ce retour correspond à un autre environnement ou est ambigu. Contactez le support avant de payer.'):savedOrder()?t('Check your existing payment before starting another.','Vérifiez votre paiement existant avant d’en lancer un autre.'):liveAttempt()?t('An earlier payment request needs verification. Do not pay again; contact support.','Une demande précédente doit être vérifiée. Ne payez pas à nouveau ; contactez le support.'):liveMode()&&!api?t('Real checkout is currently disabled.','Le paiement réel est actuellement désactivé.'):!api?t('PayPal test checkout is unavailable.','Le paiement test PayPal est indisponible.'):subscriptionPhase==='loading'?t('Checking subscription eligibility…','Vérification de votre éligibilité…'):subscriptionPhase==='error'?t('Subscription check unavailable. Refresh your subscription to try again.','Vérification indisponible. Actualisez votre abonnement pour réessayer.'):!currentSubscription().canPurchase?t('New checkout is not available for your current subscription.','Votre abonnement actuel ne permet pas un nouveau paiement.'):liveMode()?(!pilotReady(user)?t('Check production eligibility before payment.','Vérifiez votre éligibilité avant de payer.'):t('Real payment pilot. Eligibility will be rechecked before checkout.','Test de paiement réel. Votre éligibilité sera revérifiée avant le paiement.')):t('Ready for a test payment. Eligibility will be verified before checkout.','Prêt pour un paiement test. Votre éligibilité sera vérifiée avant le paiement.');
  if(liveMode()&&user&&(!paymentFeedback||paymentFeedback.uid!==user.uid)&&orderIdOK(savedOrder())&&!returnConflict())paymentFeedback={state:'unverified',uid:user.uid,details:{orderId:savedOrder()}};
  renderPaymentFeedback();
  document.querySelectorAll('input[name=plan],input[name=period],input[name=authMethod]').forEach(el=>el.disabled=busy||(!!user&&storeManaged(membership)&&el.name!=='authMethod'));
}
$('lang').onclick=()=>{lang=lang==='en'?'fr':'en';document.documentElement.lang=lang;$('lang').textContent=lang==='en'?'FR':'EN';document.querySelectorAll('[data-en]').forEach(el=>el.textContent=el.dataset[lang]);$('phoneNumber').placeholder=t('Enter phone number','Saisissez votre numéro');renderCountryCodes();$('status').textContent=t(...statusMessage);render();};
document.querySelectorAll('input[type=radio]').forEach(el=>el.addEventListener('change',()=>{if(el.name==='authMethod'){$('password').value='';$('phonePassword').value='';}else {const url=new URL(location.href);url.searchParams.set(el.name,selected(el.name));history.replaceState(null,'',url);}render();}));
$('discard').onclick=()=>{if(!liveMode()&&!returnConflict()&&!busy&&confirm(t('Forget this local test order? This does not cancel or refund a PayPal payment.','Oublier ce paiement test local ? Cela ne l’annule ni ne le rembourse.'))){clearOrder();paymentFeedback=null;setStatus('Local test order cleared.','Paiement test local effacé.');render();}};
async function run(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){console.warn('Kaarox checkout request failed:',e.code||'unknown');setStatus('Request unsuccessful. Check your details or contact Kaarox support.','La demande a échoué. Vérifiez vos informations ou contactez le support Kaarox.');}finally{busy=false;render();maybeAutoCheckReturn();}}
$('login').onsubmit=e=>{e.preventDefault();if(!authReady||auth.currentUser)return;run(async()=>{try{await sdk.signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);setStatus('Signed in.','Connexion réussie.');}finally{$('password').value='';}});};
$('phoneLogin').onsubmit=e=>{e.preventDefault();if(!phoneCall||!authReady||auth.currentUser)return;run(async()=>{const phoneNumber=internationalPhone($('countryCode').value,$('phoneNumber').value);try{if(!phoneNumber){setStatus('Enter a valid phone number matching the selected country code.','Saisissez un numéro valide correspondant à l’indicatif sélectionné.');return;}const {data}=await phoneCall({phoneNumber,mode:'passwordLogin',password:$('phonePassword').value});if(typeof data?.customToken!=='string')throw Error('Invalid response');await sdk.signInWithCustomToken(auth,data.customToken);setStatus('Signed in.','Connexion réussie.');}finally{$('phonePassword').value='';}});};
$('signout').onclick=()=>run(async()=>{await sdk.signOut(auth);++pilotRequest;pilotDiagnostic=null;++subscriptionRequest;subscriptionData=null;subscriptionUid=null;subscriptionPhase='idle';subscriptionRefreshing=false;const u=new URL(location.href);for(const p of ['order','token','PayerID','paypalReturn','paypalCancel','paypalLiveReturn','paypalLiveCancel'])u.searchParams.delete(p);history.replaceState(null,'',u);setStatus('Signed out.','Déconnexion réussie.');});
$('pay').onclick=()=>{if(!canStart(auth?.currentUser))return;run(async()=>{
  const user=auth.currentUser, plan=selected('plan'),period=selected('period');
  if(!await refreshSubscription(user)||auth.currentUser?.uid!==user.uid){setStatus('Subscription is not eligible for a new checkout.','Votre abonnement ne permet pas un nouveau paiement.');return;}
  if(liveMode()&&(!await checkPilotEligibility(user)||auth.currentUser?.uid!==user.uid))return;
  const key=orderKey();if(savedOrder()||liveAttempt()||returnConflict())return;
  if(liveMode()&&!confirm(t(`Real payment: ${money(plans[plan][period])} USD. Continue to PayPal?`,`Paiement réel : ${money(plans[plan][period])} USD. Continuer vers PayPal ?`)))return;
  paymentFeedback=null;renderPaymentFeedback();
  const requestKey=key+':request:'+plan+':'+period;
  let checkoutId=sessionStorage.getItem(requestKey);if(!checkoutId){checkoutId=crypto.randomUUID();sessionStorage.setItem(requestKey,checkoutId);}
  // Persist uncertainty before contacting the server. Never erase an ambiguous Live start.
  if(liveMode())localStorage.setItem(key+':attempt',checkoutId);
  const {data}=await api.start({plan,period,checkoutId,returnOrigin:location.origin});
  if(!orderIdOK(data?.orderId))throw Error('Invalid order');
  localStorage.setItem(key,data.orderId);sessionStorage.removeItem(requestKey);
  if(auth.currentUser?.uid!==user.uid)return;
  if(data.redirectUrl){const url=new URL(data.redirectUrl);const hosts=liveMode()?['www.paypal.com','paypal.com']:['www.sandbox.paypal.com','sandbox.paypal.com'];if(url.protocol!=='https:'||!hosts.includes(url.hostname)||url.username||url.password||url.port)throw Error('Invalid redirect');location.assign(url.href);}
  else setStatus('Existing payment found. Check its status.','Un paiement existe déjà. Vérifiez son statut.');
});};
$('check').onclick=()=>{if(!api||!auth?.currentUser||!savedOrder()||busy||returnConflict()||!orderIdOK(savedOrder()))return;run(async()=>{
  const uid=auth.currentUser.uid,id=savedOrder();setPaymentFeedback('verifying',uid);
  try{
    const {data}=await api.check({orderId:id});if(auth.currentUser?.uid!==uid)return;
    const details=verifiedDetails(data,id);
    if(liveMode()){
      if(data?.orderId!==id){setPaymentFeedback('unverified',uid);return;}
      if(data.paymentStatus==='paid'&&data.grantState==='applied'){
        await refreshSubscription(auth.currentUser);
        if(auth.currentUser?.uid!==uid)return;
        const membership=currentSubscription();
        if(membership.state==='active'&&membership.provider==='paypal'&&subscriptionData?.paypalOrderId===id){
          clearOrder();setStatus('Payment and membership verified.','Paiement et abonnement vérifiés.');setPaymentFeedback('success',uid,{orderId:id});
        }else setPaymentFeedback('paid_review',uid,{orderId:id});
      }else if(data.paymentStatus==='paid')setPaymentFeedback('paid_review',uid,{orderId:id});
      else if(data.paymentStatus==='pending')setPaymentFeedback('pending',uid,{orderId:id});
      else if(['refunded','reversed','refund_review'].includes(data.paymentStatus)){await refreshSubscription(auth.currentUser);setPaymentFeedback('refunded',uid,{orderId:id});}
      else if(data.paymentStatus==='failed')setPaymentFeedback('failed',uid,{orderId:id});
      else setPaymentFeedback('unverified',uid,{orderId:id});
      return;
    }
    if(data?.status==='sandbox_paid'){
      clearOrder();setStatus('Sandbox payment verified. No real subscription activated.','Paiement test vérifié. Aucun abonnement réel activé.');setPaymentFeedback('success',uid,details);
    }else if(data?.status==='failed'){
      clearOrder();setStatus('Payment failed.','Paiement échoué.');setPaymentFeedback('failed',uid,details);
    }else if(data?.status==='pending'){
      setStatus('Payment is pending. Check again later.','Paiement en attente. Vérifiez à nouveau.');setPaymentFeedback('pending',uid,details);
    }else{
      setStatus('Payment result not confirmed.','Résultat du paiement non confirmé.');setPaymentFeedback('unverified',uid);
    }
  }catch(e){if(auth.currentUser?.uid===uid){setStatus('Payment verification unsuccessful. Check the existing payment.','Vérification du paiement échouée. Vérifiez le paiement existant.');setPaymentFeedback('unverified',uid);}console.warn('Payment verification failed:',e.code||'unknown');}
});};
function maybeAutoCheckReturn(){
  if(autoCheckedReturn||busy||!authReady)return;
  const query=new URL(location.href).searchParams;
  const returned=query.get('token');
  if(returnConflict()){autoCheckedReturn=true;setPaymentFeedback('unverified',auth?.currentUser?.uid||null);return;}
  const [returnName,cancelName]=returnNames();
  const cancelled=query.get(cancelName)==='1';
  const returning=query.get(returnName)==='1';
  if(!cancelled&&!returning)return;
  if(!auth?.currentUser){setPaymentFeedback('signin');return;}
  const uid=auth.currentUser.uid;
  if(cancelled){autoCheckedReturn=true;const key=orderKey();if(liveMode()&&key&&orderIdOK(returned)&&!localStorage.getItem(key))localStorage.setItem(key,returned);setPaymentFeedback('cancelled',uid);render();return;}
  if(!api||!returned||!/^[A-Z0-9]{10,32}$/.test(returned)){autoCheckedReturn=true;setPaymentFeedback('unverified',uid);return;}
  const key=orderKey(), stored=key&&localStorage.getItem(key);
  if(stored&&stored!==returned){autoCheckedReturn=true;setStatus('Different saved order. Check the existing payment first.','Un autre paiement est enregistré. Vérifiez-le d’abord.');setPaymentFeedback('unverified',uid);return;}
  // Preserve the pending order locally even if the URL is later cleared.
  if(key&&!stored)localStorage.setItem(key,returned);
  autoCheckedReturn=true;
  setStatus(...(liveMode()?['Verifying your real PayPal payment…','Vérification de votre paiement réel PayPal…']:['Verifying your PayPal test payment…','Vérification de votre paiement test PayPal…']));
  $('check').onclick();
}
renderCountryCodes();
render();
// Public preview by default. Never call the legacy monthly-only checkout from this page.
async function initializeBackend(){
  try {
    config = await import('./subscribe-config.js?v=20261217-live-pilot-1');
  } catch (error) {
    console.warn('Kaarox checkout configuration could not load:', error.message);
    setStatus('Checkout configuration unavailable. You can still browse plans and sign-in options.','Configuration du paiement indisponible. Vous pouvez toujours consulter les offres et les options de connexion.');
    return;
  }
  if(config.webAuthEnabled===true && config.firebaseConfig && ['apiKey','authDomain','projectId','appId'].every(k=>typeof config.firebaseConfig[k]==='string' && config.firebaseConfig[k] && config.firebaseConfig[k]!=='REPLACE_ME')){
  try{
    const base='https://www.gstatic.com/firebasejs/11.10.0/';
    const [appSdk,authSdk,functionsSdk]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-functions.js')]);
    const app=appSdk.initializeApp(config.firebaseConfig);sdk=authSdk;
    let appCheckReady=false;
    if(config.appCheckSiteKey && config.appCheckSiteKey!=='REPLACE_ME'){
      const checkSdk=await import(base+'firebase-app-check.js');checkSdk.initializeAppCheck(app,{provider:new checkSdk.ReCaptchaEnterpriseProvider(config.appCheckSiteKey),isTokenAutoRefreshEnabled:true});appCheckReady=true;
    }
    auth=sdk.getAuth(app);
    if(appCheckReady){const functions=functionsSdk.getFunctions(app,'europe-west1');eligibilityCall=functionsSdk.httpsCallable(functions,'getKaaroxCheckoutEligibility');}
    if(config.webPhoneAuthEnabled===true && appCheckReady){const phoneFunctions=functionsSdk.getFunctions(app,'europe-west1');phoneCall=functionsSdk.httpsCallable(phoneFunctions,'phone_requestOtp');}
    if(appCheckReady && checkoutMode()){const functions=functionsSdk.getFunctions(app,config.functionsRegion||'europe-west1');const mode=checkoutMode();api={start:functionsSdk.httpsCallable(functions,`createPayPal${mode}Order`,{timeout:120000}),check:functionsSdk.httpsCallable(functions,`capturePayPal${mode}Order`,{timeout:120000})};}
    try {firestoreSdk=await import(base+'firebase-firestore.js');firestore=firestoreSdk.getFirestore(app);}catch(e){console.warn('Subscription service unavailable:',e.code||'unknown');}
    sdk.onAuthStateChanged(auth,user=>{authReady=true;void refreshSubscription(user);void checkPilotEligibility(user);maybeAutoCheckReturn();});
    // Recheck on return to the tab and periodically; no cached grants are used.
    window.addEventListener('focus',()=>{if(auth?.currentUser)void refreshSubscription(auth.currentUser,{background:true});});
    setInterval(()=>{if(auth?.currentUser&&document.visibilityState==='visible')void refreshSubscription(auth.currentUser,{background:true});},60000);setStatus(...(liveMode()?['LIVE PILOT — real charges only when enabled by the server.','TEST RÉEL — paiements réels uniquement si le serveur les autorise.']:['TEST MODE — no real subscription or payment.','MODE TEST — aucun abonnement ni paiement réel.']));render();
  }catch(e){console.warn('Kaarox setup failed:',e.code||'unknown');setStatus('Checkout setup error.','Erreur de configuration du paiement.');}
}

}
initializeBackend();
