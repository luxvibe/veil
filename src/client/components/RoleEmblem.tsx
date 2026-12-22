import type { Role } from '../../shared/engine/types';

export function RoleEmblem({ role, className = '' }: { role: Role; className?: string }) {
 return <svg className={`role-emblem ${className}`} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {role === 'banker' && <><circle cx="32" cy="32" r="27"/><path d="M32 12v37M22 51h20M17 22h30M22 22l-8 15h16l-8-15Zm20 0-8 15h16l-8-15Z"/><path d="M27 17c2-4 8-4 10 0"/></>}
  {role === 'assassin' && <><circle cx="32" cy="32" r="27"/><path d="M15 13l24 28 5 2-2-5L18 10l-3 3Zm34 0L25 41l-5 2 2-5L46 10l3 3ZM19 38l8 7m18-7-8 7M16 49l7-7m25 7-7-7"/></>}
  {role === 'agent' && <><rect x="12" y="9" width="40" height="46" rx="1"/><path d="M17 15h30M17 49h30M19 32s5-9 13-9 13 9 13 9-5 9-13 9-13-9-13-9Z"/><circle cx="32" cy="32" r="4"/></>}
  {role === 'diplomat' && <><path d="M21 17h24v30H21zM18 17c0-4 6-4 6 0m18 30c0 4 6 4 6 0M26 24h14M26 29h14M26 34h10"/><path d="M15 47C5 37 9 22 17 16M49 47c10-10 6-25-2-31M12 39l7 1m-9-8 7 1m-5-9 6 3m34 12-7 1m9-8-7 1m5-9-6 3"/></>}
  {role === 'sentinel' && <><path d="M32 8 50 15v15c0 12-7 20-18 26-11-6-18-14-18-26V15L32 8Z"/><path d="M32 14 44 19v11c0 8-4 14-12 19-8-5-12-11-12-19V19l12-5ZM32 20v21M24 29h16"/></>}
 </svg>;
}
