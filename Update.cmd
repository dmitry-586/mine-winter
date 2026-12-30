@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "MODE="
if /i "%~1"=="--no-shaders" set "MODE=--no-shaders"
if /i "%~1"=="--shaders" set "MODE=--shaders"
title WHITEOUT
echo WHITEOUT - проверяю обновления установщика...
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "WROOT=%LOCALAPPDATA%\WHITEOUT\installer"
set "BUNDLE=%~dp0WHITEOUT-Update.jar"
if not exist "%PS%" (
    echo Не найден Windows PowerShell.
    goto failed
)
"%PS%" -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; $root=$env:WROOT; $base='https://raw.githubusercontent.com/dmitry-586/mine-winter/main/';" ^
  "Add-Type -AssemblyName System.IO.Compression.FileSystem; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12;" ^
  "$null=[IO.Directory]::CreateDirectory($root); $active=Join-Path $root 'active.txt'; $name='WHITEOUT-Update.jar';" ^
  "function Valid($file,$id) {" ^
  " if (![IO.File]::Exists($file)) { return $false };" ^
  " $sha=[Security.Cryptography.SHA256]::Create(); $stream=[IO.File]::OpenRead($file);" ^
  " try { [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','') -eq $id } finally { $stream.Dispose(); $sha.Dispose() }" ^
  "}" ^
  "function Install($id) {" ^
  " if ($id -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid installer checksum' };" ^
  " $dir=Join-Path $root $id; $jar=Join-Path $dir $name;" ^
  " if (!(Valid $jar $id)) {" ^
  "   $tmp=Join-Path $root ([guid]::NewGuid().ToString()); $null=[IO.Directory]::CreateDirectory($tmp);" ^
  "   try { $file=Join-Path $tmp $name;" ^
  "     if (Valid $env:BUNDLE $id) { [IO.File]::Copy($env:BUNDLE,$file) } else { $web.DownloadFile($base+$name+'?v='+$id,$file) };" ^
  "     if (!(Valid $file $id)) { throw 'Installer SHA-256 mismatch' };" ^
  "     $null=[IO.Directory]::CreateDirectory($dir); Move-Item -LiteralPath $file -Destination $jar -Force;" ^
  "   } finally { Remove-Item -LiteralPath $tmp -Recurse -Force };" ^
  " };" ^
  " $zip=[IO.Compression.ZipFile]::OpenRead($jar);" ^
  " try { $entry=$zip.GetEntry('windows.cmd'); if (!$entry -or !$zip.GetEntry('Whiteout.class')) { throw 'Incomplete installer' };" ^
  "   $launcher=Join-Path $dir 'windows.cmd'; [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$launcher,$true);" ^
  " } finally { $zip.Dispose() };" ^
  "}" ^
  "$web=New-Object Net.WebClient; $web.Headers['User-Agent']='WHITEOUT';" ^
  "try { $id=$web.DownloadString($base+'installer.sha256?t='+[DateTime]::UtcNow.Ticks).Trim(); Install $id;" ^
  " if (!(Test-Path -LiteralPath $active) -or [IO.File]::ReadAllText($active) -ne $id) {" ^
  "   $next=Join-Path $root ([guid]::NewGuid().ToString()); [IO.File]::WriteAllText($next,$id);" ^
  "   if (Test-Path -LiteralPath $active) { [IO.File]::Replace($next,$active,($active+'.bak')) } else { [IO.File]::Move($next,$active) }" ^
  " }" ^
  "} catch { Write-Warning $_.Exception.Message; if (!(Test-Path -LiteralPath $active)) { throw }; $id=[IO.File]::ReadAllText($active); Install $id; Write-Warning 'GitHub недоступен или обновление повреждено. Запускаю сохранённую версию.' }"
if errorlevel 1 goto failed
set "VERSION="
set /p "VERSION="<"%WROOT%\active.txt"
if not defined VERSION goto failed
pushd "%WROOT%\%VERSION%"
if errorlevel 1 goto failed
if /i "%~1"=="--check" (
    call .\windows.cmd --check
) else (
    call .\windows.cmd %MODE%
)
set "RESULT=%ERRORLEVEL%"
popd
exit /b %RESULT%

:failed
echo Не удалось получить установщик. Проверь интернет и доступ к папке "%WROOT%".
if /i not "%~1"=="--check" pause
exit /b 1
