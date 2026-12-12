# Kao (顔): desk robot simulator

Kao is a desk companion robot with a cat head, about 27 cm tall. Its face is kaomoji text like (・ω・) on a 3.5-inch screen, its head pans and tilts on two MG996R servos, and both ears move on one MG90S. It runs on its own on an ESP32: no app, no Wi-Fi. This page simulates it: the real 3D model moves while the face changes, driven by the same behavior rules the firmware will run.

![The simulator: Kao looking up with the curious face, the live screen and the inputs](docs/kao-simulator.png)

Try it in the browser: https://ingmaxmendoza.github.io/kao/

Pat its head (click the head or the button, hold for a long pat), make a loud or steady sound, run the clock into the night at up to 600× speed, or start the showcase routine. The readout shows the servo angles, whether the microphone is listening, and how long until Kao gets lonely or sad.

## What it runs

- Moves in 1° steps, never faster than the servo (MG996R 0.17 s per 60°, MG90S 0.10 s per 60°), clamped to pan ±90°, tilt ±20° and ears 0–55° from upright to flat.
- The loud-sound trigger is muted while any servo moves and for 200 ms after, because the microphone sits next to the servos.
- At power-on the servos attach one at a time (ears, tilt, pan, 300 ms apart), and two big moves never start at the same instant.
- Behaviors: idle, startled, listening, curious, happy, content, sad, lonely, nap, tired, sleepy at night, hello in the morning, and a showcase routine. All timings and angles sit in one table (`CFG` in `engine.js`).
- When idle or lonely it plays by itself every few seconds (chases a bug, peekaboo, stretches, hums, flicks its ears, looks for someone). After a loud sound it looks for it with a few glances side to side, since one microphone can't tell direction, then settles near the middle. After 1.5 hours of being lonely it naps, so it is never sad when you come home; a pat wakes it happy.

## Files

- `index.html`: the page (three.js r128 from cdnjs, fonts from Google Fonts).
- `engine.js`: the behavior engine, one `tick()` every 20 ms with no DOM, written to port to the ESP32 firmware.
- `engine.test.mjs`: checks the rules above, `node engine.test.mjs`.
- `kao-model.json`: the visible parts of the Fusion 360 model (v1.4, 180 × 266 × 166 mm), merged by moving group. `build_model.py` makes it from the CAD export, which lives outside this repository.

Start locally: the page loads its engine and model as separate files, so serve the folder (`python -m http.server`) and open http://localhost:8000. Opening `index.html` directly from disk will not load the model.

Faces are set in BIZ UDGothic, the font chosen for the robot's screen.
