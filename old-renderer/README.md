# Gen 1 area overview map generator

Final version, last edited 2026-03-08 (bold trainer arrow numbers).

    pip install pillow numpy
    python3 area_overview.py "Route 25"        # Red map
    python3 area_overview.py "Route 25" --yellow
    python3 area_overview.py --list

Put these in the repo root (the folder above this one) first: pokemon_red.gb, pokemon_blue.gb, pokemon_yellow.gb,
and the pret disassemblies pokered/, pokered_ref/ and pokeyellow/. None of them are in git. See "Inputs for a data build" in ../shinxmap/README.md.
Output goes to comparisons/, where a few finished maps are kept as examples.
overworld.py joins all outdoor maps into one image: comparisons/overworld_blue.png.
Text uses the DejaVu Sans Mono system font.

Known bug: gym leaders get a line-of-sight beam, but e.g. Erika only battles when talked to.

The build in ../shinxmap imports this tool and reads the fonts in fonts/ (SIL Open Font License, one text per font beside it).
