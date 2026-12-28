// src/utils/http-cache.ts
//
// 前端 HTML 与带哈希静态资源的 HTTP 缓存策略（RFC 9111）。
//
// 为什么分开设两种策略：
//   - /assets/* 文件名带 Vite 内容哈希（如 index-abc123.js），内容一变文件名必变，
//     可放心强缓存一年（immutable），命中后浏览器/Cloudflare 零回源直接读本地；
//   - index.html 与 SPA 路由回退页文件名永远不变，若强缓存会在发版后让旧 HTML
//     去请求已不存在的新哈希 JS/CSS（白屏事故根源）。设为 no-cache 允许浏览器
//     本地存副本，但每次使用前必须带 ETag 回源校验（未变则走 304，只传头部）。
//
// Bun 原生的 { dir } 目录路由不支持自定义响应头，因此带哈希资源通过
// Bun.serve 原生 routes 的函数处理器返回 Bun.file，既保留流式传输、Range 与
// Content-Type 推断，又绕过 Elysia 中间件避免静态请求刷业务访问日志。

import { statSync } from "node:fs";
import { resolve, sep } from "node:path";

/** 带内容哈希的构建静态资源：一年强缓存，文件名变更即自动换新 */
export const IMMUTABLE_ASSET_CACHE_CONTROL =
	"public, max-age=31536000, immutable";

/** HTML 页面：可存副本但每次用前必须回源协商（配合 ETag 返回 304） */
export const HTML_CACHE_CONTROL = "no-cache";

function buildWeakEtag(size: number, mtimeMs: number): string {
	return `W/"${size.toString(16)}-${Math.trunc(mtimeMs).toString(16)}"`;
}

/** RFC 9110 弱比较：忽略 W/ 前缀差异，支持逗号分隔列表与通配符 * */
function isNotModified(ifNoneMatch: string | null, etag: string): boolean {
	if (!ifNoneMatch) return false;
	const bareEtag = etag.replace(/^W\//, "");
	return ifNoneMatch
		.split(",")
		.map((part) => part.trim())
		.some(
			(part) =>
				part === "*" || part === etag || part.replace(/^W\//, "") === bareEtag,
		);
}

/**
 * 返回 index.html 并附带 no-cache 与 ETag 协商缓存响应。
 * 客户端 If-None-Match 命中时返回无正文 304。
 */
export function serveIndexHtml(request: Request, indexPath: string): Response {
	let st: ReturnType<typeof statSync>;
	try {
		st = statSync(indexPath);
		if (!st.isFile()) return new Response("Not Found", { status: 404 });
	} catch {
		return new Response("Not Found", { status: 404 });
	}

	const etag = buildWeakEtag(st.size, st.mtimeMs);
	const headers = {
		"Cache-Control": HTML_CACHE_CONTROL,
		ETag: etag,
	};
	if (isNotModified(request.headers.get("if-none-match"), etag)) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(Bun.file(indexPath), { status: 200, headers });
}

/**
 * 返回 /assets/ 下的构建静态资源并附带一年 immutable 缓存头与 ETag。
 * 严格限制在 assetsDir 目录内，防路径穿越；目录与缺失文件统一返回 404。
 */
export function serveHashedAsset(
	request: Request,
	assetsDir: string,
): Response {
	const pathname = new URL(request.url).pathname;
	const prefix = "/assets/";
	if (!pathname.startsWith(prefix)) {
		return new Response("Not Found", { status: 404 });
	}

	let relative: string;
	try {
		relative = decodeURIComponent(pathname.slice(prefix.length));
	} catch {
		return new Response("Not Found", { status: 404 });
	}

	// 拒绝空路径、Windows 反斜杠与 NUL 字节；URL 解析器已折叠字面 .. 段
	if (!relative || relative.includes("\\") || relative.includes("\0")) {
		return new Response("Not Found", { status: 404 });
	}

	const rootDir = resolve(assetsDir);
	const filePath = resolve(rootDir, relative);
	if (!filePath.startsWith(rootDir + sep)) {
		return new Response("Not Found", { status: 404 });
	}

	let st: ReturnType<typeof statSync>;
	try {
		st = statSync(filePath);
		if (!st.isFile()) return new Response("Not Found", { status: 404 });
	} catch {
		return new Response("Not Found", { status: 404 });
	}

	const etag = buildWeakEtag(st.size, st.mtimeMs);
	const headers = {
		"Cache-Control": IMMUTABLE_ASSET_CACHE_CONTROL,
		ETag: etag,
	};
	if (isNotModified(request.headers.get("if-none-match"), etag)) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(Bun.file(filePath), { headers });
}
