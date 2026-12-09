"""Download and verify MIT-licensed ezdgn source at build time only."""
import hashlib
import io
from pathlib import Path
import tarfile
import urllib.request

root = Path(__file__).resolve().parent
digest = "6c493299eba6a80400f3bd56f5ee0747a7ab3bb7b1b65a15280547f9151b0fa6"
data = urllib.request.urlopen("https://files.pythonhosted.org/packages/61/37/7c5c1b72aeb42e57a6555670b620c4df61dafbb6c44523fa1896eea7e88a/ezdgn-0.2.4.tar.gz", timeout=120).read()
assert hashlib.sha256(data).hexdigest() == digest
with tarfile.open(fileobj=io.BytesIO(data)) as archive:
    for item in archive:
        path = Path(*Path(item.name).parts[1:])
        if item.isfile() and ".." not in path.parts and not path.is_absolute():
            dest = root / "vendor" / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(archive.extractfile(item).read())

# Keep the ministry's complete signed document intact, including its appendices.
forms = urllib.request.urlopen("https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/8/34-vbhn-bnnmt.pdf",timeout=120).read()
if hashlib.sha256(forms).hexdigest() != "f5359fc7464c668f2b955e44fed7956b10df8d0b737194172bdfe86b7c9eae85":
    raise ValueError("Bản VBHN tải về khác bản đã đối chiếu")
(root/"extension"/"34-vbhn.pdf").write_bytes(forms)
