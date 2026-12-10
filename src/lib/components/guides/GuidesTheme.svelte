<script lang="ts">
  /**
   * The mockup's styling for /about, /our-guides and the guide profiles:
   * wrap a page's content in it. The stylesheet (tokens, Inter) is bundled
   * only with the pages that use this wrapper, and nothing outside the
   * wrapper changes. See theme-guides.css.
   */
  import './theme-guides.css';

  /** Extra classes on the wrapper. */
  export let className = '';
</script>

<svelte:head>
  <link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<div class="theme-guides {className}">
  <slot />
</div>
