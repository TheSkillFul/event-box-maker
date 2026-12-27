# Event Box Maker

Design tool for Tanki Online event boxes, gold boxes, drop zones, tanks and paints. It runs in the browser, in English and Portuguese. Designs are saved only in the browser of the person who made them.

New here? Open the app and click **How to use** in the side bar.

## Design your own tank

Open **Paints** and click **Design my own tank**. Give it a name and save it. Everything can be undone.

- **Theme**: ready looks for Carnival, Halloween, Christmas, New Year and other events. Tick what a theme may change. Designs you saved work as themes too.
- **Paint, Frame, Metal, Look**: your own picture or colour, the metal frame, the metal parts and the wear.
- **Objects**: 3D things on the tank. Drag them in the 3D view, or use the sliders to move, turn, resize and stretch. Each one can be replaced, copied, coloured, hidden, locked or deleted.
- **Trees**: change, decorate, replace or remove the tree and the two bushes of the battle map (tree-05, tree-12 and tree-18).
- **Card**: the garage picture. Remove the paint can, put your own picture in its place, and move or resize everything.

### Posters and videos

Open **Posters and videos**, or click **Make a poster or a video** in the Final picture window. Your tank stands in a 3D scene with all its paint, metal and objects.

- **Event**: one click makes a whole scene (New Year, Christmas, Halloween, Carnival and more).
- **Scene, Lighting, Effects**: sky, landscape, ground, your own background, light, fireworks, snow, confetti and more.
- **Text, Objects, Camera**: drag words, objects and the camera in the picture.
- **Save**: picture (PNG or JPG, up to double size), MP4 video, GIF, or a Blender scene. Videos have no sound. Chrome and Edge make the best videos.
- **Blender scene**: unpack the zip, open `make-scene.py` in Blender under Scripting, run it and press F12.

### Work with Blender

1. In **Objects**, click **Download for Blender**.
2. In Blender: File, Import, glTF 2.0. Move, change, add or delete objects. Leave the names of the tank and the objects as they are.
3. File, Export, glTF 2.0, with the format glTF Binary (.glb) and Compression off.
4. Back on the page, click **Open a 3D file**.

Any other .glb, .gltf, .obj or .stl file is added as a new object, up to 300,000 triangles. The shape of the tank itself does not change.

**Save to a file** makes a file you can send to someone else, who opens it with the button for opening a file on the same page.

## Use it without internet

Click **Code**, then **Download ZIP**. Unzip it and double-click `index.html`.

## Folders

`README.txt` lists every folder and explains how to change a picture or sound. `docs/asset-catalogue.html` shows every picture, 3D model and sound.

## Note

Fan project, not an official product. The game artwork, models and sounds belong to the makers of Tanki Online.
