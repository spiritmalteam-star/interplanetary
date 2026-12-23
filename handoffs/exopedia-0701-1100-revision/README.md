# Interplanetary · replacement artwork and profiles for CIV-0701–1100

This is a replacement package for the 400 existing civilisations. The catalogue stays at 1,050. Use the overlay below on a clean integration branch. Keep the archive out of the deployed site.

![Being, World, Life and Technology](preview.jpg)

Rows show 1052, 1053, 1054, 1055, 0705, 0761, 0852, 0980 and 1100. Each column represents one tab in the existing interface.

## Claude integration

From the root of a clean checkout containing the 1,050 entries, run

```sh
set -eu
work=$(mktemp -d)
git fetch origin agent/codex/exopedia-0701-1100-revision
git archive FETCH_HEAD handoffs/exopedia-0701-1100-revision | tar -x -C "$work"
python3 "$work/handoffs/exopedia-0701-1100-revision/stage.py" "$work/review"
echo "$work/review"
```

Review the output first. On your integration branch, apply it with `cp -R "$work/review/public/chronoscope/." public/chronoscope/`. Review the diff, check mobile and desktop navigation, all four tabs and chat context, and run project checks before publishing. Keep v001 files for rollback. If the script detects a conflict, reconcile the changed record with source.json before applying. No app code needs to change.

## Contents and verification

- profiles.json has the revised exopedia-v1 details. source.json holds the corresponding original details from e2efc109 for conflict checks.
- 400 different fictional quotations. Related civilisations use shared descriptive passages for common anatomy, architecture, technology and native life. Names, IDs and star systems are retained.
- Art.zip.00 through Art.zip.19 form a single ZIP with 1,600 distinct v002 WebPs. The staging script joins them in order and verifies each part against volumes.json. For manual review, run `cat Art.zip.[0-9][0-9] > /tmp/Art.zip` from this directory. SHA-256 is `da0f558081a67edd19c16645fdf019ba3ade23fcd542c47bf62d15dce669e2f3`.
- Illustrations were generated in sets using profile traits. CIV-1052–1055 use four-panel sheets. The remaining 396 use 16-panel sheets, approximately 384 × 256 per panel before trimming and scaling to the existing 768 × 512 size. Similar lineages and habitats share visual motifs. These are fictional interpretations.
- The isolated import test verified 400 replacements, 650 unchanged entries, consistent ordering, working detail indexes and four image references per revised profile. All images decoded at 768 × 512. Production and browser review are separate.
