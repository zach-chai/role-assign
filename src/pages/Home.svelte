<script lang="ts">
  let mode = $state<'create' | 'join'>('create')
  let name = $state('')
  let code = $state('')
  let loading = $state(false)
  let error = $state('')

  async function createRoom() {
    if (!name.trim()) { error = 'Enter your name'; return }
    loading = true
    error = ''
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { error = data.error ?? 'Failed to create room'; return }
      localStorage.setItem('avalon_playerId', data.playerId)
      localStorage.setItem('avalon_roomCode', data.code)
      localStorage.setItem('avalon_name', name.trim())
      window.location.hash = `#/room/${data.code}`
    } catch {
      error = 'Network error — is the worker running?'
    } finally {
      loading = false
    }
  }

  async function joinRoom() {
    if (!name.trim()) { error = 'Enter your name'; return }
    const roomCode = code.trim().toUpperCase()
    if (roomCode.length !== 6) { error = 'Enter a 6-character room code'; return }
    loading = true
    error = ''
    try {
      const res = await fetch(`/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { error = data.error ?? 'Failed to join room'; return }
      localStorage.setItem('avalon_playerId', data.playerId)
      localStorage.setItem('avalon_roomCode', roomCode)
      localStorage.setItem('avalon_name', name.trim())
      window.location.hash = `#/room/${roomCode}`
    } catch {
      error = 'Network error — is the worker running?'
    } finally {
      loading = false
    }
  }

  function submit() {
    if (mode === 'create') createRoom()
    else joinRoom()
  }
</script>

<div class="home">
  <div class="header">
    <h1>Avalon</h1>
    <p>Role assignment helper for The Resistance: Avalon</p>
  </div>

  <div class="card">
    <div class="tabs">
      <button
        class:active={mode === 'create'}
        onclick={() => { mode = 'create'; error = '' }}
        type="button"
      >
        Create Room
      </button>
      <button
        class:active={mode === 'join'}
        onclick={() => { mode = 'join'; error = '' }}
        type="button"
      >
        Join Room
      </button>
    </div>

    <div class="fields">
      <div class="field">
        <label for="name">Your name</label>
        <input
          id="name"
          type="text"
          placeholder="Enter your name"
          bind:value={name}
          maxlength={30}
          onkeydown={(e) => e.key === 'Enter' && submit()}
        />
      </div>

      {#if mode === 'join'}
        <div class="field">
          <label for="code">Room code</label>
          <input
            id="code"
            type="text"
            placeholder="6-character code"
            bind:value={code}
            maxlength={6}
            style="text-transform: uppercase; letter-spacing: 0.15em;"
            onkeydown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
      {/if}

      {#if error}
        <p class="error">{error}</p>
      {/if}

      <button class="btn-primary submit" onclick={submit} disabled={loading}>
        {loading ? 'Loading…' : mode === 'create' ? 'Create Room' : 'Join Room'}
      </button>
    </div>
  </div>

  <p class="note">Supports 5–10 players. Roles are assigned randomly when the host starts the game.</p>
</div>

<style>
  .home {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .header {
    text-align: center;
    padding: 1rem 0;
  }

  .header p {
    margin-top: 0.25rem;
    font-size: 0.95rem;
  }

  .tabs {
    display: flex;
    gap: 0;
    margin-bottom: 1.5rem;
    background: #0f0f1a;
    border-radius: 8px;
    padding: 4px;
  }

  .tabs button {
    flex: 1;
    padding: 0.6rem;
    background: transparent;
    color: #7a7a9a;
    border-radius: 6px;
    font-size: 0.95rem;
    font-weight: 500;
  }

  .tabs button.active {
    background: #2a2a4a;
    color: #e8e0d0;
  }

  .fields {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  label {
    font-size: 0.85rem;
    color: #8a8aaa;
    font-weight: 500;
  }

  .submit {
    width: 100%;
    margin-top: 0.5rem;
  }

  .note {
    text-align: center;
    font-size: 0.8rem;
    color: #5a5a7a;
  }
</style>
