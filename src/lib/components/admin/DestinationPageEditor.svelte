<script lang="ts">
  /**
   * The destination page's own sections: how headings name the place, the
   * "in short" summary, the three "why" cards, "your way" (one section per
   * kind of traveller), a guide's quote and the destinations it pairs with.
   * A hub adds its trust line and the hubs it pairs with; a Kilimanjaro route
   * its facts and altitude profile.
   * Every field is optional: a section left empty is simply not shown.
   */
  import { ArrowDown, ArrowUp, Plus, Trash2 } from '@lucide/svelte';
  import { emptyWay, type EditablePage } from '$lib/admin/destination-form';
  import { HUBS } from '$lib/destinationHubs';
  import AdminFormInput from './AdminFormInput.svelte';
  import AdminTextArea from './AdminTextArea.svelte';
  import MediaPicker from './MediaPicker.svelte';

  type MediaItem = { file_name: string; file_url: string; id: string; thumbnail_url?: string | null };

  export let page: EditablePage;
  export let media: MediaItem[] = [];
  /** The other destinations, for "Pairs well with". */
  export let destinations: { slug: string; name: string }[] = [];
  /** The record's type and hub (Overview), which decide the extra sections. */
  export let kind = '';
  export let hub = '';

  const MAX_PAIRS = 4;

  const addWay = () => (page.ways = [...page.ways, emptyWay()]);
  const removeWay = (i: number) => (page.ways = page.ways.filter((_, n) => n !== i));
  const moveWay = (i: number, by: number) => {
    const ways = [...page.ways];
    [ways[i], ways[i + by]] = [ways[i + by], ways[i]];
    page.ways = ways;
  };
  const togglePair = (slug: string) => {
    page.pairs_with = page.pairs_with.includes(slug)
      ? page.pairs_with.filter((s) => s !== slug)
      : [...page.pairs_with, slug].slice(0, MAX_PAIRS);
  };
  $: nameOf = (slug: string) => destinations.find((d) => d.slug === slug)?.name ?? slug;

  $: otherHubs = HUBS.filter((h) => h.key !== hub);
  const toggleHub = (key: string) => {
    page.pair_hubs = page.pair_hubs.includes(key) ? page.pair_hubs.filter((k) => k !== key) : [...page.pair_hubs, key];
  };
  const hubName = (key: string) => HUBS.find((h) => h.key === key)?.label ?? key;

  const addStop = () => (page.route.profile = [...page.route.profile, { label: '', altitude_m: '' }]);
  const removeStop = (i: number) => (page.route.profile = page.route.profile.filter((_, n) => n !== i));
  const moveStop = (i: number, by: number) => {
    const stops = [...page.route.profile];
    [stops[i], stops[i + by]] = [stops[i + by], stops[i]];
    page.route.profile = stops;
  };
</script>

<p class="border-l-[3px] border-emnel-gold bg-sand/30 px-4 py-3 text-[13px] leading-[1.7] text-ink/70">
  These sections sit at the top of the destination page, above the travel guide. Fill in what you know to be true; any section left empty is hidden from visitors.
</p>

{#if kind === 'hub'}
  <div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
    <h4 class="text-[15px] font-semibold">Hub page</h4>
    <div>
      <AdminFormInput label="Trust line" name="page_trust_line" bind:value={page.trust_line} placeholder="e.g. Planned in Arusha by the team that guides you." />
      <p class="mt-2 text-xs text-ink/50">One line under the buttons at the top of this hub and of every page in it. Empty: the site-wide line from Settings.</p>
    </div>
    <div>
      <p class="text-[13px] font-semibold text-ink/65">Pair it with</p>
      <p class="mt-1 text-xs text-ink/50">The other hubs shown at the foot of this page, in the order you tick them. None ticked: every other hub with a published page.</p>
      {#if page.pair_hubs.length}<p class="mt-2 text-[13px] font-semibold text-ink">{page.pair_hubs.map(hubName).join(' · ')}</p>{/if}
      <div class="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        {#each otherHubs as h (h.key)}
          <label class="flex min-h-9 items-center gap-2.5 text-[13px]">
            <input type="checkbox" class="h-4 w-4 accent-forest" checked={page.pair_hubs.includes(h.key)} on:change={() => toggleHub(h.key)} />
            {h.label}
          </label>
        {/each}
      </div>
    </div>
  </div>
{/if}

{#if kind === 'route'}
  <div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
    <h4 class="text-[15px] font-semibold">The route</h4>
    <p class="text-[13px] leading-[1.65] text-ink/60">Shown at the top of the route page. Fill in only what Emnel can stand behind; an empty fact is not shown.</p>
    <div class="grid gap-4 sm:grid-cols-2">
      <AdminFormInput label="Days" name="page_route_days" bind:value={page.route.days} placeholder="e.g. 7 or 8 days" />
      <AdminFormInput label="Difficulty" name="page_route_difficulty" bind:value={page.route.difficulty} placeholder="e.g. Moderate to challenging" />
      <AdminFormInput label="Success rate" name="page_route_success" bind:value={page.route.success_rate} placeholder="As Emnel states it, with its basis" />
      <AdminFormInput label="Best months" name="page_route_months" bind:value={page.route.best_months} placeholder="e.g. January to March, June to October" />
    </div>
    <AdminTextArea label="Who it suits" name="page_route_suits" bind:value={page.route.suits} rows={3} />
    <div>
      <p class="text-[13px] font-semibold text-ink/65">Altitude profile</p>
      <p class="mt-1 text-xs text-ink/50">Where each night is spent and its altitude in metres, in order, up to the summit.</p>
      <div class="mt-3 grid gap-2">
        {#each page.route.profile as stop, i (i)}
          <div class="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-end gap-2">
            <AdminFormInput label={`Stop ${i + 1}`} name={`page_route_stop_${i}`} bind:value={stop.label} placeholder="e.g. Barranco Camp" />
            <AdminFormInput label="Metres" name={`page_route_alt_${i}`} bind:value={stop.altitude_m} placeholder="3976" />
            <div class="flex h-11 items-center gap-1">
              <button type="button" class="grid h-9 w-9 place-items-center text-ink/55 hover:text-ink disabled:opacity-30" aria-label="Move up" disabled={i === 0} on:click={() => moveStop(i, -1)}><ArrowUp size={15} /></button>
              <button type="button" class="grid h-9 w-9 place-items-center text-ink/55 hover:text-ink disabled:opacity-30" aria-label="Move down" disabled={i === page.route.profile.length - 1} on:click={() => moveStop(i, 1)}><ArrowDown size={15} /></button>
              <button type="button" class="grid h-9 w-9 place-items-center text-red-700/70 hover:text-red-700" aria-label="Remove stop" on:click={() => removeStop(i)}><Trash2 size={15} /></button>
            </div>
          </div>
        {/each}
      </div>
      <button type="button" class="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-forest" on:click={addStop}><Plus size={15} /> Add a stop</button>
    </div>
  </div>
{/if}

<div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
  <h4 class="text-[15px] font-semibold">Name and summary</h4>
  <div class="grid gap-5 sm:grid-cols-2">
    <div>
      <AdminFormInput label="Name in headings" name="page_short_name" bind:value={page.short_name} placeholder="e.g. the Serengeti" />
      <p class="mt-2 text-xs text-ink/50">Used in headings such as “Why the Serengeti” and “Plan my Serengeti safari”. Empty: the destination name.</p>
    </div>
    <div>
      <AdminFormInput label="Reviewed by" name="page_reviewed_by" bind:value={page.reviewed_by} placeholder="e.g. Joseph, Emnel guide" />
      <p class="mt-2 text-xs text-ink/50">Shown with the “Last reviewed” date from the Travel guide section.</p>
    </div>
  </div>
  <div>
    <AdminTextArea label="In short" name="page_in_short" bind:value={page.in_short} rows={4} placeholder="Three or four factual sentences: size, what it is known for, how people get there, how long they stay." />
    <p class="mt-2 text-xs text-ink/50">Shown in the summary card with the guide's quick facts.</p>
  </div>
</div>

<div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
  <h4 class="text-[15px] font-semibold">“Why go” cards</h4>
  <p class="text-[13px] leading-[1.65] text-ink/60">Up to three short reasons to go, shown under the destination overview. A card without a title is left out.</p>
  <div class="grid gap-5 lg:grid-cols-3">
    {#each page.highlights as item, i (i)}
      <div class="grid content-start gap-3">
        <AdminFormInput label={`Card ${i + 1} title`} name={`page_highlight_${i}_title`} bind:value={item.title} placeholder={i === 0 ? 'e.g. The Great Migration' : ''} />
        <AdminTextArea label={`Card ${i + 1} text`} name={`page_highlight_${i}_text`} bind:value={item.text} rows={3} />
      </div>
    {/each}
  </div>
</div>

<div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h4 class="text-[15px] font-semibold">“Your way”</h4>
      <p class="mt-1 text-[13px] leading-[1.65] text-ink/60">One section per kind of traveller: families, couples, luxury, photographers, a first safari. Photographs alternate sides.</p>
    </div>
    <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-md border border-ink/15 px-3 text-[13px] font-semibold hover:bg-sand/40" on:click={addWay}>
      <Plus size={15} /> Add a section
    </button>
  </div>
  {#each page.ways as way, i (i)}
    <div class="grid gap-4 rounded-md border border-ink/10 bg-sand/10 p-4">
      <div class="flex items-center justify-between gap-3">
        <p class="text-[13px] font-semibold text-ink/70">{way.title || way.label || `Section ${i + 1}`}</p>
        <div class="flex gap-1">
          <button type="button" class="grid h-8 w-8 place-items-center rounded border border-ink/10 disabled:opacity-30" disabled={i === 0} aria-label="Move up" on:click={() => moveWay(i, -1)}><ArrowUp size={14} /></button>
          <button type="button" class="grid h-8 w-8 place-items-center rounded border border-ink/10 disabled:opacity-30" disabled={i === page.ways.length - 1} aria-label="Move down" on:click={() => moveWay(i, 1)}><ArrowDown size={14} /></button>
          <button type="button" class="grid h-8 w-8 place-items-center rounded border border-ink/10 text-red-700" aria-label="Remove this section" on:click={() => removeWay(i)}><Trash2 size={14} /></button>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <AdminFormInput label="Small label" name={`page_way_${i}_label`} bind:value={way.label} placeholder="e.g. Families" />
        <AdminFormInput label="Heading" name={`page_way_${i}_title`} bind:value={way.title} placeholder="e.g. The Serengeti for families" />
      </div>
      <div>
        <AdminTextArea label="Text" name={`page_way_${i}_body`} bind:value={way.body} rows={6} />
        <p class="mt-2 text-xs text-ink/50">Leave a blank line between paragraphs.</p>
      </div>
      <div class="grid items-start gap-4 sm:grid-cols-2">
        <MediaPicker label="Photograph" {media} uploadFolder="destinations" bind:value={way.image_url} aspect="aspect-[4/5]" />
        <div class="grid gap-4">
          <AdminFormInput label="Photograph description" name={`page_way_${i}_image_alt`} bind:value={way.image_alt} placeholder="What the photograph shows" />
          <AdminFormInput label="Nights" name={`page_way_${i}_nights`} bind:value={way.nights} placeholder="e.g. 3, in one central camp" />
          <AdminFormInput label="Best area" name={`page_way_${i}_best_area`} bind:value={way.best_area} placeholder="e.g. Central Serengeti" />
          <div class="grid grid-cols-2 gap-3">
            <AdminFormInput label="Third fact: label" name={`page_way_${i}_extra_label`} bind:value={way.extra_label} placeholder="Pair with" />
            <AdminFormInput label="Third fact: value" name={`page_way_${i}_extra_value`} bind:value={way.extra_value} placeholder="e.g. Tarangire, Zanzibar" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <AdminFormInput label="Link text" name={`page_way_${i}_link_label`} bind:value={way.link_label} placeholder="e.g. Explore family safaris" />
            <AdminFormInput label="Link address" name={`page_way_${i}_link_href`} bind:value={way.link_href} placeholder="/tours?style=family" />
          </div>
        </div>
      </div>
    </div>
  {:else}
    <p class="text-[13px] text-ink/50">No sections yet.</p>
  {/each}
</div>

<div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
  <h4 class="text-[15px] font-semibold">A guide's words</h4>
  <p class="text-[13px] leading-[1.65] text-ink/60">One line from one of your guides, in their own words, with their permission. Shown only when the quote is filled in.</p>
  <AdminTextArea label="Quote" name="page_quote" bind:value={page.guide_quote.quote} rows={3} />
  <div class="grid items-start gap-4 sm:grid-cols-2">
    <div class="grid gap-4">
      <AdminFormInput label="Name" name="page_quote_name" bind:value={page.guide_quote.name} />
      <AdminFormInput label="Role" name="page_quote_role" bind:value={page.guide_quote.role} placeholder="e.g. Emnel guide, Arusha" />
    </div>
    <MediaPicker label="Photograph" {media} uploadFolder="destinations" bind:value={page.guide_quote.image_url} aspect="aspect-[4/3]" />
  </div>
</div>

<div class="grid gap-3.5 rounded-[10px] border border-ink/10 p-5">
  <h4 class="text-[15px] font-semibold">Pairs well with</h4>
  <p class="text-[13px] leading-[1.65] text-ink/60">
    Up to {MAX_PAIRS}, in the order you pick them. Shown under the page title and in “Complete the journey”. None picked: the destinations the travel guide links to.
  </p>
  {#if page.pairs_with.length}
    <p class="text-[13px] font-semibold text-ink">{page.pairs_with.map(nameOf).join(' · ')}</p>
  {/if}
  <div class="grid max-h-64 gap-1 overflow-y-auto rounded-md border border-ink/10 p-2 sm:grid-cols-2">
    {#each destinations as d (d.slug)}
      {@const picked = page.pairs_with.includes(d.slug)}
      <label class={`flex min-h-9 items-center gap-2.5 rounded px-2 text-[13px] ${picked ? 'bg-sand/40 font-semibold' : ''} ${!picked && page.pairs_with.length >= MAX_PAIRS ? 'opacity-40' : 'hover:bg-sand/25'}`}>
        <input type="checkbox" class="h-4 w-4 accent-forest" checked={picked} disabled={!picked && page.pairs_with.length >= MAX_PAIRS} on:change={() => togglePair(d.slug)} />
        {d.name}
      </label>
    {/each}
  </div>
</div>
