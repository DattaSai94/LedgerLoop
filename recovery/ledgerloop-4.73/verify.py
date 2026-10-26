"""Verify the recovery snapshot without modifying it or contacting production."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile


def digest(data):
    return hashlib.sha256(data).hexdigest()


root = Path(__file__).resolve().parent
manifest = json.loads((root / "manifest.json").read_text())
entries = {entry["path"]: entry for entry in manifest["entries"]}
preserved = set(manifest["preservedEntries"])
actual = {p.relative_to(root).as_posix() for p in (root / "assets").rglob("*") if p.is_file()}
assert actual == preserved, "Recovered asset inventory differs"
for name in preserved:
    data = (root / name).read_bytes()
    assert len(data) == entries[name]["size"], f"Size mismatch: {name}"
    assert digest(data) == entries[name]["sha256"], f"Content mismatch: {name}"
provenance = json.loads((root / "firebase/provenance.json").read_text())
assert digest((root / "firebase/firestore.rules").read_bytes()) == provenance["sha256"], "Live-rule snapshot changed"
print(f"Verified {len(preserved)} original assets and the captured live-rule digest")
if len(sys.argv) > 1:
    apk = Path(sys.argv[1])
    assert apk.stat().st_size == manifest["apk"]["size"], "APK size mismatch"
    assert digest(apk.read_bytes()) == manifest["apk"]["sha256"], "APK content mismatch"
    with zipfile.ZipFile(apk) as archive:
        assert set(archive.namelist()) == set(entries), "APK entry inventory differs"
        for name, entry in entries.items():
            data = archive.read(name)
            assert len(data) == entry["size"] and digest(data) == entry["sha256"], f"APK entry differs: {name}"
    print(f"Verified original APK and all {len(entries)} entry hashes")
