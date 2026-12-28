// src/plugins/spa-fallback.plugin.ts
import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import { Elysia } from "elysia";
import { PUBLIC_DIR } from "../constants";
import { serveIndexHtml } from "../utils/http-cache";

/**
 * 判断是否为应回退到前端 index.html 的页面请求（参照 connect-history-api-fallback 的核心规则）。
 *
 * - 仅处理 GET / HEAD 与非 /api、/assets、/feed、/openapi 路径；
 * - 末段带扩展名（extname）按静态文件处理，不回退（dot rule）；
 * - Accept 为空、包含 text/html 或通配符时视为接受页面（兼容浏览器导航与默认请求头）。
 */
function shouldServeSpaIndex(request: Request): boolean {
	if (request.method !== "GET" && request.method !== "HEAD") return false;

	const path = new URL(request.url).pathname;
	if (
		path.startsWith("/api") ||
		path.startsWith("/assets") ||
		path === "/feed" ||
		path.startsWith("/feed/") ||
		path.startsWith("/openapi")
	) {
		return false;
	}
	if (extname(path) !== "") return false;

	const accept = request.headers.get("accept") ?? "";
	if (accept.startsWith("application/json")) return false;
	return (
		accept === "" || accept.includes("text/html") || accept.includes("*/*")
	);
}

/**
 * 前端 SPA 回退插件。
 *
 * 必须在 responsePlugin 之前挂载：命中页面回退时显式返回 200 的 Response，
 * 避免 onError 上下文默认沿用 404 状态码；未命中时返回 undefined 交给后续错误处理。
 */
export const spaFallbackPlugin = new Elysia({
	name: "spaFallbackPlugin",
}).onError({ as: "global" }, ({ code, request }) => {
	if (code !== "NOT_FOUND") return;
	const indexPath = join(PUBLIC_DIR, "index.html");
	if (!existsSync(indexPath) || !shouldServeSpaIndex(request)) return;

	// onError 默认沿用 404 状态，由 serveIndexHtml 显式给出 200/304 与 no-cache、ETag 头
	return serveIndexHtml(request, indexPath);
});
