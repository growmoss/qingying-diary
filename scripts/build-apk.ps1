# Build a local installable APK without global Java, SDK, Gradle or PATH changes.
[CmdletBinding()]
param(
    [ValidateSet('Debug','Release')][string]$Configuration = 'Release',
    [switch]$SkipWebBuild,
    [switch]$SkipSync,
    [switch]$UseChinaMirror,
    [string]$NodePath,
    [string]$PnpmPath
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-env.ps1')
$root = Split-Path -Parent $PSScriptRoot
$android = Join-Path $root 'android'
$metadata = Join-Path $root '.toolchain\metadata'
New-Item -ItemType Directory -Force -Path $metadata | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $android 'gradlew.bat'))) {
    throw 'Android project is missing. Run Capacitor add android first; this script never generates it implicitly.'
}
if (-not $NodePath) {
    $localNode = Join-Path $root '.toolchain\node\node.exe'
    $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $localNode) { $NodePath = $localNode }
    elseif ($nodeCommand) { $NodePath = $nodeCommand.Source }
    else { $NodePath = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' }
}
if (-not $PnpmPath) { $PnpmPath = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs' }
if (-not (Test-Path -LiteralPath $NodePath)) { throw 'Node is missing. Supply -NodePath <node.exe>.' }
$env:PATH = (Split-Path -Parent $NodePath) + ';' + $env:PATH

Push-Location $root
try {
    if (-not $SkipWebBuild) {
        if (-not (Test-Path -LiteralPath $PnpmPath)) { throw 'pnpm is missing. Supply -PnpmPath <pnpm.mjs>.' }
        & $NodePath $PnpmPath run build
        if ($LASTEXITCODE -ne 0) { throw 'Web production build failed.' }
    }
    if (-not $SkipSync) {
        $capCli = Join-Path $root 'node_modules\@capacitor\cli\bin\capacitor'
        & $NodePath $capCli sync android
        if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android sync failed.' }
    }
    # Pin build-tools for every Android module, including Capacitor plugins.
    # Opt-in mirrors prepend repositories; official repositories are retained as fallback.
    $initFile = Join-Path $root '.toolchain\android-build.init.gradle'
    $initScript = @'
allprojects { p ->
    p.plugins.withId('com.android.application') { p.android.buildToolsVersion = '35.0.0' }
    p.plugins.withId('com.android.library') { p.android.buildToolsVersion = '35.0.0' }
}
'@
    if ($UseChinaMirror) {
        $initScript += @'

allprojects { p ->
    p.buildscript.repositories {
        maven { url 'https://maven.aliyun.com/repository/google' }
        maven { url 'https://maven.aliyun.com/repository/central' }
        google()
        mavenCentral()
    }
    p.repositories {
        maven { url 'https://maven.aliyun.com/repository/google' }
        maven { url 'https://maven.aliyun.com/repository/central' }
        google()
        mavenCentral()
    }
}
'@
    }
    [System.IO.File]::WriteAllText($initFile, $initScript, (New-Object System.Text.UTF8Encoding($false)))
    Push-Location $android
    try {
        $task = if ($Configuration -eq 'Release') { 'assembleRelease' } else { 'assembleDebug' }
        # The project path can contain Chinese characters; AGP's Windows path guard is conservative.
        & .\gradlew.bat $task --no-daemon --no-watch-fs --console=plain --stacktrace '-Dorg.gradle.internal.instrumentation.agent=false' '-Pandroid.overridePathCheck=true' --init-script $initFile
        if ($LASTEXITCODE -ne 0) { throw "Gradle $task failed. See terminal output; no success artifact is claimed." }
    } finally { Pop-Location }

    $buildTools = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0'
    if ($Configuration -eq 'Release') {
        $unsignedApk = Join-Path $android 'app\build\outputs\apk\release\app-release-unsigned.apk'
        if (-not (Test-Path -LiteralPath $unsignedApk)) { throw "Expected unsigned APK missing: $unsignedApk" }
        $keyFolder = Join-Path $root '.toolchain\keys'
        New-Item -ItemType Directory -Force -Path $keyFolder | Out-Null
        $keyStore = Join-Path $keyFolder 'personal-release.p12'
        $passwordFile = Join-Path $keyFolder 'personal-release.password'
        if ((Test-Path -LiteralPath $keyStore) -and -not (Test-Path -LiteralPath $passwordFile)) { throw 'Existing signing key found without its password file; refusing to overwrite.' }
        if (-not (Test-Path -LiteralPath $passwordFile)) {
            $randomBytes = New-Object byte[] 32
            $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($randomBytes) } finally { $rng.Dispose() }
            [System.IO.File]::WriteAllText($passwordFile, [Convert]::ToBase64String($randomBytes), (New-Object System.Text.UTF8Encoding($false)))
        }
        $env:LOCAL_ANDROID_SIGNING_PASSWORD = [System.IO.File]::ReadAllText($passwordFile).Trim()
        try {
            if (-not (Test-Path -LiteralPath $keyStore)) {
                & (Join-Path $env:JAVA_HOME 'bin\keytool.exe') -genkeypair -keystore $keyStore -storetype PKCS12 -alias personal-release -keyalg RSA -keysize 3072 -validity 10000 -storepass:env LOCAL_ANDROID_SIGNING_PASSWORD -keypass:env LOCAL_ANDROID_SIGNING_PASSWORD -dname 'CN=Personal Android App, OU=Local Build, O=Personal, C=CN'
                if ($LASTEXITCODE -ne 0) { throw 'Release signing key generation failed.' }
            }
            $apk = Join-Path $android 'app\build\outputs\apk\release\app-release-personal.apk'
            & (Join-Path $buildTools 'apksigner.bat') sign --ks $keyStore --ks-key-alias personal-release --ks-pass env:LOCAL_ANDROID_SIGNING_PASSWORD --key-pass env:LOCAL_ANDROID_SIGNING_PASSWORD --out $apk $unsignedApk
            if ($LASTEXITCODE -ne 0) { throw 'APK signing failed.' }
        } finally { Remove-Item Env:LOCAL_ANDROID_SIGNING_PASSWORD -ErrorAction SilentlyContinue }
    } else {
        $apk = Join-Path $android 'app\build\outputs\apk\debug\app-debug.apk'
    }
    if (-not (Test-Path -LiteralPath $apk)) { throw "APK missing: $apk" }
    # Native aapt uses a legacy ANSI argv on Windows. Relative ASCII APK names avoid
    # Illegal byte sequence when the project directory contains Chinese characters.
    Push-Location (Split-Path -Parent $apk)
    try {
        $apkName = Split-Path -Leaf $apk
        $signature = & (Join-Path $buildTools 'apksigner.bat') verify --verbose --print-certs $apkName
        if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
        $signature | Set-Content -LiteralPath (Join-Path $metadata 'apk-signature.txt') -Encoding UTF8
        $signature | Select-Object -First 17 | Write-Output
        $alignment = & (Join-Path $buildTools 'zipalign.exe') -c -v 4 $apkName
        if ($LASTEXITCODE -ne 0) { throw 'APK ZIP alignment verification failed.' }
        $alignment | Set-Content -LiteralPath (Join-Path $metadata 'apk-alignment.txt') -Encoding UTF8
        $alignment | Select-Object -Last 1 | Write-Output
        $badging = & (Join-Path $buildTools 'aapt.exe') dump badging $apkName
        if ($LASTEXITCODE -ne 0) { throw 'APK Manifest inspection failed.' }
        $badging | Set-Content -LiteralPath (Join-Path $metadata 'apk-badging.txt') -Encoding UTF8
        $badging | Select-Object -First 8 | Write-Output
        & (Join-Path $buildTools 'aapt.exe') dump xmltree $apkName AndroidManifest.xml | Set-Content -LiteralPath (Join-Path $metadata 'apk-manifest.txt') -Encoding UTF8
        if ($LASTEXITCODE -ne 0) { throw 'APK Manifest XML inspection failed.' }
    } finally { Pop-Location }
    $relativeApk = $apk.Substring($root.Length + 1).Replace('\','/')
    [pscustomobject]@{apk=$relativeApk;configuration=$Configuration;bytes=(Get-Item -LiteralPath $apk).Length;sha256=(Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant();builtAtUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $metadata 'apk-result.json') -Encoding UTF8
    Write-Host "Verified APK: $apk"
} finally { Pop-Location }
