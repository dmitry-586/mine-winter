"""Build the portable double-click updater with JDK 17+ and Python 3."""
from pathlib import Path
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
    subprocess.run(["jar", "cfe", str(root / "WHITEOUT-Update.jar"), "Whiteout", "-C", tmp, "."], check=True)
