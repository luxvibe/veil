import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const PORT = 18787;
const BASE_HTTP = `http://127.0.0.1:${PORT}`;
const BASE_WS = `ws://127.0.0.1:${PORT}`;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_HTTP}/api/health`);
      if (res.ok) return;
    } catch {}
    await sleep(300);
  }
  throw new Error('wrangler dev did not become ready in time');
}

function createClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const waiters = [];
    const client = {
      ws,
      welcome: null,
      latestState: null,
      errors: [],
      send(obj) {
        ws.send(JSON.stringify(obj));
      },
      waitFor(predicate, label = 'condition', timeoutMs = 10000) {
        if (predicate(client)) return Promise.resolve(client.latestState);
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            const idx = waiters.findIndex(w => w.timer === timer);
            if (idx >= 0) waiters.splice(idx, 1);
            rej(new Error(`Timed out waiting for ${label}. Latest phase=${client.latestState?.view?.phase}, errors=${JSON.stringify(client.errors)}`));
          }, timeoutMs);
          waiters.push({ predicate, res, timer });
        });
      },
      close() {
        return new Promise(res => {
          if (ws.readyState === WebSocket.CLOSED) return res();
          ws.once('close', () => res());
          ws.close();
        });
      }
    };
    ws.on('open', () => resolve(client));
    ws.on('error', reject);
    ws.on('message', raw => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'welcome') client.welcome = msg;
      if (msg.type === 'state') client.latestState = msg;
      if (msg.type === 'error') client.errors.push(msg.message);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].predicate(client)) {
          clearTimeout(waiters[i].timer);
          const w = waiters.splice(i, 1)[0];
          w.res(client.latestState);
        }
      }
    });
  });
}

const wrangler = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], {
  detached: true,
  cwd: process.cwd(),
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, CI: '1' }
});

let wranglerLog = '';
wrangler.stdout.on('data', d => { wranglerLog += d.toString(); });
wrangler.stderr.on('data', d => { wranglerLog += d.toString(); });

try {
  await waitForServer();
  console.log('1. wrangler dev ready on', BASE_HTTP);

  // Check built frontend HTML
  const htmlRes = await fetch(`${BASE_HTTP}/`);
  assert.equal(htmlRes.status, 200, 'Frontend GET / should return 200');
  const html = await htmlRes.text();
  assert.ok(html.includes('<div id="root">'), 'Frontend HTML should mount #root');
  console.log('2. Frontend HTML loaded (HTTP 200)');

  // Create room
  const roomRes = await fetch(`${BASE_HTTP}/api/rooms`, { method: 'POST' });
  assert.equal(roomRes.status, 200);
  const { roomCode } = await roomRes.json();
  assert.match(roomCode, /^[A-Z2-9]{6}$/);
  console.log('3. Created room:', roomCode);

  const wsUrl = `${BASE_WS}/api/rooms/${roomCode}/ws`;
  const alice = await createClient(wsUrl);
  const bob = await createClient(wsUrl);
  const spec = await createClient(wsUrl);

  alice.send({ type: 'join', name: 'Alice' });
  await alice.waitFor(c => c.welcome && c.latestState, 'alice welcome');
  assert.equal(alice.welcome.role, 'player');
  assert.ok(alice.welcome.reconnectToken, 'alice should get reconnectToken');

  bob.send({ type: 'join', name: 'Bob' });
  await bob.waitFor(c => c.welcome && c.latestState?.view.players.length === 2, 'bob join');

  spec.send({ type: 'join', name: 'Watcher', spectate: true });
  await spec.waitFor(c => c.welcome && c.latestState?.spectators === 1, 'spectator join');
  assert.equal(spec.welcome.role, 'spectator');
  assert.equal(spec.welcome.playerId, null);

  // Add 1 Bot so we test 2 humans + 1 bot + 1 spectator
  alice.send({ type: 'add_bot', style: 'balanced' });
  await alice.waitFor(c => c.latestState?.view.players.length === 3, 'bot added');

  // Start match
  alice.send({ type: 'start_game' });
  await Promise.all([
    alice.waitFor(c => c.latestState?.view.phase === 'TURN_ACTION', 'alice match start'),
    bob.waitFor(c => c.latestState?.view.phase === 'TURN_ACTION', 'bob match start'),
    spec.waitFor(c => c.latestState?.view.phase === 'TURN_ACTION', 'spec match start')
  ]);
  console.log('4. Match started with 2 humans + 1 bot + 1 spectator');

  // Verify strict view isolation
  const aView = alice.latestState.view;
  const bView = bob.latestState.view;
  const sView = spec.latestState.view;

  assert.equal('deck' in aView, false, 'deck must never be sent');
  assert.equal(aView.deckCount, 9, '15 - 3*2 = 9 cards in deck');

  const aliceId = alice.welcome.playerId;
  const bobId = bob.welcome.playerId;

  const aliceOwnCards = aView.players.find(p => p.id === aliceId).cards;
  assert.equal(aliceOwnCards.length, 2);
  assert.ok(aliceOwnCards.every(c => typeof c.role === 'string' && !c.revealed), 'Alice sees own 2 hidden cards');

  for (const other of aView.players.filter(p => p.id !== aliceId)) {
    assert.ok(other.cards.every(c => c.role === null), 'Alice must NOT see other players hidden cards');
  }
  for (const other of bView.players.filter(p => p.id !== bobId)) {
    assert.ok(other.cards.every(c => c.role === null), 'Bob must NOT see other players hidden cards');
  }
  for (const p of sView.players) {
    assert.ok(p.cards.every(c => c.role === null), 'Spectator must NOT see ANY hidden cards');
  }
  console.log('5. Strict server-side view isolation verified (Alice, Bob, Spectator)');

  // Execute actions / turn progression (including Bot alarm if Bot acts or passes)
  const firstActor = aView.currentPlayerId;
  if (firstActor === aliceId) {
    alice.send({ type: 'command', command: { type: 'action', action: 'tax' } });
  } else if (firstActor === bobId) {
    bob.send({ type: 'command', command: { type: 'action', action: 'tax' } });
  }
  // Wait for phase to enter CHALLENGE_WINDOW or advance
  await alice.waitFor(c => c.latestState.view.phase !== 'TURN_ACTION' || c.latestState.view.currentPlayerId !== firstActor, 'first action progress', 6000);

  // If in CHALLENGE_WINDOW or COUNTER_WINDOW, let humans pass so turn resolves (bot will also respond via DO alarm)
  let safety = 0;
  while (safety++ < 10) {
    const view = alice.latestState.view;
    if (view.phase === 'TURN_ACTION' && view.currentPlayerId !== firstActor) break;
    if (view.allowedResponses.includes('pass')) {
      alice.send({ type: 'command', command: { type: 'pass' } });
    }
    const bCur = bob.latestState.view;
    if (bCur.allowedResponses.includes('pass')) {
      bob.send({ type: 'command', command: { type: 'pass' } });
    }
    if (view.allowedResponses.includes('lose')) {
      const idx = view.players.find(p => p.id === aliceId).cards.findIndex(c => !c.revealed);
      alice.send({ type: 'command', command: { type: 'lose', cardIndex: idx } });
    }
    if (bCur.allowedResponses.includes('lose')) {
      const idx = bCur.players.find(p => p.id === bobId).cards.findIndex(c => !c.revealed);
      bob.send({ type: 'command', command: { type: 'lose', cardIndex: idx } });
    }
    await sleep(400);
  }
  assert.notEqual(alice.latestState.view.currentPlayerId, firstActor, 'Turn should have progressed to next player');
  console.log('6. Action + Challenge/Pass + Bot DO alarm turn progression verified');

  // Test WebSocket disconnect + reconnect with reconnectToken
  const savedRoles = alice.latestState.view.players.find(p => p.id === aliceId).cards.map(c => c.role);
  const savedToken = alice.welcome.reconnectToken;

  await alice.close();
  await bob.waitFor(
    c => c.latestState.view.players.find(p => p.id === aliceId)?.connected === false,
    'alice marked disconnected',
    5000
  );

  const aliceReconnected = await createClient(wsUrl);
  aliceReconnected.send({ type: 'join', name: 'Alice', reconnectToken: savedToken });
  await aliceReconnected.waitFor(c => c.welcome && c.latestState, 'alice reconnected', 5000);

  assert.equal(aliceReconnected.welcome.playerId, aliceId, 'Reconnect must preserve playerId');
  const restoredPlayer = aliceReconnected.latestState.view.players.find(p => p.id === aliceId);
  assert.equal(restoredPlayer.connected, true, 'Reconnect must mark player connected');
  assert.deepEqual(restoredPlayer.cards.map(c => c.role), savedRoles, 'Reconnect must preserve exact hidden hand');
  console.log('7. Disconnect & reconnect with reconnectToken verified (seat + hidden hand preserved)');

  await Promise.all([aliceReconnected.close(), bob.close(), spec.close()]);
  console.log('ALL E2E SMOKE TESTS PASSED!');
} catch (err) {
  console.error('E2E FAILED:', err);
  console.error('--- wrangler dev output ---\n' + wranglerLog.slice(-2000));
  process.exitCode = 1;
} finally {
  try { process.kill(-wrangler.pid, 'SIGTERM'); } catch {}
  await sleep(400);
  try { process.kill(-wrangler.pid, 'SIGKILL'); } catch {}
  process.exit(process.exitCode ?? 0);
}
