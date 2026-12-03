<script lang="ts">
  import { t, lh } from '$lib/i18n/ui';
  /**
   * Guest information form, reached only through a private link the office sends.
   *
   * Loaded CLIENT-SIDE on purpose. Everything on this page is passport data, and
   * a server-rendered page would put it in the HTML the server returns, where an
   * intermediary or a shared browser cache could hold it. Fetching after mount
   * keeps the document itself empty, and the page is noindex,nofollow so it can
   * never surface in search.
   *
   * The token in the URL is the credential and is checked on every request; there
   * is no session cookie, so closing the tab ends access.
   */
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { cdnUrl } from '$lib/img';

  type Traveller = {
    id?: string;
    full_name: string;
    nationality: string;
    date_of_birth: string;
    gender: string;
    passport_number: string;
    passport_country: string;
    passport_expiry: string;
    dietary: string;
    medical: string;
    notes: string;
    has_passport_copy?: boolean;
  };

  const blankTraveller = (): Traveller => ({
    full_name: '', nationality: '', date_of_birth: '', gender: '',
    passport_number: '', passport_country: '', passport_expiry: '',
    dietary: '', medical: '', notes: ''
  });

  // Route param: always present for this route, but typed optional.
  $: token = $page.params.token ?? '';

  let loading = true;
  let loadError = '';
  let saving = false;
  let sent = false;
  let locked = false;
  let serverError = '';
  /** Set once in admin under Settings -> Booking. Null keeps the plain dark header. */
  let heroImage = '';

  let form = {
    booking_reference: '', lead_email: '',
    arrival_date: '', departure_date: '', arrival_flight: '', departure_flight: '',
    emergency_name: '', emergency_relationship: '', emergency_phone: '', emergency_email: '',
    consent_given: false
  };
  let travellers: Traveller[] = [blankTraveller()];

  /** Field names that failed validation, so each input can show its own error. */
  let invalid = new Set<string>();
  const bad = (key: string) => invalid.has(key);

  const api = (path: string) => `/api/guest-details/token/${encodeURIComponent(token)}${path}`;

  onMount(async () => {
    try {
      const res = await fetch(api(''));
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        loadError = body?.message || $t('guest_form.link_invalid');
        return;
      }
      const d = body.data;
      form = {
        booking_reference: d.booking_reference ?? '',
        lead_email: d.lead_email ?? '',
        arrival_date: d.arrival_date ?? '',
        departure_date: d.departure_date ?? '',
        arrival_flight: d.arrival_flight ?? '',
        departure_flight: d.departure_flight ?? '',
        emergency_name: d.emergency_name ?? '',
        emergency_relationship: d.emergency_relationship ?? '',
        emergency_phone: d.emergency_phone ?? '',
        emergency_email: d.emergency_email ?? '',
        consent_given: Boolean(d.consent_given)
      };
      locked = Boolean(d.locked);
      heroImage = d.hero_image_url ?? '';
      travellers = (d.travellers ?? []).length
        ? d.travellers.map((t: Record<string, unknown>) => ({
            id: t.id as string,
            full_name: (t.full_name as string) ?? '',
            nationality: (t.nationality as string) ?? '',
            date_of_birth: (t.date_of_birth as string) ?? '',
            gender: (t.gender as string) ?? '',
            passport_number: (t.passport_number as string) ?? '',
            passport_country: (t.passport_country as string) ?? '',
            passport_expiry: (t.passport_expiry as string) ?? '',
            dietary: (t.dietary as string) ?? '',
            medical: (t.medical as string) ?? '',
            notes: (t.notes as string) ?? '',
            has_passport_copy: Boolean(t.has_passport_copy)
          }))
        : [blankTraveller()];
    } catch {
      loadError = $t('guest_form.load_failed');
    } finally {
      loading = false;
    }
  });

  const addTraveller = () => { travellers = [...travellers, blankTraveller()]; };
  const removeTraveller = (i: number) => {
    if (travellers.length === 1) return;
    travellers = travellers.filter((_, n) => n !== i);
  };

  /**
   * Tanzania requires six months' passport validity beyond departure. Warned,
   * never blocked — a guest may be renewing, and refusing the form would only
   * stop us receiving the rest of the details.
   */
  const expiresTooSoon = (expiry: string, departure: string): boolean => {
    if (!expiry || !departure) return false;
    const limit = new Date(departure);
    limit.setMonth(limit.getMonth() + 6);
    return new Date(expiry) < limit;
  };

  const emailLooksValid = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

  const validate = (): boolean => {
    const next = new Set<string>();
    if (!emailLooksValid(form.lead_email)) next.add('lead_email');
    if (!form.arrival_date) next.add('arrival_date');
    if (!form.departure_date) next.add('departure_date');
    if (!form.emergency_name.trim()) next.add('emergency_name');
    if (!form.emergency_phone.trim()) next.add('emergency_phone');
    if (!form.consent_given) next.add('consent');
    travellers.forEach((t, i) => {
      if (!t.full_name.trim()) next.add(`t${i}.full_name`);
      if (!t.nationality.trim()) next.add(`t${i}.nationality`);
      if (!t.date_of_birth) next.add(`t${i}.date_of_birth`);
      if (!t.gender) next.add(`t${i}.gender`);
      if (!t.passport_number.trim()) next.add(`t${i}.passport_number`);
      if (!t.passport_country.trim()) next.add(`t${i}.passport_country`);
      if (!t.passport_expiry) next.add(`t${i}.passport_expiry`);
    });
    invalid = next;
    if (next.size) {
      document.querySelector('[data-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return next.size === 0;
  };

  /**
   * Write the form as it currently stands and adopt the ids that come back.
   *
   * Used both by the visible Send button and quietly behind a passport upload —
   * a file has to attach to a traveller row that exists, and making the guest
   * press Save first just to reveal an upload button was our problem leaking
   * into their form.
   */
  const persist = async (): Promise<boolean> => {
    const res = await fetch(api(''), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...form, travellers })
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      serverError = body?.message || $t('guest_form.save_failed');
      return false;
    }
    travellers = (body.data?.travellers ?? travellers).map((t: Record<string, unknown>) => ({
      ...(t as unknown as Traveller),
      has_passport_copy: Boolean(t.has_passport_copy)
    }));
    return true;
  };

  const save = async () => {
    serverError = '';
    if (!validate()) return;
    saving = true;
    try {
      if (!(await persist())) return;
      sent = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      serverError = $t('guest_form.server_unreachable_moment');
    } finally {
      saving = false;
    }
  };

  /** Index of the traveller currently uploading, so the row can show progress. */
  let uploadingIndex: number | null = null;
  /** Per-traveller upload message, e.g. asking for a name first. */
  let uploadNote: Record<number, string> = {};

  const uploadPassport = async (index: number, files: FileList | null) => {
    if (!files?.length) return;
    serverError = '';
    uploadNote = { ...uploadNote, [index]: '' };

    // A file is filed under a person, so we need the name before we can store
    // it. Stated as what we need, not as a step in our save process.
    if (!travellers[index]?.full_name.trim()) {
      uploadNote = { ...uploadNote, [index]: $t('guest_form.upload_name_first') };
      return;
    }

    uploadingIndex = index;
    try {
      // Create the traveller row on demand if this is their first upload.
      if (!travellers[index].id && !(await persist())) return;
      const travellerId = travellers[index]?.id;
      if (!travellerId) {
        uploadNote = { ...uploadNote, [index]: $t('guest_form.attach_failed') };
        return;
      }

      const data = new FormData();
      data.append('file', files[0]);
      data.append('traveller_id', travellerId);
      const res = await fetch(api('/document'), { method: 'POST', body: data });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        uploadNote = { ...uploadNote, [index]: body?.message || $t('guest_form.upload_failed') };
        return;
      }
      travellers = travellers.map((t, n) => (n === index ? { ...t, has_passport_copy: true } : t));
    } catch {
      uploadNote = { ...uploadNote, [index]: $t('guest_form.server_unreachable') };
    } finally {
      uploadingIndex = null;
    }
  };

  // Shared field classes — a plain document look, distinct from the marketing
  // site because this is a form someone fills in, not a page they browse.
  const FIELD =
    'w-full border border-ink/15 bg-black/[0.03] px-3 py-2.5 text-sm text-ink outline-none transition ' +
    'placeholder:text-ink/35 focus:border-ink focus:bg-white';
  const LABEL = 'mb-1.5 block text-[12.5px] font-semibold text-ink';
  const HINT = 'mt-1.5 text-xs text-ink/50';
  const ERR = 'mt-1.5 text-xs text-red-700';
  const CARD = 'border border-ink/12 bg-white p-6 md:p-7';
</script>

<svelte:head>
  <title>{$t('guest_form.title')} — Emnel Adventures</title>
  <!-- A private form for one booking. It must never be indexed or followed. -->
  <meta name="robots" content="noindex, nofollow" />
  <!-- Keep the name and secret in this private URL out of outgoing referrers. -->
  <meta name="referrer" content="no-referrer" />
</svelte:head>

<!-- ── Hero ──────────────────────────────────────────────────────────────── -->
<header class="relative flex min-h-[300px] items-end overflow-hidden bg-deep-green text-white md:min-h-[380px]">
  {#if heroImage}
    <img class="absolute inset-0 h-full w-full object-cover" src={cdnUrl(heroImage)} alt="" fetchpriority="high" />
  {/if}
  <span class="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/40 to-ink/10" aria-hidden="true"></span>
  <div class="container-shell relative z-10 max-w-3xl pb-10 pt-24">
    <p class="eyebrow text-white/75">Emnel Adventures</p>
    <h1 class="type-h1 mt-2">{$t('guest_form.title')}</h1>
    <p class="type-lead mt-3 max-w-lg text-white/85">
      {$t('guest_form.hero_lead')}
    </p>
  </div>
</header>

<div class="container-shell max-w-3xl py-10 md:py-12">
  {#if loading}
    <p class="border border-ink/12 bg-white px-6 py-12 text-center text-sm text-ink/55">{$t('guest_form.opening')}</p>

  {:else if loadError}
    <div class="border border-red-300 bg-red-50 px-6 py-8">
      <h2 class="type-card text-red-800">{$t('guest_form.load_error_title')}</h2>
      <p class="mt-2 text-base leading-[1.75] text-ink/70">{loadError}</p>
      <p class="mt-4 text-base leading-[1.75] text-ink/70">
        {$t('guest_form.load_error_help')}
        <a class="font-semibold underline" href="https://wa.me/255712527929">+255 712 527 929</a>.
      </p>
    </div>

  {:else if sent}
    <div class="border border-forest bg-forest/5 px-6 py-8 md:px-7">
      <h2 class="type-card text-forest">{$t('guest_form.received_title')}</h2>
      <p class="mt-2 text-base leading-[1.75] text-ink/70">
        {$t('guest_form.received_lead')}
      </p>
      {#if !locked}
        <button class="mt-5 border border-ink px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white" type="button" on:click={() => (sent = false)}>
          {$t('guest_form.make_change')}
        </button>
      {/if}
    </div>

  {:else}
    {#if locked}
      <div class="mb-6 border border-clay/40 bg-clay/5 px-5 py-4 text-sm leading-[1.6] text-ink/75">
        {$t('guest_form.locked_note')}
      </div>
    {/if}

    <!-- ── Intro ──────────────────────────────────────────────────────────── -->
    <div class="{CARD} mb-5">
      <p class="font-serif text-lg font-light text-ink">{$t('guest_form.intro_thanks')}</p>
      <p class="mt-3 text-base leading-[1.75] text-ink/70">
        {$t('guest_form.intro_required_for')}
      </p>
      <ul class="mt-2 grid gap-1 pl-5 text-base leading-[1.75] text-ink/70">
        <li class="list-disc">{$t('guest_form.need_lodges')}</li>
        <li class="list-disc">{$t('guest_form.need_flights')}</li>
        <li class="list-disc">{$t('guest_form.need_permits')}</li>
        <li class="list-disc">{$t('guest_form.need_ferry')}</li>
      </ul>
      <p class="mt-3 text-base leading-[1.75] text-ink/70">
        {$t('guest_form.intro_advance')}
      </p>
      <p class="mt-3 text-base leading-[1.75] text-ink/70">
        <strong class="font-semibold text-ink">{$t('guest_form.important')}</strong> {$t('guest_form.important_text')}
      </p>
      <p class="mt-3 text-base leading-[1.75] text-ink/70">
        {$t('guest_form.confidential')}
      </p>
    </div>

    <fieldset disabled={locked} class="contents">

    <!-- ── Booking ────────────────────────────────────────────────────────── -->
    <section class="{CARD} mb-5">
      <h2 class="type-card text-ink">{$t('guest_form.booking')}</h2>
      <p class="mt-1 text-sm leading-[1.6] text-ink/50">{$t('guest_form.booking_lead')}</p>
      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label class={LABEL} for="ref">{$t('common.booking_reference')} <span class="font-normal text-ink/45">{$t('guest_form.from_confirmation')}</span></label>
          <input id="ref" class={FIELD} bind:value={form.booking_reference} placeholder="#2026-0000" />
        </div>
        <div data-invalid={bad('lead_email')}>
          <label class={LABEL} for="email">{$t('guest_form.booking_email')} *</label>
          <input id="email" class="{FIELD} {bad('lead_email') ? 'border-red-600' : ''}" type="email" bind:value={form.lead_email} placeholder="you@example.com" />
          {#if bad('lead_email')}<p class={ERR}>{$t('guest_form.err_email')}</p>{/if}
        </div>
      </div>
    </section>

    <!-- ── Travel dates ───────────────────────────────────────────────────── -->
    <section class="{CARD} mb-5">
      <h2 class="type-card text-ink">{$t('guest_form.travel_dates')}</h2>
      <p class="mt-1 text-sm leading-[1.6] text-ink/50">{$t('guest_form.travel_dates_lead')}</p>
      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <div data-invalid={bad('arrival_date')}>
          <label class={LABEL} for="arr">{$t('guest_form.arrival_date')} *</label>
          <input id="arr" class="{FIELD} {bad('arrival_date') ? 'border-red-600' : ''}" type="date" bind:value={form.arrival_date} />
          {#if bad('arrival_date')}<p class={ERR}>{$t('guest_form.err_arrival')}</p>{/if}
        </div>
        <div data-invalid={bad('departure_date')}>
          <label class={LABEL} for="dep">{$t('guest_form.departure_date')} *</label>
          <input id="dep" class="{FIELD} {bad('departure_date') ? 'border-red-600' : ''}" type="date" bind:value={form.departure_date} />
          {#if bad('departure_date')}<p class={ERR}>{$t('guest_form.err_departure')}</p>{/if}
        </div>
        <div>
          <label class={LABEL} for="arrf">{$t('guest_form.arrival_flight')}</label>
          <input id="arrf" class={FIELD} bind:value={form.arrival_flight} placeholder={$t('guest_form.arrival_flight_ph')} />
          <p class={HINT}>{$t('guest_form.arrival_flight_hint')}</p>
        </div>
        <div>
          <label class={LABEL} for="depf">{$t('guest_form.departure_flight')}</label>
          <input id="depf" class={FIELD} bind:value={form.departure_flight} placeholder={$t('guest_form.departure_flight_ph')} />
          <p class={HINT}>{$t('guest_form.optional_if_known')}</p>
        </div>
      </div>
    </section>

    <!-- ── Travellers ─────────────────────────────────────────────────────── -->
    <section class="{CARD} mb-5">
      <h2 class="type-card text-ink">{$t('guest_form.guests')}</h2>
      <p class="mt-1 text-sm leading-[1.6] text-ink/50">
        {$t('guest_form.guests_lead')}
      </p>

      {#each travellers as tv, i (i)}
        <div class="mt-6 border-t border-ink/10 pt-6 first:mt-5 first:border-t-0 first:pt-0">
          <div class="flex items-baseline justify-between gap-3">
            <span class="font-serif text-lg font-light text-ink">{$t('guest_form.traveller_n', { n: i + 1 })}</span>
            {#if travellers.length > 1}
              <button class="text-xs text-ink/45 underline transition hover:text-red-700" type="button" on:click={() => removeTraveller(i)}>{$t('guest_form.remove')}</button>
            {/if}
          </div>

          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2" data-invalid={bad(`t${i}.full_name`)}>
              <label class={LABEL} for={`n${i}`}>{$t('guest_form.full_name')} *</label>
              <input id={`n${i}`} class="{FIELD} {bad(`t${i}.full_name`) ? 'border-red-600' : ''}" bind:value={tv.full_name} autocomplete="off" />
              {#if bad(`t${i}.full_name`)}<p class={ERR}>{$t('guest_form.err_full_name')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.nationality`)}>
              <label class={LABEL} for={`nat${i}`}>{$t('guest_form.nationality')} *</label>
              <input id={`nat${i}`} class="{FIELD} {bad(`t${i}.nationality`) ? 'border-red-600' : ''}" bind:value={tv.nationality} placeholder={$t('guest_form.nationality_ph')} />
              {#if bad(`t${i}.nationality`)}<p class={ERR}>{$t('guest_form.err_nationality')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.date_of_birth`)}>
              <label class={LABEL} for={`dob${i}`}>{$t('guest_form.dob')} *</label>
              <input id={`dob${i}`} class="{FIELD} {bad(`t${i}.date_of_birth`) ? 'border-red-600' : ''}" type="date" bind:value={tv.date_of_birth} />
              {#if bad(`t${i}.date_of_birth`)}<p class={ERR}>{$t('guest_form.err_dob')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.gender`)}>
              <span class={LABEL}>{$t('guest_form.gender')} *</span>
              <div class="flex flex-wrap gap-5 pt-1">
                {#each ['Male', 'Female', 'Other'] as option}
                  <label class="flex cursor-pointer items-center gap-2 text-sm text-ink">
                    <input class="h-4 w-4 accent-forest" type="radio" bind:group={tv.gender} value={option} />
                    {option === 'Male' ? $t('guest_form.gender_male') : option === 'Female' ? $t('guest_form.gender_female') : $t('guest_form.gender_other')}
                  </label>
                {/each}
              </div>
              {#if bad(`t${i}.gender`)}<p class={ERR}>{$t('guest_form.err_gender')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.passport_number`)}>
              <label class={LABEL} for={`pn${i}`}>{$t('guest_form.passport_number')} *</label>
              <input id={`pn${i}`} class="{FIELD} uppercase {bad(`t${i}.passport_number`) ? 'border-red-600' : ''}" bind:value={tv.passport_number} autocomplete="off" />
              {#if bad(`t${i}.passport_number`)}<p class={ERR}>{$t('guest_form.err_passport_number')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.passport_country`)}>
              <label class={LABEL} for={`pc${i}`}>{$t('guest_form.passport_country')} *</label>
              <input id={`pc${i}`} class="{FIELD} {bad(`t${i}.passport_country`) ? 'border-red-600' : ''}" bind:value={tv.passport_country} placeholder={$t('guest_form.passport_country_ph')} />
              {#if bad(`t${i}.passport_country`)}<p class={ERR}>{$t('guest_form.err_passport_country')}</p>{/if}
            </div>

            <div data-invalid={bad(`t${i}.passport_expiry`)}>
              <label class={LABEL} for={`pe${i}`}>{$t('guest_form.passport_expiry')} *</label>
              <input id={`pe${i}`} class="{FIELD} {bad(`t${i}.passport_expiry`) ? 'border-red-600' : ''}" type="date" bind:value={tv.passport_expiry} />
              {#if bad(`t${i}.passport_expiry`)}<p class={ERR}>{$t('guest_form.err_passport_expiry')}</p>{/if}
              {#if expiresTooSoon(tv.passport_expiry, form.departure_date)}
                <p class="mt-1.5 border border-clay/40 bg-clay/5 px-3 py-2 text-xs leading-5 text-clay">
                  {$t('guest_form.passport_expires_soon')}
                </p>
              {/if}
            </div>

            <div class="sm:col-span-2">
              <span class={LABEL}>{$t('guest_form.passport_copy')}</span>
              <div class="flex flex-wrap items-center gap-3">
                <label class="inline-flex cursor-pointer items-center gap-2 border border-ink px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white">
                  {tv.has_passport_copy ? $t('guest_form.replace_passport') : $t('guest_form.upload_passport')}
                  <input class="sr-only" type="file" accept="image/*,application/pdf" on:change={(e) => uploadPassport(i, (e.currentTarget as HTMLInputElement).files)} />
                </label>
                {#if uploadingIndex === i}
                  <span class="text-xs text-ink/50">{$t('guest_form.uploading')}</span>
                {:else if tv.has_passport_copy}
                  <span class="text-xs font-semibold text-forest">{$t('guest_form.received_stored')}</span>
                {/if}
              </div>
              {#if uploadNote[i]}
                <p class="mt-1.5 text-xs text-clay">{uploadNote[i]}</p>
              {/if}
              <p class={HINT}>
                {$t('guest_form.passport_hint', { phone: '+255 758 500 037', email: 'safari@emneladventures.com' })}
              </p>
            </div>

            <div class="sm:col-span-2 border-t border-ink/10 pt-4">
              <span class="font-serif text-base font-light text-ink">{$t('guest_form.prefs_health')}</span>
              <p class="text-xs text-ink/50">{$t('guest_form.prefs_lead')}</p>
            </div>

            <div class="sm:col-span-2">
              <label class={LABEL} for={`d${i}`}>{$t('guest_form.dietary')}</label>
              <textarea id={`d${i}`} class="{FIELD} min-h-[76px]" bind:value={tv.dietary} placeholder={$t('guest_form.dietary_ph')}></textarea>
            </div>
            <div class="sm:col-span-2">
              <label class={LABEL} for={`m${i}`}>{$t('guest_form.medical')}</label>
              <textarea id={`m${i}`} class="{FIELD} min-h-[76px]" bind:value={tv.medical} placeholder={$t('guest_form.medical_ph')}></textarea>
            </div>
            <div class="sm:col-span-2">
              <label class={LABEL} for={`no${i}`}>{$t('guest_form.notes')}</label>
              <textarea id={`no${i}`} class="{FIELD} min-h-[76px]" bind:value={tv.notes} placeholder={$t('guest_form.notes_ph')}></textarea>
            </div>
          </div>
        </div>
      {/each}

      {#if !locked}
        <button class="mt-6 w-full border border-dashed border-ink/30 py-3 text-sm text-ink/60 transition hover:border-ink hover:text-ink" type="button" on:click={addTraveller}>
          {$t('guest_form.add_traveller')}
        </button>
      {/if}
    </section>

    <!-- ── Emergency contact ──────────────────────────────────────────────── -->
    <section class="{CARD} mb-5">
      <h2 class="type-card text-ink">{$t('guest_form.emergency')}</h2>
      <p class="mt-1 text-sm leading-[1.6] text-ink/50">{$t('guest_form.emergency_lead')}</p>
      <div class="mt-5 grid gap-4 sm:grid-cols-2">
        <div data-invalid={bad('emergency_name')}>
          <label class={LABEL} for="ecn">{$t('form.name')} *</label>
          <input id="ecn" class="{FIELD} {bad('emergency_name') ? 'border-red-600' : ''}" bind:value={form.emergency_name} />
          {#if bad('emergency_name')}<p class={ERR}>{$t('guest_form.err_contact_name')}</p>{/if}
        </div>
        <div>
          <label class={LABEL} for="ecr">{$t('guest_form.relationship')}</label>
          <input id="ecr" class={FIELD} bind:value={form.emergency_relationship} placeholder={$t('guest_form.relationship_ph')} />
        </div>
        <div data-invalid={bad('emergency_phone')}>
          <label class={LABEL} for="ecp">{$t('guest_form.phone_country')} *</label>
          <input id="ecp" class="{FIELD} {bad('emergency_phone') ? 'border-red-600' : ''}" type="tel" bind:value={form.emergency_phone} placeholder="+44 …" />
          {#if bad('emergency_phone')}<p class={ERR}>{$t('guest_form.err_phone')}</p>{/if}
        </div>
        <div>
          <label class={LABEL} for="ece">{$t('form.email')}</label>
          <input id="ece" class={FIELD} type="email" bind:value={form.emergency_email} />
        </div>
      </div>
    </section>

    <!-- ── Consent and submit ─────────────────────────────────────────────── -->
    <div data-invalid={bad('consent')}>
      <label class="flex cursor-pointer items-start gap-3 text-sm leading-6 text-ink/75">
        <input class="mt-1 h-4 w-4 shrink-0 accent-forest" type="checkbox" bind:checked={form.consent_given} />
        <span>
          {$t('guest_form.consent')}
        </span>
      </label>
      {#if bad('consent')}<p class={ERR}>{$t('guest_form.err_consent')}</p>{/if}
    </div>

    {#if serverError}
      <p class="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{serverError}</p>
    {/if}

    {#if !locked}
      <div class="mt-6 flex flex-wrap items-center gap-5">
        <button
          class="bg-ink px-7 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
          type="button"
          disabled={saving}
          on:click={save}
        >
          {saving ? $t('guest_form.sending') : $t('guest_form.send')}
        </button>
        <p class="text-sm leading-[1.6] text-ink/55">
          {$t('guest_form.questions', { phone: '+255 712 527 929', email: 'safari@emneladventures.com' })}
        </p>
      </div>
    {/if}

    </fieldset>
  {/if}

  <footer class="mt-10 border-t border-ink/10 pt-5 text-xs text-ink/50">
    Emnel Adventures &middot; {$t('guest_form.footer_place')} &middot;
    <a class="underline" href="https://www.emneladventures.com">emneladventures.com</a>
  </footer>
</div>
