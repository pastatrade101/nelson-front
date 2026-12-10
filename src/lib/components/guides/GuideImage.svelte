<script lang="ts">
  /**
   * A photo on the guides pages: lazy by default, always with width and height
   * (the photo's own when known, else the box it is drawn in, so the layout
   * never jumps), and the site's AVIF/WebP ladder when the upload has one.
   * Same pipeline as ResponsiveImage; this one always carries the size.
   */
  import { page } from '$app/stores';
  import { imgUrl } from '$lib/img';
  import { imageMeta, requestImageMeta, srcsetFor, variantBase, type ImageVariantMeta } from '$lib/responsiveImage';

  /** The original upload URL (variants derive from it). */
  export let src: string | null | undefined = '';
  /** A small thumbnail for the <img> fallback, when the API sends one. */
  export let fallbackSrc: string | null | undefined = undefined;
  export let alt = '';
  /** The box the photo is drawn in (its aspect ratio); real dimensions win when known. */
  export let width = 800;
  export let height = 600;
  export let sizes = '100vw';
  /** Above the fold: load at once (the hero portrait). Everything else is lazy. */
  export let eager = false;
  export let priority = false;
  export let imgClass = '';
  export let imgStyle = '';

  $: base = variantBase(src);
  $: preloaded = src ? ($page.data?.imageMeta as Record<string, ImageVariantMeta> | undefined)?.[src] : undefined;
  $: if (src && !preloaded) requestImageMeta(src);
  $: meta = src ? (preloaded ?? $imageMeta[src]) : null;
  $: widths = meta?.widths?.length ? meta.widths : null;
  $: fallback = imgUrl((fallbackSrc || src) ?? '', Math.min(Math.max(width, 320), 1600));
  $: style = [meta?.dominantColor ? `background-color:${meta.dominantColor}` : '', imgStyle].filter(Boolean).join(';') || undefined;
  $: w = meta?.width && meta?.height ? meta.width : width;
  $: h = meta?.width && meta?.height ? meta.height : height;
</script>

{#if src}
  <picture class="contents">
    {#if base && widths}
      {#if meta?.hasAvif}
        <source type="image/avif" srcset={srcsetFor(base, widths, 'avif')} {sizes} />
      {/if}
      <source type="image/webp" srcset={srcsetFor(base, widths, 'webp')} {sizes} />
    {/if}
    <img
      src={fallback}
      {alt}
      class={imgClass}
      width={w}
      height={h}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchpriority={priority ? 'high' : undefined}
      {style}
    />
  </picture>
{/if}
