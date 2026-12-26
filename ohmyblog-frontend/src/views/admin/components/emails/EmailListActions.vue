<script setup lang="ts">
import { computed } from "vue";
import { Mail, MailOpen, MailX } from "@lucide/vue";
import ButtonSecondary from "@/components/base/button/ButtonSecondary.vue";
import ResponsiveGroupedSelect, {
  type GroupedSelectGroup,
} from "@/components/common/input/ResponsiveGroupedSelect.vue";
import { useLang } from "@/composables/lang.hook";
import {
  emailLogTypes,
  type TEmailLogStatus,
  type TEmailLogType,
} from "@/api/shared";
import {
  emailTypeMeta,
  type EmailTypeGroup,
} from "@/views/admin/components/emails/email-type-meta";

const props = defineProps<{
  isRead?: boolean;
  status?: TEmailLogStatus;
  type?: TEmailLogType | "all";
}>();

const emit = defineEmits<{
  "update:isRead": [value: boolean | undefined];
  "update:status": [value: TEmailLogStatus | undefined];
  "update:type": [value: TEmailLogType | undefined];
}>();

// 「全部 / 未读 / 失败」是互斥的三个常用视图预设，避免混排两个独立维度造成误解
const selectAll = () => {
  emit("update:status", undefined);
  emit("update:isRead", undefined);
};

const selectUnread = () => {
  emit("update:status", undefined);
  emit("update:isRead", false);
};

const selectFailed = () => {
  emit("update:isRead", undefined);
  emit("update:status", "failed");
};

const { t } = useLang();

const typeModel = computed({
  get: () => (props.type === "all" ? undefined : props.type),
  set: (value: string | undefined) =>
    emit("update:type", value as TEmailLogType | undefined),
});

const typeGroupKeys: EmailTypeGroup[] = ["system", "friendLinks"];

const typeGroups = computed<GroupedSelectGroup[]>(() =>
  typeGroupKeys.map((group) => ({
    key: group,
    label: t(`views.emails.filterGroups.${group}`),
    items: emailLogTypes
      .filter((type) => emailTypeMeta[type].group === group)
      .map((type) => ({
        value: type,
        label: t(`views.emails.types.${type}`),
        icon: emailTypeMeta[type].icon,
        iconClass: emailTypeMeta[type].iconClass,
      })),
  })),
);
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 p-4"
  >
    <div class="flex items-center gap-1 rounded-2xl bg-bg-muted-soft p-1">
      <div class="h-9">
        <ButtonSecondary
          class="h-full w-full text-sm gap-1.5!"
          :is-active="isRead === undefined && status !== 'failed'"
          :text="t('views.emails.filters.all')"
          @click="selectAll"
        >
          <Mail class="h-3.5 w-3.5" />
        </ButtonSecondary>
      </div>
      <div class="h-9">
        <ButtonSecondary
          class="h-full w-full text-sm gap-1.5!"
          :is-active="isRead === false && status !== 'failed'"
          :text="t('views.emails.filters.unread')"
          @click="selectUnread"
        >
          <MailOpen class="h-3.5 w-3.5" />
        </ButtonSecondary>
      </div>
      <div class="h-9">
        <ButtonSecondary
          class="h-full w-full text-sm gap-1.5!"
          :is-active="status === 'failed'"
          :text="t('views.emails.statuses.failed')"
          @click="selectFailed"
        >
          <MailX class="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
        </ButtonSecondary>
      </div>
    </div>

    <ResponsiveGroupedSelect
      v-model="typeModel"
      :label="t('views.emails.filters.type')"
      :all-label="t('views.emails.filters.allTypes')"
      :groups="typeGroups"
      :mobile-title="t('views.emails.filters.type')"
      :mobile-description="t('views.emails.filters.typeHint')"
      :close-label="t('views.emails.filters.close')"
    />
  </div>
</template>
