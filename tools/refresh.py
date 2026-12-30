"""Refresh the mod list from a tested TLauncher profile. Never copy player data."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.parse import quote

pack = Path(__file__).resolve().parents[1] / "pack"
profile = Path(sys.argv[1]).expanduser().resolve()
meta = "TLauncherAdditional.json"
current = json.loads((pack / meta).read_text(encoding="utf-8"))
incoming = json.loads((profile / meta).read_text(encoding="utf-8"))["modpack"]
version = incoming["version"]
if incoming["name"] != "WHITEOUT" or version["gameVersionDTO"]["name"] != "1.20.1" or version["forgeVersionDTO"]["name"] != "47.4.10":
    sys.exit("Нужен профиль WHITEOUT 1.20.1, Forge 47.4.10")
# Oculus and the patcher are optional client files, never part of the shared mod list.
graphics = {line.split("\t")[0] for line in (pack / "graphics.tsv").read_text(encoding="utf-8").splitlines()}
mods = [m for m in version["mods"] if m["version"]["metadata"]["path"] not in graphics]
actual = {"mods/" + p.name for p in (profile / "mods").glob("*.jar")} - graphics - {"mods/whiteout-slots.jar"}
expected = {m["version"]["metadata"]["path"] for m in mods}
if not actual or expected != actual or len(expected) != len(mods):
    sys.exit(f"Проверь список модов TLauncher и папку mods. Расхождение {actual ^ expected}")
client = json.loads((pack / "WHITEOUT.json").read_text(encoding="utf-8"))["downloads"]["client"]
rows = {}
# Keep verified CDN links when the profile still uses the same binary.
prior = {sha: url for _, _, sha, url in
         (line.split("\t") for line in (pack / "downloads.tsv").read_text(encoding="utf-8").splitlines())}

def add(path, info, url):
    data = (profile / path).read_bytes()
    if len(data) != info["size"] or hashlib.sha1(data).hexdigest() != info["sha1"]:
        sys.exit("Файл не совпадает с метаданными " + path)
    digest = hashlib.sha256(data).hexdigest()
    rows[path] = f"{path}\t{len(data)}\t{digest}\t{prior.get(digest, url)}\n"

add("WHITEOUT.jar", client, client["url"])
for mod in mods:
    v = mod["version"]
    info = v["metadata"]
    name, url = info["path"], info["url"]
    if url.startswith("/mods/") and v["id"] > 0:
        a, b = divmod(v["id"], 1000)
        url = f"https://mediafilez.forgecdn.net/files/{a}/{b}/{quote(Path(name).name)}"
    if not url.startswith(("https://mediafilez.forgecdn.net/files/", "https://cdn.modrinth.com/data/")):
        sys.exit("Проверь ссылку " + name)
    add(name, info, url)
current["modpack"]["version"]["mods"] = mods
(pack / "downloads.tsv").write_bytes("".join(rows[p] for p in sorted(rows)).encode())
(pack / meta).write_bytes((json.dumps(current, ensure_ascii=False, indent=2) + "\n").encode())
print(f"Модов в сборке — {len(mods)}. Проверь изменения перед публикацией.")
