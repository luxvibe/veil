import { allowedResponses, legalActions } from './engine';
import { BLOCK_ROLES } from './rules';
import type { ClientRoomView, RoomState } from './types';
export function buildClientView(state: RoomState, viewerId: string | null): ClientRoomView {
 const s = structuredClone(state); const { deck, players, pendingExchange, ...rest } = s;
 const viewer = viewerId && players.some(p => p.id === viewerId) ? viewerId : null;
 return { ...rest, players: players.map(p => ({ ...p, cards: p.cards.map(c => ({ ...c, role: c.revealed || s.phase === 'GAME_OVER' || p.id === viewer ? c.role : null })) })), deckCount: deck.length,
 pendingExchange: pendingExchange ? { playerId: pendingExchange.playerId, keepCount: pendingExchange.keepCount, ...(viewer === pendingExchange.playerId ? { drawnCards: pendingExchange.drawnCards } : {}) } : null,
 legalActions: viewer ? legalActions(s, viewer) : [], allowedResponses: viewer ? allowedResponses(s, viewer) : [], blockRoles: viewer && allowedResponses(s, viewer).includes('block') ? BLOCK_ROLES[s.pendingAction!.action] ?? [] : [] };
}
