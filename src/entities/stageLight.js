import * as THREE from 'three';

// Light on the heroes stage: a beam and a burst of sparks when another hero steps up, and sparks that keep
// rising round it, more of them the rarer it is. All of it is two draws whose movement the graphics chip
// works out by itself, so it costs a phone next to nothing (the same in CSS did cost a lot).
const IDLE = 30;
const BURST = 22;
const AMOUNT = { common: 5, rare: 11, epic: 20, legendary: IDLE };

// Adds light to the page behind the see-through canvas instead of covering it.
const glow = {
  transparent: true, depthWrite: false, toneMapped: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};

export function createStageLight() {
  const group = new THREE.Group();
  const color = { value: new THREE.Color(1, 1, 1) };
  const time = { value: 0 };
  const age = { value: 9 }; // seconds since the last hero stepped up
  const amount = { value: AMOUNT.common };
  const size = { value: 200 }; // height of the picture in pixels

  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.62), new THREE.ShaderMaterial({
    ...glow,
    uniforms: { color, age },
    vertexShader: `uniform float age; varying vec2 vUv;
      void main() { vUv = uv; vec3 p = position; p.x *= mix(.35, 1.1, smoothstep(0., .45, age)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 color; uniform float age; varying vec2 vUv;
      void main() {
        float side = 1. - abs(vUv.x * 2. - 1.);
        float a = smoothstep(0., .55, side) * (1. - vUv.y) * smoothstep(0., .06, vUv.y) * (1. - smoothstep(.12, .75, age));
        gl_FragColor = vec4(mix(color, vec3(1.), .45 * (1. - vUv.y)) * a, 0.);
      }`,
  }));
  beam.position.set(0, 0.79, -0.45);
  beam.renderOrder = -1;

  const n = IDLE + BURST;
  const seed = new Float32Array(n * 4).map(() => Math.random());
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  geo.setAttribute('nr', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => i), 1));
  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    ...glow,
    uniforms: { color, time, age, amount, size },
    vertexShader: `uniform float time, age, amount, size; attribute vec4 seed; attribute float nr; varying float vA;
      void main() {
        vec3 p; float s = .035 + .04 * seed.w; float turn = seed.x * 6.283;
        if (nr < ${IDLE}.) { // rises slowly, circling the hero
          float up = fract(seed.z + time * (.07 + .09 * seed.w));
          float r = .4 + .26 * seed.y;
          p = vec3(cos(turn + time * .45) * r, .04 + up * 1.2, sin(turn + time * .45) * r * .8);
          vA = nr < amount ? sin(up * 3.1416) * (.55 + .45 * sin(time * 5. + turn * 3.)) : 0.;
        } else { // thrown out once
          float u = clamp(age / (.55 + .35 * seed.w), 0., 1.);
          float far = (.35 + .55 * seed.y) * (1. - (1. - u) * (1. - u));
          p = vec3(cos(turn) * far, .5 + (seed.z - .35) * far * 1.3 - u * u * .16, sin(turn) * far * .5);
          vA = 1. - u; s *= 1.5;
        }
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = vA > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.);
        gl_PointSize = s * size * projectionMatrix[1][1] / -v.z;
      }`,
    fragmentShader: `uniform vec3 color; varying float vA;
      void main() { // a small star with a soft glow
        vec2 q = gl_PointCoord * 2. - 1.;
        float d = length(q);
        float a = max(0., 1. - d); a = a * a * .8 + max(0., 1. - abs(q.x * q.y) * 60.) * max(0., 1. - d) * .8;
        gl_FragColor = vec4(mix(color, vec3(1.), .55 * (1. - d)) * a * vA, 0.);
      }`,
  }));
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;
  group.add(beam, sparks);

  return {
    group,
    setRarity(rarity, css) {
      color.value.set(css).convertLinearToSRGB();
      amount.value = AMOUNT[rarity] ?? AMOUNT.common;
    },
    flash() { age.value = 0; },
    update(dt, height) {
      time.value = (time.value + dt) % 3600;
      age.value += dt;
      size.value = height;
      beam.visible = age.value < 0.8;
    },
  };
}
