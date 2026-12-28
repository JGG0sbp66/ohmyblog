<!-- src/components/common/smtp/SMTPTestButton.vue -->
<script setup lang="ts">
/**
 * SMTP 连接测试按钮组件
 *
 * 功能：
 * 1. 监听传入的 SMTP 表单数据
 * 2. 当必填字段（host/port/username/password）都填写后显示测试按钮
 * 3. 点击按钮测试 SMTP 连接，显示测试结果（成功/失败）
 */
import { ref, computed } from "vue";
import { useAutoAnimate } from "@formkit/auto-animate/vue";
import ButtonPrimary from "@/components/base/button/ButtonPrimary.vue";
import BaseTag from "@/components/base/tag/BaseTag.vue";
import { useLang } from "@/composables/lang.hook";
import { useToast } from "@/composables/toast.hook";
import { testSMTPConnection } from "@/api/email.api";
import { formatEmailError } from "@/utils/email-error";

const props = defineProps<{
  config: {
    host: string;
    port: number;
    username: string;
    password: string;
    enabled?: boolean;
  };
}>();

const { t } = useLang();

/** 使用 auto-animate 自动处理测试结果的显示/隐藏动画 */
const [parent] = useAutoAnimate();

/**
 * 测试状态
 * - idle: 初始状态，未开始测试
 * - testing: 正在测试中（显示加载状态）
 * - success: 测试成功（显示绿色成功标签）
 * - error: 测试失败（显示红色失败标签）
 */
const testStatus = ref<"idle" | "testing" | "success" | "error">("idle");

/** 测试结果消息（成功或失败的提示文本） */
const testMessage = ref("");

/** 测试失败时的排查建议（常驻显示在标签下方，不随 toast 消失） */
const errorHint = ref("");

/**
 * 检查是否可以显示测试按钮
 * 只有当四个必填字段都填写后才显示
 */
const canShowTest = computed(() => {
  return (
    props.config.host.trim() !== "" &&
    props.config.port > 0 &&
    props.config.username.trim() !== "" &&
    props.config.password.trim() !== ""
  );
});

/**
 * 测试 SMTP 连接
 * 调用后端接口验证配置是否正确
 */
const handleTestConnection = async () => {
  testStatus.value = "testing";
  testMessage.value = "";
  errorHint.value = "";

  try {
    await testSMTPConnection({
      enabled: props.config.enabled ?? true,
      host: props.config.host,
      port: props.config.port,
      username: props.config.username,
      password: props.config.password,
    });

    testStatus.value = "success";
    testMessage.value = t("views.setup.steps.step5.test.success");
  } catch (error: unknown) {
    const raw =
      typeof error === "string"
        ? error
        : String((error as Error)?.message ?? error ?? "");
    const info = formatEmailError(raw, t);
    testStatus.value = "error";
    testMessage.value = info.title;
    errorHint.value = info.suggestions[0] ?? "";
    useToast.error(
      errorHint.value ? `${info.title}：${errorHint.value}` : info.title,
    );
  }
};
</script>

<template>
  <!-- 只有当必填字段都填写后才显示整个测试区域 -->
  <div v-if="canShowTest" class="flex items-center justify-between gap-3">
    <!-- 左侧：测试结果标签与排查提示 -->
    <div ref="parent" class="flex min-w-0 flex-1 flex-col gap-1.5">
      <BaseTag v-if="testStatus === 'success'" type="success">
        {{ testMessage }}
      </BaseTag>
      <template v-else-if="testStatus === 'error'">
        <BaseTag type="error">
          {{ testMessage }}
        </BaseTag>
        <p v-if="errorHint" class="text-xs leading-relaxed text-fg-muted">
          {{ errorHint }}
        </p>
      </template>
    </div>

    <!-- 右侧：测试按钮 -->
    <ButtonPrimary
      class="shrink-0"
      :text="t('views.setup.steps.step5.test.button')"
      :loading="testStatus === 'testing'"
      @click="handleTestConnection"
    />
  </div>
</template>
