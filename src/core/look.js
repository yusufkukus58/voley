import * as THREE from 'three';

// The picture's style: colors stay rich (film-like ACES mapping washes them out), with a little
// extra saturation and contrast, and a bright edge of light around heroes and ball so they stand
// out from the stadium behind them.

const SATURATION = 1.14;
const CONTRAST = 0.18; // 0 = flat, 1 = full S-curve

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    // Part film: keeps oranges golden and highlights soft, part neutral: keeps everything vivid.
    vec3 c = mix( NeutralToneMapping( color ), ACESFilmicToneMapping( color ), 0.45 );
    c = max( mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, ${SATURATION.toFixed(2)} ), 0.0 );
    vec3 p = sqrt( min( c, 1.0 ) );
    p = mix( p, p * p * ( 3.0 - 2.0 * p ), ${CONTRAST.toFixed(2)} );
    return p * p;
  }`,
);

const uRim = { value: new THREE.Color(1, 1, 1) };

// Color of the edge light; every arena has its own.
export function setRim(color, strength) { uRim.value.set(color).multiplyScalar(strength); }

// Adds the edge light to a standard material's shader (call from onBeforeCompile).
export function rimShader(sh) {
  sh.uniforms.uRim = uRim;
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
    .replace('#include <opaque_fragment>', `{
      float edge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.4 );
      float above = smoothstep( -0.35, 0.75, dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
      outgoingLight += uRim * edge * ( 0.18 + 0.82 * above );
    }
    #include <opaque_fragment>`);
}

// Same, for a whole model (the ball).
export function addRim(model) {
  model.traverse((o) => {
    if (!o.isMesh || !o.material?.isMeshStandardMaterial || o.material.userData.rim) return;
    o.material.userData.rim = true;
    o.material.onBeforeCompile = rimShader;
    o.material.customProgramCacheKey = () => 'rim';
  });
}
