<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  import { onMount } from 'svelte';
  import { CalendarDays, CheckCircle2, LogOut, MapPin, MessageCircle, Send, Users, Wallet } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { thumbUrl } from '$lib/img';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import RichText from '$lib/components/public/RichText.svelte';
  import { fmt } from '$lib/i18n/ui';

  type Payment = { amount: number; currency: string; payment_method?: string | null; transaction_reference?: string | null; status: string; paid_at?: string | null };
  type Day = { day_number: number; title: string; description?: string | null; accommodation?: string | null; meals?: string | null; activities?: string | null };
  type Trip = {
    booking_code: string;
    full_name: string;
    travel_date?: string | null;
    number_of_adults: number;
    number_of_children: number;
    total_people: number;
    special_requests?: string | null;
    status: string;
    payment_status: string;
    currency: string;
    estimated_amount?: number | null;
    amount_paid: number;
    balance_due: number;
    tour?: { title?: string; main_image_url?: string | null; duration_days?: number | null } | null;
    payments: Payment[];
    itinerary: Day[];
  };

  let loading = true;
  let trip: Trip | null = null;

  let messageText = '';
  let sending = false;
  let messageSent = false;
  let messageError = '';

  // Self-service "email me a fresh link" (shown when there's no valid session).
  let requestEmail = '';
  let requesting = false;
  let requested = false;

  const load = async () => {
    loading = true;
    try {
      const res = await api.trip.me();
      trip = res.data as unknown as Trip;
    } catch {
      trip = null;
    } finally {
      loading = false;
    }
  };

  onMount(load);

  const money = (amount?: number | null, currency = 'USD') =>
    amount == null ? '—' : `${currency} ${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  const prettyDate = (d?: string | null) =>
    d ? $fmt.date(d, { year: 'numeric', month: 'long', day: 'numeric' }) : $t('trip_page.to_be_confirmed');

  const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const statusLabel = (s: string) => {
    const key = `trip_page.status_${s}`;
    const text = $t(key);
    return text === key ? titleCase(s) : text;
  };

  const statusTone = (s: string) =>
    ({
      confirmed: 'bg-forest/10 text-forest',
      completed: 'bg-forest/10 text-forest',
      paid: 'bg-forest/10 text-forest',
      partial: 'bg-emnel-gold/15 text-clay',
      pending: 'bg-emnel-gold/15 text-clay',
      unpaid: 'bg-clay/10 text-clay',
      cancelled: 'bg-red-100 text-red-700'
    })[s] ?? 'bg-ink/10 text-ink/70';

  const sendMessage = async () => {
    if (messageText.trim().length < 2 || sending) return;
    sending = true;
    messageError = '';
    try {
      await api.trip.message(messageText.trim());
      messageSent = true;
      messageText = '';
    } catch (e) {
      messageError = e instanceof Error ? e.message : $t('trip_page.message_failed');
    } finally {
      sending = false;
    }
  };

  const logout = async () => {
    try {
      await api.trip.logout();
    } catch {
      /* ignore */
    }
    trip = null;
  };

  const requestLink = async () => {
    if (!requestEmail.trim() || requesting) return;
    requesting = true;
    try {
      await api.trip.requestAccess(requestEmail.trim());
    } catch {
      /* response is intentionally generic; ignore errors */
    }
    requested = true;
    requesting = false;
  };
</script>

<svelte:head>
  <title>{$t('trip_page.seo_title')} · Emnel Adventures</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="container-shell py-10 md:py-14">
  {#if loading}
    <div class="grid min-h-[40vh] place-items-center">
      <p class="text-sm font-medium text-ink/55">{$t('trip_page.loading')}</p>
    </div>
  {:else if !trip}
    <!-- No / invalid / expired session -->
    <div class="mx-auto max-w-lg rounded-2xl border border-ink/10 bg-surface p-8 text-center shadow-soft">
      <span class="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emnel-gold/10 text-emnel-gold"><MapPin size={22} /></span>
      <h1 class="type-h1 mt-4 text-heading">{$t('trip_page.access_title')}</h1>
      <p class="type-lead mt-2 text-ink/65">
        {$t('trip_page.access_lead')}
      </p>

      {#if requested}
        <div class="mt-5 flex items-start gap-2 rounded-xl border border-forest/20 bg-forest/[0.06] p-3 text-left text-sm font-medium text-forest">
          <CheckCircle2 size={16} class="mt-0.5 shrink-0" /> {$t('trip_page.link_sent')}
        </div>
      {:else}
        <div class="mt-5 flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            bind:value={requestEmail}
            placeholder="you@example.com"
            class="h-11 flex-1 rounded-xl border border-ink/15 bg-surface px-3.5 text-sm text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15"
          />
          <button
            type="button"
            class="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-deep-green px-5 font-bold text-white transition hover:bg-forest disabled:opacity-60"
            on:click={requestLink}
            disabled={requesting || !requestEmail.trim()}
          >
            <Send size={16} /> {requesting ? $t('trip_page.sending') : $t('trip_page.email_me_link')}
          </button>
        </div>
      {/if}
      <a href={$lh('/contact')} class="mt-4 inline-block text-sm font-semibold text-forest hover:text-heading">{$t('trip_page.or_contact_us')}</a>
    </div>
  {:else}
    <!-- Header -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="eyebrow text-emnel-gold">{$t('trip_page.eyebrow')}</p>
        <h1 class="type-h1 mt-1 text-heading">{trip.tour?.title ?? $t('trip_page.default_title')}</h1>
        <p class="mt-1 text-sm text-ink/60">{$t('common.booking_reference')} <span class="font-mono font-bold text-ink/80">{trip.booking_code}</span></p>
      </div>
      <div class="flex items-center gap-2">
        <span class={`inline-flex h-7 items-center rounded-full px-3 text-xs font-bold ${statusTone(trip.status)}`}>{statusLabel(trip.status)}</span>
        <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 px-3 text-xs font-semibold text-ink/70 transition hover:bg-sand" on:click={logout}><LogOut size={14} /> {$t('trip_page.sign_out')}</button>
      </div>
    </div>

    <div class="mt-8 grid gap-6 lg:grid-cols-3">
      <!-- Left: trip + itinerary -->
      <div class="grid content-start gap-6 lg:col-span-2">
        <!-- Trip summary -->
        <div class="overflow-hidden rounded-2xl border border-ink/10 bg-surface shadow-soft">
          {#if trip.tour?.main_image_url}
            <ResponsiveImage imgClass="h-44 w-full object-cover md:h-56" src={trip.tour.main_image_url} fallbackSrc={thumbUrl(trip.tour, 'main_image_url')} alt={trip.tour?.title ?? $t('trip_page.trip_alt')} sizes="(min-width:1024px) 66vw, 100vw" width={1000} />
          {/if}
          <div class="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
            <div class="flex items-start gap-2.5">
              <CalendarDays size={18} class="mt-0.5 shrink-0 text-forest" />
              <div><p class="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{$t('form.travel_date')}</p><p class="text-sm font-semibold text-ink">{prettyDate(trip.travel_date)}</p></div>
            </div>
            <div class="flex items-start gap-2.5">
              <Users size={18} class="mt-0.5 shrink-0 text-forest" />
              <div><p class="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{$t('common.travellers')}</p><p class="text-sm font-semibold text-ink">{$t('common.adults_count', { count: trip.number_of_adults })}{trip.number_of_children ? `, ${$t('common.children_count', { count: trip.number_of_children })}` : ''}</p></div>
            </div>
            {#if trip.tour?.duration_days}
              <div class="flex items-start gap-2.5">
                <MapPin size={18} class="mt-0.5 shrink-0 text-forest" />
                <div><p class="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{$t('common.duration')}</p><p class="text-sm font-semibold text-ink">{$t('common.days', { count: trip.tour.duration_days })}</p></div>
              </div>
            {/if}
          </div>
          {#if trip.special_requests}
            <div class="border-t border-ink/10 px-5 py-4">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{$t('trip_page.your_notes')}</p>
              <p class="mt-1 text-base leading-[1.75] text-ink/75">{trip.special_requests}</p>
            </div>
          {/if}
        </div>

        <!-- Itinerary -->
        {#if trip.itinerary.length}
          <div class="rounded-2xl border border-ink/10 bg-surface p-5 shadow-soft md:p-6">
            <h2 class="type-card text-heading">{$t('trip_page.itinerary')}</h2>
            <ol class="mt-4 grid gap-4">
              {#each trip.itinerary as day (day.day_number)}
                <li class="flex gap-4">
                  <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest/10 text-sm font-bold text-forest">{day.day_number}</span>
                  <div class="min-w-0">
                    <p class="font-bold text-ink">{day.title}</p>
                    {#if day.description}<RichText value={day.description} className="mt-1 text-base leading-[1.75] text-ink/70" />{/if}
                    <div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/55">
                      {#if day.accommodation}<span>🏕 {day.accommodation}</span>{/if}
                      {#if day.meals}<span>🍽 {day.meals}</span>{/if}
                    </div>
                  </div>
                </li>
              {/each}
            </ol>
          </div>
        {/if}
      </div>

      <!-- Right: payments + message -->
      <div class="grid content-start gap-6">
        <!-- Payments -->
        <div class="rounded-2xl border border-ink/10 bg-surface p-5 shadow-soft md:p-6">
          <div class="flex items-center gap-2"><Wallet size={18} class="text-forest" /><h2 class="type-card text-heading">{$t('trip_page.payments')}</h2></div>
          <dl class="mt-4 grid gap-2.5 text-sm">
            <div class="flex items-center justify-between"><dt class="text-ink/55">{$t('trip_page.trip_total')}</dt><dd class="font-semibold text-ink">{money(trip.estimated_amount, trip.currency)}</dd></div>
            <div class="flex items-center justify-between"><dt class="text-ink/55">{$t('trip_page.paid')}</dt><dd class="font-semibold text-forest">{money(trip.amount_paid, trip.currency)}</dd></div>
            <div class="flex items-center justify-between border-t border-ink/10 pt-2.5"><dt class="font-semibold text-ink">{$t('trip_page.balance_due')}</dt><dd class="text-base font-extrabold text-heading">{money(trip.balance_due, trip.currency)}</dd></div>
          </dl>
          <span class={`mt-3 inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-bold ${statusTone(trip.payment_status)}`}>{statusLabel(trip.payment_status)}</span>

          {#if trip.payments.length}
            <ul class="mt-4 grid gap-2 border-t border-ink/10 pt-4">
              {#each trip.payments as p}
                <li class="flex items-center justify-between text-xs">
                  <span class="text-ink/60">{p.paid_at ? prettyDate(p.paid_at) : statusLabel(p.status)}{p.payment_method ? ` · ${p.payment_method}` : ''}</span>
                  <span class="font-semibold text-ink">{money(p.amount, p.currency)}</span>
                </li>
              {/each}
            </ul>
          {/if}
          <p class="mt-4 text-sm leading-[1.6] text-ink/50">{$t('trip_page.pay_note')}</p>
        </div>

        <!-- Message -->
        <div class="rounded-2xl border border-ink/10 bg-surface p-5 shadow-soft md:p-6">
          <div class="flex items-center gap-2"><MessageCircle size={18} class="text-forest" /><h2 class="type-card text-heading">{$t('trip_page.message_title')}</h2></div>
          {#if messageSent}
            <div class="mt-4 flex items-start gap-2 rounded-xl border border-forest/20 bg-forest/[0.06] p-3 text-sm font-medium text-forest">
              <CheckCircle2 size={16} class="mt-0.5 shrink-0" /> {$t('trip_page.message_thanks')}
            </div>
            <button type="button" class="mt-3 text-sm font-semibold text-forest hover:text-heading" on:click={() => (messageSent = false)}>{$t('trip_page.send_another')}</button>
          {:else}
            <textarea
              bind:value={messageText}
              rows="4"
              maxlength="4000"
              placeholder={$t('trip_page.message_placeholder')}
              class="mt-3 w-full rounded-xl border border-ink/15 bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15"
            ></textarea>
            {#if messageError}<p class="mt-2 text-xs font-medium text-red-600">{messageError}</p>{/if}
            <button
              type="button"
              class="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-deep-green px-5 font-bold text-white transition hover:bg-forest disabled:opacity-60"
              on:click={sendMessage}
              disabled={sending || messageText.trim().length < 2}
            >
              <Send size={16} /> {sending ? $t('trip_page.sending') : $t('trip_page.send_message')}
            </button>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</section>
