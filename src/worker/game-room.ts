import { DurableObject } from 'cloudflare:workers';
import { addBot, addPlayer, applyCommand, applyPhaseTimeout, createRoomState, removePlayer, resetToLobby, setPlayerConnected, startMatch } from '../shared/engine/engine';
import { buildClientView } from '../shared/engine/view';
import { getGrokDecision } from './grok-move';
import { decideBotMove } from '../shared/bot/bot';
import type { BotStyle, RoomState } from '../shared/engine/types';
import type { ClientMessage, ServerMessage } from '../client/types';
import type { Env } from './index';
type Attachment = { playerId: string | null; name: string; role: 'player' | 'spectator'; reconnectToken: string | null };
export class GameRoom extends DurableObject<Env> {
 private state: RoomState = createRoomState();
 private grokKey = '';
 private botInFlight = false;
 private tokens: Record<string, string> = {};
 constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.blockConcurrencyWhile(async () => { ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY CHECK (id = 1), state_json TEXT NOT NULL, tokens_json TEXT NOT NULL, updated_at INTEGER NOT NULL)'); const row = ctx.storage.sql.exec<{ state_json: string; tokens_json: string }>('SELECT state_json, tokens_json FROM room_state WHERE id = 1').toArray()[0]; if (row) { this.state = JSON.parse(row.state_json); this.tokens = JSON.parse(row.tokens_json); } }); }
 async initRoom(code: string) { if (!this.state.id) { this.state = createRoomState(code); this.persist(); } }
 async fetch(request: Request): Promise<Response> { if (!this.state.id) { const code = new URL(request.url).pathname.split('/')[3]?.toUpperCase(); if (code) await this.initRoom(code); } if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 }); const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] }); }
 private persist() { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO room_state (id, state_json, tokens_json, updated_at) VALUES (1, ?, ?, ?)', JSON.stringify(this.state), JSON.stringify(this.tokens), Date.now()); }
 private send(ws: WebSocket, message: ServerMessage) { try { ws.send(JSON.stringify(message)); } catch { /* closed socket */ } }
 private broadcast() { const sockets = this.ctx.getWebSockets(); const spectators = sockets.filter(ws => (ws.deserializeAttachment() as Attachment | null)?.role === 'spectator').length; for (const ws of sockets) { const att = ws.deserializeAttachment() as Attachment | null; if (att) this.send(ws, { type: 'state', view: buildClientView(this.state, att.role === 'player' ? att.playerId : null), serverTime: Date.now(), spectators }); } }
 private async schedule() { if (this.state.phase === 'LOBBY' || this.state.phase === 'GAME_OVER') { await this.ctx.storage.deleteAlarm(); return; } const bot = this.state.players.find(p => p.isBot && decideBotMove(this.state, p.id)); const when = Math.min(!this.botInFlight && bot ? Date.now() + 900 : Infinity, this.state.deadline ?? Infinity); if (Number.isFinite(when)) await this.ctx.storage.setAlarm(when); else await this.ctx.storage.deleteAlarm(); }
 private async changed() { this.persist(); this.broadcast(); await this.schedule(); }
 async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) { try { if (typeof raw !== 'string') throw new Error('消息格式无效'); const msg = JSON.parse(raw) as ClientMessage; let att = ws.deserializeAttachment() as Attachment | null;
 if (msg.type === 'ping') { this.send(ws, { type: 'pong', serverTime: Date.now() }); return; }
 if (msg.type === 'join') { if (att) throw new Error('已经加入房间'); const name = typeof msg.name === 'string' ? msg.name.trim().slice(0, 20) : ''; if (!name) throw new Error('请输入昵称'); const playerId = !msg.spectate && msg.reconnectToken ? this.tokens[msg.reconnectToken] : undefined; const existing = playerId && this.state.players.find(p => p.id === playerId && !p.isBot); if (existing && playerId && msg.reconnectToken) { for (const other of this.ctx.getWebSockets()) { const a = other.deserializeAttachment() as Attachment | null; if (other !== ws && a?.playerId === playerId) { other.serializeAttachment(null); other.close(1000, '已在其他位置重连'); } } this.state = setPlayerConnected(this.state, playerId, true); att = { playerId, name: existing.name, role: 'player', reconnectToken: msg.reconnectToken }; } else if (msg.spectate) att = { playerId: null, name, role: 'spectator', reconnectToken: null }; else { const id = crypto.randomUUID(), token = crypto.randomUUID(); this.state = addPlayer(this.state, id, name); this.state.hostId ??= id; this.tokens[token] = id; att = { playerId: id, name, role: 'player', reconnectToken: token }; } ws.serializeAttachment(att); this.persist(); this.send(ws, { type: 'welcome', roomCode: this.state.id, playerId: att.playerId, role: att.role, reconnectToken: att.reconnectToken }); this.broadcast(); await this.schedule(); return; }
 if (!att || att.role !== 'player' || !att.playerId) throw new Error('请先以玩家身份加入');
 switch (msg.type) { case 'add_bot': { const styles: BotStyle[] = ['balanced', 'cautious', 'aggressive']; if (msg.style && !styles.includes(msg.style)) throw new Error('无效风格'); const n = this.state.players.filter(p => p.isBot).length + 1; if (msg.engine && !['local','grok'].includes(msg.engine)) throw new Error('Invalid engine'); this.state = addBot(this.state, crypto.randomUUID(), `Bot ${n}`, msg.style ?? 'balanced'); this.state.players[this.state.players.length-1].botEngine = msg.engine ?? 'local'; break; } case 'grok_key': if (att.playerId !== this.state.hostId || typeof msg.key !== 'string') return; this.grokKey = msg.key.trim(); return; case 'remove_bot': if (!this.state.players.some(p => p.id === msg.playerId && p.isBot)) throw new Error('只能移除 Bot'); this.state = removePlayer(this.state, msg.playerId); break; case 'start_game': this.state = startMatch(this.state); break; case 'command': this.state = applyCommand(this.state, att.playerId, msg.command); break; case 'play_again': this.state = resetToLobby(this.state); break; default: throw new Error('未知消息'); } await this.changed();
 } catch (error) { this.send(ws, { type: 'error', message: error instanceof Error ? error.message : '操作失败' }); } }
 async webSocketClose(ws: WebSocket, code = 1000, reason = '') { try { ws.close(code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000, reason.slice(0, 123)); } catch { /* already closed */ } const att = ws.deserializeAttachment() as Attachment | null; if (att?.playerId && this.state.players.some(p => p.id === att.playerId) && !this.ctx.getWebSockets().some(other => other !== ws && (other.deserializeAttachment() as Attachment | null)?.playerId === att.playerId)) this.state = setPlayerConnected(this.state, att.playerId, false); await this.changed(); }
 async webSocketError(ws: WebSocket) { await this.webSocketClose(ws); }
 async alarm() {
  delete this.state.pendingBot; // Remove any legacy relay state loaded from storage.
  if (this.state.phase === 'LOBBY' || this.state.phase === 'GAME_OVER') { await this.changed(); return; }
  const now = Date.now();
  if (this.state.deadline && now >= this.state.deadline) {
   this.state = applyPhaseTimeout(this.state, now);
  } else if (!this.botInFlight) {
   const bot = this.state.players.find(p => p.isBot && decideBotMove(this.state, p.id));
   if (bot) {
    const key = this.grokKey || this.env.XAI_API_KEY?.trim();
    let decision: Awaited<ReturnType<typeof getGrokDecision>> = null;
    if (bot.botEngine === 'grok' && key) {
     const marker = JSON.stringify(this.state);
     this.botInFlight = true;
     try { decision = await getGrokDecision(buildClientView(this.state, bot.id), bot.id, key, this.env.XAI_MODEL); }
     catch { /* Fall back to the local bot. */ }
     finally { this.botInFlight = false; }
     if (marker !== JSON.stringify(this.state) || (this.state.deadline !== null && Date.now() >= this.state.deadline) || !decideBotMove(this.state, bot.id)) { await this.changed(); return; }
    }
    const move = decision?.decision ?? decideBotMove(this.state, bot.id);
    if (move) {
     this.state = applyCommand(this.state, bot.id, move);
     const updated = this.state.players.find(p => p.id === bot.id);
     if (updated) updated.lastBotEngine = decision ? 'grok' : 'local';
    }
   }
  }
  await this.changed();
 }
}
