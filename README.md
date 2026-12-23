# Veil (暗局)

Veil is a real-time multiplayer bluffing and deduction tabletop card game for 2–4 players. Its 15-card deck contains five roles, and every claim can conceal a bluff. Play with friends, add local strategy bots, or watch as a spectator.

**Live demo:** https://veil.luxzero.dev

Built with React, Vite and Tailwind v4 on Cloudflare Workers, SQLite Durable Objects and the WebSocket Hibernation API. The pure TypeScript game engine accepts an injectable random source for deterministic tests. Each viewer receives a server-side redacted view, and hibernating WebSockets keep room connections attached to their Durable Object. The interface is bilingual (English and 中文). An optional xAI Grok API bring-your-own-key (BYOK) Tactical Replay analyzes the finished match; Phase 2 explores Grok-powered bluffing opponents alongside the existing local bots.

## Rules

Each player starts with two secret influence cards and two coins. Lose both cards and you are eliminated; the last player wins. You may claim a role you do not hold. Other players can challenge a role claim or block: a truthful claimant exchanges the proven card and the challenger loses influence; otherwise the claimant loses influence and the claim fails. Phases time out after 30 seconds.

| Action | Effect | Role / block |
| --- | --- | --- |
| Income | Gain 1 coin | Cannot be blocked |
| Foreign Aid | Gain 2 coins | Banker can block |
| Liquidation / Coup | Pay 7 coins; target loses influence | Cannot be blocked; mandatory at 10 coins |
| Tax | Gain 3 coins | Banker |
| Assassinate | Pay 3 coins; target loses influence | Assassin; Sentinel can block |
| Steal | Take up to 2 coins from target | Agent; Agent or Diplomat can block |
| Exchange | Draw two cards and keep the original number of hidden cards | Diplomat |

## Quick start

```sh
npm install
npm run build
npm run dev            # Wrangler serves the Worker and built client
# Optional: npm run dev:client for Vite with the local Worker API proxy
```

## Testing

```sh
npm run typecheck
npm test
npm run build
npm run smoke:e2e
```

The smoke script starts its own local Worker and exercises a multiplayer game.

## Cloudflare deployment

Configure your Cloudflare account and the route in `wrangler.jsonc`, then authenticate with Wrangler and run `npm run deploy`. The configuration defines the SQLite Durable Object migration and static asset binding. An optional Worker secret `XAI_API_KEY` can provide a server-side fallback; `XAI_MODEL` can override the default model.

## Grok Tactical Replay privacy

After a match, players may enter an xAI API key in the replay panel. The key stays in browser memory until cleared or the panel is unmounted, and is sent through the Worker to xAI for the requested analysis. The server does not store it. Match names, final roles, coins, and recent chronicle messages are sent to xAI. A configured server key may be used instead.

## 中文简介

暗局是一款 2–4 人实时多人虚张声势与推理桌游，包含五种身份和十五张牌。创建房间邀请朋友，也可添加本地策略 Bot 或观战。每人持有两张暗牌，最后存活者获胜；身份声明和阻挡都可以被质疑。游戏运行于 Cloudflare Workers 与 SQLite Durable Objects，支持中英切换和可选的 Grok 牌局复盘。个人 xAI API 密钥仅在浏览器内存中保存，经 Worker 发往 xAI，服务器不会存储。

### Bot opponents

Choose Balanced Tactician, Cautious Skeptic, or Aggressive Bluffer in the waiting room. Bots use the local personality engine by default. Optionally enable Grok AI when adding a bot; the room host can enter an xAI API key once for both bot moves and Tactical Replay. The key stays in browser memory for the session and is sent through the Worker to xAI, never saved in room state or browser storage. A server-configured key can also be used. If Grok is unavailable or returns an invalid move, the bot falls back to its local personality.

### 机器人对手

在等候室选择稳健策略、谨慎质疑或激进吹牛。可选启用 Grok AI；房主输入的 xAI 密钥仅保存在本次会话的浏览器内存中，也可用于牌局复盘。Grok 不可用时自动使用本地机器人。
