<script>
  import LockScreen from './components/LockScreen.svelte'
  import MainLayout from './components/MainLayout.svelte'
  import { app } from './lib/stores/app.svelte'
</script>

<svelte:head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</svelte:head>

{#if app.isUnlocked}
  <MainLayout />
{:else}
  <LockScreen />
{/if}
