import { afterEach, describe, expect, it, vi } from 'vitest';
import { addBot, createRoomState, startMatch } from '../../shared/engine';
import { buildClientView } from '../../shared/engine/view';
import { decideBotMove } from '../../shared/bot/bot';
import { enumerateLegalDecisions, isLegalDecision } from '../../shared/bot/grok-move';
import { getGrokDecision, handleGrokMove } from '../grok-move';
const state=()=>startMatch(addBot(addBot(createRoomState(),'a'),'b'),()=>0.4,0);
const request=(view:ReturnType<typeof buildClientView>,key='')=>new Request('http://localhost/api/grok/move',{method:'POST',headers:key?{'X-XAI-Api-Key':key}:{},body:JSON.stringify({view,botId:'a'})});
afterEach(()=>vi.unstubAllGlobals());
describe('Grok moves',()=>{
 it('returns a legal decision directly and rejects malformed output', async()=>{const view=buildClientView(state(),'a'), decision=enumerateLegalDecisions(view,'a')[0]; const fetchMock=vi.fn().mockResolvedValueOnce(Response.json({choices:[{message:{content:JSON.stringify({decision})}}]})).mockResolvedValueOnce(Response.json({choices:[{message:{content:'invalid'}}]})); vi.stubGlobal('fetch',fetchMock); expect(await getGrokDecision(view,'a','test-key')).toEqual({decision}); expect(await getGrokDecision(view,'a','test-key')).toBeNull();});
 it('requires a key and local fallback is legal',async()=>{const s=state(), view=buildClientView(s,'a'); expect(((await (await handleGrokMove(request(view),{})).json()) as {error:string}).error).toBe('API_KEY_REQUIRED'); expect(isLegalDecision(decideBotMove(s,'a',()=>0.9),enumerateLegalDecisions(view,'a'))).toBe(true);});
 it('accepts a legal mocked decision',async()=>{const view=buildClientView(state(),'a'), decision=enumerateLegalDecisions(view,'a')[0]; vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({choices:[{message:{content:JSON.stringify({decision,talk:'hello'})}}]}))); const response=await handleGrokMove(request(view,'test-key'),{}); expect(await response.json()).toMatchObject({decision,source:'grok'});});
 it.each(['not json',JSON.stringify({decision:{type:'action',action:'tax',targetId:'bogus'}})])('rejects invalid output and local fallback is legal',async content=>{const s=state(),view=buildClientView(s,'a'); vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({choices:[{message:{content}}]}))); expect(((await (await handleGrokMove(request(view,'test-key'),{})).json()) as {error:string}).error).toBe('INVALID_OUTPUT'); expect(isLegalDecision(decideBotMove(s,'a',()=>0.9),enumerateLegalDecisions(view,'a'))).toBe(true);});
});
