<script lang="ts">
  import type { Room } from '../lib/types'
  import { ROLES } from '../lib/game'
  import type { RoleId } from '../lib/types'

  let { code }: { code: string } = $props()

  let room = $state<Room | null>(null)
  let error = $state('')

  async function fetchRoom() {
    try {
      const res = await fetch(`/api/rooms/${code}`)
      if (!res.ok) { error = 'Room not found'; return }
      const data: Room = await res.json()
      room = data
    } catch {
      error = 'Network error'
    }
  }

  $effect(() => {
    fetchRoom()
  })

  function getRoleName(roleId: string | null): string {
    if (!roleId) return 'Unknown'
    return ROLES[roleId as RoleId]?.name ?? roleId
  }

  function getRoleTeam(roleId: string | null): 'good' | 'evil' | null {
    if (!roleId) return null
    return ROLES[roleId as RoleId]?.team ?? null
  }

  function goHome() {
    localStorage.removeItem('avalon_playerId')
    localStorage.removeItem('avalon_roomCode')
    window.location.hash = '#/'
  }

  function playAgain() {
    localStorage.removeItem('avalon_playerId')
    localStorage.removeItem('avalon_roomCode')
    window.location.hash = '#/'
  }
</script>

<div class="all-roles">
  <h1>All Roles</h1>
  <p class="subtitle">The game is over — here's who everyone was:</p>

  {#if error}
    <p class="error">{error}</p>
  {:else if !room}
    <p>Loading…</p>
  {:else}
    {#if room.status !== 'revealed'}
      <div class="card warning-card">
        <p>Roles haven't been revealed yet. The host must end the game first.</p>
        <button class="btn-secondary" onclick={() => window.location.hash = `#/room/${code}/role`}>
          ← Back to Role
        </button>
      </div>
    {:else}
      <div class="players-grid">
        {#each room.players as player}
          {@const team = getRoleTeam(player.roleId)}
          <div class="player-card card" class:good={team === 'good'} class:evil={team === 'evil'}>
            <div class="player-name">{player.name}</div>
            {#if player.isHost}
              <span class="badge">Host</span>
            {/if}
            <div class="role-name">{getRoleName(player.roleId)}</div>
            {#if team}
              <span class={`tag-${team}`}>{team}</span>
            {/if}
          </div>
        {/each}
      </div>

      <div class="summary">
        <div class="card summary-card">
          <div class="team-summary">
            <div class="team good-team">
              <h3>Good Team</h3>
              <ul>
                {#each room.players.filter(p => getRoleTeam(p.roleId) === 'good') as p}
                  <li>{p.name} — {getRoleName(p.roleId)}</li>
                {/each}
              </ul>
            </div>
            <div class="team evil-team">
              <h3>Evil Team</h3>
              <ul>
                {#each room.players.filter(p => getRoleTeam(p.roleId) === 'evil') as p}
                  <li>{p.name} — {getRoleName(p.roleId)}</li>
                {/each}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="btn-primary" onclick={playAgain}>Play Again</button>
        <button class="btn-secondary" onclick={goHome}>Home</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .all-roles {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .subtitle {
    color: #8a8aaa;
    margin-bottom: 0.5rem;
  }

  .players-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 0.75rem;
  }

  .player-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    text-align: center;
    padding: 1rem;
    border-top: 3px solid transparent;
  }

  .player-card.good {
    border-top-color: #2a6a3a;
  }

  .player-card.evil {
    border-top-color: #6a2a2a;
  }

  .player-name {
    font-weight: 600;
    font-size: 1rem;
  }

  .role-name {
    font-size: 0.85rem;
    color: #b8b0a0;
  }

  .badge {
    font-size: 0.65rem;
    padding: 0.1rem 0.35rem;
    background: #2a2a4a;
    color: #8a8aaa;
    border-radius: 4px;
    font-weight: 600;
  }

  .warning-card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .summary-card {
    margin-top: 0.25rem;
  }

  .team-summary {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .team h3 {
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.5rem;
  }

  .good-team h3 { color: #7de08a; }
  .evil-team h3 { color: #e07070; }

  .team ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-size: 0.85rem;
    color: #b8b0a0;
  }

  .actions {
    display: flex;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }

  .actions button {
    flex: 1;
  }
</style>
