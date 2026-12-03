<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { t, lh, fmt, localeTag } from '$lib/i18n/ui';
  import { page } from '$app/stores';
  import { CalendarDays, Clock, Compass, MapPin, Search, Tag, Users } from '@lucide/svelte';
  import { api } from '$lib/api/client';
  import { revealHeading, staggeredCardReveal, tilt } from '$lib/animations';
  import Button from '$lib/components/public/Button.svelte';
  import SelectInput from '$lib/components/public/SelectInput.svelte';
  import EmptyState from '$lib/components/public/EmptyState.svelte';
  import ErrorState from '$lib/components/public/ErrorState.svelte';
  import LoadingState from '$lib/components/public/LoadingState.svelte';
  import ResponsiveImage from '$lib/components/public/ResponsiveImage.svelte';
  import { origUrl, thumbUrl } from '$lib/img';

  type Departure = {
    available_slots: number | null;
    category_name: string;
    category_slug: string;
    currency: string;
    destination_name: string;
    destination_slug: string;
    duration_days: number | null;
    end_date: string | null;
    id: string;
    main_image_url: string | null;
    notes: string | null;
    price: number | null;
    start_date: string;
    status: string;
    tour_id: string;
    tour_slug: string;
    tour_title: string;
  };

  type Option = { label: string; value: string };

  let departures: Departure[] = [];
  let loading = true;
  let error = '';

  // Initial filters can arrive from the homepage hero search (?destination=&month=).
  let search = '';
  let destination = $page.url.searchParams.get('destination') ?? 'all';
  let category = 'all';
  let month = $page.url.searchParams.get('month') ?? 'all';
  let status = 'all';
  let sort = 'start_date';

  let destinationApi: Option[] = [];
  let categoryApi: Option[] = [];
  $: destinationOptions = [{ label: $t('nav.all_destinations'), value: 'all' }, ...destinationApi];
  $: categoryOptions = [{ label: $t('departures_page.all_categories'), value: 'all' }, ...categoryApi];

  $: statusOptions = [
    { label: $t('departures_page.all_statuses'), value: 'all' },
    { label: $t('departures_page.status_available'), value: 'available' },
    { label: $t('departures_page.status_limited'), value: 'limited' }
  ] as Option[];
  $: sortOptions = [
    { label: $t('departures_page.sort_soonest'), value: 'start_date' },
    { label: $t('departures_page.sort_price'), value: 'price' }
  ] as Option[];

  $: monthOptions = (() => {
    const out: Option[] = [{ label: $t('departures_page.any_month'), value: 'all' }];
    const now = new Date();
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      out.push({ value, label: $fmt.date(d, { month: 'long', year: 'numeric' }) });
    }
    return out;
  })();

  const fmtDate = (value: string | null) =>
    value ? $fmt.date(value, { day: '2-digit', month: 'short', year: 'numeric' }) : '';
  const fmtMoney = (amount: number | null, currency: string) =>
    amount == null ? $t('common.on_request') : `${currency} ${Number(amount).toLocaleString($localeTag)}`;

  // Group departures by tour so the same tour shows once with a list of dates.
  let expanded = new Set<string>();
  const toggleExpand = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    expanded = next;
  };

  $: grouped = (() => {
    const map = new Map<string, Departure[]>();
    for (const d of departures) {
      const list = map.get(d.tour_id) ?? [];
      list.push(d);
      map.set(d.tour_id, list);
    }
    return [...map.values()].map((dates) => {
      const prices = dates.map((x) => x.price).filter((p): p is number => p != null);
      return { tour: dates[0], dates, minPrice: prices.length ? Math.min(...prices) : null, currency: dates[0].currency };
    });
  })();

  const load = async () => {
    loading = true;
    error = '';
    try {
      const res = await api.departures.list({
        search,
        destination,
        category,
        month: month === 'all' ? undefined : month,
        status,
        sort,
        limit: 60
      });
      departures = res.data as unknown as Departure[];
    } catch (err) {
      error = err instanceof Error ? err.message : $t('departures_page.load_failed');
    } finally {
      loading = false;
    }
  };

  const clearFilters = () => {
    search = '';
    destination = 'all';
    category = 'all';
    month = 'all';
    status = 'all';
    sort = 'start_date';
    load();
  };

  // Reload automatically when a dropdown filter changes (search uses the button).
  $: filterKey = `${destination}|${category}|${month}|${status}|${sort}`;
  let lastKey = '';
  $: if (browser && filterKey !== lastKey) {
    lastKey = filterKey;
    load();
  }

  onMount(async () => {
    try {
      const [dest, cat] = await Promise.all([
        api.destinations.list({ status: 'published', limit: 100 }),
        api.categories.list({ status: 'published', limit: 100 })
      ]);
      destinationApi = dest.data.items.map((d) => ({ label: String(d.name ?? d.slug), value: String(d.slug) }));
      categoryApi = cat.data.items.map((c) => ({ label: String(c.name ?? c.slug), value: String(c.slug) }));
    } catch {
      // filters still work via fallback "all"
    }
  });
</script>


<!-- ── hero ─────────────────────────────────────────────────────────────── -->
<section class="relative overflow-hidden bg-gradient-to-br from-deep-green via-forest to-deep-green text-white">
  <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emnel-gold/20 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-savanna/15 blur-3xl"></div>
  <div class="container-shell relative py-16 text-center md:py-20">
    <p class="font-serif text-xl italic text-savanna">{$t('departures_page.eyebrow')}</p>
    <h1 class="type-h1 mx-auto mt-5 max-w-3xl" use:revealHeading>
      {$t('departures_page.title')}
    </h1>
    <p class="type-lead mx-auto mt-4 max-w-2xl text-white/75">
      {$t('departures_page.lead')}
    </p>
  </div>
</section>

<section class="bg-sand/40 py-12 md:py-16">
  <div class="container-shell">
    <!-- ── filter bar ──────────────────────────────────────────────────── -->
    <div class="rounded-none border border-ink/10 bg-surface p-4 shadow-[0_14px_44px_rgba(28,26,22,0.06)] sm:p-5">
      <div class="grid gap-3 lg:grid-cols-[1.4fr_repeat(4,1fr)_auto] lg:items-end">
        <label class="grid gap-2 text-sm font-medium text-ink">
          <span>{$t('cta.search')}</span>
          <span class="flex h-11 items-center gap-2 rounded-xl border border-ink/15 bg-surface px-3 shadow-sm transition focus-within:border-forest focus-within:ring-2 focus-within:ring-forest/15">
            <Search size={16} class="text-ink/70" />
            <input class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink/35" bind:value={search} placeholder={$t('departures_page.search_placeholder')} on:keydown={(e) => e.key === 'Enter' && load()} />
          </span>
        </label>
        <SelectInput label={$t('common.destination')} name="destination" bind:value={destination} options={destinationOptions} />
        <SelectInput label={$t('departures_page.category')} name="category" bind:value={category} options={categoryOptions} />
        <SelectInput label={$t('departures_page.month')} name="month" bind:value={month} options={monthOptions} />
        <SelectInput label={$t('departures_page.status')} name="status" bind:value={status} options={statusOptions} />
        <div class="flex gap-2">
          <button class="inline-flex h-11 items-center rounded-xl bg-forest px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-deep-green" type="button" on:click={load}>{$t('cta.search')}</button>
          <button class="inline-flex h-11 items-center rounded-xl border border-ink/15 bg-surface px-4 text-sm font-semibold text-ink/70 transition hover:bg-sand/60" type="button" on:click={clearFilters}>{$t('departures_page.clear')}</button>
        </div>
      </div>
      <div class="mt-3 flex items-center justify-end gap-2 border-t border-ink/10 pt-3">
        <span class="text-xs font-medium text-ink/70">{$t('cta.sort')}</span>
        <div class="w-44"><SelectInput label="" name="sort" bind:value={sort} options={sortOptions} /></div>
      </div>
    </div>

    <!-- ── results ─────────────────────────────────────────────────────── -->
    <div class="mt-8">
      <h2 class="type-h2 sr-only">{$t('departures_page.upcoming_departures')}</h2>
      {#if loading}
        <LoadingState message={$t('departures_page.loading')} />
      {:else if error}
        <ErrorState message={error} />
      {:else if departures.length === 0}
        <EmptyState title={$t('departures_page.empty_title')} message={$t('departures_page.empty_message')} />
        <div class="mt-5 flex justify-center">
          <Button href={$lh('/plan-my-trip')}>{$t('cta.plan_my_safari')}</Button>
        </div>
      {:else}
        <p class="mb-5 text-sm font-medium text-ink/70">{$t('departures_page.tours_count', { count: grouped.length })} · {$t('departures_page.upcoming_count', { count: departures.length })}</p>
        <div class="grid gap-6 md:grid-cols-2 xl:grid-cols-3" use:staggeredCardReveal={{ y: 16, stagger: 0.05 }}>
          {#each grouped as g (g.tour.tour_id)}
            {@const dates = expanded.has(g.tour.tour_id) ? g.dates : g.dates.slice(0, 3)}
            <article class="group flex flex-col overflow-hidden rounded-none border border-ink/10 bg-surface shadow-[0_14px_40px_rgba(28,26,22,0.07)] transition-shadow duration-300 hover:shadow-[0_26px_60px_rgba(28,26,22,0.16)]" use:tilt={{ max: 5 }}>
              <div class="relative aspect-[16/10] overflow-hidden bg-skywash">
                {#if g.tour.main_image_url}
                  <ResponsiveImage src={origUrl(g.tour, 'main_image_url', 'banner_image_url')} fallbackSrc={thumbUrl(g.tour, 'main_image_url', 'banner_image_url')} imgClass="h-full w-full object-cover transition duration-300 group-hover:scale-105" alt={g.tour.tour_title} width={800} sizes="(min-width:1280px) 33vw, (min-width:768px) 50vw, 100vw" />
                {:else}
                  <div class="grid h-full w-full place-items-center text-forest/30"><Compass size={36} /></div>
                {/if}
                <span class="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-deep-green/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
                  <CalendarDays size={11} />{$t('departures_page.dates_count', { count: g.dates.length })}
                </span>
                {#if g.tour.category_name}
                  <span class="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-semibold text-heading backdrop-blur">
                    <Tag size={11} />{g.tour.category_name}
                  </span>
                {/if}
              </div>

              <div class="flex flex-1 flex-col p-5">
                <h3 class="type-card text-heading">{g.tour.tour_title}</h3>
                <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  {#if g.tour.destination_name}<span class="inline-flex items-center gap-1.5 font-semibold text-clay"><MapPin size={14} />{g.tour.destination_name}</span>{/if}
                  {#if g.tour.duration_days}<span class="inline-flex items-center gap-1.5 text-ink/70"><Clock size={14} class="text-forest" />{$t('common.days', { count: g.tour.duration_days })}</span>{/if}
                </div>

                <div class="mt-3 flex items-baseline gap-1.5">
                  <span class="text-[11px] font-semibold uppercase tracking-wide text-ink/70">{$t('common.from')}</span>
                  <span class="text-xl font-extrabold text-heading">{fmtMoney(g.minPrice, g.currency)}</span>
                </div>

                <p class="eyebrow mt-4 text-forest/70">{$t('departures_page.upcoming_departures')}</p>
                <div class="mt-2 divide-y divide-ink/10 overflow-hidden rounded-xl border border-ink/10">
                  {#each dates as dt (dt.id)}
                    <div class="flex items-center justify-between gap-3 px-3 py-2.5">
                      <div class="min-w-0">
                        <p class="text-sm font-semibold text-ink">{fmtDate(dt.start_date)}{#if dt.end_date} <span class="font-normal text-ink/40">→ {fmtDate(dt.end_date)}</span>{/if}</p>
                        <p class="mt-0.5 flex items-center gap-2 text-xs">
                          {#if dt.available_slots != null}<span class="inline-flex items-center gap-1 text-ink/70"><Users size={11} />{$t('departures_page.slots_left', { count: dt.available_slots })}</span>{/if}
                          <span class={`font-semibold ${dt.status === 'limited' ? 'text-amber-600' : 'text-emerald-600'}`}>{dt.status === 'limited' ? $t('departures_page.status_limited') : $t('departures_page.status_available')}</span>
                        </p>
                      </div>
                      <a class="shrink-0 rounded-lg bg-forest px-3 py-1.5 text-xs font-bold text-white transition hover:bg-deep-green" href={$lh(`/booking/${g.tour.tour_slug}?departureId=${dt.id}`)}>{$t('departures_page.book')}</a>
                    </div>
                  {/each}
                </div>
                {#if g.dates.length > 3}
                  <button class="mt-2 inline-flex items-center gap-1 self-start text-xs font-semibold text-forest transition hover:text-heading" type="button" on:click={() => toggleExpand(g.tour.tour_id)}>
                    {expanded.has(g.tour.tour_id) ? $t('departures_page.show_fewer_dates') : $t('departures_page.more_dates', { count: g.dates.length - 3 })}
                  </button>
                {/if}

                <div class="mt-4 grid grid-cols-2 gap-2 border-t border-ink/10 pt-4">
                  <Button href={$lh(`/tours/${g.tour.tour_slug}`)} variant="secondary">{$t('departures_page.view_tour')}</Button>
                  <Button href={$lh(`/plan-my-trip?tour=${g.tour.tour_slug}&month=${(g.tour.start_date ?? '').slice(0, 7)}`)}>{$t('departures_page.request')}</Button>
                </div>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</section>
