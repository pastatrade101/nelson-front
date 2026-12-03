<script lang="ts">
  import { t, lh, localeTag } from '$lib/i18n/ui';
  /**
   * The quotation as the traveller sees it.
   *
   * Opened from a WhatsApp link, so it is built mobile-first and kept to one
   * screen of substance: what the trip is, who it is for, what it costs, and
   * what to do about it. No navigation, no upsell.
   *
   * The page has one job, and it is not "reply" — by the time someone opens
   * this they already have a price, so the primary action is accepting it.
   * WhatsApp stays as the second action, because questions about dates, rooms
   * and traveller counts are exactly what a chat is better at than a form.
   *
   * Accepting is agreement, not a booking and not a payment. Nothing here
   * takes money or promises a seat.
   */
  import { enhance } from '$app/forms';
  import { CalendarDays, CheckCircle2, Clock, MessageCircle, ShieldCheck, Users } from '@lucide/svelte';
  import { fmt } from '$lib/i18n/ui';
  import { brand } from '$lib/brand';
  import { publicSettings, settingText } from '$lib/settings';
  import Img from '$lib/components/public/Img.svelte';
  import type { ActionData, PageData } from './$types';

  export let data: PageData;
  export let form: ActionData;

  $: quote = data.quotation as Record<string, any>;
  $: travellers = Number(quote.adults ?? 0) + Number(quote.children ?? 0);
  $: items = Array.isArray(quote.items) ? (quote.items as Array<Record<string, any>>) : [];

  const money = (amount: unknown, currency: unknown) =>
    `${String(currency ?? 'USD')} ${Number(amount ?? 0).toLocaleString($localeTag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const day = (value: unknown) =>
    value ? $fmt.date(new Date(String(value)), { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  $: waDigits = (settingText($publicSettings, 'whatsapp_number') || '').replace(/[^0-9]/g, '');
  $: waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent($t('quote_page.wa_message', { code: quote.quote_code }))}`
    : '';

  // An expired quote still displays — the traveller should see what they were
  // offered — but it says so plainly rather than implying the price still stands.
  $: expired =
    quote.status === 'expired' ||
    (quote.valid_until ? new Date(`${String(quote.valid_until).slice(0, 10)}T23:59:59.999Z`).getTime() < Date.now() : false);

  $: accepted = quote.status === 'accepted';
  $: declined = quote.status === 'declined';
  /** Only a live quotation can be answered. */
  $: actionable = !accepted && !declined && !expired;

  // What the traveller is told the quotation's state is. 'viewed' and 'sent'
  // are our bookkeeping, not their business: to them both mean it is waiting
  // on their answer.
  $: state = accepted
    ? { label: $t('quote_page.state_accepted'), tone: 'accepted' }
    : declined
      ? { label: $t('quote_page.state_closed'), tone: 'muted' }
      : expired
        ? { label: $t('quote_page.state_expired'), tone: 'muted' }
        : { label: $t('quote_page.state_pending'), tone: 'pending' };

  /** 'idle' until the traveller commits to answering, so the page opens calm. */
  let mode: 'idle' | 'accept' | 'decline' = 'idle';
  let submitting = false;

  const submit = () => {
    submitting = true;
    return async ({ update }: { update: (options?: { reset?: boolean }) => Promise<void> }) => {
      await update({ reset: false });
      submitting = false;
      mode = 'idle';
    };
  };
</script>

<svelte:head>
  <title>{$t('quote_page.seo_title', { code: quote.quote_code })} | {brand.name}</title>
  <!-- A private document: never indexed, never followed. -->
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="min-h-screen bg-canvas py-8 md:py-14">
  <div class="mx-auto w-full max-w-2xl px-4">
    <header class="text-center">
      <p class="eyebrow text-clay">{$t('quote_page.eyebrow')}</p>
      <h1 class="type-h1 mt-2 text-heading">{quote.title}</h1>
      <div class="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-ink/55">
        <span>{$t('quote_page.reference', { code: quote.quote_code })}</span>
        <span
          class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em]
            {state.tone === 'accepted'
            ? 'bg-forest/10 text-forest'
            : state.tone === 'pending'
              ? 'bg-clay/10 text-clay'
              : 'bg-ink/[0.06] text-ink/50'}"
        >
          {#if state.tone === 'accepted'}<CheckCircle2 size={12} />{:else if state.tone === 'pending'}<Clock size={12} />{/if}
          {state.label}
        </span>
      </div>
    </header>

    {#if expired && !accepted && !declined}
      <p class="mt-6 rounded-[8px] border border-clay/25 bg-clay/[0.06] px-4 py-3 text-center text-sm text-clay">
        {$t('quote_page.expired_note')}
      </p>
    {/if}

    <section class="mt-6 overflow-hidden rounded-[12px] border border-ink/10 bg-surface shadow-[0_18px_50px_rgba(57,61,50,0.07)]">
      {#if quote.tour?.main_image_url}
        <Img src={quote.tour.main_image_url} alt="" width={900} sizes="(max-width: 768px) 100vw, 672px" className="h-52 w-full object-cover md:h-64" />
      {/if}

      <div class="grid gap-5 p-5 md:p-7">
        <dl class="grid grid-cols-2 gap-4 text-sm">
          {#if travellers}
            <div>
              <dt class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45"><Users size={12} /> {$t('common.travellers')}</dt>
              <dd class="mt-1 font-serif text-lg font-semibold text-heading">
                {$t('common.adults_count', { count: Number(quote.adults) })}{#if Number(quote.children) > 0}, {$t('common.children_count', { count: Number(quote.children) })}{/if}
              </dd>
            </div>
          {/if}
          {#if quote.travel_date}
            <div>
              <dt class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45"><CalendarDays size={12} /> {$t('form.travel_date')}</dt>
              <dd class="mt-1 font-serif text-lg font-semibold text-heading">{day(quote.travel_date)}</dd>
            </div>
          {/if}
        </dl>

        {#if items.length}
          <div class="border-t border-ink/10 pt-4">
            <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('common.whats_included')}</p>
            <ul class="mt-2 grid gap-2">
              {#each items as item}
                <li class="flex items-start justify-between gap-3 text-sm">
                  <span class="flex min-w-0 items-start gap-2 text-ink/75">
                    <CheckCircle2 size={15} class="mt-0.5 shrink-0 text-forest" />
                    <span>{item.label ?? item.title ?? ''}</span>
                  </span>
                  {#if item.amount != null}
                    <span class="shrink-0 font-semibold text-heading">{money(item.amount, quote.currency)}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/if}

        {#if quote.notes}
          <div class="border-t border-ink/10 pt-4">
            <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('quote_page.notes')}</p>
            <p class="mt-2 whitespace-pre-line text-base leading-[1.75] text-ink/75">{quote.notes}</p>
          </div>
        {/if}

        <div class="flex items-end justify-between gap-4 border-t border-ink/10 pt-4">
          <div>
            <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('common.total')}</p>
            <p class="font-serif text-3xl font-semibold leading-tight text-heading">{money(quote.total_amount, quote.currency)}</p>
            {#if travellers > 1}
              <p class="mt-0.5 text-xs text-ink/50">{$t('quote_page.for_travellers', { count: travellers })}</p>
            {/if}
          </div>
          {#if quote.valid_until && !expired && !accepted}
            <p class="text-right text-xs text-ink/50">{$t('quote_page.valid_until')}<br /><span class="font-semibold text-heading">{day(quote.valid_until)}</span></p>
          {/if}
        </div>
      </div>
    </section>

    <!-- ── What happens now ────────────────────────────────────────────────── -->
    {#if accepted}
      <section class="mt-6 rounded-[12px] border border-forest/20 bg-forest/[0.05] p-5 md:p-6">
        <p class="flex items-center gap-2 font-serif text-xl font-semibold text-heading">
          <CheckCircle2 size={20} class="text-forest" /> {$t('quote_page.accepted_title')}
        </p>
        <p class="mt-2 text-base leading-[1.75] text-ink/70">
          {#if quote.accepted_at}{$t('quote_page.recorded_on', { date: day(quote.accepted_at) })} {/if}{$t('quote_page.nothing_charged')}
        </p>
        <ol class="mt-4 grid gap-3 border-t border-forest/15 pt-4 text-base text-ink/75">
          <li class="flex gap-3"><span class="font-serif font-semibold text-forest">1</span> {$t('quote_page.step_availability')}</li>
          <li class="flex gap-3"><span class="font-serif font-semibold text-forest">2</span> {$t('quote_page.step_details')}</li>
          <li class="flex gap-3"><span class="font-serif font-semibold text-forest">3</span> {$t('quote_page.step_payment')}</li>
        </ol>
      </section>
    {:else if declined}
      <section class="mt-6 rounded-[12px] border border-ink/10 bg-surface p-5 text-base leading-[1.75] text-ink/70 md:p-6">
        {$t('quote_page.declined_note')}
      </section>
    {/if}

    <!-- ── Actions ─────────────────────────────────────────────────────────── -->
    {#if form?.message}
      <p class="mt-6 rounded-[8px] border border-clay/25 bg-clay/[0.06] px-4 py-3 text-sm text-clay" role="alert">{form.message}</p>
    {/if}

    <div class="mt-6 grid gap-3">
      {#if actionable}
        {#if mode === 'accept'}
          <form method="POST" action="?/accept" use:enhance={submit} class="rounded-[12px] border border-ink/10 bg-surface p-5 md:p-6">
            <p class="font-serif text-xl font-semibold text-heading">{$t('quote_page.accept_title')}</p>
            <p class="mt-1.5 text-base leading-[1.75] text-ink/60">
              {$t('quote_page.accept_lead')}
            </p>

            <div class="mt-4 grid gap-3">
              <label class="grid gap-1.5">
                <span class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('quote_page.lead_traveller')}</span>
                <input
                  name="lead_traveller"
                  type="text"
                  autocomplete="name"
                  value={quote.customer_name ?? ''}
                  class="h-11 rounded-[8px] border border-ink/15 bg-canvas px-3 text-sm text-heading outline-none focus:border-forest"
                />
              </label>
              <div class="grid gap-3 sm:grid-cols-2">
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('form.email')}</span>
                  <input
                    name="email"
                    type="email"
                    autocomplete="email"
                    class="h-11 rounded-[8px] border border-ink/15 bg-canvas px-3 text-sm text-heading outline-none focus:border-forest"
                  />
                </label>
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('form.phone')}</span>
                  <input
                    name="phone"
                    type="tel"
                    autocomplete="tel"
                    class="h-11 rounded-[8px] border border-ink/15 bg-canvas px-3 text-sm text-heading outline-none focus:border-forest"
                  />
                </label>
              </div>
              <label class="grid gap-1.5">
                <span class="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/45">{$t('quote_page.anything_to_know')}</span>
                <textarea
                  name="notes"
                  rows="3"
                  placeholder={$t('quote_page.notes_placeholder')}
                  class="rounded-[8px] border border-ink/15 bg-canvas px-3 py-2.5 text-sm leading-6 text-heading outline-none focus:border-forest"
                ></textarea>
              </label>
            </div>

            <div class="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="submit"
                disabled={submitting}
                class="flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-forest px-6 font-bold text-white transition hover:brightness-110 disabled:opacity-60"
              >
                {submitting ? $t('quote_page.recording') : $t('quote_page.confirm_acceptance')}
              </button>
              <button
                type="button"
                on:click={() => (mode = 'idle')}
                class="flex h-12 items-center justify-center rounded-[10px] border border-ink/15 px-6 text-sm font-semibold text-ink/60 transition hover:text-heading"
              >
                {$t('quote_page.cancel')}
              </button>
            </div>
          </form>
        {:else if mode === 'decline'}
          <form method="POST" action="?/decline" use:enhance={submit} class="rounded-[12px] border border-ink/10 bg-surface p-5 md:p-6">
            <p class="font-serif text-xl font-semibold text-heading">{$t('quote_page.decline_title')}</p>
            <p class="mt-1.5 text-base leading-[1.75] text-ink/60">
              {$t('quote_page.decline_lead')}
            </p>
            <textarea
              name="reason"
              rows="3"
              placeholder={$t('quote_page.reason_placeholder')}
              class="mt-4 w-full rounded-[8px] border border-ink/15 bg-canvas px-3 py-2.5 text-sm leading-6 text-heading outline-none focus:border-forest"
            ></textarea>
            <div class="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="submit"
                disabled={submitting}
                class="flex h-12 flex-1 items-center justify-center rounded-[10px] border border-ink/20 px-6 font-semibold text-heading transition hover:bg-ink/[0.04] disabled:opacity-60"
              >
                {submitting ? $t('quote_page.sending') : $t('quote_page.send_response')}
              </button>
              <button
                type="button"
                on:click={() => (mode = 'idle')}
                class="flex h-12 items-center justify-center rounded-[10px] px-6 text-sm font-semibold text-ink/60 transition hover:text-heading"
              >
                {$t('cta.back')}
              </button>
            </div>
          </form>
        {:else}
          <button
            type="button"
            on:click={() => (mode = 'accept')}
            class="flex h-14 items-center justify-center gap-2 rounded-[10px] bg-forest px-6 text-[17px] font-bold text-white shadow-sm transition hover:brightness-110"
          >
            <CheckCircle2 size={20} /> {$t('quote_page.accept_button')}
          </button>
        {/if}
      {/if}

      {#if waHref}
        <a
          class="flex items-center justify-center gap-2 rounded-[10px] transition
            {actionable && mode === 'idle'
            ? 'border border-[#25D366]/40 bg-[#25D366]/[0.08] px-6 py-3.5 font-semibold text-[#128C4B] hover:bg-[#25D366]/[0.14]'
            : 'h-14 bg-[#25D366] px-6 font-bold text-white shadow-sm hover:brightness-105'}"
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={19} />
          {#if expired}{$t('quote_page.wa_expired')}{:else if accepted}{$t('quote_page.wa_accepted')}{:else}{$t('quote_page.wa_default')}{/if}
        </a>
      {/if}
    </div>

    {#if actionable && mode === 'idle'}
      <p class="mt-4 flex items-center justify-center gap-1.5 text-center text-sm leading-[1.6] text-ink/50">
        <ShieldCheck size={13} /> {$t('quote_page.no_payment')}
      </p>
      <p class="mt-3 text-center">
        <button type="button" on:click={() => (mode = 'decline')} class="text-xs text-ink/40 underline underline-offset-4 transition hover:text-ink/70">
          {$t('quote_page.decline_title')}
        </button>
      </p>
    {/if}

    <p class="mt-8 text-center text-sm leading-[1.6] text-ink/45">
      {$t('quote_page.prepared_by', { name: brand.name })}
      {#if !accepted}{$t('quote_page.prices_held')}{/if}
    </p>
  </div>
</main>
