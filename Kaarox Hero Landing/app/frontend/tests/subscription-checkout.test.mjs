// DOM and Firebase mocks: exercises the real checkout's render and handlers.
// No Firebase, PayPal, browser, or network connection is used.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const root=new URL('../public/',import.meta.url);
const html=await readFile(new URL('subscribe.html',root),'utf8');
const source=await readFile(new URL('subscription-state.js',root),'utf8');
const {classifySubscription}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// vm.runInContext runs classic JavaScript, not an ES module. Inject the
// already imported classifier and strip only its known browser import.
// Accept Windows CRLF, UTF-8 BOM, and whitespace from code formatting.
const browserSource=(await readFile(new URL('subscribe.js',root),'utf8')).replace(/^\uFEFF/,'');
const classifierImport=/^\s*import\s*\{\s*classifySubscription\s*,?\s*\}\s*from\s*['"]\.\/subscription-state\.js(?:\?[^'"\r\n]*)?['"]\s*;?/;
assert.match(browserSource,classifierImport,'Expected subscription classifier import not found');
const js=browserSource.replace(classifierImport,'').replace(/initializeBackend\s*\(\s*\)\s*;?\s*$/,'');
const makeElement=()=>({hidden:false,disabled:false,textContent:'',value:'',dataset:{},parent:{dataset:{}},closest(){return this.parent;},replaceChildren(){},addEventListener(){},removeAttribute(name){delete this[name];}});
// Read IDs with either quote style and optional whitespace around '='.
const elements=Object.fromEntries([...html.matchAll(/(?:^|\s)id\s*=\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s>]+))/gi)].map(m=>[m[1]??m[2]??m[3],makeElement()]));
// Detect mismatched HTML before the checkout script executes. Never invent DOM nodes.
const requiredIds=new Set([...js.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m=>m[1]));
for(const plan of ['basic','standard','premium'])for(const suffix of ['Price','Period','Saving','Current'])requiredIds.add(plan+suffix);
const missingIds=[...requiredIds].filter(id=>!Object.hasOwn(elements,id));
assert.equal(missingIds.length,0,`public/subscribe.html is missing required checkout IDs: ${missingIds.join(', ')}. Install the matching HTML and JS together.`);
const selections={plan:'basic',period:'monthly',authMethod:'email'};
const document={getElementById:id=>elements[id],querySelector:s=>({value:selections[s.match(/name="(.*?)"/)[1]]}),querySelectorAll:()=>[],createElement:makeElement,documentElement:{},visibilityState:'visible'};
const storage=new Map();const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
let records={},readError=false,override=null;const calls=[];const reads=[];
const authMock={currentUser:null};
const fsMock={doc:(db,c,uid)=>({c,uid}),getDocFromServer:async ref=>{reads.push(ref);if(override){const old=override;override=null;return old;}if(readError)throw Error('mock read failure');const d=records[ref.uid];return {exists:()=>!!d,data:()=>d};}};
const context=vm.createContext({document,localStorage,sessionStorage:localStorage,location:{href:'https://kaarox.test/subscribe.html',origin:'https://kaarox.test'},history:{replaceState(){}},classifySubscription,URL,Intl,setTimeout,clearTimeout,console:{warn(){}},authMock,fsMock,apiMock:{start:async data=>{calls.push(['start',data]);return {data:{orderId:'ORDER12345678'}}},check:async data=>{calls.push(['check',data]);return {data:{status:'sandbox_paid'}}}},crypto:{randomUUID:()=> 'test-uuid'},confirm:()=>true});
vm.runInContext(js,context);vm.runInContext("auth=authMock; authReady=true; firestoreSdk=fsMock; firestore={}; api=apiMock; config={firebaseConfig:{projectId:'mock'}};",context);
const get=id=>elements[id];const run=code=>vm.runInContext(code,context);
const free={uid:'one',ownerUid:'one',plan:'free',isActive:true,subscriptionActive:true};const apple={...free,plan:'standard',billingCycle:'monthly',store:'apple',environment:'production',subscriptionStatus:'active',subscriptionEndDate:Date.now()+86400000,appleAutoRenewStatus:1};const google={...apple,uid:'two',ownerUid:'two',plan:'premium',store:'google',billingCycle:'annual',autoRenewEnabled:false};
records={one:apple,two:google};
function switchTo(uid){authMock.currentUser=uid?{uid}:null;return run('refreshSubscription(auth.currentUser)');}
await switchTo(null);assert.equal(get('currentSubscription').hidden,true);assert.equal(get('pay').disabled,true);assert.equal(get('planOptions').hidden,false);assert.equal(get('storeManagement').hidden,true);
await switchTo('one');assert.equal(get('currentPlan').textContent,'Standard');assert.equal(get('currentProvider').textContent,'Apple App Store');assert.equal(get('standardCurrent').hidden,false);assert.equal(get('pay').disabled,true);
assert.equal(get('storeManagement').hidden,false);assert.equal(get('storeManagementTitle').textContent,'Managed by Apple');assert.equal(get('manageStoreSubscription').href,'https://apps.apple.com/account/subscriptions');assert.equal(get('manageStoreSubscription').textContent,'Manage Apple subscription');assert.equal(get('changeStorePlan').disabled,true);assert.equal(get('planOptions').hidden,true);assert.equal(get('currentPlanMeta').textContent,'Monthly · Apple App Store');
run("lang='fr';render()");assert.equal(get('storeManagementTitle').textContent,'Géré par Apple');assert.equal(get('manageStoreSubscription').textContent,'Gérer l’abonnement Apple');assert.equal(get('currentState').textContent,'Actif');assert.equal(get('standardCurrent').textContent,'Offre actuelle');run("lang='en';render()");
localStorage.setItem('kaaroxPayPalSandboxOrder:mock:one','ORDER12345678');run('render()');assert.equal(get('check').disabled,false);get('check').onclick();await new Promise(r=>setImmediate(r));assert.equal(get('status').textContent,'Sandbox payment verified. No real subscription activated.');assert.equal(get('pay').disabled,true);
let resolveOld;override=new Promise(r=>resolveOld=r);const old=switchTo('one');await switchTo('two');resolveOld({exists:()=>true,data:()=>apple});await old;assert.equal(get('currentPlan').textContent,'Premium');assert.equal(get('currentProvider').textContent,'Google Play');assert.equal(get('storeManagementTitle').textContent,'Managed by Google Play');assert.equal(get('manageStoreSubscription').href,'https://play.google.com/store/account/subscriptions');assert.equal(get('planOptions').hidden,true);
records.one=free;await switchTo('one');assert.equal(get('currentPlan').textContent,'Free');assert.equal(get('pay').disabled,false);assert.equal(get('storeManagement').hidden,true);assert.equal(get('planOptions').hidden,false);assert.equal(get('manageStoreSubscription').href,undefined);
records.one=apple;get('pay').onclick();await new Promise(r=>setImmediate(r));assert.equal(get('currentPlan').textContent,'Standard');assert.equal(get('pay').disabled,true);assert(!calls.some(([op])=>op==='start'));
records.one={...apple,isActive:false,subscriptionActive:false,subscriptionStatus:'expired',subscriptionEndDate:Date.now()-86400000,sharingCleanupComplete:true};await switchTo('one');assert.equal(get('storeManagement').hidden,true);assert.equal(get('planOptions').hidden,false);assert.equal(get('pay').disabled,false);
records.one={...records.one,sharingCleanupComplete:false};await switchTo('one');assert.equal(get('storeManagement').hidden,false);assert.equal(get('pay').disabled,true);
readError=true;await run('refreshSubscription()');assert.equal(get('currentState').textContent,'Unavailable');assert.equal(get('pay').disabled,true);
readError=false;delete records.one;await run('refreshSubscription()');assert.equal(get('currentState').textContent,'Not confirmed');assert.equal(get('pay').disabled,true);
await switchTo(null);assert.equal(get('currentSubscription').hidden,true);assert.equal(get('pay').disabled,true);assert(reads.every(r=>r.c==='SubscriptionEntitlements'));
// Payment feedback must be visible, translated, account-scoped and verified.
records.one=free;await switchTo('one');
const key='kaaroxPayPalSandboxOrder:mock:one',orderId='ORDER12345678';
const flush=()=>new Promise(r=>setImmediate(r));
let resultData={status:'pending',orderId,plan:'standard',period:'annual',currency:'USD',value:'171.00'};
let failCheck=false,resolveCheck=null;
context.apiMock.check=async data=>{calls.push(['check',data]);if(failCheck)throw Error('mock failure');if(resolveCheck)return new Promise(r=>{resolveCheck=r;});return {data:resultData};};
localStorage.setItem(key,orderId);run('render()');get('check').onclick();await flush();
assert.equal(get('paymentResult').hidden,false);assert.equal(get('paymentResult').dataset.state,'pending');assert.equal(get('paymentResultOrder').textContent,orderId);assert.equal(get('paymentResultPlan').textContent,'Standard · Annual');assert.match(get('paymentResultAmount').textContent,/171/);assert.equal(get('paymentResultCheck').hidden,false);assert.equal(get('pay').disabled,true);assert.equal(localStorage.getItem(key),orderId);
run("lang='fr';render()");assert.equal(get('paymentResultTitle').textContent,'Paiement en attente');run("lang='en';render()");
failCheck=true;get('paymentResultCheck').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'unverified');assert.equal(localStorage.getItem(key),orderId);assert.equal(get('pay').disabled,true);
failCheck=false;resultData={...resultData,status:'sandbox_paid'};get('paymentResultCheck').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'success');assert.match(get('paymentResultText').textContent,/no real Kaarox membership/);assert.equal(get('paymentResultHome').hidden,false);assert.equal(localStorage.getItem(key),null);assert.equal(get('paymentResultCheck').hidden,true);
await switchTo('two');assert.equal(get('paymentResult').hidden,true);await switchTo('one');
resultData={status:'failed',orderId};localStorage.setItem(key,orderId);run('render()');get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'failed');assert.equal(get('paymentResultPlan').hidden,true);assert.equal(localStorage.getItem(key),null);
// A cancel redirect is not evidence of a failed/refunded capture and never auto-captures.
context.location.href='https://kaarox.test/subscribe.html?paypalCancel=1';localStorage.setItem(key,orderId);const checksBefore=calls.length;run('autoCheckedReturn=false;render();maybeAutoCheckReturn()');assert.equal(get('paymentResult').dataset.state,'cancelled');assert.equal(calls.length,checksBefore);assert.equal(localStorage.getItem(key),orderId);assert.equal(get('pay').disabled,true);
context.location.href='https://kaarox.test/subscribe.html?paypalReturn=1&token='+orderId;
resultData={status:'sandbox_paid',orderId};run('autoCheckedReturn=false;render();maybeAutoCheckReturn()');await flush();assert.equal(get('paymentResult').dataset.state,'success');assert(calls.length>checksBefore);
// Ignore late payment feedback after an account change.
context.location.href='https://kaarox.test/subscribe.html';localStorage.setItem(key,orderId);resolveCheck=true;run('render()');get('check').onclick();await switchTo('two');resolveCheck({data:{status:'sandbox_paid',orderId}});resolveCheck=null;await flush();assert.equal(get('paymentResult').hidden,true);assert.equal(localStorage.getItem(key),orderId);
await switchTo(null);assert.equal(get('paymentResult').hidden,true);
console.log('PASS: verified payment result banner, pending/retry, failed, cancel, return auto-check, translated feedback and account switch isolation.');
console.log('PASS: mocked checkout UI, language, current plan, existing payment check, account switch race, free access, pre-check, failed/missing reads sign-out, Apple/Google management links, store-plan lock and eligible expired access.');

// A slow background refresh must not make a verified store link disappear.
localStorage.removeItem(key);
records.one=apple;await switchTo('one');
let releaseSlow;override=new Promise(r=>releaseSlow=r);
const slowStore=run('refreshSubscription(auth.currentUser,{background:true})');
assert.equal(get('currentPlan').textContent,'Standard');
assert.equal(get('storeManagement').hidden,false);
assert.equal(get('manageStoreSubscription').href,'https://apps.apple.com/account/subscriptions');
assert.equal(get('planOptions').hidden,true);assert.equal(get('pay').disabled,true);
assert.equal(get('signout').disabled,false);
const readsBefore=reads.length;await run('refreshSubscription(auth.currentUser,{background:true})');assert.equal(reads.length,readsBefore,'No overlapping background reads');
releaseSlow({exists:()=>true,data:()=>apple});await slowStore;
// A Free user can click during background refresh, but a fresh read must
// still reject a conflicting paid membership before making any payment call.
records.one=free;await switchTo('one');
let releaseFree;override=new Promise(r=>releaseFree=r);
const slowFree=run('refreshSubscription(auth.currentUser,{background:true})');
assert.equal(get('pay').disabled,false);assert.equal(get('currentPlan').textContent,'Free');
records.one=apple;const startCount=calls.filter(([op])=>op==='start').length;
get('pay').onclick();await flush();
assert.equal(get('pay').disabled,true);assert.equal(get('currentPlan').textContent,'Standard');
assert.equal(calls.filter(([op])=>op==='start').length,startCount);
releaseFree({exists:()=>true,data:()=>free});await slowFree;
assert.equal(get('currentPlan').textContent,'Standard');assert.equal(get('pay').disabled,true);
// A timed-out read fails closed, releases refresh, and ignores late data.
// Accelerate only the mock clock, leaving production timeout at 12 seconds.
context.setTimeout=(fn,ms)=>setTimeout(fn,5);
let releaseTimeout;override=new Promise(r=>releaseTimeout=r);
await run('refreshSubscription(auth.currentUser,{background:true})');
assert.equal(get('currentState').textContent,'Unavailable');
assert.equal(get('refreshSubscription').disabled,false);
assert.equal(get('pay').disabled,true);assert.equal(get('storeManagement').hidden,false);
assert.match(get('checkoutAvailability').textContent,/unavailable/i);
releaseTimeout({exists:()=>true,data:()=>free});await flush();
assert.equal(get('currentState').textContent,'Unavailable');assert.equal(get('pay').disabled,true);
records.one=free;await run('refreshSubscription()');assert.equal(get('pay').disabled,false);
assert.match(get('checkoutAvailability').textContent,/Ready for a test payment/);
// Timeout during the mandatory pre-check cannot start a payment.
let releasePrecheck;override=new Promise(r=>releasePrecheck=r);
get('pay').onclick();assert.equal(get('pay').disabled,true);
await new Promise(r=>setTimeout(r,20));
assert.equal(get('pay').disabled,true);assert.equal(get('refreshSubscription').disabled,false);
assert.equal(calls.filter(([op])=>op==='start').length,startCount);
releasePrecheck({exists:()=>true,data:()=>free});await flush();
assert.equal(get('pay').disabled,true);assert.equal(get('currentState').textContent,'Unavailable');
await run('refreshSubscription()');assert.equal(get('pay').disabled,false);
await switchTo(null);assert.equal(get('pay').disabled,true);
console.log('PASS: stable buttons during background refresh, duplicate refresh suppression, fresh pre-check during refresh, deadline and late response protection, retry recovery.');

// Read-only server diagnostic must not authorize or disable a Sandbox payment.
context.setTimeout=setTimeout;
records.one=free;await switchTo('one');
let pilotReply={eligibleForPilot:false,reason:'ENTITLEMENT_MISSING'};
let pilotFailure=false,pilotOverride=null;
context.eligibilityMock=async()=>{if(pilotFailure)throw Error('mock unavailable');if(pilotOverride){const pending=pilotOverride;pilotOverride=null;return pending;}return {data:pilotReply};};
run('eligibilityCall=eligibilityMock;render()');
assert.equal(get('checkPilotEligibility').disabled,false);
get('checkPilotEligibility').onclick();await flush();
assert.match(get('pilotEligibilityStatus').textContent,/subscription record is missing/i);
assert.match(get('pilotEligibilityReason').textContent,/ENTITLEMENT_MISSING/);
assert.equal(get('pay').disabled,false,'Diagnostic does not change Sandbox eligibility');
run("lang='fr';render()");assert.match(get('pilotEligibilityStatus').textContent,/manquant/);run("lang='en';render()");
pilotReply={eligibleForPilot:true,reason:'CONFIRMED_FREE_RECORD'};await run('checkPilotEligibility()');
assert.match(get('pilotEligibilityStatus').textContent,/passed the initial/);
pilotReply={eligibleForPilot:true,reason:'ENTITLEMENT_MISSING'};await run('checkPilotEligibility()');assert.match(get('pilotEligibilityStatus').textContent,/could not be completed/);
pilotFailure=true;await run('checkPilotEligibility()');assert.equal(get('checkPilotEligibility').disabled,false);assert.match(get('pilotEligibilityStatus').textContent,/could not be completed/);pilotFailure=false;
let finishPilot;pilotOverride=new Promise(r=>finishPilot=r);const oldPilot=run('checkPilotEligibility()');
await switchTo('two');pilotReply={eligibleForPilot:false,reason:'ACTIVE_PAID_MEMBERSHIP'};await run('checkPilotEligibility()');
finishPilot({data:{eligibleForPilot:true,reason:'CONFIRMED_FREE_RECORD'}});await oldPilot;
assert.match(get('pilotEligibilityReason').textContent,/ACTIVE_PAID_MEMBERSHIP/);assert.equal(get('pay').disabled,true);
await switchTo(null);await run('checkPilotEligibility(null)');assert.equal(get('pilotEligibility').hidden,true);assert.equal(get('pilotEligibilityReason').textContent,'');
console.log('PASS: read-only production eligibility, missing record guidance, translations, invalid responses, retry, account isolation and unchanged Sandbox controls.');

// Stage 6E: real response contract from the deployed Live checkout backend.
context.location.href='https://kaarox.test/subscribe.html';
run("config={firebaseConfig:{projectId:'mock'},sandboxMode:false,paypalSandboxEnabled:false,paypalLiveEnabled:false};api=null;render()");
assert.equal(run('checkoutMode()'),null);assert.equal(get('pay').disabled,true);
run('config.paypalLiveEnabled=true');assert.equal(run('checkoutMode()'),'Live');
run('config.paypalSandboxEnabled=true');assert.equal(run('checkoutMode()'),null);
run('config.sandboxMode=true');assert.equal(run('checkoutMode()'),null);
run('config.paypalLiveEnabled=false');assert.equal(run('checkoutMode()'),'Sandbox');
run('config.sandboxMode=false;config.paypalSandboxEnabled=false;config.paypalLiveEnabled=true;api=apiMock');
records.one=free;await switchTo('one');pilotReply={eligibleForPilot:false,reason:'PHONE_PILOT_NOT_ENABLED'};await run('checkPilotEligibility()');
assert.match(get('pilotEligibilityStatus').textContent,/not enabled/);assert.equal(get('pay').disabled,true);
pilotReply={eligibleForPilot:false,reason:'VERIFIED_PHONE_REQUIRED'};await run('checkPilotEligibility()');assert.match(get('pilotEligibilityStatus').textContent,/verified phone/);
pilotReply={eligibleForPilot:true,reason:'CONFIRMED_FREE_RECORD'};await run('checkPilotEligibility()');assert.equal(get('pay').disabled,false);assert.equal(get('discard').hidden,true);
const liveKey='kaaroxPayPalLiveOrder:mock:one';
localStorage.setItem(key,'SANDBOX12345');assert.equal(run('savedOrder()'),'');
context.location.href='https://kaarox.test/subscribe.html?paypalReturn=1&token=SANDBOX12345';
run('autoCheckedReturn=false;render();maybeAutoCheckReturn()');assert.equal(get('pay').disabled,true);assert.equal(get('check').disabled,true);assert.equal(run('savedOrder()'),'');assert.equal(localStorage.getItem(liveKey),null);
context.location.href='https://kaarox.test/subscribe.html';
run('paymentFeedback=null;render()');localStorage.setItem(liveKey,orderId);run('render()');assert.equal(get('paymentResult').dataset.state,'unverified');assert.equal(get('pay').disabled,true);
resultData={orderId,paymentStatus:'pending',grantState:'none'};get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'pending');assert.equal(localStorage.getItem(liveKey),orderId);
get('discard').onclick();assert.equal(localStorage.getItem(liveKey),orderId);
resultData={orderId,paymentStatus:'paid',grantState:'manual_review'};get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'paid_review');assert.equal(localStorage.getItem(liveKey),orderId);
resultData={orderId,paymentStatus:'paid',grantState:'applied'};get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'paid_review');
const paypalActive={...free,plan:'basic',store:'paypal',source:'paypal_web',environment:'production',billingCycle:'monthly',productId:'kaarox_web_basic_monthly',autoRenewEnabled:false,paypalOrderId:orderId,paypalCaptureId:'CAPTURE12345',transactionId:'CAPTURE12345',verifiedAt:Date.now(),subscriptionStatus:'active',subscriptionEndDate:Date.now()+86400000};
records.one={...paypalActive,paypalOrderId:'OTHERORDER123'};get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'paid_review');
records.one=paypalActive;get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'success');assert.equal(localStorage.getItem(liveKey),null);assert.equal(localStorage.getItem(key),'SANDBOX12345');assert.equal(get('pay').disabled,true);
// Recovery may complete after the browser is closed: read-only refresh confirms it.
localStorage.setItem(liveKey,orderId);run('paymentFeedback=null');await run('refreshSubscription()');assert.equal(get('paymentResult').dataset.state,'success');assert.equal(localStorage.getItem(liveKey),null);
// The server, not the return URL or an arbitrary paid-looking response, is authoritative.
records.one=free;await switchTo('one');await run('checkPilotEligibility()');run('paymentFeedback=null;render()');localStorage.setItem(liveKey,orderId);resultData={orderId:'OTHERORDER123',paymentStatus:'paid',grantState:'applied'};get('check').onclick();await flush();assert.equal(get('paymentResult').dataset.state,'unverified');assert.equal(localStorage.getItem(liveKey),orderId);
context.location.href='https://kaarox.test/subscribe.html?paypalLiveCancel=1&token='+orderId;const n=calls.length;run('autoCheckedReturn=false;maybeAutoCheckReturn()');assert.equal(get('paymentResult').dataset.state,'cancelled');assert.equal(calls.length,n);
context.location.href='https://kaarox.test/subscribe.html';localStorage.removeItem(liveKey);run('paymentFeedback=null;render()');
// Interrupted create: keep a durable marker, no second attempt and no local discard.
context.apiMock.start=async data=>{calls.push(['start',data]);throw Error('mock ambiguous create');};get('pay').onclick();await flush();assert(localStorage.getItem(liveKey+':attempt'));assert.equal(get('pay').disabled,true);const n2=calls.length;get('pay').onclick();await flush();assert.equal(calls.length,n2);
console.log('PASS: Live mode isolation, safe disabled/mixed flags, phone reasons, pending and paid-review states, verified activation, webhook refresh, wrong-order rejection, cancellation and interrupted creation lock.');
// A Live return invokes only the selected Live adapter, never the Sandbox key.
localStorage.removeItem(liveKey+':attempt');context.location.href='https://kaarox.test/subscribe.html?paypalLiveReturn=1&token='+orderId;
resultData={orderId,paymentStatus:'pending',grantState:'none'};run('autoCheckedReturn=false;render();maybeAutoCheckReturn()');await flush();assert.equal(get('paymentResult').dataset.state,'pending');assert.equal(localStorage.getItem(liveKey),orderId);assert.equal(localStorage.getItem(key),'SANDBOX12345');
context.location.href='https://kaarox.test/subscribe.html';localStorage.removeItem(liveKey);run('paymentFeedback=null;render()');
// The last fresh eligibility read can veto a previously eligible account.
pilotReply={eligibleForPilot:false,reason:'PAYMENT_HISTORY_REVIEW_REQUIRED'};const beforeVeto=calls.length;get('pay').onclick();await flush();assert.equal(calls.length,beforeVeto);assert.equal(get('pay').disabled,true);
pilotReply={eligibleForPilot:true,reason:'CONFIRMED_FREE_RECORD'};await run('checkPilotEligibility()');
let redirect=null;context.location.assign=url=>{redirect=url;};context.apiMock.start=async data=>{calls.push(['start',data]);return {data:{orderId,redirectUrl:'https://www.sandbox.paypal.com/checkoutnow?token='+orderId}};};
get('pay').onclick();await flush();assert.equal(redirect,null);assert.equal(localStorage.getItem(liveKey),orderId);assert.equal(get('pay').disabled,true);
localStorage.removeItem(liveKey);localStorage.removeItem(liveKey+':attempt');run('paymentFeedback=null;render()');context.apiMock.start=async data=>({data:{orderId,redirectUrl:'https://www.paypal.com/checkoutnow?token='+orderId}});get('pay').onclick();await flush();assert.equal(redirect,'https://www.paypal.com/checkoutnow?token='+orderId);
console.log('PASS: Live return handling, fresh server veto and strict Live redirect host validation.');
