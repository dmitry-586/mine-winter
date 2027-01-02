"""Build the portable double-click updater with JDK 17+ and Python 3."""
from pathlib import Path
import hashlib
import os
import sys
import tempfile
import zipfile
import subprocess

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["javac", "-encoding", "UTF-8", "--release", "8", "-d", tmp,
                    str(root / "tools/Whiteout.java")], check=True)
    with zipfile.ZipFile(Path(tmp) / "bootstrap.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for path in sorted((root / "pack").rglob("*")):
            if path.is_file() and not path.name.startswith("."):
                z.write(path, "mine-winter-main/" + path.relative_to(root).as_posix())
    # Compile against the pinned local dependencies. Keep the compatibility
    # mod inside the installer so a pack archive still cannot supply JAR files.
    home = Path.home()
    default = (home / "Library/Application Support/minecraft" if sys.platform == "darwin" else
               Path(os.getenv("APPDATA", home)) / ".minecraft")
    game = Path(os.getenv("WHITEOUT_GAME_DIR", default))
    mixin = game / "libraries/org/spongepowered/mixin/0.8.5/mixin-0.8.5.jar"
    api = game / "libraries/net/minecraftforge/mergetool/1.1.5/mergetool-1.1.5-api.jar"
    tiny = game / "versions/WHITEOUT/mods/tinyinv-1.20.1-1.1.0.1.jar"
    exhausted = tiny.parent / "exhausted-2.0.3-1.20.1.jar"
    tacz = tiny.parent / "tacz-forge-1.20.1-1.2.0-hotfix2.jar"
    torches = tiny.parent / "hardcore_torches-1.20.1-v.jar"
    libs = game / "libraries"
    client = libs / "net/minecraft/client/1.20.1-20230612.114412/client-1.20.1-20230612.114412-srg.jar"
    forge = libs / "net/minecraftforge/forge/1.20.1-47.4.10/forge-1.20.1-47.4.10-universal.jar"
    brigadier = libs / "com/mojang/brigadier/1.1.8/brigadier-1.1.8.jar"
    core = libs / "net/minecraftforge/fmlcore/1.20.1-47.4.10/fmlcore-1.20.1-47.4.10.jar"
    bus = libs / "net/minecraftforge/eventbus/6.0.5/eventbus-6.0.5.jar"
    animations = tiny.parent / "SmoothPlayerAnimations_Forge_1.20.1_2.1.0.jar"
    shield = tiny.parent / "capshield-1.20.1.jar"
    gecko = tiny.parent / "geckolib-forge-1.20.1-4.8.6.jar"
    gson = libs / "com/google/code/gson/gson/2.10/gson-2.10.jar"
    joml = libs / "org/joml/joml/1.10.5/joml-1.10.5.jar"
    src = root / "tools/slots"
    with tempfile.TemporaryDirectory() as classes:
        subprocess.run(["javac", "-encoding", "UTF-8", "-proc:none", "--release", "17", "-cp", os.pathsep.join(map(str, (mixin, api, tiny, exhausted, torches, animations, shield, gecko, gson, joml, tacz, client, forge, core, bus, brigadier))),
                        "-d", classes, *sorted(map(str, src.glob("*.java")))], check=True)
        with zipfile.ZipFile(Path(tmp) / "whiteout-slots.jar", "w", zipfile.ZIP_DEFLATED) as z:
            def entry(name, content):
                z.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED)

            entry("META-INF/MANIFEST.MF", "Manifest-Version: 1.0\r\nMixinConfigs: whiteout_slots.mixins.json\r\n\r\n")
            # Use the same defaults when a player presses Reset in Controls.
            bindings = (root / "pack/options.txt").read_text().splitlines()
            entry("whiteout-keys.properties", "\n".join(row[4:] for row in bindings if row.startswith("key_")))
            for name in ("META-INF/mods.toml", "whiteout_slots.mixins.json", "pack.mcmeta"):
                entry(name, (src / name).read_bytes())
            for path in sorted(Path(classes).rglob("*.class")):
                entry(path.relative_to(classes).as_posix(), path.read_bytes())
    (Path(tmp) / "previous-options.txt").write_bytes((root / "tools/previous-options.txt").read_bytes())
    launcher = (root / "tools/windows.cmd").read_text(encoding="utf-8")
    (Path(tmp) / "windows.cmd").write_bytes(launcher.replace("\n", "\r\n").encode())
    subprocess.run(["jar", "cfe", str(root / "WHITEOUT-Update.jar"), "Whiteout", "-C", tmp, "."], check=True)

jar = root / "WHITEOUT-Update.jar"
(root / "installer.sha256").write_text(hashlib.sha256(jar.read_bytes()).hexdigest() + "\n", encoding="ascii")
