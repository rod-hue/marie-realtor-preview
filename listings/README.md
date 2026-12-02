# Interactive listing tours

Every listing is one folder: `listings/<slug>/`. The engine is shared (`assets/listing.css` + `assets/listing.js`), so a new listing is just data plus media.

## What each listing needs from the agent or photographer

| Piece | What works | Used for |
|---|---|---|
| Hero clip (10 to 20s) | Slow drone or gimbal move outside | Residence view background |
| One exterior photo | Wide shot of the front or back | Arrival view + hotspots |
| One clip per room (8 to 20s) | Slow pan or walk-in, gimbal, no cuts | Drag-to-look-around viewer |
| Floor plan (PDF or sketch) | Any listing floor plan | We trace room boxes onto the 1000 x 720 plan |
| Facts | Price, beds, baths, sq ft, acres, room names | Text |

Most listing photographers already shoot the room clips. Ask for raw, unedited room pans.

## Steps

1. Copy `listings/glasshouse/` to `listings/<new-slug>/` and delete its `rooms/`, `*.mp4` and `*.webp`.
2. Edit `rooms.json`: one entry per room with `id`, the clip (`"src": "/path/to/clip.mp4"` for local files, or `"clip": <pexels id>`), `start`, `end` and `sweep` (how many degrees the pan covers). Add the hero loop and the arrival/hero stills.
3. Run `python3 tools/build_rooms.py listings/<new-slug>/rooms.json --frames 64`. It writes 64 frames per room plus posters, the loop and the stills.
4. Edit `index.html` in the folder: title, facts and the `window.LISTING` block (floors, room rectangles, arrival hotspots as % of the photo, `focus` for phone cropping).
5. Add a card or button on the homepage linking to `listings/<new-slug>/`.
