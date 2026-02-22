<script lang="ts">
  import type { PlayerRoleView, Room } from '../lib/types'

  let { code }: { code: string } = $props()

  const playerId = localStorage.getItem('avalon_playerId') ?? ''

  let view = $state<PlayerRoleView | null>(null)
  let revealed = $state(false)
  let gameRevealed = $state(false)
  let error = $state('')
  let revealing = $state(false)
  let revealError = $state('')

  let isHost = $state(false)

  async function fetchRole() {
    try {
      const res = await fetch(`/api/rooms/${code}/role/${playerId}`)
      if (!res.ok) {
        const data = await res.json()
        error = data.error ?? 'Failed to load role'
        return
      }
      view = await res.json()
    } catch {
      error = 'Network error'
    }
  }

  async function pollRoom() {
    try {
      const res = await fetch(`/api/rooms/${code}`)
      if (!res.ok) return
      const room: Room = await res.json()
      isHost = room.hostId === playerId
      if (room.status === 'revealed') {
        gameRevealed = true
      }
    } catch {
      // ignore poll errors
    }
  }

  $effect(() => {
    fetchRole()
    pollRoom()
    const interval = setInterval(pollRoom, 2000)
    return () => clearInterval(interval)
  })

  async function revealAll() {
    revealing = true
    revealError = ''
    try {
      const res = await fetch(`/api/rooms/${code}/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: playerId }),
      })
      const data = await res.json()
      if (!res.ok) { revealError = data.error ?? 'Failed to reveal'; return }
      gameRevealed = true
    } catch {
      revealError = 'Network error'
    } finally {
      revealing = false
    }
  }

  function goAllRoles() {
    window.location.hash = `#/room/${code}/all-roles`
  }
</script>

<div class="role-page">
  <h1>Your Role</h1>

  {#if error}
    <p class="error">{error}</p>
  {:else if !view}
    <div class="card"><p>Loading your role…</p></div>
  {:else}
    <div class="card role-card">
      {#if !revealed}
        <div class="hidden-role">
          <p class="warning">Make sure no one else can see your screen!</p>
          <button class="btn-primary reveal-btn" onclick={() => (revealed = true)}>
            Reveal My Role
          </button>
        </div>
      {:else}
        <div class="role-info">
          <div class="role-header">
            <h2>{view.roleName}</h2>
            <span class={`tag-${view.team}`}>{view.team}</span>
          </div>
          <p class="description">{view.description}</p>

          {#if view.visiblePlayers.length > 0}
            <div class="visible-section">
              <h3>Players you can see:</h3>
              <ul class="visible-list">
                {#each view.visiblePlayers as vp}
                  <li>
                    <span class="player-name">{vp.name}</span>
                    {#if vp.roleId}
                      <span class={`tag-${vp.roleId === 'merlin' || vp.roleId === 'percival' || vp.roleId === 'loyal_servant' ? 'good' : 'evil'}`}>
                        {vp.roleId.replace('_', ' ')}
                      </span>
                    {:else}
                      <span class="unknown">?</span>
                    {/if}
                  </li>
                {/each}
              </ul>
            </div>
          {:else}
            <p class="no-info">You have no special information about other players.</p>
          {/if}
        </div>
      {/if}
    </div>

    {#if isHost}
      <div class="card host-reveal">
        <h2>End Game</h2>
        <p>When the game is over, reveal all roles to everyone.</p>
        {#if revealError}
          <p class="error">{revealError}</p>
        {/if}
        <button class="btn-danger" onclick={revealAll} disabled={revealing}>
          {revealing ? 'Revealing…' : 'Reveal All Roles'}
        </button>
      </div>
    {/if}

    {#if gameRevealed}
      <div class="card revealed-banner">
        <p>The host has revealed all roles.</p>
        <button class="btn-primary" onclick={goAllRoles}>See All Roles →</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .role-page {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .role-card {
    min-height: 12rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .hidden-role {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    text-align: center;
  }

  .warning {
    color: #d4af37;
    font-weight: 600;
    font-size: 0.95rem;
  }

  .reveal-btn {
    padding: 0.85rem 2rem;
    font-size: 1.05rem;
  }

  .role-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
    flex-wrap: wrap;
  }

  .role-header h2 {
    margin: 0;
  }

  .description {
    color: #b8b0a0;
    line-height: 1.65;
    margin-bottom: 1rem;
  }

  .visible-section h3 {
    color: #8a8aaa;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.5rem;
  }

  .visible-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .visible-list li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.6rem;
    background: #0f0f1a;
    border-radius: 6px;
  }

  .player-name {
    flex: 1;
    font-weight: 500;
  }

  .unknown {
    font-size: 1.2rem;
    font-weight: 700;
    color: #8a8aaa;
    padding: 0 0.4rem;
  }

  .no-info {
    font-size: 0.9rem;
    color: #5a5a7a;
    font-style: italic;
  }

  .host-reveal {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .revealed-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    border-color: #d4af37;
  }

  .revealed-banner p {
    color: #d4af37;
    font-weight: 600;
  }
</style>
