/**
 * WXT Logger-Popout — UI in Fork by DeDomeD.
 */
import "~/assets/tailwind.css";
import "@dedomed/assets/adm-logger-theme.css";
import { createApp } from "vue";
import AdmLoggerPanel from "@dedomed/components/AdmLoggerPanel.vue";

createApp(AdmLoggerPanel).mount("#app");
