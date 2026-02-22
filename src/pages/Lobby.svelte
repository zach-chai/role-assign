<script lang="ts">
  import type { Room, RoleId } from '../lib/types'
  import { DEFAULT_ROLES } from '../lib/game'

  let { code }: { code: string } = $props()

  const playerId = localStorage.getItem('avalon_playerId') ?? ''

  let room = $state<Room | null>(null)
  let error = $state('')
  let starting = $state(false)
  let startError = $state('')
  let copied = $state(false)
  let showCustomize = $state(false)
  let customRoles = $state<RoleId[]>([])

  // All available roles for customization
  const allRoles: { id: RoleId; label: string; team: 'good' | 'evil' }[] = [
    { id: 'merlin',        label: 'Merlin',               team: 'good' },
    { id: 'percival',      label: 'Percival',             team: 'good' },
    { id: 'loyal_servant', label: 'Loyal Servant (×N)',   team: 'good' },
    { id: 'assassin',      label: 'Assassin',             team: 'evil' },
    { id: 'morgana',       label: 'Morgana',              team: 'evil' },
    { id: 'mordred',       label: 'Mordred',              team: 'evil' },
    { id: 'oberon',        label: 'Oberon',               team: 'evil' },
    { id: 'minion',        label: 'Minion (×N)',          team: 'evil' },
  ]

  let isHost = $derived(room?.hostId === playerId)
  let playerCount = $derived(room?.players.length ?? 0)
  let canStart = $derived(playerCount >= 5 && playerCount <= 10)

  async function fetchRoom() {
    try {
      const res = await fetch(`/api/rooms/${code}`)
      if (!res.ok) { error = 'Room not found'; return }
      const data: Room = await res.json()
      room = data
      if (data.status === 'started') {
        window.location.hash = `#/room/${code}/role`
      }
    } catch {
      error = 'Network error'
    }
  }

  // Poll every 2 seconds
  $effect(() => {
    fetchRoom()
    const interval = setInterval(fetchRoom, 2000)
    return () => clearInterval(interval)
  })

  function resetCustomRoles() {
    if (room) {
      customRoles = [...(DEFAULT_ROLES[playerCount] ?? [])]
    }
  }

  function toggleCustomize() {
    showCustomize = !showCustomize
    if (showCustomize) resetCustomRoles()
  }

  async function startGame() {
    starting = true
    startError = ''
    try {
      const body: { hostId: string; roleIds?: RoleId[] } = { hostId: playerId }
      if (showCustomize && customRoles.length === playerCount) {
        body.roleIds = customRoles
      }
      const res = await fetch(`/api/rooms/${code}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) { startError = data.error ?? 'Failed to start'; return }
      window.location.hash = `#/room/${code}/role`
    } catch {
      startError = 'Network error'
    } finally {
      starting = false
    }
  }

  async function copyCode() {
    await navigator.clipboard.writeText(code)
    copied = true
    setTimeout(() => (copied = false), 2000)
  }

  // Helpers for custom role picker
  function roleCount(id: RoleId): number {
    return customRoles.filter(r => r === id).length
  }
  function addRole(id: RoleId) {
    if (customRoles.length < playerCount) customRoles = [...customRoles, id]
  }
  function removeRole(id: RoleId) {
    const idx = customRoles.lastIndexOf(id)
    if (idx !== -1) customRoles = customRoles.filter((_, i) => i !== idx)
  }
</script>

<div class="lobby">
  <h1>Lobby</h1>

  {#if error}
    <p class="error">{error}</p>
  {:else if !room}
    <p>Connecting…</p>
  {:else}
    <div class="room-code card">
      <span class="label">Room Code</span>
      <div class="code-row">
        <span class="code">{code}</span>
        <button class="btn-secondary copy" onclick={copyCode}>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <p class="hint">Share this code with other players</p>
    </div>

    <div class="card players-card">
      <h2>Players ({playerCount}/10)</h2>
      <ul class="player-list">
        {#each room.players as player}
          <li class:you={player.id === playerId}>
            {player.name}
            {#if player.isHost}
              <span class="badge">Host</span>
            {/if}
            {#if player.id === playerId}
              <span class="badge you-badge">You</span>
            {/if}
          </li>
        {/each}
      </ul>
    </div>

    {#if isHost}
      <div class="host-controls card">
        <h2>Host Controls</h2>

        {#if !canStart}
          <p class="hint">Need {playerCount < 5 ? 5 - playerCount : 0} more player{playerCount < 4 ? 's' : ''} to start (minimum 5).</p>
        {/if}

        <button class="btn-secondary customize-btn" onclick={toggleCustomize}>
          {showCustomize ? 'Use Default Roles' : 'Customize Roles'}
        </button>

        {#if showCustomize}
          <div class="custom-roles">
            <p class="hint">
              Select exactly {playerCount} roles ({customRoles.length}/{playerCount} chosen).
            </p>
            {#each allRoles as role}
              <div class="role-row">
                <span class="role-label" class:good={role.team === 'good'} class:evil={role.team === 'evil'}>
                  {role.label}
                </span>
                <div class="role-counter">
                  <button class="btn-secondary sm" onclick={() => removeRole(role.id)} disabled={roleCount(role.id) === 0}>−</button>
                  <span>{roleCount(role.id)}</span>
                  <button class="btn-secondary sm" onclick={() => addRole(role.id)} disabled={customRoles.length >= playerCount}>+</button>
                </div>
              </div>
            {/each}
          </div>
        {/if}

        {#if startError}
          <p class="error">{startError}</p>
        {/if}

        <button
          class="btn-primary start-btn"
          onclick={startGame}
          disabled={!canStart || starting || (showCustomize && customRoles.length !== playerCount)}
        >
          {starting ? 'Starting…' : 'Start Game'}
        </button>
      </div>
    {:else}
      <div class="card waiting">
        <p>Waiting for the host to start the game…</p>
      </div>
    {/if}
  {/if}
</div>

<style>
  .lobby {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .room-code .label {
    font-size: 0.8rem;
    color: #8a8aaa;
    font-weight: 500;
    display: block;
    margin-bottom: 0.4rem;
  }

  .code-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .code {
    font-size: 2rem;
    font-weight: 700;
    letter-spacing: 0.2em;
    color: #d4af37;
  }

  .copy {
    padding: 0.4rem 0.8rem;
    font-size: 0.85rem;
  }

  .hint {
    font-size: 0.8rem;
    color: #5a5a7a;
    margin-top: 0.4rem;
  }

  .player-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .player-list li {
    padding: 0.5rem 0.75rem;
    background: #0f0f1a;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .player-list li.you {
    border-left: 3px solid #d4af37;
  }

  .badge {
    font-size: 0.7rem;
    padding: 0.15rem 0.4rem;
    background: #2a2a4a;
    color: #8a8aaa;
    border-radius: 4px;
    font-weight: 600;
  }

  .you-badge {
    background: #2a2a1a;
    color: #d4af37;
  }

  .host-controls {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .customize-btn {
    align-self: flex-start;
  }

  .custom-roles {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem;
    background: #0f0f1a;
    border-radius: 8px;
  }

  .role-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .role-label {
    font-size: 0.9rem;
  }

  .role-label.good { color: #7de08a; }
  .role-label.evil { color: #e07070; }

  .role-counter {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .role-counter span {
    min-width: 1.5rem;
    text-align: center;
    font-weight: 600;
  }

  .sm {
    padding: 0.2rem 0.5rem;
    font-size: 0.85rem;
  }

  .start-btn {
    width: 100%;
    padding: 0.85rem;
    font-size: 1.1rem;
  }

  .waiting p {
    text-align: center;
    color: #7a7a9a;
  }
</style>
