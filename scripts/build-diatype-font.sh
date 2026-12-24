#!/bin/sh
# Rigenera i file web di ABC Diatype Widths Variable dal font completo (TTF):
#   src/app/fonts/ABCDiatypeWidthsVariable.woff2         tondo (slnt = 0)
#   src/app/fonts/ABCDiatypeWidthsVariable-Italic.woff2  corsivo originale (slnt = -12)
# Entrambi ridotti ai caratteri latini, con larghezza (wdth) e peso (wght) variabili.
# Due file separati: il corsivo si scarica solo nelle pagine che lo usano.
# Richiede: pip install fonttools brotli
# Uso: sh scripts/build-diatype-font.sh [percorso/del/ABCDiatype.ttf]
set -e
SRC="${1:-$HOME/Library/Fonts/ABCDiatype.ttf}"
DIR="src/app/fonts"
TMP="$(mktemp -d)"

python3 -m fontTools.subset "$SRC" \
  --unicodes="U+0000-017F,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2190-2195,U+2212,U+2215,U+FEFF,U+FFFD" \
  --layout-features='*' --output-file="$TMP/latin.ttf"

for pair in "0:ABCDiatypeWidthsVariable" "-12:ABCDiatypeWidthsVariable-Italic"; do
  SLNT="${pair%%:*}"; NAME="${pair#*:}"
  python3 -m fontTools.varLib.instancer "$TMP/latin.ttf" "slnt=$SLNT" -o "$TMP/$NAME.ttf"
  python3 -c "from fontTools.ttLib import TTFont; f=TTFont('$TMP/$NAME.ttf'); f.flavor='woff2'; f.save('$DIR/$NAME.woff2')"
done
rm -rf "$TMP"
ls -la "$DIR"/ABCDiatypeWidthsVariable*.woff2
