# 轻盈日记 · Qingying Diary

一款**本地优先、无需注册**的安卓三餐记录与运动视频发现应用。原创设计，参考需求中的
“按目标体重与达成日期分配三餐热量”，不使用任何其他产品的品牌或素材。

[![测试](https://img.shields.io/badge/tests-59%20unit%20%2B%2012%20e2e-brightgreen)](#验证)
[![Android](https://img.shields.io/badge/Android-6.0%2B-blue)](#构建安装包)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![轻盈日记界面预览](docs/preview.png)

## 功能

- **目标计划**：填写性别、年龄、身高、当前/目标体重、达成日期与活动水平，按 Mifflin–St Jeor
  与活动系数估算每日热量，并拆分到早餐/午餐/晚餐（默认 30/40/30，可调）。
- **目标速度**：设置目标后即时显示“平均每天 / 每周需减多少公斤”，说明这是目标要求而非体重承诺；
  期限过紧时提示延长周期，而不会继续压低热量。
- **食物库（2,365 条）**：2,213 条政府食物成分数据 + 126 条麦当劳中国大陆官方规格，
  另 26 条肯德基台湾第三方参考默认隐藏、需显式开启并确认地区。支持搜索、分类、地区、品牌筛选，
  以及「按克数 / 按份数」两种录入方式。
- **记录**：手动填写、常吃餐食、编辑/删除、历史日期补录、餐食照片留存（**不含 AI 识别**）。
- **运动**：10 条已核验的 B站视频，按时长、基础、冲击、器械、类型筛选，跳转原平台观看并打卡。
- **进度**：体重趋势、最近七天摄入、运动统计。
- **数据自主**：全部数据存本机 IndexedDB；未加密 JSON 导出/恢复；卸载或清除数据会丢失，请定期备份。

## 下载与安装

安装包在 [Releases](../../releases) 页面（个人自签名 APK，仅供侧载，非应用商店版本）。
最低 Android 6.0，建议保持 Android System WebView / Chrome 更新。详见
[使用说明](交付/使用说明.md)。

## 数据准确性

食物热量全部来自可追溯来源，文档记录了原始链接、抓取日期、逐项审计与哈希：

- [基础食物库来源与转换规则](docs/food-base-sources.md) — 台湾 TFDA 政府开放数据，2,213 项。
- [品牌餐饮来源与边界](docs/food-brands-sources.md) — 麦当劳中国大陆官方 126 项；
  肯德基仅台湾第三方 26 项，未取得大陆官方数据，**不以其他地区数据替代**。
- [运动视频来源](docs/video-sources.md) — 10 条 B站视频的公开元数据核验记录。

数据使用限制：政府值是样品参考，品牌值限于标注地区/规格/资料日期；烹调、用油、生熟重量都会改变热量，
请优先核对包装标签或门店信息。本项目不提供医疗或营养处方。

## 科学与产品边界

Mifflin–St Jeor 估算 BMR，乘活动系数得 TDEE；目标差值 × 7700 kcal/kg ÷ 剩余天数粗略估算所需赤字；
实际建议赤字不超过 `min(500, TDEE × 20%)`，预算不低于 BMR 与男性 1500 / 女性 1200 的产品保守下限。
这些不是对所有人的安全保证。

未满 18 岁、65 岁及以上、孕哺/饮食障碍/相关疾病、当前或目标成人 BMI < 18.5、以及增重目标，
不生成自动减重预算，仅提供记录。运动热量不抵扣进食。日期按设备本地时区计算。

## 隐私

- 无需账号，无广告、统计或照片上传；安卓系统备份与设备迁移备份已关闭。
- 记录与照片保存在应用私有数据库；导出备份为未加密 JSON，含健康资料，请妥善保存。
- 只有打开 B站视频时才访问该平台网络；平台受其自身隐私政策约束。
- 本版数据上限 100 MB（含照片），达到上限会拒绝写入并保留原数据。

## 技术栈

React 19 · TypeScript · Vite 6 · Capacitor 7 · 原生 Android 壳 · IndexedDB（idb-keyval）。

```
src/domain/      纯逻辑：热量计划、目标速度、食物检索与换算
src/data/        食物库、运动视频库（含 JSON 数据与来源文档）
src/App.tsx      界面与本地状态
tests/           单元测试（node:test + tsx）
e2e/             Playwright 移动视口端到端测试
docs/            数据来源、安卓构建说明
data-sources/    原始证据、逐项审计与哈希
```

## 开发

需要 Node 22+ 与 pnpm。

```bash
pnpm install
pnpm test        # 单元测试
pnpm build       # 类型检查 + 生产构建
pnpm dev         # 本地开发
```

端到端测试使用本机已安装的 Edge（移动视口模拟）：

```bash
pnpm build
pnpm preview --port 5173 --strictPort
# 另一个终端
pnpm test:e2e
```

## 构建安装包

工具链（便携 JDK 21 / Android SDK 35 / Gradle 8.11.1）只装在项目目录 `.toolchain/`，不修改系统 PATH：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\android-env.ps1 -Install -AcceptAndroidLicenses
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -Configuration Release
```

详见 [安卓构建说明](docs/android-build.md)。

## 验证

- 单元测试 59 项：热量公式与风险拦截、目标速度、存储校验、食物检索换算、数据溯源一致性。
- 端到端 12 项：完整记餐/照片/备份恢复、跨午夜编辑、离线使用、品牌份数与地区确认、筛选分页、窄屏布局。
- APK：Release 构建，同证书签名（v1/v2/v3）、ZIP 对齐、Manifest 与包内资源核验。

**未做真机验证**：相机、系统分享、厂商 WebView 行为与覆盖升级仍需在你的手机确认。

## 许可证

代码与文档采用 [MIT](LICENSE)。`data-sources/` 内第三方数据与页面快照不在此许可范围，
见 [data-sources/NOTICE.md](data-sources/NOTICE.md)。

本项目为个人项目，不构成医疗建议，也不代表任何品牌或平台的官方立场。
