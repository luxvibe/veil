import { describe, expect, it } from 'vitest';
import { en, zh } from '../index';
import { translateLog } from '../log';
describe('translations',()=>{it('has matching dictionary keys',()=>expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort()));
 it.each([['甲加入房间','甲 joined the room'],['甲离开房间','甲 left the room'],['甲已连接','甲 connected'],['甲已断线','甲 disconnected'],['对局开始','The match begins'],['返回房间','Returned to the room'],['甲获胜','甲 wins'],['对局结束','The match ended'],['甲失去护卫','甲 lost Sentinel'],['甲被淘汰','甲 was eliminated'],['甲的征税生效',"甲's Tax succeeded"],['甲质疑乙的银行家',"甲 challenged 乙's Banker claim"],['甲证明了银行家并换牌','甲 proved Banker and exchanged a card'],['甲的声明被揭穿',"甲's claim was exposed"],['甲声明征税','甲 declared Tax'],['甲放弃响应','甲 passed'],['甲声明护卫阻挡','甲 claimed Sentinel to block'],['甲完成交换','甲 completed an exchange'],['阶段超时','The phase timed out']])('translates %s', (input,expected)=>{expect(translateLog(input,'en')).toBe(expected);expect(translateLog(input,'zh')).toBe(input);});
 it('leaves unknown messages alone',()=>expect(translateLog('unknown','en')).toBe('unknown'));});

import { brandTitle } from '../index';
import { ROLE_META } from '../../../shared/engine/rules';
it('uses the localized brand and sentinel label',()=>{expect(brandTitle('en')).toBe('VEIL'); expect(brandTitle('zh')).toContain('暗局'); expect(ROLE_META.sentinel.label).toBe('护卫');});
