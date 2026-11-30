<script lang="ts">
  /**
   * The Destinations menu: one column per hub (Tanzania, Kilimanjaro,
   * Zanzibar, Kenya) with its regions, single places and gateways, built from
   * the published records ($lib/destinationHubs.menuColumns). It is always in
   * the page's HTML, so search engines and AI crawlers follow every link; it is
   * only shown while open.
   */
  import { ArrowRight } from '@lucide/svelte';
  import type { MenuColumn } from '$lib/destinationHubs';

  export let columns: MenuColumn[] = [];
  export let open = false;
  export let id = 'dd-destinations';

  // Centre the panel in the viewport (it is positioned inside the nav item).
  function centre(node: HTMLElement, isOpen: boolean) {
    const place = () => {
      if (!isOpen) return;
      const host = (node.offsetParent as HTMLElement | null) ?? node.parentElement;
      const hostLeft = host ? host.getBoundingClientRect().left : 0;
      const vw = document.documentElement.clientWidth;
      const w = node.offsetWidth;
      node.style.left = `${Math.round(Math.max(16, Math.min((vw - w) / 2, vw - w - 16)) - hostLeft)}px`;
    };
    place();
    window.addEventListener('resize', place);
    return {
      update(next: boolean) {
        isOpen = next;
        place();
      },
      destroy() {
        window.removeEventListener('resize', place);
      }
    };
  }
</script>

<div
  {id}
  use:centre={open}
  class={`absolute top-[calc(100%+1px)] z-50 w-[min(1080px,calc(100vw-32px))] border border-ink/[0.08] bg-[#FAF8F4] shadow-[0_36px_90px_-24px_rgba(28,26,22,0.35)] ${open ? '' : 'hidden'}`}
  aria-label="Destinations"
>
  <div class="grid gap-0 px-2 py-6" style={`grid-template-columns: repeat(${Math.max(columns.length, 1)}, minmax(0, 1fr));`}>
    {#each columns as column (column.key)}
      <div class="border-r border-ink/[0.06] px-6 last:border-r-0">
        <a class="group inline-flex items-center gap-1.5 text-[17px] font-semibold text-heading transition hover:text-forest" href={column.href}>
          {column.label}
        </a>
        <ul class="mt-3 grid gap-0.5">
          {#each column.links as link (link.href + link.label)}
            <li>
              <a class="block py-1.5 text-[14.5px] text-ink/70 transition hover:text-forest" href={link.href}>{link.label}</a>
            </li>
          {/each}
        </ul>
        <a class="group mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-forest" href={column.href}>
          All {column.label}
          <ArrowRight size={14} strokeWidth={2.4} class="transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>
    {/each}
  </div>
  <div class="flex items-center justify-between border-t border-ink/[0.06] px-8 py-3.5">
    <a class="group inline-flex items-center gap-1.5 text-[14px] font-semibold text-forest" href="/destinations">
      Every destination
      <ArrowRight size={14} strokeWidth={2.4} class="transition-transform group-hover:translate-x-0.5" />
    </a>
  </div>
</div>
