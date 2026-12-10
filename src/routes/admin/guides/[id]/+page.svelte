<script lang="ts">
  import { page } from '$app/stores';
  import GuideEditor from '../GuideEditor.svelte';

  $: id = $page.params.id ?? '';
</script>

<svelte:head><title>Edit guide | Emnel CMS</title></svelte:head>

{#key id}
  <GuideEditor {id} />
{/key}
