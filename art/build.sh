#!/bin/bash
# build.sh <scene> [scale]: model it, bake its light, compress it into public/stage. scale .1 is a quick draft.
set -e; R=$(cd "$(dirname "$0")" && pwd); n=$1; D=$R/../public/stage; mkdir -p "$D/tex" "$R/out"
PY=${PYTHON:-python3}
"$PY" "$R/scenes/$n.py" bake "${2:-1}"
"$PY" "$R/settle.py" "$R/out/${n}_raw.glb" "$R/out/${n}_set.glb"
npx --yes @gltf-transform/cli meshopt "$R/out/${n}_set.glb" "$D/$n.glb" --level medium
cp "$R/out/web/s/${n}".json "$R/out/web/s/${n}"_* "$D/"
for f in $("$PY" -c "import json;print(*{m['tex'] for m in json.load(open('$R/out/web/s/$n.json'))['mats'].values() if 'tex' in m})"); do cp "$R/out/web/tex/$f"_?.webp "$D/tex/" 2>/dev/null || true; done
"$PY" "$R/pivots.py" "$n" "$D"
