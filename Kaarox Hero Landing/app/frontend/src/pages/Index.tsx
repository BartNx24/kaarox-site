
import { useCallback, useEffect, useState } from 'react';
import { Hero } from '@/components/kaarox/Hero';
import { AppStoreButton } from '@/components/kaarox/AppStoreButton';
import { IntroSequence, shouldPlayIntro } from '@/components/kaarox/IntroSequence';
import { ProlongedShareScroll } from '@/components/kaarox/ProlongedShareScroll';
import {
  ForCustomersSection,
  RealLifeSection,
} from '@/components/kaarox/StoryDiscover';
import {
  CommunitySection,
  ForProvidersSection,
  IndustriesSection,
  TechnologySection,
} from '@/components/kaarox/StoryProviders';
import { Reveal } from '@/components/kaarox/Motion';

/* --------------------------------------------------
   Kaarox subscription plans
-------------------------------------------------- */

const SUBSCRIPTION_PLANS = [
  {
    id: 'basic',
    name: 'Basic',
    price: 9,
    description:
      'Build your local network, increase your visibility and help potential customers discover your professional activities.',
  },
  {
    id: 'standard',
    name: 'Standard',
    price: 19,
    description:
      'Expand your professional reach, present your services to a wider audience and connect with more potential customers.',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 39,
    description:
      'Maximize your professional visibility, expand your network and discover new opportunities to grow your activities.',
  },
];

/* --------------------------------------------------
   Subscription section
-------------------------------------------------- */

function SubscriptionsSection() {
  return (
    <section
      id="subscriptions"
      className="relative scroll-mt-24 overflow-x-clip border-t border-border"
    >
      <div
        aria-hidden="true"
        className="page-aura pointer-events-none absolute inset-0 -z-10"
      />

      <div className="mx-auto max-w-screen-xl px-6 py-24 sm:px-8 lg:px-12 lg:py-32">
        <Reveal>
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Kaarox Membership
            </span>

            <h2 className="mx-auto mt-6 max-w-[24ch] text-balance text-foreground">
              Choose your Kaarox plan.
            </h2>

            <p className="mx-auto mt-6 max-w-[55ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Discover more opportunities, increase your visibility,
              connect with the right people and grow your professional
              network with Kaarox.
            </p>
          </div>
        </Reveal>

        {/* Subscription cards */}
        <div className="mt-14 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {SUBSCRIPTION_PLANS.map((plan, index) => (
            <Reveal key={plan.id} delay={index * 100}>
              <div
                className="
                  relative
                  flex
                  h-full
                  flex-col
                  overflow-hidden
                  rounded-3xl
                  border
                  border-border
                  bg-background/80
                  p-7
                  backdrop-blur-xl
                  transition-all
                  duration-300
                  hover:border-primary/60
                  sm:p-8
                "
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/5 blur-3xl"
                />

                <h3 className="text-2xl font-semibold tracking-tight text-foreground">
                  {plan.name}
                </h3>

                <div className="mt-7 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight text-foreground">
                    ${plan.price}
                  </span>

                  <span className="text-sm text-muted-foreground">
                    / 30 days
                  </span>
                </div>

                <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">
                  USD
                </p>

                <div className="my-7 h-px bg-border" />

                <p className="flex-1 text-base leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <a
                  href={`/subscribe.html?plan=${plan.id}`}
                  aria-label={`View Kaarox ${plan.name} subscription checkout`}
                  className="
                    mt-8
                    inline-flex
                    min-h-[50px]
                    w-full
                    items-center
                    justify-center
                    rounded-full
                    border
                    border-primary
                    bg-primary/5
                    px-6
                    py-3
                    text-sm
                    font-semibold
                    text-primary
                    transition-all
                    duration-200
                    hover:bg-primary
                    hover:text-primary-foreground
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-primary
                    focus-visible:ring-offset-2
                    focus-visible:ring-offset-background
                  "
                >
                  View {plan.name} checkout
                </a>
              </div>
            </Reveal>
          ))}
        </div>

        {/* Payment methods */}
        <Reveal delay={300}>
          <div className="mt-12 text-center">
            <p className="text-sm font-semibold text-foreground">
              Planned website payment methods
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {[
                'M-Pesa',
                'Orange Money',
                'Airtel Money',
                'Visa',
                'Mastercard',
                'PayPal',
              ].map((method) => (
                <span
                  key={method}
                  className="rounded-full border border-border bg-background/60 px-4 py-2 text-sm text-muted-foreground"
                >
                  {method}
                </span>
              ))}
            </div>

            <p className="mx-auto mt-7 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
              All prices are displayed in USD. Website subscriptions
              are designed as single payments for 30 days, without
              automatic renewal.
            </p>

            <p className="mx-auto mt-3 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
              Website payments are not yet available. Payment methods
              will become available once the payment system is activated.
            </p>
          </div>
        </Reveal>

        {/* Existing account information */}
        <Reveal delay={380}>
          <div className="mt-12 rounded-2xl border border-border bg-background/50 px-6 py-7 text-center">
            <h3 className="text-lg font-semibold text-foreground">
              Already have a Kaarox account?
            </h3>

            <p className="mx-auto mt-3 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
              Use your existing Kaarox account when purchasing a
              subscription through the website. Once web payment
              activation is available, your subscription will be
              connected to your account.
            </p>

            <a
              href="/subscribe.html"
              className="mt-5 inline-flex font-semibold text-primary transition-opacity hover:opacity-80"
            >
              View subscription checkout
              <span aria-hidden="true" className="ml-2">
                →
              </span>
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * The Kaarox landing page, told as one continuous scroll.
 *
 *   hero             the product
 *   real life        footage mosaic + oversized category words
 *   customers        the journey, activity turning into interface
 *   providers        alternating footage with messaging opposite
 *   prolonged share  the scroll-controlled centrepiece
 *   community        UI cards emerging from behind footage
 *   industries       masked windows expanding and contracting
 *   technology       a short atmospheric beat
 *   subscriptions    Kaarox membership and website checkout
 *   final CTA        back to the simplicity of the opening
 */

export default function Index() {
  // Decide before the first paint so the hero never
  // flashes behind the intro.
  const [introPlaying, setIntroPlaying] = useState(
    () => shouldPlayIntro(),
  );

  const handleIntroDone = useCallback(
    () => setIntroPlaying(false),
    [],
  );

  // The design is authored for the dark palette only.
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <main id="top" className="min-h-screen bg-background">
      {introPlaying && (
        <IntroSequence onDone={handleIntroDone} />
      )}

      {/* The hero mounts and plays its entrance immediately,
          underneath the overlay. */}
      <Hero />

      <RealLifeSection />

      <ForCustomersSection />

      <ForProvidersSection />

      <ProlongedShareScroll />

      <CommunitySection />

      <IndustriesSection />

      <TechnologySection />

      {/* ---- Subscription plans ---- */}
      <SubscriptionsSection />

      {/* ---- Final CTA ---- */}
      <section
        id="download"
        className="relative overflow-x-clip border-t border-border"
      >
        <div
          aria-hidden="true"
          className="page-aura pointer-events-none absolute inset-0 -z-10"
        />

        <div className="mx-auto max-w-screen-xl px-6 py-28 text-center sm:px-8 lg:px-12 lg:py-36">
          <Reveal>
            <h2 className="mx-auto max-w-[26ch] text-balance text-foreground">
              Your next connection
              <br />
              could start here.
            </h2>
          </Reveal>

          <Reveal delay={110}>
            <p className="mx-auto mt-7 max-w-[46ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Discover services. Present what you offer.
              Connect with people who matter.
            </p>
          </Reveal>

          <Reveal delay={200}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-5">
              <AppStoreButton className="scale-110" />

              <a
                href="#subscriptions"
                className="
                  inline-flex
                  min-h-[50px]
                  items-center
                  justify-center
                  rounded-full
                  border
                  border-primary
                  bg-primary/5
                  px-7
                  py-3
                  text-sm
                  font-semibold
                  text-primary
                  transition-colors
                  hover:bg-primary
                  hover:text-primary-foreground
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-primary
                "
              >
                Explore subscriptions
              </a>
            </div>
          </Reveal>

          <Reveal delay={290}>
            <div className="mt-16">
              <img
                src="/assets/kaarox-logo.png"
                alt="Kaarox"
                width={2222}
                height={983}
                loading="lazy"
                className="brand-mark mx-auto h-12 w-auto"
              />

              <p className="mt-5 text-lg font-semibold tracking-[-0.02em] text-foreground">
                Connect. Discover.{' '}
                <span className="kx-glow-text text-primary">
                  Grow.
                </span>
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---- Footer ---- */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-screen-xl flex-col items-center justify-between gap-6 px-6 py-10 sm:flex-row sm:px-8 lg:px-12">
          <img
            src="/assets/kaarox-logo.png"
            alt="Kaarox"
            width={2222}
            height={983}
            loading="lazy"
            className="brand-mark h-9 w-auto"
          />

          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground"
          >
            <a
              href="#subscriptions"
              className="font-medium text-primary transition-colors duration-200 ease-out-quart hover:text-foreground"
            >
              Subscriptions
            </a>

            <a
              href="/blog/"
              className="transition-colors duration-200 ease-out-quart hover:md:text-foreground"
            >
              Blog
            </a>

            <a
              href="mailto:support@kaarox.com"
              className="transition-colors duration-200 ease-out-quart hover:md:text-foreground"
            >
              Support
            </a>

            <a
              href="/privacy.html"
              className="transition-colors duration-200 ease-out-quart hover:md:text-foreground"
            >
              Privacy
            </a>

            <a
              href="/terms.html"
              className="transition-colors duration-200 ease-out-quart hover:md:text-foreground"
            >
              Terms
            </a>

            <a
              href="/refund.html"
              className="transition-colors duration-200 ease-out-quart hover:md:text-foreground"
            >
              Refund
            </a>
          </nav>

          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Kaarox.
            All rights reserved.
          </p>
        </div>
      </footer>
    </main>
  );
}
