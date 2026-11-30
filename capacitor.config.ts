import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "cn.qingying.diary",
  appName: "轻盈日记",
  webDir: "dist",
  backgroundColor: "#f8f9f5",
  android: { allowMixedContent: false, adjustMarginsForEdgeToEdge: "auto" },
};
export default config;
