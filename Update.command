#!/bin/sh
set -eu
app="$(dirname "$0")/WHITEOUT-Update.jar"
for j in "$HOME/Library/Application Support/minecraft/runtime/"java-runtime-*/osx*/java-runtime-*/jre.bundle/Contents/Home/bin/java \
         "/Library/Java/JavaVirtualMachines/"*/Contents/Home/bin/java /usr/bin/java; do
    if [ -x "$j" ]; then exec "$j" -jar "$app" "$@"; fi
done
echo "Установи Java 17 и повтори запуск."
exit 1
