<script lang="ts">
  /**
   * The videos linked to a tour, destination or travel style (guides brief
   * §4b), in the site's own style: guests' videos as featured video cards
   * (featured first), trip films as click-to-play players with their CMS
   * caption, and each series as a grid under its name. Nothing loads from
   * YouTube before a click. Renders nothing when there are no videos.
   *
   * No heading of its own: the caller places it in a section that has one,
   * or under the series names. Videos are never reviews: no stars or counts.
   */
  import { gt, type Guide, type GuideTestimonial } from '$lib/guides';
  import FeaturedVideoTestimonial from '$lib/components/guides/FeaturedVideoTestimonial.svelte';
  import LiteYouTube from '$lib/components/guides/LiteYouTube.svelte';
  import VideoSeriesGrid from '$lib/components/guides/VideoSeriesGrid.svelte';
  import type { PageVideos } from '$lib/pageVideos';

  export let videos: PageVideos;
  /** Which parts to show: all, the guests' videos only, or the films and series only. */
  export let show: 'all' | 'testimonials' | 'films' = 'all';
  /** Published guides, to link the ones a guest's video is about (empty while the guides pages are off). */
  export let guides: Array<Pick<Guide, 'id' | 'slug' | 'name' | 'first_name'>> = [];
  /** Published tours, to link the safari a video was filmed on. */
  export let tours: Array<{ id: string; title: string; slug: string }> = [];
  /** Heading level for series names. */
  export let headingLevel: 2 | 3 = 3;

  $: testimonials = show === 'films' ? [] : videos.testimonials;
  $: films = show === 'testimonials' ? [] : videos.films;
  $: series = show === 'testimonials' ? [] : videos.series;
  const label = (item: GuideTestimonial) => item.video_title || item.client_name || item.trip_name || $gt('guides.video');
</script>

{#if testimonials.length || films.length || series.length}
  <div class="grid gap-8">
    {#each testimonials as item (item.id)}
      <FeaturedVideoTestimonial {item} {guides} {tours} />
    {/each}

    {#if films.length}
      <div class={`grid gap-6 ${films.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {#each films as item (item.id)}
          <figure class="min-w-0 border border-ink/10 bg-surface">
            <LiteYouTube videoId={item.video_id ?? ''} title={label(item)} poster={item.poster_url} duration={item.video_duration} />
            {#if item.video_title || item.video_subtitle}
              <figcaption class="px-5 py-4">
                {#if item.video_title}<span class="block text-[15px] font-semibold leading-snug text-heading">{item.video_title}</span>{/if}
                {#if item.video_subtitle}<span class="mt-1 block text-sm leading-[1.6] text-ink/70">{item.video_subtitle}</span>{/if}
              </figcaption>
            {/if}
          </figure>
        {/each}
      </div>
    {/if}

    {#each series as group (group.name)}
      <VideoSeriesGrid title={group.name} items={group.items} {headingLevel} />
    {/each}
  </div>
{/if}
