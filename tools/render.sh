#!/bin/sh
# Renders the scenery into src/assets. Needs a C compiler and ImageMagick. Takes about two minutes.
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
cc -O3 -march=native -ffast-math -pthread tools/place.c -o "$tmp/place" -lm
cc -O3 -march=native -ffast-math -pthread tools/room.c -o "$tmp/room" -lm
mkdir -p src/assets
one() {
  "$tmp/place" land "$1" 2400 "${SAMPLES:-4}" 5 "$tmp/$1"
  magick "$tmp/$1.pam" -quality 90 -define webp:method=6 -define webp:use-sharp-yuv=1 "src/assets/land-$1.webp"
  # A phone only ever sees the middle.
  magick "$tmp/$1.pam" -gravity center -crop 1440x0+0+0 +repage -quality 88 -define webp:method=6 -define webp:use-sharp-yuv=1 "src/assets/land-$1-phone.webp"
  # Only the part the lamps reach, with soft edges, so the page can switch them off.
  magick "$tmp/$1-lit.pam" -crop 900x320+783+247 +repage \
    \( -size 900x320 xc:black -fill white -draw 'rectangle 45,45 855,400' -blur 0x18 \) \
    \( -clone 0 -alpha extract \) \( -clone 1,2 -compose multiply -composite \) -delete 1,2 \
    -alpha off -compose copy_opacity -composite -quality 90 -define webp:use-sharp-yuv=1 "src/assets/lamps-$1.webp"
  magick "$tmp/$1.pam" -crop 620x380+330+20 +repage -resize 420x "src/assets/window-$1.webp"
}
cloud() {
  "$tmp/place" cloud "$1" 1000 6 1 "$tmp/cloud-$1"
  magick "$tmp/cloud-$1.pam" -quality 84 "src/assets/cloud-$1.webp"
}
room() {
  "$tmp/room" sit 1000 40 4 "$tmp/sit" & e=$!
  "$tmp/room" nap 1000 40 3 "$tmp/nap" & f=$!
  "$tmp/room" tail 1000 40 2 "$tmp/tail"; wait $e; wait $f
  "$tmp/room" room 1000 "${SAMPLES:-44}" 10 "$tmp/room"
  for k in night night-off dusk dusk-off; do
    magick "$tmp/room-$k.pam" -quality 86 -define webp:use-sharp-yuv=1 "src/assets/room-$k.webp"
    # sitting, tail and sleeping, side by side
    magick "$tmp/sit-$k.pam" "$tmp/tail-$k.pam" "$tmp/nap-$k.pam" -crop 300x300+117+272 +repage +append -quality 88 -define webp:use-sharp-yuv=1 "src/assets/cat-$k.webp"
  done
}
# "place" or "room" does only that one
if [ "$1" != room ]; then
  one night & a=$!; one dusk & b=$!; cloud night & c=$!; cloud dusk & d=$!
  wait $a; wait $b; wait $c; wait $d
fi
if [ "$1" != place ]; then room; fi
