"""Chromium extension smoke test on an offline browser context."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import hashlib
import zipfile
from playwright.sync_api import sync_playwright

with sync_playwright() as p, TemporaryDirectory() as tmp:
    extension = Path(tmp) / "unpacked"
    with zipfile.ZipFile("SoThua-Offline.zip") as package:
        package.extractall(extension)
    if installer := os.environ.get("BCAD_FIXTURE_INSTALLER"):
        with open(installer, "rb") as src:
            assert hashlib.file_digest(src, "sha256").hexdigest() == "81a0137629a7ce06fbcc6eab2a79a4e21e3b273b9d455d83377eec39eeb103aa"
        with zipfile.ZipFile(installer) as archive:
            for key, suffix in [("BCAD_V7", r"v7\smalltest.dgn"), ("BCAD_V8", r"HSKT\Templates\BAO-HSKT-TT26.dgn")]:
                fixture = Path(tmp) / (key + ".dgn")
                fixture.write_bytes(archive.read(next(n for n in archive.namelist() if n.endswith(suffix))))
                os.environ[key] = str(fixture)
    ctx = p.chromium.launch_persistent_context(Path(tmp) / "profile", channel="chromium", headless=True,
        ignore_default_args=["--disable-extensions"],
        args=[f"--disable-extensions-except={extension}", f"--load-extension={extension}"])
    worker = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
    page = ctx.new_page()
    ctx.set_offline(True)
    page.goto(worker.url.rsplit("/", 1)[0] + "/index.html")
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Mở DGN')")
    page.on("dialog", lambda d: d.accept("1") if d.type == "prompt" else d.accept())
    for var in ("BCAD_V7", "BCAD_V8"):
        if os.environ.get(var):
            page.locator("#file").set_input_files(os.environ[var])
            page.wait_for_function("(family) => document.querySelector('#status').textContent.startsWith(family)", arg=var.split("_")[1])
            assert page.locator("#items option").count() > 0
    page.click("#example")
    page.select_option("#items", ["0", "1"])
    page.click("#merge")
    assert page.locator("#items option").count() == 1, page.locator("#status").inner_text()
    page.select_option("#items", "0")
    page.click("#byArea")
    assert page.locator("#items option").count() == 2, page.locator("#status").inner_text()
    page.select_option("#items", "0")
    page.evaluate("window.print = () => {}")
    page.click("#print")
    assert page.locator("#sheet table tbody tr").count() >= 3
    for button in ["csv", "dgn", "save", "shp", "kmz"]:
        if button in ("shp", "kmz"):
            page.fill("#crs", "EPSG:3857")
        with page.expect_download(timeout=10000) as event:
            page.click("#" + button)
        path = Path(tmp) / event.value.suggested_filename
        event.value.save_as(path)
        assert path.stat().st_size > 0
    page.locator("#file").set_input_files(Path(tmp) / "hinh-hoc-v7.dgn")
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('V7')")
    assert page.locator("#items option").count() == 2
    ctx.close()
