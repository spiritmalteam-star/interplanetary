# Exopedia · CIV-0301 to CIV-0700

Claude handoff for Interplanetary. Staging only, based on main at 221f9124. Keep this large archive off the production branch. Fetch this branch and copy this handoff folder outside the deployment tree. From the root of a clean integration checkout run the script with an unused destination, for example

```sh
python3 /tmp/exopedia-400/stage.py /tmp/exopedia-review
```

The script reconstructs one ZIP from 17 ordered pieces in a temporary file, verifies SHA-256, checks for conflicts and writes only a review overlay. To inspect the raw package separately, run `cat Exopedia-400.zip.[0-9][0-9] > /tmp/Exopedia-400.zip` from this folder. SHA-256 is `8924b638016a998266864b1900b4ceec2bb0dafbc4cabec2e3d3f9a02ac7450a`.

## Review

The ZIP holds profiles.json with 400 exopedia-v1 rows and their detail records plus 1,600 768×512 WebP files. The active deck has 250 records. With this addition it reaches 650. Retain existing gaps. The staging test used the actual deck and chunk 007, kept that chunk intact and created chunks 008–017. Inspect any conflicts against current main. Review and apply the generated public/chronoscope overlay on your integration branch. Avoid rebuilding from the legacy index. Check the swipe deck, all four views, detail loading and voice context on mobile and desktop. Run project checks before release. No runtime changes or deployment here.

These are fictional catalogue civilisations newly illustrated for the deck. Records 301–320 already have Chronoscope details. The other 380 are converted from public/codex/details, preserving original catalogue lore, including repeated quotations and some formulaic descriptions. Two names recur under different stars and IDs. Keep IDs as keys and display stars to disambiguate Aethelion Ascendancy (0128/0393) and Glieselion Mechanists (0017/0473).

## Artwork

Columns show Being, World, Life and Technology. Rows show 0301, 0302, 0303, 0306, 0356, 0457, 0555 and 0603.

![Eight sample civilisations](preview.jpg)

Original stylised 3D illustrations over nine generated environments. Shared models follow eight morphology groups, six architectural styles, six biota groups and seven device families. Camera angles, position, palette and details vary. The artwork is interpretive and visibly different from some earlier painted plates. Check visual fit before publishing. File uniqueness was tested by hash, with visual sampling only.
