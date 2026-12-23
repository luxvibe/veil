import { ACTION_ROLE, BLOCK_ROLES, ROLES, allowedResponses, legalActions } from '../engine';
import type { BotDecision, Player, Role, RoomState } from '../engine';
/** Probability that a particular opponent has at least one copy, based only on public and own cards. */
export function estimateRoleProbability(state: RoomState, botId: string, opponentId: string, role: Role): number {
 const bot = state.players.find(p => p.id === botId); const opponent = state.players.find(p => p.id === opponentId); if (!bot || !opponent || bot === opponent) return 0;
 const known = state.players.flatMap(p => p.cards.filter(c => c.revealed || p.id === botId));
 const remaining = Math.max(0, 3 - known.filter(c => c.role === role).length); const unknown = 15 - known.length; const count = opponent.cards.filter(c => !c.revealed).length;
 let none = 1; for (let i = 0; i < count && i < unknown; i++) none *= Math.max(0, unknown - remaining - i) / (unknown - i); return 1 - none;
}
const has = (p: Player, role: Role) => p.cards.some(c => !c.revealed && c.role === role);
export function decideBotMove(state: RoomState, botId: string, rng: () => number = Math.random): BotDecision | null {
 const p = state.players.find(x => x.id === botId && !x.eliminated); if (!p) return null; const style = p.botStyle ?? 'balanced'; const risk = style === 'aggressive' ? 0.8 : style === 'cautious' ? 0.04 : 0.3; const challengeRisk = style === 'aggressive' ? 0.12 : style === 'cautious' ? 0.85 : 0.4;
 const actions = legalActions(state, botId); if (actions.length) { const targets = state.players.filter(x => x.id !== botId && !x.eliminated).sort((a,b) => b.coins - a.coins); const targetId = targets[0]?.id; if (actions.length === 1) return { type: 'action', action: 'liquidation', targetId }; if (p.coins >= 7) return { type: 'action', action: 'liquidation', targetId }; if (p.coins >= 3 && (has(p, 'assassin') || rng() < risk / 2)) return { type: 'action', action: 'assassinate', targetId }; if (has(p, 'banker') || rng() < risk) return { type: 'action', action: 'tax' }; if (targets[0]?.coins && (has(p, 'agent') || rng() < risk)) return { type: 'action', action: 'steal', targetId }; if (has(p, 'diplomat') && rng() < 0.35) return { type: 'action', action: 'exchange' }; return { type: 'action', action: rng() < 0.65 ? 'foreign_aid' : 'income' }; }
 const responses = allowedResponses(state, botId); if (!responses.length) return null;
 if (responses.includes('lose')) { const priorities: Record<Role, number> = { banker: 5, assassin: 4, agent: 3, diplomat: 2, sentinel: 1 }; const choices = p.cards.map((c,i) => ({ c,i })).filter(x => !x.c.revealed).sort((a,b) => priorities[a.c.role] - priorities[b.c.role]); return { type: 'lose', cardIndex: choices[0].i }; }
 if (responses.includes('exchange')) { const e = state.pendingExchange!; const pool = [...p.cards.filter(c => !c.revealed), ...e.drawnCards]; const value: Record<Role, number> = { banker: 5, assassin: 4, agent: 3, diplomat: 2, sentinel: 1 }; const ranked = pool.map((c,i) => ({ i, score: value[c.role] + rng() })).sort((a,b) => b.score - a.score); return { type: 'exchange', keepIndices: ranked.slice(0, e.keepCount).map(x => x.i) }; }
 const a = state.pendingAction!; if (responses.includes('block')) { const roles = BLOCK_ROLES[a.action] ?? []; const truthful = roles.find(r => has(p,r)); if (truthful || rng() < risk) return { type: 'block', role: truthful ?? roles[Math.floor(rng() * roles.length)] }; return { type: 'pass' }; }
 const claimant = state.phase === 'COUNTER_CHALLENGE_WINDOW' ? a.blockerId! : a.actorId; const role = state.phase === 'COUNTER_CHALLENGE_WINDOW' ? a.blockRole! : ACTION_ROLE[a.action]!; const probability = estimateRoleProbability(state, botId, claimant, role); if (rng() < (1 - probability) * challengeRisk) return { type: 'challenge' }; return { type: 'pass' };
}
export { ROLES };
