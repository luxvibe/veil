import { useI18n } from '../i18n';
import { motion } from 'motion/react';
import { ROLE_META } from '../../shared/engine/rules';
import type { ClientPlayer } from '../../shared/engine/types';
import { RoleEmblem } from './RoleEmblem';
import { CoinToken } from './CoinToken';

export function PlayerCard({ player, active, own = false }: { player: ClientPlayer; active: boolean; own?: boolean }) { const {t,lang,role,roleDescription,action,actionDescription} = useI18n(); return <div className={`seat ${active ? 'active' : ''} ${player.eliminated ? 'eliminated' : ''}`}><div className="seat-head"><div><strong>{player.name}</strong> {player.isBot && <span className="badge">BOT</span>}{!player.connected && !player.isBot && <span className="badge">{t('offlineBadge')}</span>}</div><CoinToken count={player.coins}/></div><div className="cards">{player.cards.map((card, i) => <div className="card-shell" key={i}><motion.div className="card-flip" initial={false} animate={{ rotateY: card.revealed ? 180 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}><div className={`card card-front ${own && card.role ? `face role-${card.role}` : 'back'}`}>{own && card.role ? <><RoleEmblem role={card.role}/><b>{role(card.role)}</b><small>{roleDescription(card.role)}</small></> : <span className="back-mark">V</span>}</div><div className={`card card-reverse face ${card.role ? `role-${card.role}` : ''}`}>{card.role && <><RoleEmblem role={card.role}/><b>{role(card.role)}</b>{own && <small>{roleDescription(card.role)}</small>}</>}<em>{t('exposed')}</em></div></motion.div></div>)}</div></div>; }
