import { handleGrokMove } from './grok-move';
import { GameRoom } from './game-room';
import { buildPrompt, parseAnalysis, validateSummary } from './grok';
export { GameRoom };
export interface Env { GAME_ROOMS: DurableObjectNamespace<GameRoom>; ASSETS: Fetcher; XAI_API_KEY?: string; XAI_MODEL?: string }
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export default { async fetch(request: Request, env: Env): Promise<Response> {
 const url = new URL(request.url);
 if (url.pathname === '/api/grok/move' && request.method === 'POST') return handleGrokMove(request, env);
 if (url.pathname === '/api/grok/analyze' && request.method === 'POST') {
  let data: unknown; try { const raw = await request.text(); if (raw.length > 50000) throw new Error(); data = JSON.parse(raw); } catch { return Response.json({ error:'INVALID_BODY' }, { status:400 }); }
  const summary = validateSummary(data); if (!summary) return Response.json({ error:'INVALID_BODY' }, { status:400 });
  const key = request.headers.get('X-XAI-Api-Key')?.trim() || env.XAI_API_KEY?.trim(); if (!key) return Response.json({ error:'API_KEY_REQUIRED', message: summary.lang === 'zh' ? '需要 API 密钥' : 'API key required' }, { status:400 });
  const model = env.XAI_MODEL || 'grok-4.20-0309-non-reasoning';
  try { const upstream = await fetch('https://api.x.ai/v1/chat/completions', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${key}` }, body:JSON.stringify({ model, temperature:0.4, max_tokens:600, messages:[{role:'user',content:buildPrompt(summary)}] }), signal:AbortSignal.timeout(20000) });
   if (upstream.status === 401 || upstream.status === 403) return Response.json({error:'INVALID_API_KEY'}, {status:401});
   if (!upstream.ok) return Response.json({error:'UPSTREAM_ERROR'}, {status:502});
   const result = await upstream.json() as {choices?:Array<{message?:{content?:unknown}}>}; const content = result.choices?.[0]?.message?.content; if(typeof content !== 'string') return Response.json({error:'UPSTREAM_ERROR'}, {status:502});
   return Response.json({model, analysis:parseAnalysis(content.split(key).join('[redacted]')), poweredBy:'xAI Grok API'});
  } catch { return Response.json({error:'UPSTREAM_ERROR'}, {status:502}); }
 }
 if (url.pathname === '/api/health' && request.method === 'GET') return Response.json({ ok: true });
 if (url.pathname === '/api/rooms' && request.method === 'POST') { const bytes = crypto.getRandomValues(new Uint8Array(6)); const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join(''); await env.GAME_ROOMS.getByName(code).initRoom(code); return Response.json({ roomCode: code }); }
 const match = url.pathname.match(/^\/api\/rooms\/([A-Za-z2-9]{6})\/ws$/);
 if (match && request.method === 'GET') { if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 }); return env.GAME_ROOMS.getByName(match[1].toUpperCase()).fetch(request); }
 return env.ASSETS.fetch(request);
} };
