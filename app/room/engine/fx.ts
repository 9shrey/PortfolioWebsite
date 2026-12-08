import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

/* What makes the baked room feel like a photograph at night. The light sources (the lamp's bulb,
   the tube's phosphor, the phone, the city's lit windows) are drawn brighter than white, so only
   they glow, and the glow warms as it spreads, like halation on film. Then a grade: a little more
   contrast, shadows that lean toward the night outside and highlights toward the lamp, light that
   overflows a colour going white rather than clipping, a lens's faint colour fringe and fall-off
   at the edges, and a fine grain. Plus the projector's beam: a faint cone of light with dust
   turning in it. */

// ------------------------------------------------------------------ post
const finish = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uAspect: { value: 1 }, uGrain: { value: 1 }, uGain: { value: 1 },
    uContrast: { value: 1.12 }, uPivot: { value: 0.36 }, uSat: { value: 1.06 },
    uShadow: { value: new THREE.Vector3(-0.012, 0.002, 0.02) }, uHigh: { value: new THREE.Vector3(0.022, 0.006, -0.02) },
    uFringe: { value: 0.0007 }, uVignette: { value: 0.6 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAspect, uGrain, uGain, uContrast, uPivot, uSat, uFringe, uVignette;
    uniform vec3 uShadow, uHigh; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){
      // the lens: red and blue land a hair apart toward the corners
      vec2 d = vUv - .5, q = d * vec2(uAspect, 1.);
      vec2 off = d * dot(q, q) * uFringe * 4.;
      vec3 c = vec3(texture2D(tDiffuse, vUv - off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + off).b);
      c *= uGain;                                                       // eyes adjusting to a dim corner
      // light past white keeps its hue and pales toward white, instead of clipping a channel at a time
      // (a hot amber would turn yellow)
      float m = max(c.r, max(c.g, c.b));
      if (m > 1.) c = mix(c / m, vec3(1.), (1. - 1. / m) * .4);
      float l = dot(c, vec3(.2126, .7152, .0722));
      // contrast about the room's mid-tone, kept off the blacks so the night doesn't crush
      c = max(uPivot + (c - uPivot) * uContrast, c * .55);
      c = mix(vec3(l), c, uSat);
      // night in the shadows, lamplight in the highlights
      c += uShadow * (1. - smoothstep(0., .45, l)) + uHigh * smoothstep(.35, 1., l);
      c *= mix(1., smoothstep(1.2, .3, length(q)), uVignette);       // vignette
      float g = h(vUv * 1931. + fract(uTime * 7.3) * 113.) - .5;
      c += g * .04 * uGrain * (1. - c * .7);                            // grain, gentler in highlights
      c += (h(vUv * 977. + 3.1) - .5) / 255.;                            // dither: no banding in the dark walls
      gl_FragColor = vec4(c, 1.);
    }`,
};

/** Bloom's bright pass: a soft knee on the brightest channel, so a deep amber or a saturated city
 *  light glows as much as a white one, and paper (bright, but not a light) doesn't. */
const highPass = /* glsl */ `
  uniform sampler2D tDiffuse; uniform float luminosityThreshold; uniform float smoothWidth; varying vec2 vUv;
  void main(){
    vec4 t = texture2D(tDiffuse, vUv);
    float b = max(t.r, max(t.g, t.b)), k = smoothWidth;
    float s = clamp(b - luminosityThreshold + k, 0., 2. * k); s = s * s / (4. * k + 1e-4);
    gl_FragColor = vec4(t.rgb * max(s, b - luminosityThreshold) / max(b, 1e-4), 1.);
  }`;

export function buildPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.6, 0.5, 0.82);
  (bloom.highPassUniforms as Record<string, THREE.IUniform<number>>).smoothWidth.value = 0.35;
  bloom.materialHighPassFilter.fragmentShader = highPass; bloom.materialHighPassFilter.needsUpdate = true;
  // the wider the glow, the warmer: halation
  const tints = [[1, 1, 1], [1, 0.97, 0.94], [1, 0.93, 0.86], [1, 0.88, 0.76], [1, 0.84, 0.7]];
  bloom.bloomTintColors.forEach((c, i) => c.set(tints[i][0], tints[i][1], tints[i][2]));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const fin = new ShaderPass(finish);
  composer.addPass(fin);
  return {
    composer, bloom, grade: fin.uniforms,
    setSize(w: number, h: number, dpr: number) {
      composer.setPixelRatio(dpr); composer.setSize(w, h);
      fin.uniforms.uAspect.value = w / h;
    },
    render(t: number) { fin.uniforms.uTime.value = t; composer.render(); },
    setGrain(on: boolean) { fin.uniforms.uGrain.value = on ? 1 : 0; },
    setGain(v: number) { fin.uniforms.uGain.value = v; },
    dispose() { composer.dispose(); rt.dispose(); },
  };
}

// ------------------------------------------------------------------ steam off the chai
/** A wisp or two rising off the mug, lit by the lamp: an upright plane over the rim (radius `r`),
 *  turned to face the camera about the vertical, with the steam drawn in it. */
export function buildSteam(r: number) {
  const H = r * 6, W = r * 2.8;
  const g = new THREE.PlaneGeometry(W, H); g.translate(0, H / 2, 0);
  const uniforms = { uTime: { value: 0 }, uOn: { value: 1 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main(){
        float y = vUv.y, t = uTime, a = 0.;
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          // each wisp curls more the higher it gets, thins, and breaks up as it goes
          float drift = (n(vec2(y * 2.6 - t * .55, fi * 7.)) - .5) * .9 * y;
          float curl = sin(y * 9. - t * 1.6 + fi * 2.4 + n(vec2(t * .3, fi)) * 3.) * .13 * y;
          float x = .5 + (fi - .5) * .14 + drift + curl;
          float w = .028 + .075 * y;
          float body = exp(-pow((vUv.x - x) / w, 2.));
          a += body * smoothstep(.3, .85, n(vec2(vUv.x * 7. + fi * 3., y * 6. - t * 1.1))) * (1. - .35 * fi);
        }
        a *= smoothstep(0., .1, y) * smoothstep(.85, .25, y);
        gl_FragColor = vec4(vec3(1., .9, .78) * a * .075 * uOn, 1.);
      }`,
  }));
  mesh.renderOrder = 4;
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Vector3();
  return {
    mesh,
    /** `at`: the middle of the rim, in world space, this frame (the mug lifts when sipped). */
    tick(t: number, camera: THREE.Camera, at: THREE.Vector3) {
      uniforms.uTime.value = t;
      mesh.position.copy(at);
      camera.getWorldPosition(c);
      mesh.quaternion.setFromAxisAngle(up, Math.atan2(c.x - at.x, c.z - at.z));   // steam rises straight up
    },
    /** 0..1: thins out while the mug is tipped up, then comes back. */
    setOn(k: number) { uniforms.uOn.value = k; },
  };
}

// ------------------------------------------------------------------ the beam
export function buildBeam(lens: THREE.Vector3, center: THREE.Vector3, normal: THREE.Vector3, w: number, h: number) {
  const group = new THREE.Group();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normal).normalize();
  const up = new THREE.Vector3().crossVectors(normal, right).normalize();
  const corner = (a: number, b: number) => center.clone().addScaledVector(right, a * w / 2).addScaledVector(up, b * h / 2);
  const cs = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];

  // four sides of a pyramid from the lens to the screen; uv.y runs along the beam
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = cs[i], b = cs[(i + 1) % 4];
    pos.push(...lens.toArray(), ...a.toArray(), ...b.toArray());
    uv.push(0.5, 0, 0, 1, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const uniforms = { uTime: { value: 0 }, uLens: { value: lens.clone() } };
  const cone = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      float n3(vec3 p){ return fract(sin(dot(floor(p), vec3(17.1, 31.7, 47.3))) * 43758.5); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float side = pow(1. - abs(dot(V, vN)), 2.2);                    // brighter seen edge-on, like a volume
        float round = sin(3.14159 * clamp(vUv.x, 0., 1.));              // no hard pyramid edges
        float along = smoothstep(0., .3, vUv.y) * (1. - .4 * vUv.y);
        float near = smoothstep(.25, 1.1, distance(cameraPosition, vW)); // fades when the camera is in it
        float drift = .85 + .15 * sin(vW.x * 9. + vW.y * 7. + uTime * .6);
        float a = side * round * along * near * drift * .045;
        gl_FragColor = vec4(vec3(.95, .97, 1.) * a, 1.);
      }`,
  }));
  cone.renderOrder = 3;
  group.add(cone);

  // dust: points scattered through the beam, turning slowly
  const N = 420;
  const seeds = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { seeds.set([Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()], i * 4); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 4));
  const dust = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime, uLens: { value: lens.clone() }, uC: { value: center.clone() },
      uR: { value: right.clone().multiplyScalar(w / 2) }, uU: { value: up.clone().multiplyScalar(h / 2) },
      uPx: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec3 uLens, uC, uR, uU; uniform float uPx;
      attribute vec4 seed; varying float vA;
      void main(){
        float t = uTime * (.02 + seed.w * .03);
        float s = .12 + .85 * fract(seed.x + t * .3);
        vec2 ab = vec2(seed.y + .25 * sin(t * 3. + seed.w * 20.), seed.z + .25 * cos(t * 2.3 + seed.x * 17.)) * .9;
        vec3 p = mix(uLens, uC + uR * ab.x + uU * ab.y, s);
        vA = smoothstep(0., .15, s) * smoothstep(1., .85, s) * (1. - .5 * length(ab)) * (.4 + .6 * seed.w);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = uPx * (1.2 + 2.2 * seed.w) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(vec3(1.) * a * .55, 1.); }`,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 3;
  group.add(dust);

  return {
    group,
    tick(t: number, px: number) {
      uniforms.uTime.value = t;
      (dust.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
    },
  };
}
