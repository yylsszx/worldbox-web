import { T_GRASS, T_FOREST, T_WATER, T_DEEP, T_SAND, T_STONE, T_SNOW, T_LAVA, T_DIRT } from '../core/constants.js';
import { S } from '../core/state.js';
import { rnd, dist2 } from '../core/utils.js';
import { applyTerrain } from '../world/tiles.js';
import { spawnCreature, entitiesNear } from '../entities/creatures.js';
import { spawnMeteor, lightning, spawnTornado, earthquake, spawnVolcano } from '../events/disasters.js';
import { ignite } from '../events/fires.js';
import { rainAt, virusAt } from '../events/weather.js';
import { burst } from '../render/particles.js';
import { sfx } from './audio.js';

// 放置生物时的叫声映射
const ROAR = { human: 'grunt', elf: 'grunt', dwarf: 'grunt', orc: 'grunt', sheep: 'sheep', cow: 'cow', wolf: 'wolf', bear: 'bear', dragon: 'dragon' };

export function brushAt(wx, wy, tool) {
  const now = performance.now();
  const cd = S.spawnCd;
  switch (tool) {
    case 'grass': applyTerrain(wx, wy, S.brush, T_GRASS); break;
    case 'forest': applyTerrain(wx, wy, S.brush, T_FOREST); break;
    case 'water': applyTerrain(wx, wy, S.brush, T_WATER); break;
    case 'deep': applyTerrain(wx, wy, S.brush, T_DEEP); break;
    case 'sand': applyTerrain(wx, wy, S.brush, T_SAND); break;
    case 'stone': applyTerrain(wx, wy, S.brush, T_STONE); break;
    case 'snow': applyTerrain(wx, wy, S.brush, T_SNOW); break;
    case 'lava': applyTerrain(wx, wy, S.brush, T_LAVA); break;
    case 'dirt': applyTerrain(wx, wy, S.brush, T_DIRT); break;
    case 'human': case 'elf': case 'dwarf': case 'orc': {
      const gap = cd[tool] || 0;
      if (now - gap < 160) break; cd[tool] = now;
      spawnCreature(tool, wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      sfx(ROAR[tool]);
      break;
    }
    case 'sheep': case 'cow': case 'wolf': case 'bear': {
      const gap = cd[tool] || 0;
      if (now - gap < 150) break; cd[tool] = now;
      for (let i = 0; i < 2; i++) spawnCreature(tool, wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      sfx(ROAR[tool]);
      break;
    }
    case 'dragon': {
      const gap = cd[tool] || 0;
      if (now - gap < 700) break; cd[tool] = now;
      spawnCreature(tool, wx, wy);
      sfx(ROAR[tool]);
      break;
    }
    case 'meteor': {
      const gap = cd[tool] || 0;
      if (now - gap < 320) break; cd[tool] = now;
      spawnMeteor(wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'lightning': {
      const gap = cd[tool] || 0;
      if (now - gap < 260) break; cd[tool] = now;
      lightning(wx + rnd(-S.brush, S.brush), wy + rnd(-S.brush, S.brush));
      break;
    }
    case 'tornado': spawnTornado(wx, wy); break;
    case 'earthquake': earthquake(); break;
    case 'volcano': spawnVolcano(wx, wy); break;
    case 'virus': {
      const gap = cd[tool] || 0;
      if (now - gap < 500) break; cd[tool] = now;
      virusAt(wx, wy, S.brush + 2);
      break;
    }
    case 'fire': {
      const r = S.brush;
      for (let i = 0; i < r * 2; i++) {
        ignite(Math.round(wx + rnd(-r, r)), Math.round(wy + rnd(-r, r)));
      }
      sfx('fire');
      break;
    }
    case 'rain': rainAt(wx, wy, S.brush + 3); sfx('rain'); break;
    case 'heal': {
      for (const e of entitiesNear(wx, wy, S.brush + 2)) {
        if (e.type === 'creature') { e.hp = e.maxHp; e.infection = 0; e.hunger = Math.max(e.hunger, 80); }
      }
      burst(wx, wy, '#7dff9f', 6);
      break;
    }
    case 'erase': {
      for (let i = S.entities.length - 1; i >= 0; i--) {
        const e = S.entities[i];
        if (dist2(e.x, e.y, wx, wy) <= (S.brush + 1) * (S.brush + 1)) {
          e.dead = true; // 防止被其他实体 target 引用成幽灵目标
          S.entities.splice(i, 1);
        }
      }
      for (let i = S.buildings.length - 1; i >= 0; i--) {
        const b = S.buildings[i];
        if (dist2(b.x, b.y, wx, wy) <= (S.brush + 1) * (S.brush + 1)) {
          const v = S.villages.find(vv => vv.buildings.includes(b));
          if (v) v.buildings = v.buildings.filter(xx => xx !== b);
          S.buildings.splice(i, 1);
        }
      }
      break;
    }
  }
}
