<!-- src/views/admin/pages/Settings.page.vue -->
<script setup lang="ts">
import { ref, markRaw, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import AppearanceSection from "../components/settings/sections/appearance/AppearanceSection.vue";
import SiteSection from "../components/settings/sections/site/SiteSection.vue";
import AdminSection from "../components/settings/sections/admin/AdminSection.vue";
import SMTPSection from "../components/settings/sections/smtp/SMTPSection.vue";
import SecuritySection from "../components/settings/sections/security/SecuritySection.vue";
import SettingsNav from "../components/settings/layout/SettingsNav.vue";
import { useLang } from "@/composables/lang.hook";

const { t } = useLang();
const route = useRoute();
const router = useRouter();

const menuItems = computed(() => [
  {
    id: "appearance",
    name: t("views.admin.Settings.nav.appearance"),
    component: markRaw(AppearanceSection),
  },
  {
    id: "site",
    name: t("views.admin.Settings.nav.site"),
    component: markRaw(SiteSection),
  },
  {
    id: "admin",
    name: t("views.admin.Settings.nav.admin"),
    component: markRaw(AdminSection),
  },
  {
    id: "smtp",
    name: t("views.admin.Settings.nav.smtp"),
    component: markRaw(SMTPSection),
  },
  {
    id: "security",
    name: t("views.admin.Settings.nav.security"),
    component: markRaw(SecuritySection),
  },
]);

const isValidTab = (value: unknown): value is string =>
  typeof value === "string" && menuItems.value.some((i) => i.id === value);

const initialTab = route.query.tab;
const activeTab = ref(isValidTab(initialTab) ? initialTab : "appearance");

// 支持通过 ?tab=smtp 直达指定设置分组（如失败邮件提示条的「检查 SMTP 设置」入口）
watch(
  () => route.query.tab,
  (tab) => {
    if (isValidTab(tab)) activeTab.value = tab;
  },
);

watch(activeTab, (tab) => {
  if (route.query.tab === tab) return;
  router.replace({ query: { ...route.query, tab } }).catch(() => {});
});
</script>

<template>
  <!-- Teleport 到 AdminHeader 的中间区域 -->
  <Teleport defer to="#admin-header-center">
    <SettingsNav
      :menu-items="menuItems"
      v-model:active-tab="activeTab"
      class="onload-animation"
    />
  </Teleport>

  <!-- 主内容区 -->
  <component
    :is="menuItems.find((i) => i.id === activeTab)?.component"
    class="flex-1"
  />
</template>

<style scoped></style>
