# Local release APK build (no Expo cloud).
# Usage (from anywhere):  powershell -ExecutionPolicy Bypass -File "<path>\mobile-user\scripts\build-apk-local.ps1"
#
# Why a copy in D:\dsb: this repo lives under "d:\old d\..." (a space in the path) and Windows long paths are off.
# The NDK/CMake part of a React Native build fails on such paths, so the build runs from a short path copy.
#
# Needs (already installed on this machine, user-level):
#   JDK 17      %LOCALAPPDATA%\Programs\Java\jdk-17.*
#   Android SDK %LOCALAPPDATA%\Android\Sdk  (platform 37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1)
#   Upload key  %USERPROFILE%\.drimstyle\drimstyle-upload.jks, passwords in %USERPROFILE%\.gradle\gradle.properties
param(
  [string]$BuildDir = 'D:\dsb',
  [string]$Abis = 'arm64-v8a,armeabi-v7a'
)
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot

$jdk = Get-ChildItem "$env:LOCALAPPDATA\Programs\Java" -Directory -Filter 'jdk-17*' | Select-Object -First 1
if (-not $jdk) { throw 'JDK 17 not found in %LOCALAPPDATA%\Programs\Java' }
$env:JAVA_HOME = $jdk.FullName
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
$env:NODE_ENV = 'production'

Write-Host "1/4 Sync $src -> $BuildDir"
robocopy $src $BuildDir /MIR /XD node_modules android ios .expo dist /XF *.log /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }

Push-Location $BuildDir
try {
  Write-Host '2/4 npm ci'
  npm ci --no-audit --no-fund
  if ($LASTEXITCODE) { throw 'npm ci failed' }

  Write-Host '3/4 expo prebuild (android)'
  npx expo prebuild --platform android --clean --no-install
  if ($LASTEXITCODE) { throw 'prebuild failed' }

  Write-Host "4/4 gradle assembleRelease ($Abis)"
  # cmd.exe does not inherit PowerShell's location, so cd explicitly; .\ because
  # NoDefaultCurrentDirectoryInExePath may be set (cmd then won't run files from the current folder).
  cmd /c "cd /d `"$BuildDir\android`" && .\gradlew.bat assembleRelease -PreactNativeArchitectures=$Abis --console=plain"
  $code = $LASTEXITCODE
  if ($code) { throw "gradle failed ($code)" }

  $apk = "$BuildDir\android\app\build\outputs\apk\release\app-release.apk"
  $out = Join-Path $src 'build'
  New-Item -ItemType Directory -Force $out | Out-Null
  $ver = (Get-Content (Join-Path $src 'app.json') -Raw | ConvertFrom-Json).expo.version
  $dest = Join-Path $out "DrimStyle-$ver.apk"
  Copy-Item $apk $dest -Force
  Write-Host "APK: $dest"
} finally {
  Pop-Location
}
