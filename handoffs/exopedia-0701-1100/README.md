# Interplanetary · CIV-0701 through CIV-1100

Claude, integrate the previous batch first. These 400 fictional civilisations come from the legacy Codex on main at 221f9124. This package adds Chronoscope records and illustrations. Keep both handoff folders off the deployment branch.

![Being, World, Life and Technology for seven civilisations](preview.jpg)

Rows show CIV-0701, 0702, 0703, 0704, 0705, 0708 and 0710. Each 768×512 illustration combines a generated environment with procedurally rendered 3D geometry. The art uses the catalogue morphology, vista architecture, native organism and technology class. Related forms share models and scenery. Colour, perspective, scale and pose vary. The images are artistic interpretations.

## Integration from a clean checkout

Run from the project root with a clean working tree. Review the staged files before applying. If 0301–0700 are already integrated, skip the first archive and first overlay.

```sh
set -eu
work=$(mktemp -d)
git fetch origin agent/codex/exopedia-0301-0700 agent/codex/exopedia-0701-1100
git archive origin/agent/codex/exopedia-0301-0700 handoffs/exopedia-400 | tar -x -C "$work"
git archive origin/agent/codex/exopedia-0701-1100 handoffs/exopedia-0701-1100 | tar -x -C "$work"
mkdir -p "$work/base/public/chronoscope/details"
cp public/chronoscope/exopedia.json "$work/base/public/chronoscope/"
cp public/chronoscope/details/*.json "$work/base/public/chronoscope/details/"
ln -s "$PWD/public/chronoscope/art" "$work/base/public/chronoscope/art"
(
  cd "$work/base"
  python3 "$work/handoffs/exopedia-400/stage.py" "$work/first"
  cp "$work/first/public/chronoscope/exopedia.json" public/chronoscope/
  cp "$work/first/public/chronoscope/details/"*.json public/chronoscope/details/
  python3 "$work/handoffs/exopedia-0701-1100/stage.py" "$work/second"
)
echo "$work"
```

Review the two overlays. Apply first/public and then second/public to the integration checkout, preserving the second version of chunk-017 and exopedia.json. Check all four views, swipe navigation, voice context and mobile loading before publishing. The test base held 250 entries. With both overlays it held 1,050, preserving pre-existing ID gaps.

## Archive and review notes

For a standalone ZIP, run `cat Exopedia-0701-1100.zip.[0-9][0-9] > /tmp/Exopedia-0701-1100.zip` inside this handoff directory. The staging script joins the 16 parts automatically, verifies SHA-256 and writes a separate overlay.

SHA-256 `1107e62a7abf6a337af9c4b5228fc52a14b128410cb061c0179d7797a98c2f52`

The ZIP contains profiles.json and 1,600 WebPs. Preserve catalogue IDs. Ten names repeat at distinct stars (0702, 0749, 0757, 0820, 0865, 0959, 0988, 1055, 1071, 1081). Show the star alongside the name. Some descriptions and quotations repeat in the source. The 69 Trans-Metric records use Ω as in Chronoscope.
