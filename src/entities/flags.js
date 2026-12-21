import * as THREE from 'three';

// Team flags: one instanced cloth that waves in the vertex shader. The instance color is the team
// color; the emblem (a volleyball between two stripes) stays white on every color.

const uTime = { value: 0 };
let mark = null;

export function tickFlags(t) { uTime.value = t; }

// w x h meters of cloth, fastened at x = 0, hanging from y = 0.
export function clothGeometry(w, h) {
  return new THREE.PlaneGeometry(w, h, 10, 3).translate(w / 2, -h / 2, 0);
}

export function flagMaterial(wave = 1) {
  mark ??= emblem();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: new THREE.Color(1.3, 1.3, 1.3) });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uMark = { value: mark };
    sh.uniforms.uWave = { value: wave };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uWave; varying vec2 vFlag; varying float vFold;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFlag = uv;
        float ph = uTime * 5.5 * uWave + float(gl_InstanceID) * 1.7;
        float far = uv.x;
        transformed.z += (sin(uv.x * 8.0 - ph) * 0.11 + sin(uv.x * 4.0 + uv.y * 3.0 - ph * 0.7) * 0.06) * far;
        transformed.y -= far * far * 0.07;
        vFold = cos(uv.x * 8.0 - ph) * far;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMark; varying vec2 vFlag; varying float vFold;')
      .replace('#include <color_fragment>', `diffuseColor.rgb *= mix( vColor, vec3( 0.95 ), texture2D( uMark, vFlag ).r );
        diffuseColor.rgb *= 1.0 + vFold * 0.26;`);
  };
  mat.customProgramCacheKey = () => 'flag';
  return mat;
}

function emblem() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 16);
  g.fillRect(0, 144, 256, 16);
  drawBall(g, 128, 80, 44, '#fff', '#000');
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

// A simple volleyball: disc with three curved seams.
export function drawBall(g, x, y, r, fill, seam) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.clip();
  g.strokeStyle = seam;
  g.lineWidth = r * 0.13;
  for (let i = 0; i < 3; i++) {
    g.rotate((Math.PI * 2) / 3);
    for (const k of [0.95, 1.4]) {
      g.beginPath();
      g.arc(r * 0.95, -r * 0.25, r * k, Math.PI * 0.62, Math.PI * 1.25);
      g.stroke();
    }
  }
  g.restore();
}
