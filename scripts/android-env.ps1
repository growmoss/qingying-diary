# Portable, pinned Android toolchain for Windows PowerShell 5.1+.
# Dot-source this file to set environment variables in the current process only.
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$AcceptAndroidLicenses
)
$ErrorActionPreference = 'Stop'
$AndroidProjectRoot = Split-Path -Parent $PSScriptRoot
$ToolchainRoot = Join-Path $AndroidProjectRoot '.toolchain'
$env:JAVA_HOME = Join-Path $ToolchainRoot 'jdk\jdk-21.0.13.1+2'
$env:ANDROID_HOME = Join-Path $ToolchainRoot 'android-sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = Join-Path $ToolchainRoot 'gradle-user-home'
$env:ANDROID_USER_HOME = Join-Path $ToolchainRoot 'android-user-home'
$env:ANDROID_EMULATOR_HOME = Join-Path $ToolchainRoot 'android-user-home'
$env:ANDROID_AVD_HOME = Join-Path $ToolchainRoot 'android-user-home\avd'
$SdkManager = Join-Path $env:ANDROID_HOME 'cmdline-tools\19.0\bin\sdkmanager.bat'
$toolPaths = @((Join-Path $env:JAVA_HOME 'bin'), (Join-Path $env:ANDROID_HOME 'platform-tools'), (Join-Path $env:ANDROID_HOME 'cmdline-tools\19.0\bin'))
$env:PATH = ($toolPaths + ($env:PATH -split ';' | Where-Object { $_ -and $_ -notin $toolPaths })) -join ';'

# Versions and integrity digests from the official Adoptium API / Google repository2-1.xml.
# Google publishes SHA-1 in its repository metadata; locally recorded SHA-256 is additional evidence.
$archives = @(
    @{ Name='jdk21'; Url='https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip'; File='OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip'; Algorithm='SHA256'; Hash='bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2'; Source='jdk-21.0.13.1+2'; Target='jdk\jdk-21.0.13.1+2'; Marker='bin\java.exe' },
    @{ Name='cmdline19'; Url='https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip'; File='commandlinetools-win-13114758_latest.zip'; Algorithm='SHA1'; Hash='54a582f3bf73e04253602f2d1c80bd5868aac115'; Source='cmdline-tools'; Target='android-sdk\cmdline-tools\19.0'; Marker='bin\sdkmanager.bat' },
    @{ Name='platform35'; Url='https://dl.google.com/android/repository/platform-35_r02.zip'; File='platform-35_r02.zip'; Algorithm='SHA1'; Hash='0bb560a90a7a2cbd0dd8348224d518b638fe7949'; Source='android-35'; Target='android-sdk\platforms\android-35'; Marker='android.jar' },
    @{ Name='buildtools35'; Url='https://dl.google.com/android/repository/build-tools_r35_windows.zip'; File='build-tools_r35_windows.zip'; Algorithm='SHA1'; Hash='af059bb67cf7786f45ee0db85e2d24985df1b4b6'; Source='android-15'; Target='android-sdk\build-tools\35.0.0'; Marker='apksigner.bat' },
    @{ Name='platformtools37'; Url='https://dl.google.com/android/repository/platform-tools_r37.0.3-win.zip'; File='platform-tools_r37.0.3-win.zip'; Algorithm='SHA1'; Hash='7fea85bc18d0480bc81d3603952d666f49496e5a'; Source='platform-tools'; Target='android-sdk\platform-tools'; Marker='adb.exe' }
)

if ($Install) {
    foreach ($folder in @('downloads','unpack','metadata','gradle-user-home','android-user-home')) {
        New-Item -ItemType Directory -Force -Path (Join-Path $ToolchainRoot $folder) | Out-Null
    }
    $curl = (Get-Command curl.exe -ErrorAction Stop).Source
    $records = @()
    foreach ($archive in $archives) {
        $zip = Join-Path $ToolchainRoot ('downloads\' + $archive.File)
        if (-not (Test-Path -LiteralPath $zip)) {
            Write-Host ('Downloading ' + $archive.Url)
            # HTTPS and certificate verification remain enabled. Do not silently switch to untrusted mirrors.
            & $curl --silent --show-error --fail --location --retry 3 --connect-timeout 30 --max-time 1200 --output $zip $archive.Url
            if ($LASTEXITCODE -ne 0) { throw "Download failed: $($archive.Url). Inspect/remove the incomplete archive before retrying: $zip" }
        }
        $actual = (Get-FileHash -LiteralPath $zip -Algorithm $archive.Algorithm).Hash.ToLowerInvariant()
        if ($actual -ne $archive.Hash) { throw "Integrity mismatch; existing archive was NOT replaced: $zip" }
        $target = Join-Path $ToolchainRoot $archive.Target
        $marker = Join-Path $target $archive.Marker
        if (-not (Test-Path -LiteralPath $marker)) {
            if (Test-Path -LiteralPath $target) { throw "Refusing to overwrite an incomplete/existing tool directory: $target" }
            $stage = Join-Path $ToolchainRoot ('unpack\' + $archive.Name)
            New-Item -ItemType Directory -Force -Path $stage | Out-Null
            Expand-Archive -LiteralPath $zip -DestinationPath $stage -Force
            $source = Join-Path $stage $archive.Source
            if (-not (Test-Path -LiteralPath $source)) { throw "Unexpected archive layout: $zip; inspect $stage" }
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
            Copy-Item -LiteralPath $source -Destination $target -Recurse
            if (-not (Test-Path -LiteralPath $marker)) { throw "Missing installed tool: $marker" }
        }
        $records += [pscustomobject]@{name=$archive.Name;url=$archive.Url;archive=$archive.File;officialAlgorithm=$archive.Algorithm;officialDigest=$actual;sha256=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant();installedPath=$archive.Target}
    }
    $records | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $ToolchainRoot 'metadata\installed-archives.json') -Encoding UTF8
}

if (-not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe')) -or -not (Test-Path -LiteralPath $SdkManager)) {
    throw 'Toolchain is not installed. Run: powershell -ExecutionPolicy Bypass -File .\scripts\android-env.ps1 -Install -AcceptAndroidLicenses'
}
if ($AcceptAndroidLicenses) {
    Write-Host 'Accepting Android SDK licenses for local build use. Review SDK license terms in docs/android-build.md.'
    $answers = 1..100 | ForEach-Object { 'y' }
    $answers | & $SdkManager "--sdk_root=$env:ANDROID_HOME" --licenses
    if ($LASTEXITCODE -ne 0) { throw 'sdkmanager --licenses failed.' }
}
Write-Host "JAVA_HOME=$env:JAVA_HOME"
Write-Host "ANDROID_HOME=$env:ANDROID_HOME"
Write-Host "GRADLE_USER_HOME=$env:GRADLE_USER_HOME"
