import { useState } from 'react';
import { Reveal } from './Motion';

const plans = [
  { id: 'basic', name: 'Basic', monthly: 9, annual: 81, discount: 25, description: 'Build your local network, increase your visibility and help potential customers discover your professional activities.' },
  { id: 'standard', name: 'Standard', monthly: 19, annual: 171, discount: 25, description: 'Expand your professional reach, present your services to a wider audience and connect with more potential customers.' },
  { id: 'premium', name: 'Premium', monthly: 39, annual: 257.40, discount: 45, description: 'Maximize your professional visibility, expand your network and discover new opportunities to grow your activities.' },
] as const;

export function SubscriptionsSection() {
  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  const annual = period === 'annual';
  return (
    <section id="subscriptions" aria-labelledby="subscriptions-heading" className="relative scroll-mt-24 overflow-x-clip border-t border-border">
      <div aria-hidden="true" className="page-aura pointer-events-none absolute inset-0 -z-10" />
      <div className="mx-auto max-w-screen-xl px-6 py-24 sm:px-8 lg:px-12 lg:py-32">
        <Reveal>
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Kaarox Membership</span>
            <h2 id="subscriptions-heading" className="mx-auto mt-6 max-w-[24ch] text-balance text-foreground">Choose your Kaarox plan.</h2>
            <p className="mx-auto mt-6 max-w-[55ch] text-base leading-relaxed text-muted-foreground sm:text-lg">Discover more opportunities, increase your visibility, connect with the right people and grow your professional network with Kaarox.</p>
          </div>
        </Reveal>
        <fieldset className="mx-auto mt-10 w-fit rounded-full border border-border bg-background/80 p-1">
          <legend className="sr-only">Billing period</legend>
          <div className="flex gap-1">
            {(['monthly', 'annual'] as const).map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)} className={`rounded-full px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${period === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-primary'}`}>{value === 'monthly' ? 'Monthly' : 'Annual'}</button>)}
          </div>
        </fieldset>
        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan, index) => (
            <Reveal key={plan.id} delay={index * 100}>
              <article className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-background/80 p-7 backdrop-blur-xl transition-colors hover:border-primary/60 sm:p-8">
                <h3 className="text-2xl font-semibold tracking-tight text-foreground">{plan.name}</h3>
                <div className="mt-7 flex flex-wrap items-baseline gap-2"><span className="text-4xl font-semibold tracking-tight text-foreground">${Number.isInteger(plan[period]) ? plan[period] : plan[period].toFixed(2)}</span><span className="text-sm text-muted-foreground">/ {annual ? 'year' : '30 days'}</span></div>
                <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">USD</p>
                {annual && <p className="mt-3 text-sm font-semibold text-primary">Save {plan.discount}% vs. 12 monthly payments</p>}
                <div className="my-7 h-px bg-border" />
                <p className="flex-1 text-base leading-relaxed text-muted-foreground">{plan.description}</p>
                <a href={`${import.meta.env.BASE_URL}subscribe.html?plan=${plan.id}&period=${period}`} className="mt-8 inline-flex min-h-[50px] w-full items-center justify-center rounded-full border border-primary bg-primary/5 px-6 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">View {plan.name} checkout</a>
              </article>
            </Reveal>
          ))}
        </div>
        <Reveal delay={300}>
          <div className="mt-12 text-center">
            <p className="text-sm font-semibold text-foreground">Planned website payment methods</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{['M-Pesa', 'Orange Money', 'Airtel Money', 'Visa', 'Mastercard', 'PayPal'].map(method => <span key={method} className="rounded-full border border-border bg-background/60 px-4 py-2 text-sm text-muted-foreground">{method}</span>)}</div>
            <p className="mx-auto mt-7 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">Prices in USD. One payment for {annual ? '365 days' : '30 days'}. No automatic renewal on website purchases.</p>
            <p className="mt-3 text-sm text-muted-foreground">Live website payments are not yet available. PayPal is currently in test mode.</p>
          </div>
        </Reveal>
        <Reveal delay={380}>
          <div className="mt-12 rounded-2xl border border-border bg-background/50 px-6 py-7 text-center">
            <h3 className="text-lg font-semibold text-foreground">Already have a Kaarox account?</h3>
            <p className="mx-auto mt-3 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">Sign in with your existing Kaarox account to check your current membership, billing period and payment provider. You do not need to purchase a second subscription.</p>
            <a href={`${import.meta.env.BASE_URL}subscribe.html?period=${period}`} className="mt-5 inline-flex font-semibold text-primary transition-opacity hover:opacity-80">Check my subscription <span aria-hidden="true" className="ml-2">→</span></a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
