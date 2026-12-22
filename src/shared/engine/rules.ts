import type { Action, Role } from './types';
export const ROLES: Role[] = ['banker', 'assassin', 'agent', 'diplomat', 'sentinel'];
export const ROLE_META: Record<Role, { label: string; description: string }> = {
 banker: { label: '银行家', description: '征税并阻挡外援' }, assassin: { label: '刺客', description: '花费金币刺杀' }, agent: { label: '特工', description: '偷取金币并阻挡偷窃' }, diplomat: { label: '外交官', description: '交换手牌并阻挡偷窃' }, sentinel: { label: '保镖', description: '阻挡刺杀' }
};
export const ACTION_META: Record<Action, { label: string; description: string }> = {
 income: { label: '收入', description: '获得一枚金币' }, foreign_aid: { label: '外援', description: '获得两枚金币' }, liquidation: { label: '清算', description: '花费七枚金币使目标失去影响力' }, tax: { label: '征税', description: '获得三枚金币' }, assassinate: { label: '刺杀', description: '花费三枚金币使目标失去影响力' }, steal: { label: '偷窃', description: '从目标处取得最多两枚金币' }, exchange: { label: '交换', description: '与牌堆交换手牌' }
};
export const ACTION_ROLE: Partial<Record<Action, Role>> = { tax: 'banker', assassinate: 'assassin', steal: 'agent', exchange: 'diplomat' };
export const BLOCK_ROLES: Partial<Record<Action, Role[]>> = { foreign_aid: ['banker'], assassinate: ['sentinel'], steal: ['agent', 'diplomat'] };
export const PHASE_TIMEOUT_MS = 30_000;
