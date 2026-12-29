"""Build the portable double-click updater with JDK 17+ and Python 3."""
from pathlib import Path
import hashlib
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
    launcher = (root / "tools/windows.cmd").read_text(encoding="utf-8")
    (Path(tmp) / "windows.cmd").write_bytes(launcher.replace("\n", "\r\n").encode())
    subprocess.run(["jar", "cfe", str(root / "WHITEOUT-Update.jar"), "Whiteout", "-C", tmp, "."], check=True)

jar = root / "WHITEOUT-Update.jar"
(root / "installer.sha256").write_text(hashlib.sha256(jar.read_bytes()).hexdigest() + "\n", encoding="ascii")
