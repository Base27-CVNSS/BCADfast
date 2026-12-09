from pathlib import Path
import json
import os
import zipfile
from hashlib import sha256

def add_licenses(z, root, prefix):
    for f in root.iterdir():
        if f.is_file() and f.name.lower().startswith(("license","licence","copying","notice","copyright")):
            z.write(f, "licenses/" + prefix + "/" + f.name)

with zipfile.ZipFile("SoThua-Offline.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for name in ("manifest.json","index.html","open.js","style.css","app.js","cad_bg.wasm","34-vbhn.pdf"):
        archive.write(Path("extension")/name,name)
    archive.write("README.md","HUONG-DAN.md")
    archive.write("vendor/LICENSE","licenses/ezdgn/LICENSE")
    archive.write("vendor/src/ezdgn/_data/LICENSE.GDAL.txt","licenses/gdal-seed.txt")
    packages=json.loads(Path("package-lock.json").read_text())["packages"]
    for path,pkg in packages.items():
        if path and not pkg.get("dev") and Path(path).is_dir():
            add_licenses(archive,Path(path),Path(path).name)
    import tomllib
    crate_dir=Path(os.environ.get("CARGO_HOME", Path.home()/".cargo"))/"registry"/"src"
    for pkg in tomllib.loads(Path("core/Cargo.lock").read_text())["package"]:
        name=pkg["name"]+"-"+pkg["version"]
        for crate in crate_dir.glob("*/"+name): add_licenses(archive,crate,name)
    archive.writestr("licenses/JSTS.txt","JSTS by Björn Harrtell et al. Port of the JTS Topology Suite. Distributed under EDL-1.0 OR EPL-1.0.\nhttps://github.com/bjornharrtell/jsts\nhttps://www.eclipse.org/org/documents/edl-v10.php\n")
print(sha256(Path("SoThua-Offline.zip").read_bytes()).hexdigest())
