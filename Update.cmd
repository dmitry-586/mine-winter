@echo off
setlocal
set "APP=%~dp0WHITEOUT-Update.jar"
if exist "%JAVA_HOME%\bin\java.exe" (
  "%JAVA_HOME%\bin\java.exe" -jar "%APP%"
  goto done
)
where java.exe >nul 2>nul
if not errorlevel 1 (
  java.exe -jar "%APP%"
  goto done
)
for %%R in (java-runtime-gamma java-runtime-delta java-runtime-beta java-runtime-alpha jre-legacy) do (
  for %%A in (windows-x64 windows-arm64 windows-x86) do (
    if exist "%APPDATA%\.minecraft\runtime\%%R\%%A\%%R\bin\java.exe" (
      "%APPDATA%\.minecraft\runtime\%%R\%%A\%%R\bin\java.exe" -jar "%APP%"
      goto done
    )
  )
)
echo Install Java 17 and try again.
pause
exit /b 1
:done
if errorlevel 1 pause
