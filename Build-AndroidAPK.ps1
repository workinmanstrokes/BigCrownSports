$ErrorActionPreference = "Stop"

$root = "C:\Users\18108\BigCrownSports"
$androidDir = Join-Path $root "android-native"
$buildDir = Join-Path $androidDir "build"
$assetsWww = Join-Path $androidDir "assets\www"
$resDir = Join-Path $androidDir "res"

$sdk = "C:\Users\18108\AppData\Local\Android\Sdk"
$bt = Join-Path $sdk "build-tools\36.0.0"
$androidJar = Join-Path $sdk "platforms\android-35\android.jar"
$jdkBin = "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot\bin"

$aapt2 = Join-Path $bt "aapt2.exe"
$d8 = Join-Path $bt "d8.bat"
$zipalign = Join-Path $bt "zipalign.exe"
$apksigner = Join-Path $bt "apksigner.bat"
$javac = Join-Path $jdkBin "javac.exe"
$keytool = Join-Path $jdkBin "keytool.exe"

$keystore = Join-Path $androidDir "bigwin-s25-release.jks"
if (-not (Test-Path $keystore)) {
    & $keytool -genkeypair -v `
        -keystore $keystore `
        -storepass "bigwin2026" `
        -keypass "bigwin2026" `
        -alias "bigwindynasty" `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -dname "CN=Big Win Sports, OU=Sports, O=BigCrown, L=Toronto, ST=ON, C=CA"
}

$games = @(
    @{ id = "football";   label = "Crown League Football";   pkg = "com.bigwindynasty.football";   apk = "CrownLeagueFootball-S25Ultra.apk" },
    @{ id = "basketball"; label = "Crown League Basketball"; pkg = "com.bigwindynasty.basketball"; apk = "CrownLeagueBasketball-S25Ultra.apk" },
    @{ id = "hockey";     label = "Crown League Hockey";     pkg = "com.bigwindynasty.hockey";     apk = "CrownLeagueHockey-S25Ultra.apk" },
    @{ id = "baseball";   label = "Crown League Baseball";   pkg = "com.bigwindynasty.baseball";   apk = "CrownLeagueBaseball-S25Ultra.apk" }
)

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

Set-Location $root
$savedApksDir = Join-Path $buildDir "saved_apks"
New-Item -ItemType Directory -Force -Path $savedApksDir | Out-Null

foreach ($g in $games) {
    Write-Output "=========================================================="
    Write-Output "BUILDING STANDALONE GAME: $($g.label) ($($g.pkg))"
    Write-Output "=========================================================="

    $env:VITE_SPORT_ID = $g.id
    & npm.cmd run build

    $gameBuildDir = Join-Path $buildDir $g.id
    if (Test-Path $gameBuildDir) { Remove-Item $gameBuildDir -Recurse -Force }
    if (Test-Path $assetsWww) { Remove-Item $assetsWww -Recurse -Force }

    New-Item -ItemType Directory -Force -Path "$gameBuildDir\gen", "$gameBuildDir\classes", "$gameBuildDir\dex", "$gameBuildDir\src\com\bigwindynasty\$($g.id)", "$resDir\mipmap-xhdpi", "$resDir\mipmap-xxxhdpi", $assetsWww | Out-Null

    Copy-Item "$root\public\icon-192.png" "$resDir\mipmap-xhdpi\ic_launcher.png" -Force
    Copy-Item "$root\public\icon-512.png" "$resDir\mipmap-xxxhdpi\ic_launcher.png" -Force
    Get-ChildItem "$root\dist" -Exclude "*.apk" | Copy-Item -Destination $assetsWww -Recurse -Force

    # Generate sport-specific AndroidManifest.xml
    $manifestPath = Join-Path $gameBuildDir "AndroidManifest.xml"
    $manifestXml = @"
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="$($g.pkg)"
    android:versionCode="4"
    android:versionName="3.0.1">

    <uses-sdk
        android:minSdkVersion="26"
        android:targetSdkVersion="35" />

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:label="$($g.label)"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="true"
        android:allowBackup="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|uiMode|density"
            android:windowSoftInputMode="adjustResize"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
"@
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($manifestPath, $manifestXml, $utf8NoBom)

    # Generate MainActivity.java in sport package
    $baseJava = Get-Content "$androidDir\src\com\bigwindynasty\sports\MainActivity.java" -Raw
    $sportJava = $baseJava.Replace("package com.bigwindynasty.sports;", "package $($g.pkg);")
    $javaOutPath = Join-Path "$gameBuildDir\src\com\bigwindynasty\$($g.id)" "MainActivity.java"
    [System.IO.File]::WriteAllText($javaOutPath, $sportJava, $utf8NoBom)

    $compiledResZip = Join-Path $gameBuildDir "compiled_res.zip"
    & $aapt2 compile --dir $resDir -o $compiledResZip

    $unalignedApk = Join-Path $gameBuildDir "unaligned.apk"
    & $aapt2 link -o $unalignedApk `
        -I $androidJar `
        --manifest $manifestPath `
        --java "$gameBuildDir\gen" `
        -0 png `
        $compiledResZip

    $javaFiles = Get-ChildItem -Path "$gameBuildDir\src", "$gameBuildDir\gen" -Recurse -Filter "*.java" | Select-Object -ExpandProperty FullName
    & $javac --release 11 -cp $androidJar -d "$gameBuildDir\classes" $javaFiles

    $classFiles = Get-ChildItem -Path "$gameBuildDir\classes" -Recurse -Filter "*.class" | Select-Object -ExpandProperty FullName
    & $d8 --lib $androidJar --min-api 26 --output "$gameBuildDir\dex" $classFiles

    $zipStream = [System.IO.File]::Open($unalignedApk, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite)
    try {
        $archive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Update)
        try {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive,
                (Join-Path "$gameBuildDir\dex" "classes.dex"),
                "classes.dex",
                [System.IO.Compression.CompressionLevel]::Optimal
            ) | Out-Null

            $assetRoot = (Resolve-Path $androidDir).Path
            $allAssets = Get-ChildItem -Path "$androidDir\assets" -Recurse -File
            foreach ($f in $allAssets) {
                $rel = $f.FullName.Substring($assetRoot.Length + 1).Replace('\', '/')
                $ext = $f.Extension.ToLowerInvariant()
                $comp = if ($ext -in @('.woff2', '.png', '.ico')) {
                    [System.IO.Compression.CompressionLevel]::NoCompression
                } else {
                    [System.IO.Compression.CompressionLevel]::Optimal
                }
                [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $f.FullName, $rel, $comp) | Out-Null
            }
        } finally {
            $archive.Dispose()
        }
    } finally {
        $zipStream.Dispose()
    }

    $alignedApk = Join-Path $gameBuildDir "aligned.apk"
    & $zipalign -f -P 16 4 $unalignedApk $alignedApk

    $finalDownloadsApk = Join-Path "C:\Users\18108\Downloads" $g.apk
    $savedApkPath = Join-Path $savedApksDir $g.apk

    & $apksigner sign `
        --ks $keystore `
        --ks-key-alias "bigwindynasty" `
        --ks-pass "pass:bigwin2026" `
        --key-pass "pass:bigwin2026" `
        --out $finalDownloadsApk `
        $alignedApk

    Copy-Item $finalDownloadsApk $savedApkPath -Force
    Write-Output "Built Signed APK: $finalDownloadsApk"
}

# Build universal web dist (supports ?sport=football|basketball|hockey|baseball) & copy all 4 APKs into dist/
Remove-Item Env:\VITE_SPORT_ID -ErrorAction SilentlyContinue
& npm.cmd run build
Copy-Item "$savedApksDir\*.apk" "$root\dist\" -Force
Copy-Item "$savedApksDir\CrownLeagueFootball-S25Ultra.apk" "$root\dist\CrownLeague-S25Ultra.apk" -Force
Copy-Item "$savedApksDir\CrownLeagueFootball-S25Ultra.apk" "C:\Users\18108\Downloads\CrownLeague-S25Ultra.apk" -Force

Write-Output "=== ALL 4 CROWN LEAGUE SPORT APKs BUILT SUCCESSFULLY ==="
Get-ChildItem "C:\Users\18108\Downloads\CrownLeague*-S25Ultra.apk" | Select-Object Name, Length, LastWriteTime
