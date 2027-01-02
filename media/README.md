# Videos

What it takes to remake the short videos of Peacock for Claude, or to start one for a new release. The finished videos are on the [v0.7.0 release](https://github.com/johnpapa/peacock-claude/releases/tag/v0.7.0), not in this folder.

| Video | Scenes | Drawing | Drawn by |
| --- | --- | --- | --- |
| [The board](https://github.com/johnpapa/peacock-claude/releases/download/v0.7.0/board.mp4), 20 seconds | `board.json` | `board-in-app.svg` | `board-in-app.py` |
| [Nudges](https://github.com/johnpapa/peacock-claude/releases/download/v0.7.0/nudges.mp4), 15 seconds | `nudges.json` | `nudge-arrives.svg` | `nudge-arrives.py`, with `pet.ts` |

## Make a video

`make_video.js` turns the scenes into a silent, square MP4 with captions. It is part of John Papa's `papa-social` skill, which is private, so it isn't here. With the skill installed, ask Claude to remake a video from its scene file, or run:

```bash
node make_video.js media/board.json board.png --stills
node make_video.js media/board.json board.mp4
```

The first command draws one picture of every scene, so you can check them before you make the video. Save videos outside this repository.

## Change the scenes

A scene file is a list of captions, each with the part of the picture to show (`view`), the part to light up (`spot`) and how long it lasts (`seconds`). Positions are in the picture's own pixels, and picture paths start from this folder.

For a new video, copy a scene file and point it at any screenshot, such as `../docs/screenshots/pick.png`. Use only pictures with nothing private in them.

## Redraw the drawings

Do this after `docs/screenshots/board.png` or `docs/screenshots/dark-node-hello.png` changes, then check the positions in the scene file. You need Python with Pillow and NumPy, and [Bun](https://bun.sh).

```bash
python3 media/board-in-app.py
python3 media/nudge-arrives.py
```

The drawings aren't plain screenshots. `board-in-app.svg` is a diagram of a window with the board picture in it. `nudge-arrives.svg` is a real screenshot with a cat in place of the red panda, no fireflies, and the nudge's movement added.
