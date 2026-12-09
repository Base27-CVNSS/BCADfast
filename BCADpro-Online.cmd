@echo off
setlocal
set "BCAD_SCRIPT=%~f0"
powershell.exe -NoProfile -Command "$s=[IO.File]::ReadAllText($env:BCAD_SCRIPT); & ([ScriptBlock]::Create($s.Substring($s.LastIndexOf('# BEGIN POWERSHELL')+18)))"
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
# BEGIN POWERSHELL
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$work = $null
try {
    $base = 'https://github.com/Base27-CVNSS/BCADfast/releases'
    $release = Invoke-RestMethod "$base/latest/download/release.json"
    if ($release.product -ne 'BCADpro' -or $release.version -notmatch '^\d+(\.\d+){3}$' -or $release.sha256 -notmatch '^[0-9a-fA-F]{64}$' -or [long]$release.size -le 0) {
        throw 'Thong tin phat hanh khong hop le.'
    }
    Write-Host ("BCADpro {0} - {1:N1} MB" -f $release.version, ($release.size / 1MB))
    if ((Read-Host 'Tai va mo bo cai? [Y/N]') -ne 'Y') { exit 0 }
    $work = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
    [void](New-Item -ItemType Directory -Path $work)
    $file = Join-Path $work 'BCADpro-Setup-latest.exe'
    $url = "$base/download/v$($release.version)/BCADpro-Setup-latest.exe"
    (New-Object Net.WebClient).DownloadFile($url, $file)
    if ((Get-Item $file).Length -ne $release.size -or (Get-FileHash $file -Algorithm SHA256).Hash -ne $release.sha256) {
        throw 'Bo cai khong khop voi ban phat hanh. Vui long tai lai.'
    }
    $process = Start-Process -FilePath $file -Wait -PassThru
    exit $process.ExitCode
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    if ($work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}
