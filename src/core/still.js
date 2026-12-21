import * as THREE from 'three';

// Weak devices: the court, the stands and everything that only stands there become one picture, taken once,
// so a frame draws a single flat sheet in place of a hundred things. The picture remembers how far away each
// spot is, so whatever still moves (crowd, flags, snow, fireworks, the big screen) goes behind and in front
// of it correctly.
// Marks in userData: still = belongs in the picture, live = keeps moving although it is inside something
// still, flat = lies on the ground or far behind (nothing can go behind it, keeps shadows on the sand clean).

const MARGIN = 0.1; // how much more than the screen it shows on every side: the camera moves a little
const BEHIND = 2;   // meters behind the net where the sheet hangs: what is near the players fits best

export function createStill(renderer, scene, camera) {
  const photo = { tex: null, depth: null };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, tDepth: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `#include <packing>
      uniform sampler2D tMap; uniform sampler2D tDepth; varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(tMap, vUv).rgb, 1.0); gl_FragDepth = unpackRGBAToDepth(texture2D(tDepth, vUv)); }`,
    depthFunc: THREE.AlwaysDepth, toneMapped: false,
  }));
  sheet.renderOrder = -1000;
  sheet.frustumCulled = false;
  sheet.visible = false;
  scene.add(sheet);
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  let hide = []; // everything the picture replaces
  let ready = false;

  // Split what is in the scene into wholly still things and the live ones among them.
  function sort() {
    const still = [];
    const live = [];
    const moves = (o) => { let has = false; o.traverse((x) => { if (x.userData.live) has = true; }); return has; };
    const split = (o) => {
      if (o.userData.live) live.push(o);
      else if (moves(o)) o.children.forEach(split);
      else still.push(o);
    };
    for (const o of scene.children) {
      if (o.isLight || o === sheet) continue;
      if (o.userData.still) split(o); else live.push(o);
    }
    return { still, live };
  }

  // Run fn with these things out of sight.
  function without(list, fn) {
    const seen = list.map((o) => o.visible);
    for (const o of list) o.visible = false;
    fn();
    list.forEach((o, i) => { o.visible = seen[i]; });
  }

  return {
    stale() { ready = false; },
    get ready() { return ready; },

    // The camera must stand at its resting place. w, h: screen in CSS pixels, dist: camera to net, ratio: pixels per CSS pixel.
    take(w, h, dist, ratio) {
      const { still, live } = sort();
      hide = still;
      const was = renderer.getPixelRatio();
      const big = 1 + 2 * MARGIN;
      renderer.setPixelRatio(ratio * big);
      const [pw, ph] = [renderer.domElement.width, renderer.domElement.height];
      if (photo.tex?.image.width !== pw || photo.tex.image.height !== ph) {
        photo.tex?.dispose();
        photo.depth?.dispose();
        photo.tex = new THREE.FramebufferTexture(pw, ph);
        photo.tex.minFilter = photo.tex.magFilter = THREE.LinearFilter;
        photo.depth = new THREE.WebGLRenderTarget(pw, ph, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      }
      camera.setViewOffset(w, h, -MARGIN * w, -MARGIN * h, w * big, h * big);
      sheet.visible = false;
      without(live, () => {
        renderer.render(scene, camera);
        renderer.copyFramebufferToTexture(photo.tex);
        const noDepth = [];
        scene.traverseVisible((o) => { if (o.material && (o.userData.flat || o.material.transparent)) noDepth.push(o); });
        const layers = noDepth.map((o) => o.layers.mask); // (hidden by layer: their children may be solid)
        noDepth.forEach((o) => o.layers.set(31));
        const { background } = scene;
        const color = renderer.getClearColor(new THREE.Color());
        const alpha = renderer.getClearAlpha();
        scene.background = null;
        scene.overrideMaterial = depthMat;
        renderer.setRenderTarget(photo.depth);
        renderer.setClearColor(0xffffff, 1);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.setClearColor(color, alpha);
        scene.overrideMaterial = null;
        scene.background = background;
        noDepth.forEach((o, i) => { o.layers.mask = layers[i]; });
      });
      camera.clearViewOffset();
      renderer.setPixelRatio(was);

      const d = dist + BEHIND;
      const height = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * big;
      sheet.scale.set(height * camera.aspect, height, 1);
      sheet.quaternion.copy(camera.quaternion);
      sheet.position.set(0, 0, -d).applyQuaternion(camera.quaternion).add(camera.position);
      sheet.material.uniforms.tMap.value = photo.tex;
      sheet.material.uniforms.tDepth.value = photo.depth.texture;
      ready = true;
    },

    render() {
      sheet.visible = true;
      without(hide, () => renderer.render(scene, camera));
      sheet.visible = false;
    },
  };
}
