import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

// Load GLB models by name from public/models/<name>.glb.
// A missing file resolves to null so the entity falls back to its placeholder.
export async function loadModels(names) {
  const entries = await Promise.all(
    names.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(`models/${name}.glb`);
        return [name, gltf.scene];
      } catch {
        console.warn(`[assets] models/${name}.glb missing, using placeholder`);
        return [name, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}
