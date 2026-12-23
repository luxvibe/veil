export type Role = 'banker' | 'assassin' | 'agent' | 'diplomat' | 'sentinel';
export type Action = 'income' | 'foreign_aid' | 'liquidation' | 'tax' | 'assassinate' | 'steal' | 'exchange';
export type Phase = 'LOBBY' | 'TURN_ACTION' | 'CHALLENGE_WINDOW' | 'COUNTER_WINDOW' | 'COUNTER_CHALLENGE_WINDOW' | 'CHOOSE_INFLUENCE_LOSS' | 'CHOOSE_EXCHANGE' | 'GAME_OVER';
export type BotStyle = 'cautious' | 'aggressive' | 'balanced';
export interface Card { role: Role; revealed: boolean }
export interface Player { id: string; name: string; coins: number; cards: Card[]; connected: boolean; isBot: boolean; botStyle?: BotStyle; botEngine?: 'local' | 'grok'; lastBotEngine?: 'local' | 'grok'; eliminated: boolean }
export interface GameLogEntry { at: number; message: string }
export interface PendingAction { actorId: string; action: Action; targetId?: string; blockerId?: string; blockRole?: Role; passed: string[] }
export type Continuation = 'ACTION_AFTER_CHALLENGE' | 'ACTION_FAILED' | 'BLOCK_SUCCEEDS' | 'BLOCK_FAILED' | 'TURN_END';
export interface PendingLoss { playerId: string; continuation: Continuation }
export interface PendingExchange { playerId: string; drawnCards: Card[]; keepCount: number }
export interface RoomState { hostId?: string; pendingBot?: { requestId: string; botId: string; deadline: number }; id: string; players: Player[]; deck: Role[]; phase: Phase; currentPlayerId: string | null; pendingAction: PendingAction | null; pendingLoss: PendingLoss | null; pendingExchange: PendingExchange | null; winnerId: string | null; logs: GameLogEntry[]; deadline: number | null }
export type GameCommand = { type: 'action'; action: Action; targetId?: string } | { type: 'pass' } | { type: 'challenge' } | { type: 'block'; role: Role } | { type: 'lose'; cardIndex: number } | { type: 'exchange'; keepIndices: number[] };
export type BotDecision = GameCommand;
export type ClientCard = { role: Role | null; revealed: boolean };
export type ClientPlayer = Omit<Player, 'cards'> & { cards: ClientCard[] };
export interface ClientRoomView extends Omit<RoomState, 'deck' | 'players' | 'pendingExchange'> { players: ClientPlayer[]; deckCount: number; pendingExchange: { playerId: string; keepCount: number; drawnCards?: Card[] } | null; legalActions: Action[]; allowedResponses: Array<'pass' | 'challenge' | 'block' | 'lose' | 'exchange'>; blockRoles: Role[] }
