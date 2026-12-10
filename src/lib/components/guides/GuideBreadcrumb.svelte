<script lang="ts">
  /** The visible trail on the guides pages: Home › About › Our Guides (› name). The last crumb is the page itself. */
  import { t } from '$lib/i18n/ui';

  export let crumbs: Array<{ name: string; href?: string | null }> = [];
  /** `dark` on the ink hero band, `light` on the ground. */
  export let tone: 'light' | 'dark' = 'light';
</script>

{#if crumbs.length}
  <nav class="crumbs crumbs--{tone}" aria-label={$t('a11y.breadcrumb')}>
    <ol>
      {#each crumbs as crumb, i}
        <li>
          {#if i < crumbs.length - 1 && crumb.href}
            <a href={crumb.href}>{crumb.name}</a><span class="sep" aria-hidden="true">›</span>
          {:else}
            <span aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{crumb.name}</span>
          {/if}
        </li>
      {/each}
    </ol>
  </nav>
{/if}

<style>
  .crumbs ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 0;
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--g-sans, var(--font-body));
    font-size: 13px;
    line-height: 1.5;
  }

  .crumbs li {
    display: inline-flex;
    align-items: center;
  }

  .sep {
    margin: 0 8px;
  }

  a {
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-thickness: 1px;
  }

  .crumbs--light {
    color: var(--g-muted, rgb(var(--c-ink) / 0.7));
  }

  .crumbs--light a {
    color: var(--g-ink, rgb(var(--c-ink)));
  }

  .crumbs--dark {
    color: rgb(255 255 255 / 0.78);
  }

  .crumbs--dark a {
    color: #fff;
  }

  a:hover {
    color: var(--g-accent, rgb(var(--c-clay)));
  }

  .crumbs--dark a:hover {
    color: var(--g-gold, rgb(var(--c-emnel-gold)));
  }
</style>
