<script lang="ts">
  import Router from 'svelte-spa-router';
  import Home from './routes/Home.svelte';
  import Board from './routes/Board.svelte';
  import Zen from './routes/Zen.svelte';

  const routes = {
    '/': Home,
    '/b/:id': Board,
    '/zen': Zen,
    '*': Home,
  };
</script>

<div id="app">
  <Router {routes} />
</div>

<style>
  #app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
</style>
