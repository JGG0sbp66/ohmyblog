// src/utils/auth-cookie.ts
//
// 签发 auth_token 并写入 cookie 的唯一出口。
//
// 调用点包括：普通登录（auth.route /login）、两步验证第二步
// （two-factor.route /verify）、修改密码后给本机换发新凭证（auth.route /me PATCH）。
// 这几处原本各自复制了一份 cookie 选项，
// 一旦要调 sameSite、有效期或 secure，漏改的那一份正好是登录相关的路径，
// 所以收拢成一份，宁可多一层间接。

import type { JwtUserPayload } from "../plugins/auth.plugin";
import { isProduction } from "./runtime";

/** auth_token cookie 的有效期（秒），7 天 */
export const AUTH_COOKIE_MAX_AGE = 7 * 86400;

/**
 * 用用户信息签发 JWT，并写入 httpOnly 的 auth_token cookie。
 *
 * @param jwt route 上下文里的 jwt 插件实例
 * @param cookie route 上下文里的 cookie 对象
 * @param user 已完成全部认证步骤的用户
 */
export const issueAuthCookie = async ({
	jwt,
	cookie,
	user,
}: {
	// biome-ignore lint/suspicious/noExplicitAny: Elysia jwt 插件实例由上下文动态注入
	jwt: any;
	// biome-ignore lint/suspicious/noExplicitAny: Elysia cookie 代理对象由上下文动态注入
	cookie: any;
	user: JwtUserPayload;
}): Promise<void> => {
	if (!jwt || typeof jwt.sign !== "function") {
		throw new Error("认证服务不可用：JWT 插件未初始化");
	}
	const authTokenCookie = cookie?.auth_token;
	if (!authTokenCookie || typeof authTokenCookie.set !== "function") {
		throw new Error("认证服务不可用：Cookie 插件未初始化");
	}

	const token = await jwt.sign({
		uuid: user.uuid,
		role: user.role,
		username: user.username,
		tokenVersion: user.tokenVersion,
	});

	// TODO(HTTP 访问无法登录)：生产环境 secure 恒为 true，但浏览器不会保存由纯
	// HTTP 页面下发的 Secure cookie（只有 localhost 例外）。按默认 compose 部署后
	// 用 http://<IP>:3000 直连（手机局域网测试、家用 NAS），登录接口返回 200，
	// auth_token 却没存下，随后 /api/auth/me 失败，前端表现为"点了没反应"。
	// 计划：加显式开关（如 COOKIE_SECURE=false），不设置时仍跟随 isProduction()，
	// 已有 HTTPS 部署的行为不变。不采用"按请求协议自动判断"：HTTPS 反代 +
	// TRUST_PROXY 未配置（默认 0）时后端看到的是 http，会静默降级成非 Secure。
	// 一起改：auth.route.ts 里两步验证 challenge cookie 的那份独立选项、
	// Login.page.vue 的静默失败提示、docker-compose.yml 补开关的注释示例。
	authTokenCookie.set({
		value: token,
		httpOnly: true,
		secure: isProduction(),
		maxAge: AUTH_COOKIE_MAX_AGE,
		path: "/",
		sameSite: isProduction() ? "strict" : "lax",
	});
};
