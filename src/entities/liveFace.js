import * as THREE from 'three';
import { rimShader } from '../core/look.js';
import { BEE_EYE, CAKE_EYE, FOX_EYE } from './madeHeroes.js';

// Living faces. The eyes are painted into each hero's texture, so nothing in the model can move them.
// Instead the face is photographed once from the front, and the hero's material reads the eye area
// from that photo: shifted toward the ball (the pupils look at it) or covered by a lid (blinks).
// The upper body also turns and nods a little: the vertices twist more the higher they are.

// Left eye of every hero in model space (models are 1 high, facing +z): center x, y and radius x, y.
// The right eye mirrors it; `one`: only the left eye is visible.
const EYES = {
  player_blue: [-0.169, 0.645, 0.083, 0.087],
  player_orange: [-0.1415, 0.607, 0.069, 0.073],
  player_pink: [-0.168, 0.653, 0.082, 0.087],
  player_panda: [-0.1425, 0.636, 0.073, 0.085],
  player_ninja: [-0.169, 0.644, 0.086, 0.086],
  player_robot: [-0.135, 0.587, 0.062, 0.07],
  player_pirate: [-0.152, 0.578, 0.077, 0.08, 'one'],
  player_shark: [-0.149, 0.578, 0.074, 0.08],
  player_cowboy: [-0.15, 0.5825, 0.075, 0.079],
  player_yeti: [-0.159, 0.624, 0.079, 0.084],
  player_wizard: [-0.139, 0.5356, 0.069, 0.075],
  player_astronaut: [-0.168, 0.651, 0.082, 0.089],
  player_alien: [-0.1415, 0.6125, 0.082, 0.0825],
  player_phantom: [-0.139, 0.603, 0.073, 0.081],
  player_dragon: [-0.138, 0.5816, 0.068, 0.078],
  player_king: [-0.138, 0.56, 0.068, 0.073],
  player_knight: [-0.1415, 0.5375, 0.07, 0.073],
  player_samurai: [-0.149, 0.575, 0.074, 0.073],
  player_dino: [-0.155, 0.67, 0.089, 0.093],
  player_zeus: [-0.162, 0.712, 0.093, 0.096],
  player_bee: BEE_EYE,
  player_penguin: [-0.151, 0.742, 0.06, 0.06],
  player_cupcake: CAKE_EYE,
  player_fox: FOX_EYE,
};

const FACE = { x: -0.3, y: 0.38, size: 0.6, px: 512 }; // what the photo covers
const photos = new WeakMap(); // renderer → (model name → texture): a texture belongs to one renderer
let renderer = null;

export function setFaceRenderer(r) { renderer = r; }

function photo(renderer, name, mesh) {
  if (!photos.has(renderer)) {
    photos.set(renderer, new Map());
    // One material for all photos, never thrown away: otherwise each new hero builds its shader again.
    photos.get(renderer).mat = new THREE.MeshBasicMaterial();
  }
  const taken = photos.get(renderer);
  if (taken.has(name)) return taken.get(name);
  const target = new THREE.WebGLRenderTarget(FACE.px, FACE.px, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace,
  });
  const scene = new THREE.Scene();
  const { mat } = taken;
  const { map } = mesh.material;
  scene.add(new THREE.Mesh(mesh.geometry, mat));
  const cam = new THREE.OrthographicCamera(FACE.x, FACE.x + FACE.size, FACE.y + FACE.size, FACE.y, -5, 5);
  const shoot = () => {
    if (!mat.map) mat.needsUpdate = true;
    mat.map = map;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(before);
  };
  shoot();
  // A phone may drop the pictures of an app left in the back: without this all eyes come back black.
  renderer.domElement.addEventListener('webglcontextrestored', shoot);
  taken.set(name, target.texture);
  return target.texture;
}

const VERT_HEAD = `
varying vec3 vFaceP;
uniform vec2 uHead;
mat3 headTurn(float y) {
  float h = smoothstep(0.28, 0.78, y);
  float a = uHead.x * h;
  float n = uHead.y * h;
  float ca = cos(a), sa = sin(a), cn = cos(n), sn = sin(n);
  return mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca) * mat3(1., 0., 0., 0., cn, -sn, 0., sn, cn);
}`;

const FRAG_HEAD = `
varying vec3 vFaceP;
uniform sampler2D uFace;
uniform vec4 uEye;
uniform float uOneEye;
uniform vec2 uLook;
uniform float uLid;
float gEye = 0.; // how much this pixel is eye: eyes are never metal
float gLid = 0.; // how much it is a closed lid: lids are smooth skin, without the eye's dents
vec3 faceAt(vec2 p, float lod) {
  return textureLod(uFace, (p - vec2(${FACE.x.toFixed(2)}, ${FACE.y.toFixed(2)})) / ${FACE.size.toFixed(2)}, lod).rgb;
}
vec3 liveEye(vec3 c, vec2 p, vec4 e, float lod) {
  vec2 d = (p - e.xy) / e.zw;
  float q = length(d);
  if (q > 1.2) return c;
  float w = 1. - smoothstep(0.35, 1.02, q);
  vec3 col = faceAt(p - uLook * w * e.zw, lod);
  float line = mix(1.35, -0.6, uLid) + 0.4 * uLid * d.x * d.x; // closed eyes curve like a smile
  float lid = max(smoothstep(line - 0.07, line + 0.07, d.y), smoothstep(0.8, 1., uLid));
  vec3 skin = faceAt(vec2(e.x, e.y - e.w * 1.28), 2.);
  col = mix(col, skin, lid);
  float lash = exp(-pow((d.y - line) * 7., 2.)) * smoothstep(0.02, 0.2, uLid) * (1. - smoothstep(0.75, 1., abs(d.x)));
  col *= 1. - 0.75 * lash;
  gEye = 1. - smoothstep(1.1, 1.2, q);
  gLid = lid * gEye;
  return mix(c, col, gEye);
}`;

const FRAG_EYES = `
#include <map_fragment>
{
  float lod = log2(max(length(dFdx(vFaceP.xy)), length(dFdy(vFaceP.xy))) * ${(FACE.px / FACE.size).toFixed(1)} + 1e-5);
  if (vFaceP.z > 0.04) {
    vec4 e = uEye;
    if (vFaceP.x > 0. && uOneEye < 0.5) e.x = -e.x;
    diffuseColor.rgb = liveEye(diffuseColor.rgb, vFaceP.xy, e, max(0., lod));
  }
}`;

// Give a cloned hero model its own living face. Returns the knobs { look, lid, head }, or null
// when this model has no known eyes (placeholder shapes). by: the renderer that draws it.
export function liveFace(model, by = renderer) {
  const name = model.userData.model;
  const eye = EYES[name];
  let mesh = null;
  model.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  if (!eye || !by || !mesh?.material?.map) return null;

  const u = {
    uFace: { value: photo(by, name, mesh) },
    uEye: { value: new THREE.Vector4(...eye.slice(0, 4)) },
    uOneEye: { value: eye[4] ? 1 : 0 },
    uLook: { value: new THREE.Vector2() },
    uLid: { value: 0 },
    uHead: { value: new THREE.Vector2() },
  };
  const mat = mesh.material.clone();
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = headTurn(position.y) * objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFaceP = position;
        transformed = headTurn(position.y) * (position - vec3(0., 0.35, 0.)) + vec3(0., 0.35, 0.);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <map_fragment>', FRAG_EYES)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - gEye;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, gLid));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.6, gLid);');
    rimShader(sh);
  };
  mat.customProgramCacheKey = () => 'liveFace';
  mesh.material = mat;
  return { look: u.uLook.value, lid: u.uLid, head: u.uHead.value, mat, dispose: () => mat.dispose() };
}
