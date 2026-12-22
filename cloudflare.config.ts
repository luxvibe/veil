import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
	worker: {
		name: "veil",
		compatibilityDate: "2025-04-01",
		entrypoint: "src/worker/index.ts",
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: [
				"/api/*",
			],
		},
		domains: [
			"veil.luxzero.dev",
		],
		env: {
			GAME_ROOMS: bindings.durableObject({
				/**
				 * cf migrate: `GAME_ROOMS` binds to `GameRoom`, which this Worker exports. Use `exports.GameRoom` from `cloudflare:workers` (or `ctx.exports.GameRoom`) instead: it's typed, and in a Preview it stays inside the Preview. Then remove `GAME_ROOMS` from `worker.env`. `exports` needs a `compatibilityDate` of `2025-11-17` or later, or the `enable_ctx_exports` compatibility flag.
				 * @see https://developers.cloudflare.com/workers/runtime-apis/context/#exports
				 */
				worker: "veil",
				exportName: "GameRoom",
			}),
			ASSETS: bindings.assets(),
		},
		exports: {
			GameRoom: exports.durableObject({
				storage: "sqlite",
			}),
		},
	},
});
