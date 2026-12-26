<!-- 
  src/views/admin/components/emails/EmailListCard.vue 
  邮件列表项卡片
  - 展示邮件类型、发送时间、主题摘要
  - 支持激活状态样式切换
  - 针对发送失败的邮件显示错误标识
-->
<script setup lang="ts">
import { computed } from "vue";
import type { EmailLogItem } from "./types";
import { getEmailBodyPreview } from "@/utils/email";
import { formatEmailError } from "@/utils/email-error";
import { formatShortTime } from "@/utils/date";
import BaseTag from "@/components/base/tag/BaseTag.vue";
import { useLang } from "@/composables/lang.hook";
import { emailTypeMeta } from "@/views/admin/components/emails/email-type-meta";

const props = defineProps<{
  item: EmailLogItem;
  active?: boolean;
}>();

const { t } = useLang();

/** 失败原因摘要：选中与未选中都展示，避免高亮底色下看不出失败 */
const errorInfo = computed(() =>
  props.item.status === "failed"
    ? formatEmailError(props.item.errorMessage, t)
    : null,
);
</script>

<template>
  <div
    class="group p-4 cursor-pointer transition-all duration-200 border-b border-fg-muted/10 last:border-b-0 relative"
    :class="[
      active
        ? 'bg-accent/10'
        : 'bg-transparent hover:bg-accent/5 active:bg-accent/10',
      item.isRead && !active ? 'opacity-50' : '',
    ]"
  >
    <!-- 选中状态的左侧标识条 -->
    <div
      v-if="active"
      class="absolute left-0 top-0 bottom-0 w-1 bg-accent"
    ></div>
    <div class="mb-1.5 flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-2">
        <span
          class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1"
          :class="emailTypeMeta[item.type].badgeClass"
          aria-hidden="true"
        >
          <component
            :is="emailTypeMeta[item.type].icon"
            class="h-3.5 w-3.5"
            :class="emailTypeMeta[item.type].iconClass"
          />
        </span>
        <span
          class="max-w-37.5 truncate text-[10px] font-bold tracking-wider text-fg-subtle uppercase"
        >
          {{ t(`views.emails.types.${item.type}`) }}
        </span>
      </div>
      <span class="text-[10px] font-medium text-fg-subtle shrink-0">
        {{ formatShortTime(item.createdAt) }}
      </span>
    </div>

    <h3
      class="text-sm mb-1 line-clamp-1 transition-colors"
      :class="[
        active ? 'text-accent font-bold' : 'text-fg group-hover:text-accent',
        item.isRead ? 'font-normal' : 'font-bold',
      ]"
    >
      {{ item.subject }}
    </h3>

    <p class="text-xs text-fg-muted line-clamp-2 break-all leading-relaxed">
      {{ getEmailBodyPreview(item, t) }}
    </p>

    <div v-if="errorInfo" class="mt-2 flex min-w-0 items-center gap-2">
      <BaseTag
        type="error"
        :show-icon="false"
        class="shrink-0 tracking-wide uppercase"
      >
        {{ t("views.emails.statuses.failed") }}
      </BaseTag>
      <span
        class="truncate text-[11px] text-red-600/90 dark:text-red-400/90"
        :title="errorInfo.title"
      >
        {{ errorInfo.title }}
      </span>
    </div>
  </div>
</template>
