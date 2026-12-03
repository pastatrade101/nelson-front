<script lang="ts">
  import { lh } from '$lib/i18n/ui';
  /**
   * Cards for the places in a hub or region: photograph, name and the short
   * description (plain text, at most 160 characters), each linking to its page.
   */
  import { destinationPath, type TreeNode } from '$lib/destinationHubs';
  import { thumbUrl } from '$lib/img';

  export let items: TreeNode[] = [];
  /** The heading level of each card's name, under the section's own heading. */
  export let headingLevel: 3 | 4 = 3;
</script>

<ul class="grid grid-cols-2 gap-x-4 gap-y-8 xl:grid-cols-3">
  {#each items as item (item.id)}
    {@const photo = thumbUrl(item, 'main_image_url', 'image_url')}
    <li class="min-w-0">
      <a class="group block" href={$lh(destinationPath(item))}>
        <div class="aspect-[4/3] overflow-hidden bg-linen">
          {#if photo}<img src={photo} alt={item.name} loading="lazy" class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />{/if}
        </div>
        <svelte:element this={`h${headingLevel}`} class="mt-3 font-serif text-[19px] font-normal leading-snug text-heading transition group-hover:text-forest">
          {item.name}
        </svelte:element>
        {#if item.short_description}
          <p class="mt-1.5 line-clamp-3 text-[14px] leading-[1.6] text-ink/65">{item.short_description}</p>
        {/if}
      </a>
    </li>
  {/each}
</ul>
