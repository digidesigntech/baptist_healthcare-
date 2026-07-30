/* ============================================================
   TULIA — Deep Red Flowing Mesh-Gradient (WebGL)
   Vanilla recreation of a shader hero. No React required.
   Designed by Baptist Digitek
   ============================================================ */
(function () {
  "use strict";

  var canvas = document.querySelector(".hero-canvas");
  if (!canvas) return;
  var hero = canvas.closest(".hero-shader");

  // Graceful fallback if WebGL is unavailable
  function fallback() {
    if (hero) {
      hero.style.background =
        "radial-gradient(120% 90% at 20% 20%, #7e0b1a 0%, #4a0810 35%, #12060a 75%), " +
        "radial-gradient(90% 80% at 85% 90%, #e0522f 0%, transparent 55%)";
    }
  }

  var gl;
  try {
    gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: false }) ||
         canvas.getContext("experimental-webgl");
  } catch (e) { gl = null; }
  if (!gl) { fallback(); return; }

  var VERT = "attribute vec2 a_pos; void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }";

  var FRAG = [
    "precision highp float;",
    "uniform vec2 u_res;",
    "uniform float u_time;",
    "uniform float u_active;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }",
    "float noise(vec2 p){",
    "  vec2 i=floor(p), f=fract(p);",
    "  float a=hash(i), b=hash(i+vec2(1.,0.)), c=hash(i+vec2(0.,1.)), d=hash(i+vec2(1.,1.));",
    "  vec2 u=f*f*(3.-2.*f);",
    "  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);",
    "}",
    "float fbm(vec2 p){",
    "  float v=0.0, a=0.5;",
    "  for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; }",
    "  return v;",
    "}",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / u_res.xy;",
    "  float agect = u_res.x / max(u_res.y, 1.0);",
    "  vec2 p = uv; p.x *= agect; p *= 2.6;",
    "  float t = u_time * (0.019 + u_active * 0.02);",
    "  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t*0.8));",
    "  vec2 r = vec2(fbm(p + 4.0*q + vec2(1.7, 9.2) + t*0.6), fbm(p + 4.0*q + vec2(8.3, 2.8) - t*0.7));",
    "  float f = fbm(p + 4.0*r);",
    "  vec3 cBlack = vec3(0.043, 0.012, 0.020);",   // near-black
    "  vec3 cMaroon = vec3(0.26, 0.02, 0.055);",    // dark maroon
    "  vec3 cCrimson = vec3(0.63, 0.05, 0.11);",    // crimson
    "  vec3 cEmber = vec3(0.88, 0.24, 0.11);",      // ember orange
    "  vec3 col = mix(cBlack, cMaroon, clamp(f*1.5, 0.0, 1.0));",
    "  col = mix(col, cCrimson, clamp(length(q)*0.95, 0.0, 1.0));",
    "  col = mix(col, cEmber, clamp(pow(max(r.x*r.y,0.0)*1.9, 1.4), 0.0, 0.5 + u_active*0.15));",
    "  float glow = smoothstep(0.75, 0.0, length(uv - vec2(0.22, 0.28)));",
    "  col += cEmber * glow * (0.06 + u_active*0.05);",
    "  float vig = smoothstep(1.25, 0.25, length(uv - 0.5));",
    "  col *= 0.45 + 0.62*vig;",
    "  float grain = (hash(gl_FragCoord.xy + floor(u_time*3.0)) - 0.5) * 0.02;",
    "  col += grain;",
    "  gl_FragColor = vec4(max(col, 0.0), 1.0);",
    "}"
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn("Hero shader compile error:", gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { fallback(); return; }

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fallback(); return; }
  gl.useProgram(prog);

  // Full-screen triangle
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, "u_res");
  var uTime = gl.getUniformLocation(prog, "u_time");
  var uActive = gl.getUniformLocation(prog, "u_active");

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(canvas.clientWidth, 1);
    var h = Math.max(canvas.clientHeight, 1);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize);
  resize();

  // Hover interactivity (mirrors the original component's isActive state)
  var active = 0, target = 0;
  if (hero) {
    hero.addEventListener("mouseenter", function () { target = 1; });
    hero.addEventListener("mouseleave", function () { target = 0; });
    hero.addEventListener("touchstart", function () { target = 1; }, { passive: true });
    hero.addEventListener("touchend", function () { target = 0; });
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var start = (window.performance && performance.now) ? performance.now() : 0;
  var visible = true;
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; });

  function frame(now) {
    if (visible) {
      active += (target - active) * 0.06;
      var t = reduce ? 12.0 : (now - start) / 1000;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uActive, active);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (reduce) { // draw a single static frame
    active = 0;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, 12.0);
    gl.uniform1f(uActive, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
})();
