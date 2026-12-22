import { GameRoom } from './game-room';
export { GameRoom };
export interface Env { GAME_ROOMS: DurableObjectNamespace<GameRoom>; ASSETS: Fetcher }
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export default { async fetch(request: Request, env: Env): Promise<Response> {
 const url = new URL(request.url);
 if (url.pathname === '/api/health' && request.method === 'GET') return Response.json({ ok: true });
 if (url.pathname === '/api/rooms' && request.method === 'POST') { const bytes = crypto.getRandomValues(new Uint8Array(6)); const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join(''); await env.GAME_ROOMS.getByName(code).initRoom(code); return Response.json({ roomCode: code }); }
 const match = url.pathname.match(/^\/api\/rooms\/([A-Za-z2-9]{6})\/ws$/);
 if (match && request.method === 'GET') { if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 }); return env.GAME_ROOMS.getByName(match[1].toUpperCase()).fetch(request); }
 return env.ASSETS.fetch(request);
} };
