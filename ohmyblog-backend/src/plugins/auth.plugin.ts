import { jwt } from "@elysiajs/jwt";
import { Elysia, t } from "elysia";
import type { Roles } from "../../db/constants/user.constants";
import { userDao } from "../daos/user.dao";
import { config } from "../env";
import { resolveAnonymousUser } from "../utils/demo";
import { BusinessError } from "./errors";

export type JwtUserPayload = {
	uuid: string;
	role: string;
	username: string;
	tokenVersion: number;
};

// JWT 配置
export const jwtConfig = {
	name: "jwt",
	secret: config.JWT_SECRET, // JWT 签名密钥
	exp: config.JWT_EXP, // JWT 过期时间
	schema: t.Object({
		uuid: t.String(),
		role: t.String(),
		username: t.String(),
		tokenVersion: t.Number(),
	}),
};

/**
 * 权限校验逻辑 (仅负责检查 user 对象，不负责解析 Token)
 * 此时 derive 已经运行过了，ctx 中已经有 user 了
 * @param expectedRole 需要满足的角色（管理员也默认放行）
 * @returns Elysia beforeHandle 兼容的守卫函数
 */
export const createRoleGuard =
	(expectedRole: Roles) =>
	// biome-ignore lint/suspicious/noExplicitAny: Elysia context is dynamically extended by plugins
	({ user, cookie: { auth_token } }: any) => {
		// 如果 derive 没找到 user，说明 Token 无效或缺失
		if (!user) {
			// 清理可能存在的无效 Cookie；代理缺失时安全 no-op
			auth_token?.remove();
			throw new BusinessError("未登录或会话已过期", { status: 401 });
		}

		// 角色校验 (管理员放行)
		if (user.role !== expectedRole && user.role !== "admin") {
			throw new BusinessError("权限不足", { status: 403 });
		}
	};

export const authPlugin = new Elysia({ name: "authPlugin" })
	.use(jwt(jwtConfig))
	.derive({ as: "global" }, async ({ jwt, cookie: { auth_token } }) => {
		const token = auth_token?.value;

		// 没有 / 无效 Token 时，正常部署返回空 user 交给后面的 Guard 拦截；
		// 演示模式生效时改为注入虚拟管理员，让游客能只读浏览后台
		// （写操作由 demoPlugin 统一拒绝）
		if (!token || typeof token !== "string") {
			return { user: await resolveAnonymousUser() };
		}
		if (!jwt) return { user: await resolveAnonymousUser() };

		// 验证 JWT 签名与有效期（schema 同时要求 tokenVersion 存在，
		// 因此升级前签发的旧 JWT 会在 verify 阶段返回 false，按未登录处理）
		const payload = await jwt.verify(token);
		if (!payload) return { user: await resolveAnonymousUser() };
		const claims = payload as JwtUserPayload;

		// 核对数据库中的会话版本号与账号状态：登出、改密、重置密码后
		// token_version 递增，旧 JWT 立即失效；封禁/角色变更也即时生效。
		// 仅对持有 JWT 的请求多查一次主键（约零点几毫秒），匿名访客零额外开销。
		const dbUser = await userDao.findById(claims.uuid);
		if (
			!dbUser ||
			dbUser.status === "banned" ||
			dbUser.tokenVersion !== claims.tokenVersion
		) {
			return { user: await resolveAnonymousUser() };
		}

		// 返回 user 对象，后续所有路由都能通过 ctx.user 拿到
		return {
			user: {
				uuid: dbUser.uuid,
				role: dbUser.role,
				username: dbUser.username,
				tokenVersion: dbUser.tokenVersion,
			},
		};
	})
	.macro({
		// 定义宏：在路由上直接写 role: "admin"
		role: (expectedRole: Roles) => ({
			beforeHandle: createRoleGuard(expectedRole),
		}),
	});
