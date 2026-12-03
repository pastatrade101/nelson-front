<script lang="ts">
  import { t, lh, fmt } from '$lib/i18n/ui';
  /**
   * "Plan a fly-in safari": the enquiry at the foot of the flights hub and
   * every route page. Saved as a booking request like every other lead
   * (Admin › Bookings, the team email), with the flight in its lead details.
   * Nothing here books a seat: the team builds the flights into a quote.
   */
  import { tick } from 'svelte';
  import { CheckCircle2 } from '@lucide/svelte';
  import { page } from '$app/stores';
  import { api, ApiRequestError } from '$lib/api/client';
  import { trackEvent } from '$lib/analytics';
  import { currency } from '$lib/currency';
  import { newIdempotencyKey } from '$lib/idempotency';
  import { publicSettings, settingText } from '$lib/settings';
  import WhatsAppCta from '../WhatsAppCta.svelte';

  /** The hub's slug or the route's slug: where the request came from. */
  export let sourcePage = 'tanzania-safari-flights';
  /** Prefills "Interested in", e.g. "Arusha → Kogatende". */
  export let interestedIn = '';
  export let heading = '';
  export let intro: string | null = null;
  /** The route slug, for analytics only. */
  export let routeSlug = '';

  const TRAVELLERS = [1, 2, 3, 4, 5, 6];
  const months = (() => {
    const now = new Date();
    return Array.from({ length: 18 }, (_, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
      return { value: d.toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }), date: d };
    });
  })();

  let interest = interestedIn;
  let month = '';
  let travellers = 2;
  let notes = '';
  let fullName = '';
  let email = '';
  let hp = '';
  let key = newIdempotencyKey();
  let busy = false;
  let errors: string[] = [];
  let submitError = '';
  let bookingCode = '';
  let errorsEl: HTMLDivElement;
  let doneEl: HTMLDivElement;

  $: replyLine = settingText($publicSettings, 'default_response_time_message');
  $: shownIntro = intro === null ? $t('flight_enquiry.intro') : intro;
  $: waMessage = interest.trim()
    ? `Hello Emnel, I would like to plan a fly-in safari. Interested in: ${interest.trim()}.`
    : 'Hello Emnel, I would like to plan a fly-in safari.';

  const validate = () => {
    const e: string[] = [];
    if (fullName.trim().length < 2) e.push('dest_enquiry.err_name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.push('dest_enquiry.err_email');
    return e;
  };

  async function submit() {
    if (busy || bookingCode) return;
    errors = validate();
    if (errors.length) {
      await tick();
      errorsEl?.focus();
      return;
    }
    const people = travellers === 6 ? '6 or more' : String(travellers);
    const payload = {
      tour_id: null,
      full_name: fullName.trim(),
      email: email.trim(),
      travel_date: null,
      number_of_adults: Number(travellers),
      number_of_children: 0,
      message: [
        `Fly-in safari${interest.trim() ? ` · Interested in: ${interest.trim()}` : ''}`,
        `${month || 'Month not chosen'} · ${people} traveller${travellers === 1 ? '' : 's'}`,
        notes.trim()
      ]
        .filter(Boolean)
        .join('\n'),
      source: 'begin_your_journey',
      currency: 'USD',
      selected_currency: $currency.selectedCurrency,
      idempotency_key: key,
      hp_company: hp,
      lead_context: {
        v: 1,
        form_type: 'flights_enquiry',
        lead_source: 'Website Safari Flights',
        source_page: sourcePage,
        source_page_url: $page.url.href,
        interested_in: interest.trim() || 'Not stated',
        travel_month: month || 'Not sure yet',
        travellers: people,
        consent_scope: 'Contact about this trip request only; not marketing',
        submitted_at: new Date().toISOString()
      }
    };

    busy = true;
    submitError = '';
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await api.bookings.create(payload, controller.signal);
      const code = (response.data as { booking_code?: string } | null)?.booking_code;
      if (!code) throw new Error($t('dest_enquiry.err_not_confirmed'));
      bookingCode = code;
      trackEvent('enquiry_submit', {
        transaction_id: code,
        lead_type: 'flights_enquiry',
        source: sourcePage,
        page: 'flights',
        route_slug: routeSlug || undefined
      });
      await tick();
      doneEl?.focus();
    } catch (error) {
      // A refused request was not saved, so a retry may use a fresh key; an
      // uncertain failure keeps it, so a retry cannot save the request twice.
      if (error instanceof ApiRequestError && [400, 422].includes(error.status)) key = newIdempotencyKey();
      submitError = controller.signal.aborted
        ? $t('dest_enquiry.err_timeout')
        : error instanceof Error ? error.message : $t('dest_enquiry.err_send');
      trackEvent('form_submit_error', { form_name: 'flights_enquiry', error_type: 'submission' });
    } finally {
      window.clearTimeout(timeout);
      busy = false;
    }
  }
</script>

<div class="flight-enquiry border border-ink/10 bg-white p-6 md:p-8">
  {#if bookingCode}
    <div class="py-4 text-center" bind:this={doneEl} tabindex="-1">
      <CheckCircle2 size={36} strokeWidth={1.4} class="mx-auto text-forest" />
      <h2 class="type-card mt-4 text-heading">{$t('dest_enquiry.thank_you', { name: fullName.trim().split(' ')[0] })}</h2>
      <p class="mt-3 text-sm leading-[1.6] text-ink/70">{$t('flight_enquiry.done_body', { email: email.trim() })}</p>
      <p class="mt-4 text-[13px] text-ink/60">{$t('common.your_reference')} <span class="font-semibold text-heading">{bookingCode}</span></p>
      <p class="mt-2 text-[13px] leading-[1.6] text-ink/60">{$t('flight_enquiry.done_note')}</p>
    </div>
  {:else}
    <form on:submit|preventDefault={submit} novalidate>
      <h2 class="font-serif text-[28px] font-normal leading-tight text-heading">{heading || $t('flight_enquiry.heading')}</h2>
      {#if shownIntro}<p class="mt-2 text-[14px] leading-[1.6] text-ink/65">{shownIntro}</p>{/if}

      {#if errors.length}
        <div class="mt-4 border border-[#dfb9ac] bg-[#fff4f1] p-3 text-sm leading-[1.6] text-[#903d26]" bind:this={errorsEl} tabindex="-1" role="alert">
          <ul class="list-disc pl-4">{#each errors as error}<li>{$t(error)}</li>{/each}</ul>
        </div>
      {/if}

      <div class="mt-5 grid gap-4 md:grid-cols-2">
        <label class="md:col-span-2">{$t('flight_enquiry.interested_in')}
          <input type="text" bind:value={interest} placeholder={$t('flight_enquiry.interested_placeholder')} maxlength="200" />
        </label>
        <label>{$t('dest_enquiry.when_travelling')}
          <select bind:value={month}>
            <option value="">{$t('dest_enquiry.month_and_year')}</option>
            {#each months as option}<option value={option.value}>{$fmt.date(option.date, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</option>{/each}
          </select>
        </label>
        <label>{$t('common.travellers')}
          <select bind:value={travellers}>
            {#each TRAVELLERS as n}<option value={n}>{n === 6 ? $t('dest_enquiry.six_or_more') : $t('common.adults_count', { count: n })}</option>{/each}
          </select>
        </label>
        <label class="md:col-span-2">{$t('flight_enquiry.anything_else')} <span class="font-normal text-ink/55">{$t('flight_enquiry.optional_paren')}</span>
          <textarea rows="3" bind:value={notes} maxlength="1000" placeholder={$t('flight_enquiry.notes_placeholder')}></textarea>
        </label>
        <label>{$t('form.name')}<input type="text" autocomplete="name" bind:value={fullName} required /></label>
        <label>{$t('form.email')}<input type="email" autocomplete="email" placeholder="you@example.com" bind:value={email} required /></label>
      </div>

      <!-- Left empty by people; bots fill it. -->
      <div class="honeypot" aria-hidden="true"><label>Company<input type="text" tabindex="-1" autocomplete="off" bind:value={hp} /></label></div>

      {#if submitError}<p class="mt-4 text-sm leading-[1.6] text-[#903d26]" role="alert">{submitError}</p>{/if}

      <div class="mt-6 grid gap-3 sm:grid-cols-2">
        <button type="submit" class="inline-flex h-12 w-full items-center justify-center bg-deep-green px-6 text-[15px] font-semibold text-white transition hover:bg-forest disabled:cursor-wait disabled:opacity-70" disabled={busy}>
          {busy ? $t('dest_enquiry.sending') : $t('dest_enquiry.send_request')}
        </button>
        <WhatsAppCta
          variant="ghost"
          context="flights_enquiry"
          meta={{ page: 'flights', route_slug: routeSlug || undefined }}
          message={waMessage}
          className="inline-flex h-12 w-full items-center justify-center border border-ink/20 text-[15px] font-semibold text-heading transition hover:border-ink/40"
          label={$t('dest_enquiry.chat_whatsapp')}
        >{$t('dest_enquiry.chat_whatsapp')}</WhatsAppCta>
      </div>
      <p class="mt-3 text-[12px] leading-[1.6] text-ink/60">{$t('dest_enquiry.no_payment')}{#if replyLine} · {replyLine}{/if}</p>
    </form>
  {/if}
</div>

<style>
  .flight-enquiry label { display: block; min-width: 0; font-size: 13px; font-weight: 600; color: rgb(var(--c-heading)); }
  .flight-enquiry input,
  .flight-enquiry select,
  .flight-enquiry textarea {
    display: block; width: 100%; min-width: 0; margin-top: 6px; border: 1px solid rgb(var(--c-ink) / 0.18);
    background: #fff; padding: 10px 12px; font-size: 16px; font-weight: 400; line-height: 1.4;
    color: rgb(var(--c-ink)); border-radius: 0;
  }
  .flight-enquiry textarea { resize: vertical; }
  .flight-enquiry input:focus,
  .flight-enquiry select:focus,
  .flight-enquiry textarea:focus { outline: 2px solid rgb(var(--c-emnel-gold)); outline-offset: 1px; }
  .flight-enquiry button:focus-visible { outline: 3px solid rgb(var(--c-emnel-gold)); outline-offset: 3px; }
  .honeypot { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
</style>
