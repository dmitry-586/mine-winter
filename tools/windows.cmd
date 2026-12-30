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
echo [1/3] WHITEOUT - проверяю файлы установщика...
rem Use a relative JAR name because some Java launchers lose Unicode in arguments.
pushd "%~dp0"
if errorlevel 1 (
    echo Нет доступа к папке "%~dp0". Распакуй ZIP в доступную папку.
    goto failed
)
set "IN_APP_DIR=1"
if not exist "%APP%" (
    echo Не найден "%~dp0%APP%".
    echo Повтори запуск Update.cmd, чтобы восстановить установщик.
    goto failed
)
type "%APP%" >nul
if errorlevel 1 (
    echo Нет доступа к "%~dp0%APP%".
    echo Проверь доступ к папке установщика и повтори запуск.
    goto failed
)

echo [2/3] Ищу рабочую Java для обновлятора...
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
    echo Ни одна найденная Java не смогла открыть обновлятор. Причины указаны выше.
    echo Если видишь java.dll, установи Java 17 в папку без кириллицы и добавь её в PATH.
    echo Повтори запуск Update.cmd, чтобы проверить целостность JAR.
) else (
    echo Не нашёл java.exe в папках Minecraft, TLauncher, установленных JDK и PATH.
)
echo Запусти Minecraft 1.20.1 через TLauncher один раз или установи Java 17.
echo https://adoptium.net/temurin/releases/?os=windows^&version=17
goto failed

:probe
if not exist "%CANDIDATE%" exit /b 1
set "TRIED=1"
rem A Windows Java launcher may lose part of its own path when loading java.dll.
for %%F in ("%CANDIDATE%") do set "CANDIDATE=%%~fsF"
echo Проверяю "%CANDIDATE%"
"%CANDIDATE%" -Dfile.encoding=UTF-8 -jar "%APP%" --cli --java
if errorlevel 1 goto rejected
if not errorlevel 0 goto rejected
set "JAVA_OK=%CANDIDATE%"
exit /b 0

:rejected
echo Не удалось запустить обновлятор через "%CANDIDATE%". Проверяю следующий вариант.
exit /b 1

:ready
echo [3/3] Проверяю Minecraft и права на запись...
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
echo WHITEOUT - запуск не завершён. Сохрани текст ошибки выше.
if not defined CHECK_ONLY pause
exit /b 1
