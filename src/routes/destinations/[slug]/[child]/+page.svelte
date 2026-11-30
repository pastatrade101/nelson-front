<script lang="ts">
  // Region pages and Kilimanjaro routes use the destination template; it
  // switches its sections on the record's type.
  import DestinationTemplate from '../+page.svelte';
  import type { PageData } from './$types';

  export let data: PageData;
</script>

<DestinationTemplate {data} />
