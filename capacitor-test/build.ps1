$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:VITE_ANDROID = '1'
$env:ANDROID_HOME = "$env:USERPROFILE\AppData\Local\Android\Sdk"
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
if (!(Test-Path 'capacitor-test/node_modules/@capacitor/android/capacitor/build.gradle')) {
    npm.cmd install --prefix capacitor-test --no-audit --no-fund --ignore-scripts
    if ($LASTEXITCODE) { throw 'Capacitor install failed' }
}
$assets = 'capacitor-test/android/app/src/main/assets'
node node_modules/vite/bin/vite.js build --mode deneme --outDir "$assets/public" --emptyOutDir
if ($LASTEXITCODE) { throw 'Vite failed' }
if (Test-Path "$assets/public/sw.js") { Remove-Item -LiteralPath "$assets/public/sw.js" }
Copy-Item -LiteralPath 'capacitor-test/capacitor.config.json' -Destination $assets -Force
'[]' | Set-Content -Encoding ascii "$assets/capacitor.plugins.json"
& .\capacitor-test\android\gradlew.bat -p capacitor-test/android :app:assembleDebug
if ($LASTEXITCODE) { throw 'Android build failed' }
$apk='capacitor-test/android/app/build/outputs/apk/debug/app-debug.apk'
& "$env:JAVA_HOME/bin/java.exe" -jar "$env:ANDROID_HOME/build-tools/36.0.0/lib/apksigner.jar" verify $apk
if ($LASTEXITCODE) { throw 'APK signature verification failed' }
New-Item -ItemType Directory -Force telefon | Out-Null
Copy-Item -LiteralPath $apk -Destination telefon/BlobVolley-Capacitor.apk -Force
Get-Item telefon/BlobVolley-Capacitor.apk
