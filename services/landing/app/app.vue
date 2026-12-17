<script setup>
import { onBeforeUnmount, onMounted } from 'vue'

let stopBacktest

onMounted(async () => {
  const { initializeBacktest } = await import('~/assets/js/backtest.js')
  stopBacktest = initializeBacktest()
})

onBeforeUnmount(() => stopBacktest?.())
</script>

<template>
  <div class="mx-auto min-h-screen w-[min(1080px,100%-32px)] font-sans leading-[normal] text-text">
    <nav
      class="sticky top-3 z-30 mt-3 flex items-center justify-between gap-4 rounded-full border border-border bg-background/65 py-2 pr-2 pl-5 backdrop-blur-xl"
      aria-label="Main navigation"
    >
      <a href="#" class="flex items-center gap-2.5 font-semibold tracking-[-0.02em]">
        <svg viewBox="0 0 20 20" class="size-5 fill-white" aria-hidden="true">
          <rect x="2" y="8" width="3.5" height="9" rx="1" />
          <rect x="8.25" y="3" width="3.5" height="11" rx="1" />
          <rect x="14.5" y="6" width="3.5" height="7" rx="1" />
        </svg>
        Openstrategy
      </a>
      <div class="hidden gap-7 text-[0.9rem] text-muted sm:flex">
        <a href="#results" class="hover:text-text">Strategies</a>
        <a href="#results" class="hover:text-text">Results</a>
        <a href="#daily-data" class="hover:text-text">Data</a>
        <a href="#pricing" class="hover:text-text">Pricing</a>
      </div>
      <button type="button" class="btn btn-primary btn-sm shadow-glow-short">Sign in</button>
    </nav>

    <header class="pt-12 pb-10 text-center sm:pt-14">
      <h1 class="mx-auto max-w-[18ch] text-[clamp(2.4rem,6.5vw,4rem)] leading-[1.04] font-semibold tracking-[-0.045em] text-balance">
        Test your strategy before you trade
      </h1>
      <p class="mx-auto mt-4 max-w-[46ch] text-[1.05rem] leading-relaxed text-balance text-muted">
        Run your rules against historical prices and review every buy and sell before risking money.
      </p>
      <div class="mt-7 flex flex-wrap justify-center gap-4">
        <button type="button" id="start-backtest" class="btn btn-primary">Start backtest</button>
        <a href="#results" id="view-example" class="btn btn-glass">View example</a>
      </div>
    </header>

    <main id="results" class="relative scroll-mt-20">
      <div aria-hidden="true" class="pointer-events-none absolute inset-x-[14%] -top-4 h-20 rounded-full bg-white/20 blur-[70px]"></div>

      <section class="relative rounded-3xl border border-white/12 bg-surface shadow-window">
        <div aria-hidden="true" class="absolute inset-x-12 -top-px h-px bg-linear-to-r from-transparent via-white/70 to-transparent"></div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div>
            <h2 class="text-[1.05rem] font-semibold tracking-[-0.01em]">4 / 12 Moving Average Crossover</h2>
            <p class="mt-1 text-[0.8rem] text-muted">Simulated data for a fictional asset, daily candles</p>
          </div>
          <div class="flex items-center gap-4">
            <span id="progress" class="text-[0.8rem] text-muted tabular-nums" aria-live="polite"></span>
            <button type="button" id="replay" class="btn btn-glass btn-sm">Replay</button>
          </div>
        </div>

        <dl class="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
          <div class="bg-surface px-4 py-4 sm:px-6">
            <dt class="text-[0.8rem] text-muted">Total return</dt>
            <dd id="return" class="mt-1.5 text-[1.75rem] font-semibold tracking-[-0.03em] tabular-nums"></dd>
            <dd class="text-[0.75rem] text-muted">From US$10,000</dd>
          </div>
          <div class="bg-surface px-4 py-4 sm:px-6">
            <dt class="text-[0.8rem] text-muted">Maximum drawdown</dt>
            <dd id="drawdown" class="mt-1.5 text-[1.75rem] font-semibold tracking-[-0.03em] tabular-nums"></dd>
            <dd class="text-[0.75rem] text-muted">Between daily closes</dd>
          </div>
          <div class="bg-surface px-4 py-4 sm:px-6">
            <dt class="text-[0.8rem] text-muted">Sharpe ratio</dt>
            <dd id="sharpe" class="mt-1.5 text-[1.75rem] font-semibold tracking-[-0.03em] tabular-nums"></dd>
            <dd class="text-[0.75rem] text-muted">Annualized, risk-free rate 0</dd>
          </div>
          <div class="bg-surface px-4 py-4 sm:px-6">
            <dt class="text-[0.8rem] text-muted">Trades</dt>
            <dd id="trades" class="mt-1.5 text-[1.75rem] font-semibold tracking-[-0.03em] tabular-nums"></dd>
            <dd id="win-rate" class="text-[0.75rem] text-muted"></dd>
          </div>
        </dl>

        <div class="px-2 pt-4 pb-3 sm:px-4">
          <ul class="mb-3 flex flex-wrap gap-x-5 gap-y-2 px-2 text-[0.75rem] text-muted">
            <li class="flex items-center gap-1.5"><i class="h-0.5 w-3.5 bg-fast"></i>4-day average</li>
            <li class="flex items-center gap-1.5"><i class="h-0.5 w-3.5 bg-slow"></i>12-day average</li>
            <li class="flex items-center gap-1.5"><i class="size-0 border-x-[5px] border-b-8 border-x-transparent border-b-white"></i>Buy</li>
            <li class="flex items-center gap-1.5"><i class="size-0 border-x-[5px] border-t-8 border-x-transparent border-t-white"></i>Sell</li>
            <li class="flex items-center gap-1.5"><i class="size-3 rounded-[3px] bg-white/12"></i>In position</li>
          </ul>

          <div
            id="chart-replay"
            class="relative touch-pan-y"
            tabindex="0"
            role="group"
            aria-label="Price and equity by day. Use the arrow keys to navigate."
          >
            <div id="price-chart" class="chart h-[240px] sm:h-[320px]"></div>
            <p class="mt-4 mb-1 px-2 text-[0.8rem] text-muted">Equity (USD)</p>
            <div id="equity-chart" class="chart h-[130px] sm:h-[160px]"></div>
            <div id="chart-tooltip" class="tooltip top-0" hidden></div>
          </div>
        </div>

        <div class="grid gap-x-8 border-t border-border px-4 text-[0.85rem] text-muted sm:px-6 md:grid-cols-2">
          <details class="min-w-0 py-4">
            <summary class="cursor-pointer hover:text-text">View trades</summary>
            <div class="mt-3 max-h-64 overflow-auto"><table id="trades-table" class="data-table"></table></div>
          </details>
          <details id="daily-data" class="min-w-0 py-4">
            <summary class="cursor-pointer hover:text-text">View daily data</summary>
            <div class="mt-3 max-h-64 overflow-auto"><table id="daily-table" class="data-table"></table></div>
          </details>
        </div>
      </section>
    </main>

    <section id="pricing" class="scroll-mt-20 pt-28">
      <h2 class="text-center text-[clamp(2rem,4.5vw,2.75rem)] font-semibold tracking-[-0.035em]">Plans</h2>
      <p class="mx-auto mt-3 max-w-[46ch] text-center leading-relaxed text-balance text-muted">
        Start for free and upgrade when you need more history. Example pricing.
      </p>

      <div class="mt-12 grid rounded-3xl border border-border bg-surface min-[801px]:grid-cols-3">
        <article class="flex flex-col p-7">
          <h3 class="text-[1rem] font-semibold">Free</h3>
          <p class="mt-1.5 text-[0.85rem] text-muted">For testing your first ideas</p>
          <p class="my-6 text-[2.75rem] font-semibold tracking-[-0.04em]">
            US$0 <span class="text-[0.9rem] font-normal tracking-normal text-muted">/ month</span>
          </p>
          <button type="button" class="btn btn-glass">Get started free</button>
          <ul class="feature-list mt-6">
            <li>5 backtests per month</li>
            <li>1 year of historical data</li>
            <li>Daily candles</li>
          </ul>
        </article>

        <article class="flex flex-col rounded-3xl border border-white/40 bg-featured-surface p-7 shadow-highlight min-[801px]:-my-4 min-[801px]:py-11">
          <h3 class="flex items-center justify-between text-[1rem] font-semibold">
            Pro
            <span class="rounded-full bg-white px-2.5 py-[3px] text-[0.72rem] font-medium text-background">Recommended</span>
          </h3>
          <p class="mt-1.5 text-[0.85rem] text-muted">For those testing strategies every week</p>
          <p class="my-6 text-[2.75rem] font-semibold tracking-[-0.04em]">
            US$19 <span class="text-[0.9rem] font-normal tracking-normal text-muted">/ month</span>
          </p>
          <button type="button" class="btn btn-primary">Choose Pro</button>
          <ul class="feature-list mt-6">
            <li>Unlimited backtests</li>
            <li>10 years of historical data</li>
            <li>1-minute candles</li>
            <li>Export results to CSV</li>
          </ul>
        </article>

        <article class="flex flex-col p-7">
          <h3 class="text-[1rem] font-semibold">Team</h3>
          <p class="mt-1.5 text-[0.85rem] text-muted">For desks and working groups</p>
          <p class="my-6 text-[2.75rem] font-semibold tracking-[-0.04em]">
            US$49 <span class="text-[0.9rem] font-normal tracking-normal text-muted">/ month</span>
          </p>
          <button type="button" class="btn btn-glass">Choose Team</button>
          <ul class="feature-list mt-6">
            <li>Everything in Pro</li>
            <li>Up to 5 users</li>
            <li>Shared strategies</li>
            <li>API access</li>
          </ul>
        </article>
      </div>
    </section>

    <footer class="mt-24 flex flex-wrap justify-between gap-3 border-t border-border py-8 text-[0.8rem] text-muted">
      <span class="font-semibold text-text">Backtesting</span>
      <span>Simulated results do not guarantee future performance. Fees are not included.</span>
    </footer>
  </div>
</template>
