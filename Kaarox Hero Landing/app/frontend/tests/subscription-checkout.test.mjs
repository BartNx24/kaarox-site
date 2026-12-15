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
const context=vm.createContext({document,localStorage,sessionStorage:localStorage,location:{href:'https://kaarox.test/subscribe.html',origin:'https://kaarox.test'},history:{replaceState(){}},classifySubscription,URL,Intl,console:{warn(){}},authMock,fsMock,apiMock:{start:async data=>{calls.push(['start',data]);return {data:{orderId:'ORDER12345678'}}},check:async data=>{calls.push(['check',data]);return {data:{status:'sandbox_paid'}}}},crypto:{randomUUID:()=> 'test-uuid'},confirm:()=>true});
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
console.log('PASS: mocked checkout UI, language, current plan, existing payment check, account switch race, free access, pre-check, failed/missing reads sign-out, Apple/Google management links, store-plan lock and eligible expired access.');
