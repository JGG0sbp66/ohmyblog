<!--
  src/views/admin/components/emails/EmailDetailView.vue
  邮件详情展示区域
  - 顶部显示邮件元数据（主题、状态、发件人、收件人、时间）
  - 失败邮件在正文预览上方展示醒目失败横幅（友好原因、排查建议、SMTP 设置入口、原始报错、显式已读）
  - 成功邮件使用 iframe 沙箱渲染邮件 HTML 正文
-->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ChevronDown, Copy, Inbox, MailX } from "@lucide/vue";
import { useAutoAnimate } from "@formkit/auto-animate/vue";
import BaseTag from "@/components/base/tag/BaseTag.vue";
import ButtonPrimary from "@/components/base/button/ButtonPrimary.vue";
import ButtonSecondary from "@/components/base/button/ButtonSecondary.vue";
import { getEmailLogPreviewUrl, markEmailLogAsRead } from "@/api/email.api";
import { useLang } from "@/composables/lang.hook";
import { useToast } from "@/composables/toast.hook";
import { useEmailStore } from "@/stores/email.store";
import { formatEmailError } from "@/utils/email-error";
import EmailHeaderInfo from "./EmailHeaderInfo.vue";
import type { EmailLogItem } from "./types";

const props = defineProps<{
  item: EmailLogItem | null;
}>();

const { t } = useLang();
const router = useRouter();
const emailStore = useEmailStore();

const showRawError = ref(false);
const isMarkingRead = ref(false);
/** 原始报错展开/收起容器动画（与 SMTP 高级设置展开保持同一套 auto-animate 惯例） */
const [rawContentRef] = useAutoAnimate();

/** 失败邮件的结构化错误说明（标题 + 排查建议 + 原始报错） */
const errorInfo = computed(() =>
  props.item?.status === "failed"
    ? formatEmailError(props.item.errorMessage, t)
    : null,
);

/**
 * 成功邮件沿用「预览即已读」：后端在 iframe 请求 preview 时标记已读。
 * 失败邮件不在选中或预览时自动标已读，必须由站长显式确认，
 * 避免桌面端进入页面自动选中第一条就把失败提醒静默吞掉。
 */
watch(
  () => props.item,
  (newItem, oldItem) => {
    if (newItem?.uuid !== oldItem?.uuid) {
      showRawError.value = false;
    }
    if (
      newItem &&
      newItem.status === "success" &&
      newItem.uuid !== oldItem?.uuid &&
      !newItem.isRead
    ) {
      emailStore.decreaseUnread();
      // 本地标记为已读，确保列表样式同步更新
      newItem.isRead = true;
    }
  },
);

/** 计算当前选中邮件的 HTML 预览 URL */
const previewUrl = computed(() =>
  props.item ? getEmailLogPreviewUrl(props.item.uuid) : "",
);

/** 跳转设置页 SMTP 分组（Settings.page.vue 读取 ?tab=smtp 直接定位） */
const goToSmtpSettings = () => {
  router.push({ name: "settings", query: { tab: "smtp" } });
};

/** 站长确认已知晓失败后显式标记已读 */
const handleMarkAsRead = async () => {
  if (!props.item || props.item.isRead || isMarkingRead.value) return;
  isMarkingRead.value = true;
  try {
    await markEmailLogAsRead(props.item.uuid);
    emailStore.decreaseUnread();
    props.item.isRead = true;
  } catch (error) {
    useToast.error(t(`api.errors.${String(error)}`));
  } finally {
    isMarkingRead.value = false;
  }
};

/** 复制原始报错，方便站长贴去排查 */
const handleCopyRawError = async () => {
  if (!props.item?.errorMessage) return;
  try {
    await navigator.clipboard.writeText(props.item.errorMessage);
    useToast.success(t("common.copied"));
  } catch {
    useToast.error(t("common.copyFailed"));
  }
};

/**
 * 格式化详细发送时间
 * @param raw 原始时间数据
 */
const formatTime = (raw: string | number | Date) => {
  const d = new Date(raw);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
};
</script>

<template>
  <div class="h-full flex flex-col bg-bg-card">
    <template v-if="item">
      <!-- Header -->
      <div class="shrink-0 p-5 lg:p-8 border-b border-border/50">
        <div class="mb-4 flex flex-wrap items-center gap-2.5 lg:mb-6">
          <h1
            class="text-xl lg:text-2xl font-bold tracking-tight text-fg leading-tight break-all"
          >
            {{ item.subject }}
          </h1>
          <BaseTag
            v-if="item.status === 'failed'"
            type="error"
            :show-icon="false"
            class="shrink-0 tracking-wide uppercase"
          >
            {{ t("views.emails.statuses.failed") }}
          </BaseTag>
        </div>

        <div class="flex items-start gap-4">
          <div
            class="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            :class="
              item.status === 'failed'
                ? 'bg-red-500/10 text-red-500'
                : 'bg-accent/10 text-accent'
            "
          >
            <MailX v-if="item.status === 'failed'" class="w-5 h-5" />
            <Inbox v-else class="w-5 h-5" />
          </div>
          <EmailHeaderInfo
            :sender-name="item.fromName"
            :sender-email="item.fromEmail"
            :to="item.to"
            :time="formatTime(item.createdAt)"
          />
        </div>
      </div>

      <!-- 失败提示横幅（整合原底部重复报错区，放在预览上方第一眼可见的位置） -->
      <div
        v-if="item.status === 'failed' && errorInfo"
        class="shrink-0 border-b border-red-500/20 bg-red-500/5 px-5 py-4 lg:px-8"
      >
        <div class="flex items-start gap-2.5">
          <MailX
            class="mt-0.5 h-4 w-4 shrink-0 text-red-500 dark:text-red-400"
          />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold text-red-600 dark:text-red-400">
              {{ t("views.emails.preview.failedBannerTitle") }}
            </p>
            <p class="mt-0.5 text-xs leading-relaxed text-fg-muted">
              {{ t("views.emails.preview.failedPreviewNotice") }}
            </p>

            <div class="mt-2.5 text-xs">
              <span class="font-semibold text-fg">{{ errorInfo.title }}</span>
              <ul class="mt-1 space-y-1 text-fg-muted leading-relaxed">
                <li
                  v-for="(suggestion, idx) in errorInfo.suggestions"
                  :key="idx"
                  class="flex gap-1.5"
                >
                  <span class="shrink-0 text-red-500/70">•</span>
                  <span>{{ suggestion }}</span>
                </li>
              </ul>
            </div>

            <div class="mt-3 flex flex-wrap items-center gap-2">
              <div class="h-9 shrink-0">
                <ButtonPrimary
                  class="h-full px-3! text-xs"
                  :text="t('views.emails.preview.goSmtpSettings')"
                  @click="goToSmtpSettings"
                />
              </div>

              <div v-if="!item.isRead" class="h-9 shrink-0">
                <ButtonSecondary
                  class="h-full gap-1.5! px-2.5 text-xs"
                  :disabled="isMarkingRead"
                  :text="t('views.emails.preview.markAsRead')"
                  @click="handleMarkAsRead"
                />
              </div>
              <span v-else class="shrink-0 text-xs text-fg-subtle">
                {{ t("views.emails.statuses.read") }}
              </span>

              <div class="h-9 shrink-0">
                <ButtonSecondary
                  class="h-full gap-1! px-2.5 text-xs"
                  :text="
                    showRawError
                      ? t('views.emails.preview.hideRawError')
                      : t('views.emails.preview.showRawError')
                  "
                  @click="showRawError = !showRawError"
                >
                  <ChevronDown
                    class="h-3.5 w-3.5 transition-transform duration-200"
                    :class="showRawError ? 'rotate-180' : 'rotate-0'"
                  />
                </ButtonSecondary>
              </div>
            </div>

            <div ref="rawContentRef">
              <div
                v-if="showRawError"
                class="mt-2.5 rounded-lg border border-red-500/20 bg-bg-card p-2.5"
              >
                <div class="mb-1 flex items-center justify-between gap-2">
                  <span
                    class="text-[10px] font-bold uppercase tracking-wider text-fg-subtle"
                  >
                    {{ t("views.emails.preview.rawErrorLabel") }}
                  </span>
                  <button
                    type="button"
                    class="inline-flex cursor-pointer items-center gap-1 text-xs text-fg-muted hover:text-accent"
                    @click="handleCopyRawError"
                  >
                    <Copy class="h-3 w-3" />
                    {{ t("views.emails.preview.copy") }}
                  </button>
                </div>
                <pre
                  class="max-h-24 overflow-auto font-mono text-xs whitespace-pre-wrap break-all text-fg select-all"
                  >{{ item.errorMessage || errorInfo.raw }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Content (Iframe) -->
      <div class="flex-1 min-h-0 bg-white overflow-hidden relative">
        <iframe
          :src="previewUrl"
          class="w-full h-full border-none"
          sandbox=""
          :title="item.subject"
        ></iframe>
      </div>
    </template>

    <!-- Empty State -->
    <div
      v-else
      class="h-full flex flex-col items-center justify-center p-12 text-center"
    >
      <div
        class="w-16 h-16 rounded-3xl bg-bg-muted flex items-center justify-center text-fg-subtle mb-4"
      >
        <Inbox class="w-8 h-8 opacity-20" />
      </div>
      <h3 class="text-lg font-bold text-fg mb-2">
        {{ t("views.emails.empty_selection_title") }}
      </h3>
      <p class="text-sm text-fg-subtle max-w-xs mx-auto">
        {{ t("views.emails.empty_selection_desc") }}
      </p>
    </div>
  </div>
</template>
