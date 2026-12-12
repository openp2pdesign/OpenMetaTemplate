#!/bin/sh
# Counts each product's selectors in the generated UI CSS
# OMP: the platform clone (default: the current folder)
G=${OMP:-.}/app/client/lib/ui/ui.gen.css
printf '%s  bytes=%s  tpl:=%s omd:=%s zz:=%s  tplpanel=%s tpl-dz-panel=%s  themes:%s\n' "$1" "$(wc -c < $G | tr -d ' ')" \
  "$(grep -cF '.tpl\:' $G)" "$(grep -cF '.omd\:' $G)" "$(grep -cF '.zz\:' $G)" "$(grep -c tplpanel $G)" "$(grep -c 'tpl-dz-panel' $G)" \
  "$(grep -o 'data-theme="[a-z]*"' $G | sort -u | tr '\n' ' ')"
