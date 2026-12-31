# Space Racer

Dodge asteroids and shoot your way to the planet in this 3D browser game.

- **[Play in your browser](https://simayotlaca.github.io/space-racer/)** · Press **Enter** to start. You'll need a keyboard.
- **[Watch 20 seconds of gameplay](https://simayotlaca.github.io/space-racer/assets/gameplay.mp4)** · See the switch from chase view to the cockpit.
- **Code** · [Camera transitions](src/cameras.js) and [flight, lasers and collisions](src/game.js)

<p align="center">
  <a href="screenshots/chase_view.png"><img src="screenshots/chase_view.png" width="100%" alt="Chase view of the ship flying between asteroids toward the planet"></a><br>
  <a href="screenshots/laser_hit.png"><img src="screenshots/laser_hit.png" width="49%" alt="A laser hit destroys an asteroid at high speed"></a>&nbsp;<a href="screenshots/cockpit_view.png"><img src="screenshots/cockpit_view.png" width="49%" alt="The planet fills the cockpit view on the final approach"></a>
</p>

<details>
<summary>More screenshots</summary>

<p align="center">
  <a href="screenshots/intro.png"><img src="screenshots/intro.png" width="100%" alt="Side view of the ship during the opening flight"></a><br>
  <a href="screenshots/start_screen.png"><img src="screenshots/start_screen.png" width="49%" alt="Start screen with keyboard controls"></a>&nbsp;<a href="screenshots/laser_and_flames.png"><img src="screenshots/laser_and_flames.png" width="49%" alt="Laser fire and engine flames on the way to the planet"></a>
</p>

</details>

You start with three lives. To win, get within 900 m of the planet’s centre before you run out of lives. The HUD shows how far you are from that finish zone, starting at 6.10 km.

You get one point for each asteroid you destroy with the laser. A crash costs one life. If you survive, the ship blinks for two seconds and you’re safe from further damage while it blinks.

## Controls

- Press **Enter** to start the intro. After about 6.6 seconds, the ship starts flying and you can steer with the **arrow keys**.
- Hold **W** to speed up or **S** to slow down. Forward speed starts at 60 m/s and ranges from 36 to 100 m/s.
- Hold **Space** to fire in the direction the nose points. The laser fires once every 0.15 seconds.
- Press **C** to switch between chase and cockpit views. The game ignores another press during the one-second switch.
- Press **P** during play to pause or resume. **R** restarts the run from the intro.

Press **G** during play to enter God mode. The ship, asteroids and shots freeze while you move the camera. Drag the mouse to look around. Use **W A S D** to move, **Q** to go down and **E** to go up. Hold **Shift** to move faster. Press **G** again to fly back to the view you left. The game resumes when the camera gets there.

## Graphics techniques

| Technique | File and function | What to look for in the game |
| --- | --- | --- |
| T1 - UV mapping | [main.js](src/main.js) `load()`, [ship.js](src/ship.js) `makeShip()`, [asteroids.js](src/asteroids.js) `rockGeometry()` | The panel texture repeats 3 × 6 on the hull and engine pods, and 2 × 2 on the wings and fin. The rock texture wraps twice around each asteroid. I used sRGB for colour maps and kept the normal map linear. |
| T2 - Spherical mapping | [main.js](src/main.js) `sphUV()`, `wrapped()` | The map rotates with the planet because `sphUV()` uses local positions. `wrapped()` keeps the shader from picking the wrong mip level at the seam. |
| T3 - Sky sphere | [main.js](src/main.js) `sphUV()`, `frame()` | Press G and fly past a frozen asteroid. The sky sphere stays centred on the camera, so the stars still look far away. |
| T4 - Normal mapping | [asteroids.js](src/asteroids.js) `rockGeometry()`, [main.js](src/main.js) `rockMat` and `load()` | Look closely at an asteroid. I used noise to change its shape and a normal map to make the small craters catch the light. |
| T5 - Mipmaps | [main.js](src/main.js) `load()` | The rocks and planet use smaller versions of their textures when they take up less space on screen. The filter blends between mip levels as you get closer. |
| T6 - Alpha textures | [effects.js](src/effects.js) `makeEffects()`, `update()`, [ship.js](src/ship.js) `makeFlame()` | The alpha channel makes the space around each effect transparent. The shots and explosions face the camera. The flames stay attached to the ship. |
| S1 - Scene graph | [ship.js](src/ship.js) `makeShip()`, `animate()` | Each wing carries an engine pod with its own flame. The main engine sits on the hull. Hold W in chase view to see all three flames get longer. |
| S2 - Cubic Bézier cameras | [cameras.js](src/cameras.js) `bez()`, `updateIntro()`, `newChaseCurves()`, `switchView()`, `updateSwitch()` | The intro has three segments with matching velocities at the joins (C¹). The chase camera and its target follow separate curves. The switch uses the ship’s local coordinates, so you can steer during the transition. |
| S3 - Lighting | [main.js](src/main.js) `sun`, `planet` and `paint()` | I lined up a directional light with the sun in the sky texture. The ship and planet use PBR materials. Look for the boundary between day and night on the planet. |
| S4 - God mode | [game.js](src/game.js) `Game.update()`, [cameras.js](src/cameras.js) `updateFree()`, `startReturn()`, `updateReturn()` | Fire a shot, then press G and fly around it. The game clock stops. On the way back, one Bézier curve moves the camera and another turns it towards the saved view. |
| 3.3 - Environment mapping | [main.js](src/main.js) `scene.environment`, `paint()`, `glass` | Enter God mode from chase view and move around the ship. The hull and cockpit glass reflect the sky. |
| 3.3 - Multi-pass post-processing | [main.js](src/main.js) `pass()`, `bloom()`, `frame()` | Bloom makes the engines glow and the vignette darkens the corners. Hold W to see the blur above 70 m/s. The edges flash red when you lose a life. |
| 3.3 - Instancing | [asteroids.js](src/asteroids.js) `makeAsteroids()`, `update()` | All 96 asteroids share one rock geometry in an `InstancedMesh`. Each has its own size, rotation and colour. Some also drift back and forth. |

## What I built

I built the ship in Three.js, added laser fire and asteroid collisions, and set up the chase and cockpit views. The camera follows a curve relative to the ship, so you can keep steering while switching views.

## What I adapted from class

I started with the Week 9 race game. I adapted the game loop, keyboard controls, free camera, random number generator and noise function from `race/lib.js`. I used the car example to see how to attach the parts of the ship. I followed the tyre wall example for the asteroids.

I used steps 4 and 5 for the texture seam and spherical mapping, step 6 for reflections and step 9 for bloom, speed blur and the vignette. I added the red flash for collisions.

For the laser, I used the same idea as the minimap camera in step 10. I set the shot’s `up` vector to its velocity and used `lookAt(camera.position)` to make the image face the camera.

I adapted the Week 6 de Casteljau example (`w6a.js`) to 3D for the cameras. As in Lab 7, I used `Promise.all` to load the textures together. The asteroids drift back and forth using `Math.sin()` and game time, like the teapot’s movement along the x-axis in Lab 7.

## Assets and credits

I used Codex and OpenAI’s image generator for the hull, planet, sky and rocks. I prepared the final textures in Python and saved them in [assets/textures](assets/textures/).

I built the models in Three.js. The ship and the asteroids use the UVs that come with their geometry. For the planet and the inside of the sky sphere, I calculated the UVs in TSL using `sphUV()` from Week 9.

| File | Source and preparation | Licence or terms |
| --- | --- | --- |
| `hull.jpg` | I cropped one strip of panels so I could repeat it along the ship. | OpenAI Terms of Use |
| `planet.jpg` | I blended the left and right edges so they match when the map wraps around the planet. | OpenAI Terms of Use |
| `sky.jpg` | I added the stars and the sun to the nebula image. | OpenAI Terms of Use |
| `rock.jpg`, `rock_normal.png` | I softened the craters near the poles and used the brightness of the rock image to make the normal map. | OpenAI Terms of Use |
| `fx_flame.png` | I made the flame with Codex, cropped out the nozzle and made the black background transparent. | OpenAI Terms of Use |
| `fx_laser.png` | I made the laser image with Codex and cropped it to fit the shot. | OpenAI Terms of Use |
| `fx_explosion.png` | I made the explosion with Codex, then cropped and resized it to 512 × 512 pixels. | OpenAI Terms of Use |

Three.js r187 and BloomNode came from the Week 9 `vendor` folder. Both use the [MIT licence](vendor/LICENSE-three.txt).

## Run locally

Open a terminal in the `space-racer` folder that contains `index.html`. Run this command with Python 3.

```sh
python3 -m http.server 8405 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8405/> in Chrome or Edge with WebGPU support. The Three.js files are already in `vendor`. You can stop the server with **Ctrl+C**.

Made for CS405 Computer Graphics at Sabancı University.
