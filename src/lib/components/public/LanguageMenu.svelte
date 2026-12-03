<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';
  import { page } from '$app/stores';
  import { DEFAULT_LOCALE, localeFlag, localeFromPath, localizeHref, rememberLocale, stripLocale } from '$lib/i18n/locale';
  import { t } from '$lib/i18n/ui';

  type SiteLanguage = { code: string; name: string; native_name: string; locale: string };

  /** The languages switched on in the CMS. The menu shows only when there are two or more. */
  export let languages: SiteLanguage[] = [];
  /** Full width, for the mobile menu. */
  export let mobile = false;
  /** Borderless and small, for the thin bar above the main menu. */
  export let slim = false;

  let open = false;
  let root: HTMLElement;
  let trigger: HTMLButtonElement;
  let panel: HTMLElement | null = null;
  let pos = { top: 0, left: 0, width: 260 };

  $: current = localeFromPath($page.url.pathname);
  $: selected = languages.find((language) => language.code === current) ?? languages.find((language) => language.code === DEFAULT_LOCALE);
  // The same page in each language, query string kept.
  $: hrefFor = (code: string) => `${localizeHref(stripLocale($page.url.pathname), code)}${$page.url.search}`;

  const close = (refocus = false) => {
    open = false;
    if (refocus) trigger?.focus();
  };

  // Rendered on <body>, like the currency menu: the header bar clips and
  // stacks anything positioned inside it.
  const place = () => {
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = mobile ? rect.width : 260;
    const gap = 8;
    const height = panel?.offsetHeight || 240;
    const spaceBelow = window.innerHeight - rect.bottom;
    const flipUp = spaceBelow < height + gap && rect.top > spaceBelow;
    const left = Math.max(8, Math.min(mobile ? rect.left : rect.right - width, window.innerWidth - width - 8));
    pos = { top: flipUp ? Math.max(8, rect.top - height - gap) : rect.bottom + gap, left, width };
  };

  const portalPanel = (node: HTMLElement) => {
    document.body.appendChild(node);
    panel = node;
    place();
    (node.querySelector('[aria-current="true"]') as HTMLElement | null ?? node.querySelector('a'))?.focus();
    return {
      destroy: () => {
        panel = null;
        node.remove();
      }
    };
  };

  const onWindowPointerDown = (event: PointerEvent) => {
    if (!open) return;
    const target = event.target as Node;
    if (root?.contains(target) || panel?.contains(target)) return;
    close();
  };

  const onPanelKeydown = (event: KeyboardEvent) => {
    const links = [...(panel?.querySelectorAll('a') ?? [])] as HTMLElement[];
    const at = links.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      links[(at + step + links.length) % links.length]?.focus();
    } else if (event.key === 'Tab') {
      close();
    }
  };
</script>

<svelte:window on:pointerdown={onWindowPointerDown} on:resize={() => open && place()} on:scroll={() => open && place()} />

{#if languages.length > 1 && selected}
  <!-- The navbar and the mobile drawer close on outside clicks, so clicks here
       are kept from bubbling up to them. -->
  <div class={`relative min-w-0 ${mobile ? 'w-full' : ''}`} bind:this={root} on:click|stopPropagation on:pointerdown|stopPropagation role="presentation">
    <button
      type="button"
      bind:this={trigger}
      class={slim
        ? `inline-flex h-8 min-w-0 items-center gap-1.5 px-2 text-[13px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40 ${open ? 'text-white' : 'text-white/75 hover:text-white'}`
        : `inline-flex min-w-0 items-center gap-2 rounded-none border pl-2.5 pr-2 transition
        ${mobile ? 'h-11 w-full justify-between bg-surface text-heading shadow-sm' : 'h-10 bg-transparent text-white'}
        ${open ? 'border-emnel-gold ring-2 ring-emnel-gold/25' : mobile ? 'border-ink/12 hover:border-emnel-gold/60' : 'border-white/30 hover:border-emnel-gold/70'}`}
      aria-haspopup="true"
      aria-expanded={open}
      aria-label={`${$t('lang.label')}: ${selected.native_name}`}
      on:click={() => (open ? close() : (open = true))}
      on:keydown={(event) => {
        if (event.key === 'ArrowDown' && !open) {
          event.preventDefault();
          open = true;
        } else if (event.key === 'Escape' && open) {
          event.preventDefault();
          close(true);
        }
      }}
    >
      <span class={slim ? 'text-sm leading-none' : 'text-base leading-none'} aria-hidden="true">{localeFlag(selected.locale)}</span>
      {#if slim}
        <span class="min-w-0 truncate">{selected.native_name}</span>
      {:else}
        <span class="min-w-0 truncate text-sm font-extrabold">{selected.code.toUpperCase()}</span>
      {/if}
      {#if mobile}
        <span class="ml-1 min-w-0 flex-1 truncate text-left text-sm font-medium text-ink/50">{selected.native_name}</span>
      {/if}
      <span class={`ml-auto shrink-0 ${mobile ? 'text-ink/40' : slim ? 'text-white/55' : 'text-white/70'}`}>
        <ChevronDown size={slim ? 14 : 15} class={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </span>
    </button>

    {#if open}
      <!-- z-[130] clears the mobile drawer (z-[120]), which the menu sits inside.
           The keydown handler moves focus between the links with the arrow keys. -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <nav
        class="fixed z-[130] max-h-[min(60vh,360px)] overflow-y-auto rounded-none border border-ink/10 bg-surface p-1.5 shadow-[0_20px_50px_rgba(57,61,50,0.18)]"
        style={`top:${pos.top}px; left:${pos.left}px; width:${pos.width}px;`}
        aria-label={$t('lang.choose')}
        on:keydown={onPanelKeydown}
        on:click|stopPropagation
        on:pointerdown|stopPropagation
        use:portalPanel
      >
        <ul class="grid gap-0.5">
          {#each languages as language (language.code)}
            {@const isCurrent = language.code === selected.code}
            <li>
              <!-- A full page load: the interface text and every record come back in the new language. -->
              <a
                href={hrefFor(language.code)}
                hreflang={language.code}
                lang={language.locale}
                data-sveltekit-reload
                data-no-locale
                aria-current={isCurrent ? 'true' : undefined}
                class={`flex items-center gap-3 rounded-none px-2.5 py-2 transition hover:bg-sand focus-visible:bg-sand focus-visible:outline-none ${isCurrent ? 'bg-emnel-gold/12' : ''}`}
                on:click={() => rememberLocale(language.code)}
              >
                <span class="text-lg leading-none" aria-hidden="true">{localeFlag(language.locale)}</span>
                <span class="min-w-0 flex-1">
                  <span class="block text-sm font-extrabold text-heading">{language.native_name}</span>
                  {#if language.name !== language.native_name}
                    <span class="block truncate text-xs text-ink/50" lang="en">{language.name}</span>
                  {/if}
                </span>
                <span class="w-4 shrink-0 text-forest">{#if isCurrent}<Check size={16} />{/if}</span>
              </a>
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
  </div>
{/if}
