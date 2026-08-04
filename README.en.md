# 🌍 WorldBox Web — God Sandbox Simulator

A pure-frontend web adaptation of [WorldBox](https://worldbox.fandom.com/): play as the "god" — paint terrain, spawn life, unleash disasters, and watch civilizations rise from tribes to kingdoms, or be wiped out by calamities.

**Zero dependencies · No build step · No bundling** — runs directly on native ES Modules.

![Main view](docs/screenshots/01-main.png)

## 🚀 Run

The project uses ES Modules; browsers enforce CORS on `file://` module requests, so serve it locally:

```bash
python3 python/serve.py 8000          # then open http://localhost:8000
# serve.py disables browser cache (no-store) to avoid stale assets; python3 -m http.server 8000 also works
```

## ✨ Features

### 1. World Generation
Supports **seeds** (same seed → same map), **map templates** (Continent / Archipelago / Ring / Mountains / Frozen / Scorched) and **world size** (Small 300 / Medium 500 / Large 800). Click "New Map" in the top bar to regenerate.

![New world](docs/screenshots/06-newmap.png)

### 2. Terrain Painting
The bottom toolbar offers 9 terrain brushes: Grass / Forest / Shallow Water / Deep Water / Sand / Stone / Snow / Lava / Scorched Earth. **The brush is square, defaults to 2 tiles, max 30**, sized with the slider at bottom-right.

![Toolbar](docs/screenshots/03-toolbar.png)

### 3. Spawning Life
9 races: **Human / Elf / Dwarf / Orc** (civilized) and **Sheep / Cow / Wolf / Bear / Dragon** (wild). Each race has its own pixel sprite, stats (HP / attack / speed / lifespan) and sound.

![Creatures](docs/screenshots/09-creatures.png)

### 4. Civilization
Civilized races gather into villages, build houses and reproduce; villages grow through stages (Tribe → Village → Town → Kingdom), **leaders wear a crown**, banners fly over halls, and village names show when zoomed in.

![Civilization](docs/screenshots/12-civilization.png)

### 5. Creature AI
Creatures run a full state machine: **wander / seek food / hunt / eat / attack / flee / mate / build / herd**. They avoid disasters, migrate in groups, hunt when hungry, flee when near death, and can catch plagues that spread to neighbors. Click any creature for details (state / HP / hunger / age / village).

![Creature detail](docs/screenshots/07-detail.png)

### 6. Disasters
8 calamities: **Meteor / Lightning / Tornado / Earthquake / Volcano / Plague / Fire / Rain**. Each has pixel-art effects (molten meteor, spinning funnel cloud, erupting volcano, lightning strike) and actually reshapes terrain, ignites forests, and buries buildings.

![Disasters](docs/screenshots/10-disasters.png)

### 7. Combat & Effects
Each race has a **unique attack effect** (human slash / elf magic / dwarf hammer ring / orc blood mist / wolf claw / bear impact / dragon blast), floating damage numbers on hit, and hit-flash health bars.

![Combat effects](docs/screenshots/11-combat-fx.png)

### 8. Combat Modes
Switch between three modes in the top bar: **Normal** (orcs/bears/wolves/dragons fight), **Peace** (no creature fights), **Frenzy** (all races fight each other).

![Combat modes](docs/screenshots/04-combat-mode.png)

### 9. Bestiary & Civilization History
📖 Bestiary catalogs all creatures/disasters/terrain; **Civilization History** charts each race's population rise and fall.

![Bestiary](docs/screenshots/05-pedia.png)

### 10. Living World
The **ocean shimmers with flowing glints**, lava pulses, flames flicker, and forest apples can be picked. The world is never a static texture.

![Ocean](docs/screenshots/08-ocean.png)

### 11. Save / Load
Top-bar **Save / Load** persists the world to the browser; settings like combat mode are saved with the save file.

### 12. Music & Sound
Built-in seamless-looping BGM plus procedurally synthesized SFX: **creature calls** (sheep / cow / wolf / bear / dragon / humanoid grunts), **disaster sounds** (explosion / thunder / quake / eruption / tornado / fire / rain), hits and deaths.

### 13. UI & Controls
- Top-bar stats: population / race counts / villages / time / **FPS** (⚡ icon) / corpses / buildings, with hover tooltips
- **Left click**: use current tool · **Right click**: erase · **Wheel**: zoom · **Space + drag**: pan · **F**: focus selection/village
- Hotkeys: `1/2/3/4` speed · `P` pause · `Space` pan
- Bottom-right minimap shows terrain, villages and the viewport

## 🧱 Tech Highlights

- Native **ES Modules** — no framework, no dependency, no build
- Canvas 2D **pixel-art** rendering; all sprites pre-generated from character grids
- Web Audio **procedural SFX** (no external audio files needed)
- Layered canvases (world / particles / effects / minimap)
- Render interpolation + LOD level-of-detail for smooth zooming

## 📁 Project Structure

```
├── index.html          # entry page (project root)
├── css/                # styles
│   └── style.css
├── src/                # ES Modules source
│   ├── main.js         # main loop
│   ├── world.js        # world generation (seed/template)
│   ├── tiles.js        # terrain tile rendering
│   ├── creatures.js    # creature AI & combat
│   ├── villages.js     # villages & civilization
│   ├── disasters.js    # disasters
│   ├── races.js        # race stats & hostility
│   ├── render.js       # rendering
│   ├── sprites.js      # pixel sprites
│   ├── fx.js           # combat effects
│   ├── audio.js        # music & SFX
│   ├── ui.js           # UI
│   └── ...             # other modules
├── python/             # Python scripts
│   ├── serve.py        # local server (cache disabled)
│   ├── verify_pw.py    # Playwright regression
│   ├── sim_pw.py       # long civilization sim
│   └── stress_pw.py    # stress test
├── assets/             # assets (audio / UI textures)
├── docs/screenshots/   # screenshots
```

## ⌨️ Hotkeys

| Key | Action |
|---|---|
| `1` `2` `3` `4` | 1x / 2x / 4x / 8x speed |
| `P` | pause / resume |
| `Space` + drag | pan |
| `F` | focus selected object or first village |
| Wheel | zoom |

## 🧪 Automated Verification

Requires Chrome + Python playwright (`uv tool install playwright`); the scripts use the system Chrome:

```bash
for f in src/*.js; do node --check "$f" || exit 1; done   # syntax check
python3 python/verify_pw.py            # e2e regression: world gen / tools / disasters / save / erase
python3 python/sim_pw.py               # long civilization sim: reproduction / building / war / perf
python3 python/stress_pw.py            # stress: fire + many entities + 8x speed fps
```
