import * as THREE from 'three';

// Glow: everything that shines (fire, supers, neon, lamps) is drawn once more, small, then blurred
// and added on top of the finished picture. The picture itself is not touched, so it stays sharp,
// and the extra work is only a few shiny things at a quarter of the size. Slow devices skip it.

export const GLOW_LAYER = 1;
const SCALE = 4;        // glow picture = screen / this
const TAG_EVERY = 0.4;  // seconds between looking for new shiny things (supers make them on the fly)

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Does this material give off light of its own?
function shines(o) {
  const m = o.material;
  if (!m || Array.isArray(m) || o.userData.noGlow) return false;
  if (o.userData.glow || m.userData.glow) return true;
  if (m.blending === THREE.AdditiveBlending) return true;
  if (!m.emissive || m.emissiveMap) return false;
  return Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity > 0.45;
}

export function createGlow(renderer, scene, camera) {
  const opts = { depthBuffer: true, type: THREE.HalfFloatType };
  const flat = { depthBuffer: false, type: THREE.HalfFloatType };
  const src = new THREE.WebGLRenderTarget(4, 4, opts);
  const a = new THREE.WebGLRenderTarget(4, 4, flat);
  const b = new THREE.WebGLRenderTarget(4, 4, flat);
  const c = new THREE.WebGLRenderTarget(4, 4, flat);
  const d = new THREE.WebGLRenderTarget(4, 4, flat);

  const blur = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 s = texture2D(tMap, vUv).rgb * 0.227;
        s += (texture2D(tMap, vUv + uDir * 1.385).rgb + texture2D(tMap, vUv - uDir * 1.385).rgb) * 0.316;
        s += (texture2D(tMap, vUv + uDir * 3.231).rgb + texture2D(tMap, vUv - uDir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(min(s, vec3(4.0)), 1.0);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const add = new THREE.ShaderMaterial({
    uniforms: { tNear: { value: b.texture }, tFar: { value: d.texture }, uPower: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tNear, tFar; uniform float uPower; varying vec2 vUv;
      void main() {
        vec3 g = (texture2D(tNear, vUv).rgb * 0.55 + texture2D(tFar, vUv).rgb * 0.8) * uPower;
        gl_FragColor = vec4(1.0 - exp(-g), 0.0);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, // "screen"
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
  quad.frustumCulled = false;
  const flatScene = new THREE.Scene();
  flatScene.add(quad);
  const flatCam = new THREE.Camera();
  let clock = 0;

  const pass = (from, to, dx, dy) => {
    quad.material = blur;
    blur.uniforms.tMap.value = from.texture;
    blur.uniforms.uDir.value.set(dx / from.width, dy / from.height);
    renderer.setRenderTarget(to);
    renderer.render(flatScene, flatCam);
  };

  const tag = () => scene.traverse((o) => {
    if (o.material) { if (shines(o)) o.layers.enable(GLOW_LAYER); else o.layers.disable(GLOW_LAYER); }
    if (o.isLight) o.layers.enable(GLOW_LAYER);
  });

  return {
    tag,
    resize(w, h) {
      const x = Math.max(8, Math.round(w / SCALE));
      const y = Math.max(8, Math.round(h / SCALE));
      src.setSize(x, y);
      for (const t of [a, b]) t.setSize(x, y);
      for (const t of [c, d]) t.setSize(Math.ceil(x / 3), Math.ceil(y / 3));
    },
    render(dt, power) {
      if ((clock -= dt) <= 0) { clock = TAG_EVERY; tag(); }
      const { background, matrixWorldAutoUpdate } = scene;
      const shadows = renderer.shadowMap.autoUpdate;
      const { autoClear } = renderer;
      scene.background = null;
      scene.matrixWorldAutoUpdate = false;
      renderer.shadowMap.autoUpdate = false;
      camera.layers.set(GLOW_LAYER);
      renderer.setRenderTarget(src);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      camera.layers.set(0);
      scene.background = background;
      scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
      renderer.shadowMap.autoUpdate = shadows;

      pass(src, a, 1, 0);
      pass(a, b, 0, 1);
      pass(b, c, 2, 0);
      pass(c, d, 0, 1);
      pass(d, c, 1, 0);
      pass(c, d, 0, 2);

      add.uniforms.uPower.value = power;
      quad.material = add;
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.render(flatScene, flatCam);
      renderer.autoClear = autoClear;
    },
  };
}
