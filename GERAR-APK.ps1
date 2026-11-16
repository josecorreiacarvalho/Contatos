$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Instale o Node.js antes de compilar.' }
    $javaCandidates = @($env:JAVA_HOME, 'D:\Projetos\AgendaBuild\jdk17', 'C:\Program Files\Android\Android Studio\jbr', 'D:\Program Files\Android\Android Studio\jbr')
    $javaRoot = $javaCandidates | Where-Object { $_ -and (Test-Path (Join-Path $_ 'bin\java.exe')) } | Select-Object -First 1
    if (-not $javaRoot) { throw 'Java nao encontrado. Configure JAVA_HOME com a pasta do JDK 17 ou superior.' }
    $env:JAVA_HOME = $javaRoot
    $env:Path = (Join-Path $javaRoot 'bin') + ';' + $env:Path
    $sdkCandidates = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, 'D:\Program Files\Android\Sdk', (Join-Path $env:LOCALAPPDATA 'Android\Sdk'))
    $sdkRoot = $sdkCandidates | Where-Object { $_ -and (Test-Path (Join-Path $_ 'platform-tools')) } | Select-Object -First 1
    if (-not $sdkRoot) { throw 'Android SDK nao encontrado. Configure ANDROID_HOME com a pasta do SDK.' }
    $env:ANDROID_HOME = $sdkRoot
    $env:ANDROID_SDK_ROOT = $sdkRoot
    if (Test-Path 'D:\Projetos\AgendaBuild\gradle') { $env:GRADLE_USER_HOME = 'D:\Projetos\AgendaBuild\gradle' }
    if (-not (Test-Path '.\node_modules\expo\package.json')) {
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependencias.' }
    }
    Write-Host 'Conferindo o TypeScript...'
    & npx.cmd tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw 'A compilacao foi interrompida pelos erros acima.' }
    Write-Host 'Preparando Android e icone...'
    & npx.cmd expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o Android.' }
    $localProperties = @('sdk.dir=' + $sdkRoot.Replace('\', '/'))
    $cmakeRoot = Join-Path $sdkRoot 'cmake\3.31.6'
    if (Test-Path $cmakeRoot) { $localProperties += 'cmake.dir=' + $cmakeRoot.Replace('\', '/') }
    $localProperties | Set-Content '.\android\local.properties' -Encoding ascii
    Write-Host 'Gerando APK para o seu celular. Aguarde concluir...'
    & '.\android\gradlew.bat' -p '.\android' "-Dorg.gradle.java.home=$javaRoot" '-PReactNativeArchitectures=arm64-v8a' '--max-workers=2' ':app:assembleRelease'
    if ($LASTEXITCODE -ne 0) { throw 'O Gradle falhou. Envie as ultimas linhas do erro.' }
    $apk = '.\android\app\build\outputs\apk\release\app-release.apk'
    if (-not (Test-Path $apk)) { throw 'A compilacao terminou sem gerar o APK esperado.' }
    New-Item -ItemType Directory -Path '.\APK' -Force | Out-Null
    Copy-Item $apk '.\APK\Contatos-1.0.1.apk' -Force
    Write-Host 'Pronto: APK\Contatos-1.0.1.apk' -ForegroundColor Green
    & explorer.exe (Join-Path $PSScriptRoot 'APK')
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
