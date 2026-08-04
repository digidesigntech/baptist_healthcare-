/* ============================================================
   Baptist Healthcare — AURA Hero  |  Flowing Silk Shader (WebGL)
   Full-screen domain-warped gradient in blush/ivory/rose/gold.
   Scroll + mouse reactive. Reduced-motion + failure safe.
   ============================================================ */
import * as THREE from "three";

const canvas = document.querySelector(".aura-hero__canvas");
const hero = document.querySelector(".aura-hero");
const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (canvas && hero) {
  try { boot(); }
  catch (e) { canvas.style.display = "none"; console.warn("[aura-hero] shader disabled:", e); }
}

function boot() {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera(); // fullscreen clip-space, no projection needed

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setClearColor(0xfdf8f4, 1);

  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0, 0) },
  };

  // Size the canvas to the HERO (not the viewport). updateStyle=false so Three
  // doesn't stamp an inline pixel height that would clip it — CSS inset:0 fills the hero.
  function sizeToHero() {
    var w = hero.clientWidth || innerWidth;
    var h = hero.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
  }
  sizeToHero();

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uScroll;
      uniform vec2  uRes;
      uniform vec2  uMouse;

      // --- value noise + fbm ---
      float hash(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p+23.45); return fract(p.x*p.y); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i+vec2(1.0,0.0));
        float c = hash(i+vec2(0.0,1.0));
        float d = hash(i+vec2(1.0,1.0));
        vec2 u = f*f*(3.0-2.0*f);
        return mix(a,b,u.x) + (c-a)*u.y*(1.0-u.x) + (d-b)*u.x*u.y;
      }
      float fbm(vec2 p){
        float v = 0.0, amp = 0.5;
        for(int i=0;i<5;i++){ v += amp*noise(p); p *= 2.0; amp *= 0.5; }
        return v;
      }

      void main(){
        vec2 uv = vUv;
        float aspect = uRes.x / max(uRes.y, 1.0);
        vec2 p = vec2(uv.x*aspect, uv.y);
        p += uMouse * 0.12;

        float t = uTime * 0.062 + uScroll * 0.85;

        // domain warp for a silky flow (stronger warp = more visible ribbons)
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t*0.8));
        vec2 r = vec2(fbm(p + 2.3*q + vec2(1.7, 9.2) + 0.18*t),
                      fbm(p + 2.3*q + vec2(8.3, 2.8) - 0.14*t));
        float f = fbm(p + 2.2*r);

        // palette (blush editorial)
        vec3 ivory   = vec3(0.992, 0.972, 0.957);
        vec3 blush   = vec3(0.906, 0.663, 0.682);
        vec3 rose    = vec3(0.788, 0.482, 0.518);
        vec3 roseInk = vec3(0.494, 0.278, 0.314);
        vec3 peach   = vec3(0.941, 0.765, 0.675);
        vec3 gold    = vec3(0.808, 0.647, 0.427);

        vec3 col = ivory;
        col = mix(col, blush,   clamp(f*f*2.9, 0.0, 1.0));
        col = mix(col, rose,    clamp(length(r)*1.1, 0.0, 1.0)*0.92);
        col = mix(col, peach,   clamp(r.x*1.3, 0.0, 1.0)*0.68);
        col = mix(col, roseInk, clamp((1.0-f)*r.y*1.3, 0.0, 1.0)*0.38); // deeper shadows for contrast
        col = mix(col, gold,    clamp(f*r.y*1.7, 0.0, 1.0)*0.46);

        // silky highlight bands (sharper, brighter ribbons)
        float bands = 0.5 + 0.5*sin( (r.x*7.5 + f*5.0) * 3.14159 + uScroll*2.6 );
        col += pow(bands, 2.6) * 0.13 * vec3(1.0, 0.95, 0.9);

        // keep the left (where the headline sits) light & legible
        float leftLift = smoothstep(0.0, 0.56, 1.0 - uv.x);
        col = mix(col, ivory, leftLift * 0.5);

        // soft top light + gentle bottom settle
        col = mix(col, ivory, smoothstep(0.55, 1.0, uv.y) * 0.18);
        col *= 1.0 - uScroll * 0.10;

        // subtle grain to avoid banding
        float g = (hash(uv*uRes*0.5 + t) - 0.5) * 0.015;
        col += g;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  addEventListener("resize", sizeToHero, { passive: true });
  // hero height can change after fonts/layout settle
  addEventListener("load", sizeToHero);
  if (window.ScrollTrigger) window.ScrollTrigger.addEventListener("refreshInit", sizeToHero);

  // mouse (lerped in loop)
  const mouseTarget = new THREE.Vector2(0, 0);
  if (!reduce) {
    addEventListener("mousemove", (e) => {
      mouseTarget.set(e.clientX / innerWidth - 0.5, -(e.clientY / innerHeight - 0.5));
    }, { passive: true });
  }

  // scroll → uScroll across the hero
  if (!reduce && gsap && ScrollTrigger) {
    gsap.to(uniforms.uScroll, {
      value: 1, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 1 },
    });
  }

  const clock = new THREE.Clock();
  function frame() {
    uniforms.uTime.value = clock.getElapsedTime();
    uniforms.uMouse.value.x += (mouseTarget.x - uniforms.uMouse.value.x) * 0.05;
    uniforms.uMouse.value.y += (mouseTarget.y - uniforms.uMouse.value.y) * 0.05;
    renderer.render(scene, camera);
  }

  if (reduce) {
    renderer.render(scene, camera);
  } else {
    renderer.setAnimationLoop(frame);

    // Only render while the hero is actually on screen and the tab is visible.
    // A full-screen shader that keeps drawing after you scroll past the hero
    // steals GPU frames and makes the rest of the page scroll janky.
    var running = true;
    function setRunning(on) {
      if (on === running) return;
      running = on;
      renderer.setAnimationLoop(on ? frame : null);
    }
    var onScreen = true, tabVisible = !document.hidden;
    function sync() { setRunning(onScreen && tabVisible); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        sync();
      }, { rootMargin: "120px 0px" }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () {
      tabVisible = !document.hidden;
      sync();
    });
  }

  window.__auraHero = { renderer, uniforms };
}
