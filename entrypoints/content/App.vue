<template>
  <div v-if="configVisible" id="autodarts-tools-config" class="mx-auto w-full p-4 pr-8 lg:pr-4">
    <PageConfig />
  </div>
</template>

<script setup lang="ts">
import PageConfig from "@/components/PageConfig.vue";
import {
  applyDedomedSidebarMenuLabels,
  DEDOMED_THEMES_TAB_INDEX
} from "@dedomed/integrations/tools-menu";
import { waitForElement } from "@/utils";
import { AutodartsToolsConfig, AutodartsToolsUrlStatus, defaultConfig } from "@/utils/storage";

let observer = new MutationObserver(() => {});
const currentUrl = ref();
const configVisible = ref(false);
const isConfigPage = ref(true);
const navigationCheckInterval = ref();
const isMobileNav = ref();
const lastVisitedUrl = useStorage("adt:last-visited-url", "");
const activeTab = useStorage("adt:active-tab", 0);

watch(currentUrl, async (newURL, oldURL) => {
  lastVisitedUrl.value = newURL;

  // Only update AutodartsToolsUrlStatus if URL starts with https
  if (newURL && newURL.startsWith("https")) {
    await AutodartsToolsUrlStatus.setValue(newURL.split("#")[0] || "undefined");
  }

  if (newURL !== oldURL && oldURL) {
    useGlobalEvent("url:changed", newURL);

    if (newURL.includes("/tools") && !configVisible.value) {
      configVisible.value = true;
    } else if (!newURL.includes("/tools") && configVisible.value) {
      configVisible.value = false;
    }
  }
});

watch(configVisible, async () => {
  const pageContentElement = await waitForElement("#root > div > div:nth-of-type(2)", 15000);
  const contentElements = Array.from(pageContentElement.children).filter(el => el.tagName !== "AUTODARTS-TOOLS-WXT") as HTMLElement[];

  if (configVisible.value) {
    contentElements.forEach((el) => {
      el.style.display = "none";
    });
  } else {
    contentElements.forEach((el) => {
      el.style.display = "flex";
    });
  }
});

watch(isMobileNav, (value, oldValue) => {
  if (oldValue === null || oldValue === undefined) return;
  console.log("Mobile Nav changed", value, oldValue);
  initMenu();
});

onMounted(async () => {
  const url = await AutodartsToolsUrlStatus.getValue();
  const wasLastInTools = lastVisitedUrl.value.includes("/tools");

  /**
   * This is a workaround to fix the url not being set correctly
   * when the page is loaded.
   */
  AutodartsToolsUrlStatus.setValue("");
  await nextTick();
  AutodartsToolsUrlStatus.setValue(url);

  currentUrl.value = "";
  await nextTick();
  currentUrl.value = window.location.href;
  isConfigPage.value = url.includes("/tools") || wasLastInTools;

  if (isConfigPage.value) {
    window.history.pushState(null, "", "/tools");

    await nextTick();

    isConfigPage.value = false;
  }

  startObserver();

  initMenu().catch(console.error);

  await waitForElement("#root > div > div > .chakra-stack", 15000);

  const collapseButton = document.querySelector("button[aria-label='Collapse side bar']") as HTMLButtonElement | null;
  if (collapseButton) collapseButton.addEventListener("click", initMenu);

  const config = await AutodartsToolsConfig.getValue();
  await AutodartsToolsConfig.setValue({
    ...JSON.parse(JSON.stringify(defaultConfig)),
    ...JSON.parse(JSON.stringify(config)),
  });
});

onBeforeUnmount(() => {
  observer.disconnect();
  clearInterval(navigationCheckInterval.value);
  const collapseButton = document.querySelector("button[aria-label='Collapse side bar']") as HTMLButtonElement | null;
  if (collapseButton) collapseButton.removeEventListener("click", initMenu);
});

function openToolsPage(tabIndex = 0) {
  configVisible.value = true;
  activeTab.value = tabIndex;

  const settingsButton = document.querySelector("a[href='/settings']") as HTMLAnchorElement | null;
  settingsButton?.click();

  window.history.pushState(null, "", "/tools");
}

async function initMenu() {
  if (navigationCheckInterval.value) clearInterval(navigationCheckInterval.value);

  document.getElementById("autodarts-tools-menu-item")?.remove();
  document.getElementById("autodarts-tools-themes-menu-item")?.remove();

  const menu = await waitForElement("#root > div > div > .chakra-stack", 15000);
  const menuItemTemplate = menu.lastElementChild;
  if (!menuItemTemplate) return;

  const withText = (menuItemTemplate as HTMLElement).innerText.length > 0;

  const toolsItem = menuItemTemplate.cloneNode(true) as HTMLElement;
  toolsItem.removeAttribute("href");
  toolsItem.id = "autodarts-tools-menu-item";
  toolsItem.innerHTML = "";
  toolsItem.style.cursor = "pointer";
  toolsItem.addEventListener("click", () => openToolsPage(0));
  menu.appendChild(toolsItem);

  const themesItem = menuItemTemplate.cloneNode(true) as HTMLElement;
  themesItem.removeAttribute("href");
  themesItem.id = "autodarts-tools-themes-menu-item";
  themesItem.innerHTML = "";
  themesItem.style.cursor = "pointer";
  themesItem.addEventListener("click", () => openToolsPage(DEDOMED_THEMES_TAB_INDEX));
  menu.appendChild(themesItem);

  applyDedomedSidebarMenuLabels(withText);

  navigationCheckInterval.value = setInterval(checkNavigation, 1000);
}

function startObserver() {
  const targetNode = document.getElementById("root");
  if (!targetNode) {
    console.error("Target node not found");
    return;
  }
  observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
      if (mutation.type === "childList") {
        if (window.location.href !== currentUrl.value) {
          currentUrl.value = window.location.href;
        }
      }
    }
  });
  observer.observe(targetNode, { childList: true, subtree: true });
}

function checkNavigation() {
  const navigationElement = document.querySelector("#root > div > div");
  const width = navigationElement?.getBoundingClientRect().width;

  if (width && width < 170) {
    applyDedomedSidebarMenuLabels(false);
    isMobileNav.value = false;
  } else if (width && width > 200) {
    applyDedomedSidebarMenuLabels(false);
    isMobileNav.value = true;
  } else {
    applyDedomedSidebarMenuLabels(true);
    isMobileNav.value = false;
  }
}
</script>
