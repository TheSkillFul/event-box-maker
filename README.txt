EVENT BOX MAKER
Design tool for Tanki Online event boxes, gold boxes, drop zones, tanks and paints.


START
  Double-click index.html. No installation needed.
  New here? Click "How to use" at the bottom of the side bar.
  To see every picture, 3D model and sound, open docs/asset-catalogue.html.


FOLDERS
  index.html               The app
  css/                     How the app looks
  js/                      How the app works
    box-maker.js             Boxes page and all boxes from the game
    editor.js                Editor for gold box, drop zones, flags, turrets, hulls,
                             paints and more items
    battle.js                Battle page: modes, enemies, controls
    guide.js                 The "How to use" lessons and the light/dark button
    language.js              Portuguese texts
    data/                    Lists of assets and the shapes the app draws
  assets/
    images/
      brand/                   LeTanki logo
      game-boxes/              Every box from the game, sorted by kind
      boxes/                   The 8 standard boxes
      box-extras/              Extra parts used on boxes
      drop-zones/              Gold, crystals, repair, damage, nitro, armor
      parachute/  flags/  nature/
      turrets/  hulls/         One folder per tank part, then per version
      items/                   Mines, flags, balls, overdrives,
                               falling objects
      paints/                  Sorted by kind: circuits, camo, holidays, flags...
      effects/  sky/  map/
    models/                  3D files (.glb): game boxes, turrets, hulls,
                             mines, drop zones,
                             parachute, flags and the battle map
    sounds/                  Sound effects (.mp3)
    fonts/                   Barlow, with its licence (free to use)
  docs/                    Asset catalogue and its previews
  offline/                 Copy of the images and sounds for double-click use


CHANGE A PICTURE OR SOUND
  1. Replace the file in assets/images or assets/sounds.
     Keep the same name, file type and picture size.
  2. Open offline/update-offline-copy.html and follow its 3 steps.
  On a website, step 2 is not needed.


3D MODELS
  The .glb files open in Blender, Windows 3D Viewer and most 3D programs.
  They are for use in other programs. The app draws from js/data/model-data.js,
  so changing a .glb file does not change the app.
  Turrets and hulls wear the standard green paint.


PUT IT ON A WEBSITE
  Upload the whole folder. The offline/ folder can be left out.


NOTE
  Fan project, not an official product. The game artwork, models and sounds
  belong to the makers of Tanki Online.
