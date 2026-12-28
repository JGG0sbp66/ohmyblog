// src/utils/email-error.ts
/**
 * SMTP / 邮件投递原始错误文案友好化
 *
 * 数据库 email_log.error_message 与 test-smtp / send-test-email 接口抛出的字符串里
 * 保存的都是 Nodemailer 原始英文 message（如 Connection timeout、
 * getaddrinfo ENOTFOUND smtp.xxx.com、SMTP 服务器连接失败: ...）。
 * 原始字符串会随域名、IP、错误码后缀变化，无法靠 locale 里的整串精确 key 匹配，
 * 这里按特征模式归类成可操作的标题与排查建议，并始终保留原始报错供展开 / 复制。
 */

type TFunc = (key: string, params?: Record<string, unknown>) => string;

export type EmailErrorKind =
  | "timeout"
  | "greeting"
  | "dns"
  | "refused"
  | "auth"
  | "tls"
  | "network"
  | "unknown";

export interface EmailErrorInfo {
  kind: EmailErrorKind;
  /** 简短可读的失败原因（可直接放进卡片 / 标签） */
  title: string;
  /** 针对该类错误的排查建议（1~2 条） */
  suggestions: string[];
  /** 未加工的原始错误信息 */
  raw: string;
}

/** 剥掉后端接口包装前缀，便于后续对 Nodemailer 原生 message 做模式匹配 */
function stripPrefix(raw: string): string {
  return raw
    .replace(/^(?:邮件发送失败|SMTP 服务器连接失败)\s*[:：]\s*/, "")
    .trim();
}

/**
 * 把原始报错归类为友好说明 + 排查建议
 * @param rawMessage 原始 errorMessage（或接口抛出的完整错误字符串）
 * @param t i18n 翻译函数（由调用方从 useLang() 传入）
 */
export function formatEmailError(
  rawMessage: string | null | undefined,
  t: TFunc,
): EmailErrorInfo {
  const raw = (rawMessage ?? "").trim();
  const core = stripPrefix(raw);

  const build = (kind: EmailErrorKind, keys: string[]): EmailErrorInfo => ({
    kind,
    title: t(`views.emails.errorReasons.${kind}.title`),
    suggestions: keys.map((k) => t(`views.emails.errorReasons.${kind}.${k}`)),
    raw,
  });

  // 顺序有意义：先匹配具体特征（如问候语、DNS、拒连），再匹配宽泛的超时/网络错误
  if (/greeting never received/i.test(core)) {
    return build("greeting", ["s1", "s2"]);
  }
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(core)) {
    return build("dns", ["s1", "s2"]);
  }
  if (/ECONNREFUSED/i.test(core)) {
    return build("refused", ["s1", "s2"]);
  }
  if (
    /Invalid login|EAUTH|\b53[45]\b|Username and Password not accepted|Authentication (?:failed|unsuccessful)/i.test(
      core,
    )
  ) {
    return build("auth", ["s1", "s2"]);
  }
  if (/Connection timeout|Socket timeout|ETIMEDOUT|timed out/i.test(core)) {
    return build("timeout", ["s1", "s2"]);
  }
  if (
    /wrong version number|EPROTO|self[ -]signed certificate|unable to verify the first certificate|certificate has expired|Hostname\/IP does not match|SSL routines/i.test(
      core,
    )
  ) {
    return build("tls", ["s1", "s2"]);
  }
  if (
    /ENETUNREACH|EHOSTUNREACH|EHOSTDOWN|ECONNRESET|Socket closed|Connection closed|socket hang up/i.test(
      core,
    )
  ) {
    return build("network", ["s1", "s2"]);
  }

  return build("unknown", ["s1"]);
}
