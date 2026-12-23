import { buildBotMovePrompt, enumerateLegalDecisions, parseGrokMove } from '../shared/bot/grok-move';
import type { ClientRoomView } from '../shared/engine/types';
export async function handleGrokMove(request: Request, env: {XAI_API_KEY?:string; XAI_MODEL?:string}): Promise<Response> {
 let view:ClientRoomView, botId:string; try { const raw=await request.text(); if(raw.length>40000) throw 0; const data=JSON.parse(raw); view=data.view; botId=data.botId; if(!view || typeof view!=='object' || typeof botId!=='string' || botId.length>100 || !Array.isArray(view.players) || view.players.length>4 || !view.players.some(p=>p.id===botId && p.isBot) || !Array.isArray(view.legalActions) || !Array.isArray(view.allowedResponses) || !Array.isArray(view.blockRoles) || !Array.isArray(view.logs) || view.players.some(p=>!Array.isArray(p.cards) || p.cards.length>2 || (p.id!==botId && p.cards.some(c=>!c.revealed && c.role!==null))) || 'deck' in view) throw 0; } catch { return Response.json({error:'INVALID_BODY'},{status:400}); }
 let options; try { options=enumerateLegalDecisions(view,botId); if(!options.length || options.length>100) throw 0; } catch {return Response.json({error:'INVALID_BODY'},{status:400});}
 const key=request.headers.get('X-XAI-Api-Key')?.trim() || env.XAI_API_KEY?.trim(); if(!key) return Response.json({error:'API_KEY_REQUIRED'},{status:400});
 const result = await getGrokDecision(view, botId, key, env.XAI_MODEL);
 return result ? Response.json({...result,source:'grok'}) : Response.json({error:'INVALID_OUTPUT'},{status:502});
}
export async function getGrokDecision(view: ClientRoomView, botId: string, key: string, model?: string) {
 const options = enumerateLegalDecisions(view, botId);
 if (!options.length) return null;
 try {const upstream=await fetch('https://api.x.ai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({model:model || 'grok-4.20-0309-non-reasoning',temperature:0.7,max_tokens:200,messages:[{role:'user',content:buildBotMovePrompt(view,botId,options)}]}),signal:AbortSignal.timeout(4000)}); if(upstream.status===401||upstream.status===403) return null; if(!upstream.ok) throw 0; const body=await upstream.json() as {choices?:Array<{message?:{content?:unknown}}>}; const content=body.choices?.[0]?.message?.content; const parsed=typeof content==='string'?parseGrokMove(content,options):null; if(!parsed) return null; if(parsed.talk) parsed.talk=parsed.talk.split(key).join('[redacted]'); return parsed; } catch {return null;}
}
