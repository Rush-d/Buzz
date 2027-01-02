#!/usr/bin/env bash
# Rebuilds character models after editing the shapes here.
#   ./build.sh iris suit cap    only these parts (names: the G table in bake.py, and the faces in heads.py)
#   ./build.sh host             the presenter
# First time: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt   (Python 3.13)
set -euo pipefail
cd "$(dirname "$0")"
PY=.venv/bin/python
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
[ $# -gt 0 ] || { sed -n 2,5p "$0"; exit 1; }
parts=()
for p in "$@"; do if [ "$p" = host ]; then "$PY" host.py && "$PY" host.py -- head; else parts+=("$p"); fi; done
if [ ${#parts[@]} -gt 0 ]; then
  printf '%s\n' "${parts[@]}" | xargs -P "$(nproc)" -I{} "$PY" bake.py {}
  "$PY" pack.py "${parts[@]}"
fi
node ../check.mjs --fix
