import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { madeHeroes } from '../entities/madeHeroes.js';

const loader = new GLTFLoader();

// Wait only for the two featured heroes, not every prop, ball and arena.
const pending = new Map();
const queue = [];
const mobile = matchMedia('(pointer: coarse)').matches;
export function streamModels(names, models, onReady) {
  // Bound GLB parsing and texture decoding bursts during the tutorial.
  const jobs = names.map(name => new Promise((resolve, reject) => {
    queue.push({ name, resolve, reject });
  }));
  names.forEach((name, i) => pending.set(name, jobs[i]));
  async function work() {
    while (queue.length) {
      await new Promise(resolve => {
        if (mobile && globalThis.requestIdleCallback) requestIdleCallback(resolve, { timeout: 80 });
        else setTimeout(resolve, 0);
      });
      const job = queue.shift();
      if (!job) return;
      const { name } = job;
      try {
        const extra = await loadModels([name]);
        Object.assign(models, extra);
        onReady(name, extra[name]);
        job.resolve(extra);
      } catch (err) {
        job.reject(err);
      } finally {
        pending.delete(name);
      }
    }
  }
  const limit = mobile ? 1 : 4;
  for (let i = 0; i < Math.min(limit, names.length); i++) work();
  return Promise.all(jobs).then((parts) => Object.assign({}, ...parts));
}

export function waitForHeroes(left, right) {
  for (const hero of [right, left]) {
    const i = queue.findIndex(job => job.name === hero.model);
    if (i > 0) queue.unshift(queue.splice(i, 1)[0]);
  }
  const jobs = [left.model, right.model].map((id) => pending.get(id)).filter(Boolean);
  return jobs.length ? Promise.all(jobs) : null;
}

// Load GLB models by name from public/models/<name>.glb.
// A missing file resolves to null so the entity falls back to its placeholder.
export async function loadModels(names, onProgress) {
  let done = 0;
  const entries = await Promise.all(
    names.map(async (name) => {
      try {
        if (madeHeroes[name]) return [name, madeHeroes[name]()]; // shaped by code, no file
        const gltf = await loader.loadAsync(`models/${name}.glb`);
        gltf.scene.userData.model = name; // clones keep it (liveFace.js)
        return [name, gltf.scene];
      } catch {
        console.warn(`[assets] models/${name}.glb missing, using placeholder`);
        return [name, null];
      } finally {
        onProgress?.(++done, names.length);
      }
    }),
  );
  return Object.fromEntries(entries);
}
