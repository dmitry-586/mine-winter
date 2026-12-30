@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "MODE="
if /i "%~1"=="--no-shaders" set "MODE=--no-shaders"
if /i "%~1"=="--shaders" set "MODE=--shaders"
set "APP=WHITEOUT-Update.jar"
set "IN_APP_DIR="
set "JAVA_OK="
set "TRIED="
set "CHECK_ONLY="
if /i "%~1"=="--check" set "CHECK_ONLY=1"
echo [1/3] WHITEOUT - Checking installer files...
rem Use a relative JAR name because some Java launchers lose Unicode in arguments.
pushd "%~dp0"
if errorlevel 1 (
    echo Cannot access "%~dp0". Extract the ZIP to a writable folder.
    goto failed
)
set "IN_APP_DIR=1"
if not exist "%APP%" (
    echo File not found - "%~dp0%APP%".
    echo Run Update.cmd again to restore the installer.
    goto failed
)
type "%APP%" >nul
if errorlevel 1 (
    echo Cannot read "%~dp0%APP%".
    echo Check installer folder permissions and try again.
    goto failed
)

echo [2/3] Looking for Java to run the updater...
if defined JAVA_HOME (
    set "CANDIDATE=%JAVA_HOME%\bin\java.exe"
    call :probe
)
if defined JAVA_OK goto ready

rem The Minecraft runtime is normally outside PATH.
for /d %%R in ("%APPDATA%\.minecraft\runtime\java-runtime-*" "%APPDATA%\.minecraft\runtime\jre-*") do (
    for %%A in (windows-x64 windows-arm64 windows-x86) do (
        set "CANDIDATE=%%~fR\%%A\%%~nxR\bin\java.exe"
        call :probe
        if defined JAVA_OK goto ready
    )
)
for /d %%D in ("%APPDATA%\.tlauncher\jvms\*" "%APPDATA%\.tlauncher\jre*" "%APPDATA%\.tlauncher\starter\jre*" "%LOCALAPPDATA%\Programs\TLauncher\jre*" "%ProgramFiles%\TLauncher\jre*" "%ProgramFiles(x86)%\TLauncher\jre*" "%APPDATA%\.minecraft\runtime\*") do (
    set "CANDIDATE=%%~fD\bin\java.exe"
    call :probe
    if defined JAVA_OK goto ready
)
for /f "delims=" %%J in ('%SystemRoot%\System32\where.exe "$PATH:java.exe" 2^>nul') do (
    set "CANDIDATE=%%J"
    call :probe
    if defined JAVA_OK goto ready
)
for /d %%D in ("%ProgramFiles%\Java\*" "%ProgramFiles(x86)%\Java\*" "%ProgramFiles%\Eclipse Adoptium\*" "%ProgramFiles%\Microsoft\jdk-*" "%LOCALAPPDATA%\Programs\Eclipse Adoptium\*") do (
    set "CANDIDATE=%%~fD\bin\java.exe"
    call :probe
    if defined JAVA_OK goto ready
)
if defined TRIED (
    echo None of the Java installations could run the updater. See errors above.
    echo For java.dll errors, install Java 17 in an ASCII-only path and add it to PATH.
    echo Run Update.cmd again to verify the JAR.
) else (
    echo Could not find java.exe in Minecraft, TLauncher, installed JDKs or PATH.
)
echo Start Minecraft 1.20.1 once using TLauncher or install Java 17.
echo https://adoptium.net/temurin/releases/?os=windows^&version=17
goto failed

:probe
if not exist "%CANDIDATE%" exit /b 1
set "TRIED=1"
rem A Windows Java launcher may lose part of its own path when loading java.dll.
for %%F in ("%CANDIDATE%") do set "CANDIDATE=%%~fsF"
echo Checking "%CANDIDATE%"
"%CANDIDATE%" -Dfile.encoding=UTF-8 -jar "%APP%" --cli --java
if errorlevel 1 goto rejected
if not errorlevel 0 goto rejected
set "JAVA_OK=%CANDIDATE%"
exit /b 0

:rejected
echo Could not start the updater with "%CANDIDATE%". Trying the next one.
exit /b 1

:ready
echo [3/3] Checking Minecraft and write permissions...
if defined CHECK_ONLY (
    "%JAVA_OK%" -Dfile.encoding=UTF-8 -jar "%APP%" --cli --check
) else (
    "%JAVA_OK%" -Dfile.encoding=UTF-8 -jar "%APP%" %MODE%
)
if errorlevel 1 goto failed
if not errorlevel 0 goto failed
popd
exit /b 0

:failed
if defined IN_APP_DIR popd
echo.
echo WHITEOUT - Update failed. Save the error message above.
if not defined CHECK_ONLY pause
exit /b 1
