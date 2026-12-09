#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 bootstrap.py
cargo build --locked --manifest-path core/Cargo.toml --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir extension --out-name cad core/target/wasm32-unknown-unknown/release/cad_offline.wasm
npm ci
npm run bundle
node tests/geometry.mjs
python3 package_extension.py
