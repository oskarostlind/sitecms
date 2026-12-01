#!/usr/bin/env bash
# Publicerar paketkatalogerna i $PACKAGES (mellanslagsseparerade, redan i
# beroendeordning från publish-order.mjs) — ett i taget: vänta på beroendena
# på npm, typkontroll, test, npm publish.
#
# Misslyckas ett paket hoppas bara de paket över som beror på det (direkt eller
# indirekt, se `publish-order.mjs --blocked-by`); oberoende paket publiceras
# ändå. Jobbet avslutas med exit 1 om något paket inte publicerades.
#
# Körs av .github/workflows/publish-packages.yml (i packages/, med NODE_AUTH_TOKEN).
# NPM_PUBLISH_FLAGS ersätter "--access public --provenance" (tester).
set -uo pipefail
cd "$(dirname "$0")/.."

read -r -a flags <<< "${NPM_PUBLISH_FLAGS:---access public --provenance}"
failed=()
published=()
for dir in ${PACKAGES:-}; do
  blocked=$(node scripts/publish-order.mjs --blocked-by "$dir" ${failed[@]+"${failed[@]}"})
  if [ -n "$blocked" ]; then
    echo "::error::Hoppar över $dir: beror på $(echo $blocked) som inte publicerades."
    failed+=("$dir")
    continue
  fi
  echo "::group::$dir"
  if node scripts/publish-order.mjs --wait-deps "$dir" &&
    (cd "$dir" && npm run typecheck && npm test && npm publish "${flags[@]}"); then
    published+=("$dir")
  else
    echo "::error::$dir kunde inte publiceras (se loggen ovan)."
    failed+=("$dir")
  fi
  echo "::endgroup::"
done

echo "Publicerade: ${published[*]:-inga}"
if [ ${#failed[@]} -gt 0 ]; then
  echo "Inte publicerade: ${failed[*]}"
  exit 1
fi
