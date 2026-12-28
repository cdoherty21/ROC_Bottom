#!/bin/sh
# look.sh <key> <view>... : quick bake, then photographs from inside the game. One at a time per machine. Pictures: $ROC_OUT (default /tmp/look)/<key>/<view>.jpg
set -e; cd "$(dirname "$0")/../.."; K=$1; shift; O=${ROC_OUT:-/tmp/look}/$K; mkdir -p "$O" /tmp/look-bake-$K; export ROC_TMP=/tmp/look-bake-$K ROC_MAP=$(realpath .cloud/map)
exec 9>/tmp/look.lock; echo "waiting for my turn"; flock 9
python3 tools/photoreal/gamepack.py "$K" quick 2>&1 | grep -v neighbours | tail -4; [ $# -gt 1 ] && F="$O/v.jpg" || F="$O/v-$1.jpg"
timeout 560 node tools/cloud.mjs shot "$F" "$@" 2>&1 | tail -5
for v in "$@"; do mv -f "$O/v-$v.jpg" "$O/$v.jpg" && echo "$O/$v.jpg"; done
