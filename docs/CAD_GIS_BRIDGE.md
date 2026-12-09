# BCADfast ↔ GISCAD / QGIS / ArcGIS Pro / WebGIS

## Current implementation

`browser/cadgis-contract.js` is an ESM preflight checker for canonical
parcel FeatureCollections. See `browser/tests/cadgis-contract.mjs`.
The Python companion is in `Base27-CVNSS/GISCAD/src/omnicad/cadgis.py`.
Both validate closure, vertex count, area and stable parcel IDs, and require
explicit projected coordinate metadata (metres). They do **not** check
polygon self-intersections, ring orientation, mutual overlap or legal eligibility.
Before legal use, run GEOS/JSTS topology validation and qualified review.

## Recommended exchange

BCADpro proprietary DGN V7/V8 import (external installer) → carefully
verified coordinate system and CAD layers → GDAL/OGR or licensed adapter →
**GeoPackage** as the GIS interchange master → QGIS / ArcGIS Pro.
Convert to **EPSG:4326 GeoJSON** when sending to WebGIS (RFC 7946);
never label local projected coordinates as WGS84.

For exchanging DXF with the GISCAD/OmniCAD fork, export
geometry and attributes independently and compare drawings after reopening.
DGN V8 is **not** natively readable/writable by this JavaScript module.
Its correct CAD fidelity needs an installed and licensed capable engine,
such as ODA-enabled GDAL; V7 also has conversion limits.

## Six operational acceptance gates

| Process | Validate before final delivery |
| --- | --- |
| Trích lục / trích đo | Correct official template, number of vertices, coordinate table, legal signoff |
| Tách / hợp thửa | Adjacent geometries, no gaps/overlaps, area balance, lineage, local limits |
| Thuộc tính | Map ↔ parcel ID ↔ sheet number, save/reopen, provenance |
| PDF / print | A4/A3, accurate paper scale, printable extent, visual proof, duplex printer setting |
| Vẽ / sửa | Snap tolerance, valid closed topology, no self-intersections, then numbering |
| RTK / KMZ / Shapefile | Coordinate column order, VN-2000 zone or original CRS; KMZ geographic WGS84; re-open and compare |

```bash
cd browser
node tests/cadgis-contract.mjs
```

The functions do not produce legally approved cadastral forms or promise
lossless CAD format exchange. Retain original files and version history.
