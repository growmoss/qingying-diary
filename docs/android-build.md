# Android 本地构建与个人签名

## 目标与边界

本项目使用 React / Vite / Capacitor 7。工具链便携安装在项目目录内；不需要系统安装 Java、Android Studio 或 Gradle，不修改注册表或系统 PATH，不下载或启动模拟器。PowerShell 脚本只设置当前进程及其子进程的环境变量。

- 环境脚本：[android-env.ps1](../scripts/android-env.ps1)
- 构建脚本：[build-apk.ps1](../scripts/build-apk.ps1)
- Android 工程：[app/build.gradle](../android/app/build.gradle)
- 安装证据：[installed-archives.json](../.toolchain/metadata/installed-archives.json)

“可重现”指工具版本、下载 URL、完整性校验、依赖锁文件和构建步骤固定，可重新执行；不承诺不同机器或不同构建时间的 APK 逐字节相同。个人签名密钥是随机生成并保留的，删除密钥后不能签出可覆盖升级的同签名安装包。

## 固定版本与来源

| 组件 | 固定版本 | 来源与校验 |
| --- | --- | --- |
| JDK | Eclipse Temurin 21.0.13.1+2 LTS，Windows x64 ZIP | [Adoptium 官方 API](https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse) 提供固定 GitHub Release URL 及 SHA-256 |
| Android Command-line Tools | 19.0，archive 13114758 | [Google 官方 ZIP](https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip)，官方 XML 中 SHA-1 |
| Android Platform | API 35，revision 2 | [Google 官方 ZIP](https://dl.google.com/android/repository/platform-35_r02.zip)，官方 XML 中 SHA-1 |
| Build Tools | 35.0.0 | [Google 官方 ZIP](https://dl.google.com/android/repository/build-tools_r35_windows.zip)，官方 XML 中 SHA-1 |
| Platform Tools | 37.0.3 | [Google 官方 ZIP](https://dl.google.com/android/repository/platform-tools_r37.0.3-win.zip)，官方 XML 中 SHA-1；仅 adb 等工具，没有模拟器 |
| Gradle | 8.11.1，bin 分发 | [Gradle 官方分发](https://services.gradle.org/distributions/gradle-8.11.1-bin.zip)，Wrapper 内固定 SHA-256 |
| Android Gradle Plugin | 8.7.2 | Google Maven，Capacitor 7 模板版本 |
| SDK 配置 | min 23 / compile 35 / target 35 | Android 6.0 及以上，仍需真机验收 |

Gradle 分发 SHA-256：`f397b287023acdba1e9f6fc5ea72d22dd63669d59ed4a289a29b1a76eee151c6`。

JDK ZIP SHA-256：`bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2`。

Google 历史仓库提供 SHA-1 而非 SHA-256；安装脚本先核验官方 SHA-1，再计算并记录本地 SHA-256。固定 URL 不受“latest”别名更新影响。完整 URL、算法、摘要与安装路径保存在上述安装证据文件。

2026-11-30 网络探测：Adoptium、Google SDK、Gradle 官方分发及其 GitHub 跳转、Google Maven、Maven Central、阿里云 Google Maven 均返回 HTTP 200。默认使用官方源，不关闭 TLS 验证。

初始探测下载过 Command-line Tools 23.0，发现其 sdkmanager 会调用并额外下载新版 Android CLI，且 CLI 提示默认收集命令统计，因此正式脚本改用固定 19.0。23.0 的已下载文件保留供排障，不加入 PATH，不用于本项目构建；没有通过它启动模拟器或安装其他 SDK。

## 初次安装

在项目根目录打开 PowerShell。审阅并接受下文许可证后执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\android-env.ps1 -Install -AcceptAndroidLicenses
```

脚本会校验现有下载而非盲目覆盖；若发现摘要不符或目标工具目录已经存在但不完整，会停止并说明路径。不要把损坏下载当成成功，也不要绕过校验。下载临时故障时先检查错误和对应文件，再决定是否移走不完整文件重新下载。

如仅需当前 PowerShell 使用工具：

```powershell
. .\scripts\android-env.ps1
& "$env:JAVA_HOME\bin\java.exe" -version
& "$env:ANDROID_HOME\cmdline-tools\19.0\bin\sdkmanager.bat" --list_installed
```

Node 与 pnpm 使用主项目已有环境。构建脚本依次查找项目本地 Node、当前 PATH 中 Node，再查找当前用户 DSH 内置 Node；pnpm 默认使用当前用户 DSH 路径，也支持 `-NodePath` 与 `-PnpmPath` 参数覆盖。项目位置没有硬编码为某台机器的桌面路径。

## 构建

主项目先按锁文件安装 JavaScript 依赖；初次工程生成需由主项目执行 Capacitor add android。构建脚本不会在缺失 Android 工程时擅自生成。

```powershell
# 默认：Web production build -> cap sync android -> Gradle Release -> 个人密钥签名 -> 校验
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1

# 排障时，已确认 Web build 与 cap sync 是最新的，才可跳过
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -Configuration Release -SkipWebBuild -SkipSync

# 可安装的调试版本，仅供开发
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -Configuration Debug
```

Release 产物：[app-release-personal.apk](../android/app/build/outputs/apk/release/app-release-personal.apk)。Unsigned 产物不能直接交付安装。Debug 产物使用调试证书，不能覆盖使用个人 Release 证书签名的同包名应用。

当前包名 `cn.qingying.diary`，versionCode `1`，versionName `0.1.0`。后续发布需增加 versionCode，并保留原个人签名密钥。

## 中国网络与镜像

默认保留 Google Maven 和 Maven Central。如官方 Maven 在当前网络不可达，可显式使用：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -UseChinaMirror
```

该参数仅在本次构建的 Gradle init 脚本中优先添加阿里云 Google / Central 镜像，仍保留官方源回退，不永久改项目仓库配置。镜像是第三方下载通道，依赖来源信任边界不同；不是关闭 SSL 或禁用校验的理由。Gradle Wrapper ZIP 仍来自官方并执行已锁定 SHA-256 校验。

## 签名与安装

Release 脚本首次生成 RSA 3072 位个人 PKCS12 密钥，有效期 10000 天；后续复用，不覆盖既有密钥。

- 密钥位于项目 `.toolchain/keys/`，密码另存同目录本地文件，不回显到日志。
- 密钥与密码文件是私密构建凭据，应离线备份，**不要加入 Git、上传网盘共享包或随 APK 分发**；同目录保存密码并不等于加密保险箱，请依赖 Windows 账户访问控制和安全备份保护。
- `.toolchain/` 应整体被根 Git ignore 排除，包括工具压缩包、缓存、签名私钥及密码；最终 APK 可单独交付。
- 已装同包名但签名不同的应用时 Android 会拒绝覆盖安装。不要自动卸载旧应用，以免丢失本地健康记录；先在应用中导出备份。
- 手机上允许一次“安装未知应用”，然后打开 APK 安装；或手工连接授权设备后使用 `adb install -r <APK>`。本流程未启动模拟器，也不会自动连接或安装到用户设备。

个人自签名 Release APK 用于个人侧载，不代表已通过应用商店审核，不作商店上架或医疗有效性承诺。

## 安全配置与核验

Android Manifest 禁用 `allowBackup` 和旧版 full backup，并通过 Android 12+ extraction rules 排除云备份及设备迁移全部应用数据域；手动导出仍由用户主动执行。不申请广泛读写存储权限；相机交给系统 Camera Intent。最终以合并进 APK 的 Manifest 为准。

**Android 15 系统栏避让：** Capacitor 7.6.11 的原生 `adjustMarginsForEdgeToEdge` 默认是 `disable`，仅靠 CSS safe-area 变量不足以保证 Android WebView 避让。本项目已明确配置 `android.adjustMarginsForEdgeToEdge: "auto"`，框架在 API35+ 依系统栏和屏幕切口给 WebView 四边增加 margin 并消费 insets；在 API<35 不强制重复加边距。运行主题同时设置浅色窗口/系统栏背景与深色系统栏图标。已检查原生实现及打包配置，但仍需在真实 Android15 手势导航和三键导航上验收，不宣称已经完成真机测试。

每次成功构建自动执行：

1. `apksigner verify --verbose --print-certs`：验证安装签名并记录证书指纹。
2. `zipalign -c -v 4`：验证 ZIP 对齐。
3. `aapt dump badging` / `aapt dump xmltree`：记录包名、版本、最低/目标 SDK、权限与 Manifest。
4. 计算 APK SHA-256 与文件长度。

报告：[apk-signature.txt](../.toolchain/metadata/apk-signature.txt)、[apk-badging.txt](../.toolchain/metadata/apk-badging.txt)、[apk-manifest.txt](../.toolchain/metadata/apk-manifest.txt)、[apk-result.json](../.toolchain/metadata/apk-result.json)。这些是构建结果证据，不替代真实手机上的相机、系统分享、权限弹窗、离线持久化与升级测试。

## 已下载工具的许可证

- **Eclipse Temurin / OpenJDK**：主要为 GNU GPL v2 + Classpath Exception；各组件另有第三方条款。保留 JDK 分发内 NOTICE 与 legal 目录；参见 [Adoptium licenses](https://adoptium.net/about/license/)。
- **Android SDK / Build Tools / Command-line Tools / Platform Tools**：受 [Android SDK License Agreement](https://developer.android.com/studio/terms) 与各组件开放源代码及第三方 NOTICE 约束。仅为本地 Android 开发下载，不将整个 SDK 随应用再分发。`-AcceptAndroidLicenses` 是显式接受命令，Google sdkmanager 会枚举其仓库许可证；接受许可证并不意味着安装相应预览包、模拟器或系统镜像。本机仅使用上表必要组件。
- **Gradle**：Apache License 2.0，保留官方分发中的 LICENSE / NOTICE；参见 [Gradle license](https://github.com/gradle/gradle/blob/v8.11.1/LICENSE)。
- 应用所含 Capacitor、AndroidX 等依赖的许可证仍需遵守；上述说明不赋予超出原许可证的权利。

## Windows 排障记录

- 首轮 Gradle 在 immutable Groovy 缓存目录重命名时遇到 `AccessDeniedException`。目录权限诊断显示当前用户拥有完整控制、没有相关冲突权限，**未修改任何 Windows 文件权限，也无需回滚**。主项目同时发现 Vite 监听工具缓存造成 `EBUSY`，已将工具链与 Android 构建目录排除。构建脚本另显式禁用 Gradle 文件监听与 instrumentation agent，以减少 Windows 占用；后续 Gradle 构建成功。
- APK 验签与对齐已成功，但原生 `aapt` 无法解析包含中文的绝对命令行路径，报 `Illegal byte sequence`。脚本改为在 APK 目录内传 ASCII 相对文件名，没有重命名项目或修改系统语言。
- AGP 对中文项目路径的保守检查由本次构建参数 `android.overridePathCheck=true` 显式覆盖；不能据此保证其他 NDK / 原生工具对所有非 ASCII 路径兼容。本项目没有使用 NDK。
- 首轮出现 AAPT2 对含中文 SDK 路径的 `Failed to stat ... android.jar` 警告，但资源任务及完整 Release 构建通过；最终仍执行 APK Manifest 检查，不把警告静默掩盖。

## 最终构建与交付结果

2026-11-30 15:57（Asia/Shanghai），主项目最终源码冻结后，已完整执行 Web production build → `cap sync android` → Gradle Release → 同一私人证书签名 → 校验。命令退出 **0**；Gradle `BUILD SUCCESSFUL in 1m 9s`，302 tasks（46 executed / 256 up-to-date）。官方 Maven 源可用，本次未启用镜像。

- **交付安装包：[轻盈日记-0.1.0.apk](../交付/轻盈日记-0.1.0.apk)**
- 大小：**5,654,331 字节**（约 5.39 MiB）。
- APK SHA-256：`558668b4d22b115d289cfc148bc0f2b09476312e5668c4791dc4290dd67c5999`。
- 证书 SHA-256：`b584bd47e7a37e102c0ba521b16e91f0287b8076dc4c0d658cd946f9ecaae3d9`，与首轮构建相同；RSA3072，v1 / v2 / v3 验签通过。
- ZIP 对齐检查通过；Manifest 包名 `cn.qingying.diary`、versionCode `1`、versionName `0.1.0`、minSdk `23`、targetSdk `35`，没有 `debuggable=true`。
- 最终合并权限只有 `android.permission.INTERNET` 与本包 signature 级 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`；没有 CAMERA、READ_MEDIA 或外部存储读写权限。系统相机 Intent 查询和非导出 FileProvider 已合并。
- `allowBackup=false`、`fullBackupContent=false`、API31+ extraction rules 引用均在 APK 中。
- 直接读取 APK 内配置确认 `adjustMarginsForEdgeToEdge="auto"`、`allowMixedContent=false`，无远程开发服务器配置。APK 内 7 个 production Web 文件与最终构建输出逐字节匹配；[内容核验记录](../.toolchain/metadata/apk-content-verification.json)。
- 交付副本与原构建 APK SHA-256 一致；交付目录仅复制安装包，没有私人签名密钥或密码，APK 内亦未包含这些凭据。

已完成的是本机编译、签名和静态包内容核验；**没有启动模拟器，也没有实际手机安装/启动验证**。首次侧载后应检查 Android15 手势/三键导航、相机拍照与取消、相册选择、系统分享、离线持久化和同签名升级。
