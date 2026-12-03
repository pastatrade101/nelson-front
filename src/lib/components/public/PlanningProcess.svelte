<script lang="ts">
  import { t } from '$lib/i18n/ui';
  // Reusable "how planning works" process (spec §5). `compact` renders a tight
  // vertical timeline for sidebars; the default renders a homepage-width row.
  export let title = '';
  export let subtitle = '';
  export let compact = false;

  type Step = { title: string; text: string };
  $: defaultSteps = [
    { title: $t('planning_process.step1_title'), text: $t('planning_process.step1_text') },
    { title: $t('planning_process.step2_title'), text: $t('planning_process.step2_text') },
    { title: $t('planning_process.step3_title'), text: $t('planning_process.step3_text') },
    { title: $t('planning_process.step4_title'), text: $t('planning_process.step4_text') },
    { title: $t('planning_process.step5_title'), text: $t('planning_process.step5_text') }
  ];

  // Callers can pass a tailored set (e.g. the Plan My Safari sidebar); defaults
  // keep every existing usage unchanged.
  export let steps: Step[] | null = null;
  $: shownSteps = steps ?? (defaultSteps as Step[]);
</script>

{#if compact}
  <div class="grid gap-3">
    {#if title}<p class="eyebrow text-emnel-gold">{title}</p>{/if}
    <ol class="relative grid gap-4 border-l border-ink/10 pl-6">
      {#each shownSteps as step, i}
        <li class="relative">
          <span class="absolute -left-[31px] grid h-6 w-6 place-items-center rounded-full bg-forest text-[11px] font-bold text-white ring-4 ring-white">{i + 1}</span>
          <p class="text-sm font-semibold text-ink">{step.title}</p>
          <p class="mt-0.5 text-xs leading-5 text-ink/70">{step.text}</p>
        </li>
      {/each}
    </ol>
  </div>
{:else}
  <div class="text-center">
    {#if title}<h2 class="type-h2 text-ink">{title}</h2>{/if}
    {#if subtitle}<p class="mx-auto mt-3 max-w-2xl text-base leading-[1.75] text-ink/65">{subtitle}</p>{/if}
    <ol class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
      {#each shownSteps as step, i}
        <li class="relative flex flex-col items-center text-center lg:items-start lg:text-left">
          <span class="grid h-12 w-12 place-items-center rounded-2xl bg-emnel-gold text-lg font-extrabold text-heading shadow-sm">{i + 1}</span>
          <p class="mt-4 font-bold text-heading">{step.title}</p>
          <p class="mt-1 text-sm leading-[1.6] text-ink/70">{step.text}</p>
        </li>
      {/each}
    </ol>
  </div>
{/if}
