<script lang="ts">
  import { onMount } from 'svelte'
  import Home from './pages/Home.svelte'
  import Lobby from './pages/Lobby.svelte'
  import Role from './pages/Role.svelte'
  import AllRoles from './pages/AllRoles.svelte'

  type Route =
    | { name: 'home' }
    | { name: 'lobby'; code: string }
    | { name: 'role'; code: string }
    | { name: 'all-roles'; code: string }

  function parseHash(hash: string): Route {
    const path = hash.replace(/^#/, '') || '/'
    const m = path.match(/^\/room\/([A-Z0-9]{6})(\/role|\/all-roles)?$/)
    if (m) {
      const code = m[1]
      if (m[2] === '/all-roles') return { name: 'all-roles', code }
      if (m[2] === '/role') return { name: 'role', code }
      return { name: 'lobby', code }
    }
    return { name: 'home' }
  }

  let route = $state<Route>(parseHash(window.location.hash))

  onMount(() => {
    const handler = () => {
      route = parseHash(window.location.hash)
    }
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  })
</script>

<main>
  {#if route.name === 'lobby'}
    <Lobby code={route.code} />
  {:else if route.name === 'role'}
    <Role code={route.code} />
  {:else if route.name === 'all-roles'}
    <AllRoles code={route.code} />
  {:else}
    <Home />
  {/if}
</main>

<style>
  :global(*) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  :global(body) {
    font-family: system-ui, -apple-system, sans-serif;
    background: #0f0f1a;
    color: #e8e0d0;
    min-height: 100vh;
  }

  :global(h1) {
    font-size: 2rem;
    font-weight: 700;
    color: #d4af37;
    margin-bottom: 0.5rem;
  }

  :global(h2) {
    font-size: 1.4rem;
    font-weight: 600;
    color: #d4af37;
    margin-bottom: 0.75rem;
  }

  :global(h3) {
    font-size: 1.1rem;
    font-weight: 600;
    margin-bottom: 0.5rem;
  }

  :global(p) {
    line-height: 1.6;
    color: #b8b0a0;
  }

  :global(input) {
    width: 100%;
    padding: 0.75rem 1rem;
    background: #1a1a2e;
    border: 1px solid #3a3a5c;
    border-radius: 8px;
    color: #e8e0d0;
    font-size: 1rem;
    outline: none;
    transition: border-color 0.2s;
  }

  :global(input:focus) {
    border-color: #d4af37;
  }

  :global(input::placeholder) {
    color: #5a5a7a;
  }

  :global(button) {
    padding: 0.75rem 1.5rem;
    border: none;
    border-radius: 8px;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.2s, transform 0.1s;
  }

  :global(button:hover:not(:disabled)) {
    opacity: 0.9;
    transform: translateY(-1px);
  }

  :global(button:active:not(:disabled)) {
    transform: translateY(0);
  }

  :global(button:disabled) {
    opacity: 0.4;
    cursor: not-allowed;
  }

  :global(.btn-primary) {
    background: #d4af37;
    color: #0f0f1a;
  }

  :global(.btn-secondary) {
    background: #2a2a4a;
    color: #e8e0d0;
    border: 1px solid #3a3a5c;
  }

  :global(.btn-danger) {
    background: #8b2020;
    color: #e8e0d0;
  }

  :global(.btn-good) {
    background: #1a4a2a;
    color: #7de08a;
    border: 1px solid #2a6a3a;
  }

  :global(.btn-evil) {
    background: #4a1a1a;
    color: #e07070;
    border: 1px solid #6a2a2a;
  }

  :global(.card) {
    background: #1a1a2e;
    border: 1px solid #2a2a4a;
    border-radius: 12px;
    padding: 1.5rem;
  }

  :global(.error) {
    color: #e07070;
    font-size: 0.9rem;
    margin-top: 0.5rem;
  }

  :global(.tag-good) {
    display: inline-block;
    padding: 0.2rem 0.6rem;
    background: #1a4a2a;
    color: #7de08a;
    border-radius: 4px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  :global(.tag-evil) {
    display: inline-block;
    padding: 0.2rem 0.6rem;
    background: #4a1a1a;
    color: #e07070;
    border-radius: 4px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  main {
    max-width: 600px;
    margin: 0 auto;
    padding: 2rem 1rem;
  }
</style>
