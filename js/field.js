"use strict";
/* The Scribe · field.js: the lacquer behind everything, and the light that moves over it */

/* =========================== THE FIELD (α1.5) ===========================
   the inside of an instrument: one sheet of dark lacquer with long folds in it, and two lights that wander over them, slowly,
   like somebody carrying a lamp past. what sounds is the third light: it comes up from the keys, in the colour of the sound, as
   loud as it is. drawn at half size, thirty times a second at the most, and not at all while nobody looks. */
const FIELD = {
  gl: null,
  on: false,
  level: 0,
  aim: 0,
  fine: 0.5 /* how much of the screen's own size it is drawn at */,
  rests: false,
  tint: [0.2, 0.66, 0.66],
  want: [0.2, 0.66, 0.66],
  x: 0.5,
  last: 0,
  t: 0,
  raf: 0,
};
const FIELD_VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FIELD_FRAG = `
precision highp float;
uniform vec2 size; uniform float t; uniform float level; uniform vec3 tint; uniform float keyX; uniform float calm;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* the height of the cloth: long folds that lean, bent by slower ones. a fold is round on top and has a crease under it */
float sheet(vec2 p) {
  vec2 q = p + 0.42 * vec2(sin(p.y * 1.1 + t * 0.05), cos(p.x * 0.9 - t * 0.041));
  q += 0.13 * vec2(sin(q.y * 2.9 - t * 0.033), sin(q.x * 2.4 + t * 0.047));
  float a = dot(q, vec2(0.84, 0.54)) * 2.5 + 0.9 * sin(q.y * 1.1 + t * 0.03);
  float s1 = sin(a);
  float s2 = sin(a * 2.0 + 1.3 + q.x * 1.6 - t * 0.04);
  float big = 1.0 - pow(s1 * s1 + 0.0016, 0.31);
  float small = 1.0 - pow(s2 * s2 + 0.002, 0.4);
  return -0.5 * big - 0.15 * small + 0.16 * sin(a * 0.5 + q.y * 1.4);
}
/* one light on it: how much the cloth faces it, and the long satin catch on the shoulder of a fold */
vec3 lit(vec3 n, vec2 p, vec3 at, vec3 colour, float tight) {
  vec3 d = at - vec3(p, 0.0);
  float far = dot(d, d);
  d = normalize(d);
  float face = max(dot(n, d), 0.0);
  float shine = pow(max(dot(n, normalize(d + vec3(0.0, 0.0, 1.0))), 0.0), tight);
  return colour * (face * 0.22 + shine * 0.52) / (1.0 + far * 1.35);
}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float wide = size.x / size.y;
  vec2 p = (uv - 0.5) * vec2(wide, 1.0) * 1.9;
  float e = 0.014;
  float h = sheet(p);
  vec3 n = normalize(vec3(h - sheet(p + vec2(e, 0.0)), h - sheet(p + vec2(0.0, e)), e * 1.15));
  vec3 body = mix(vec3(0.013, 0.062, 0.079), vec3(0.018, 0.094, 0.112), smoothstep(-0.62, 0.02, h));
  vec2 a = vec2(sin(t * 0.071) * 0.62 * wide, 0.55 + 0.3 * sin(t * 0.053 + 1.0));
  vec2 b = vec2(cos(t * 0.047 + 2.0) * 0.8 * wide, -0.25 + 0.5 * cos(t * 0.061));
  vec3 c = body;
  c += lit(n, p, vec3(a, 0.62), vec3(0.15, 0.55, 0.56), 15.0) * calm;
  c += lit(n, p, vec3(b, 0.50), vec3(0.15, 0.25, 0.50), 20.0) * calm;
  /* the sound itself, from the keys upwards */
  vec3 from = vec3((keyX - 0.5) * 1.9 * wide, -1.02, 0.4);
  c += lit(n, p, from, tint, 12.0) * level * 1.7;
  c += tint * level * 0.09 * exp(-length((uv - vec2(keyX, 0.0)) * vec2(1.4, 2.6)) * 2.4);
  /* his eye: the edges of sight are always a little darker */
  float rim = length((uv - vec2(0.5, 0.52)) * vec2(1.08, 1.0));
  c *= 1.0 - 0.5 * smoothstep(0.32, 0.86, rim);
  c += (hash(gl_FragCoord.xy + fract(t) * 61.0) - 0.5) * 0.012;
  /* a soft shoulder: the brightest fold never gets so bright that a word on it is lost */
  gl_FragColor = vec4(c / (1.0 + c * 0.95), 1.0);
}`;
/* gets one half of the drawing program ready */
function fieldShader(gl, type, text) {
  const s = gl.createShader(type);
  gl.shaderSource(s, text);
  gl.compileShader(s);
  return s;
}
/* sets the field up. a device that can't draw it keeps the still gradient underneath */
function fieldStart() {
  const cv = $("field"),
    gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  const pr = gl.createProgram();
  gl.attachShader(pr, fieldShader(gl, gl.VERTEX_SHADER, FIELD_VERT));
  gl.attachShader(pr, fieldShader(gl, gl.FRAGMENT_SHADER, FIELD_FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(pr, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
  const at = {};
  ["size", "t", "level", "tint", "keyX", "calm"].forEach((n) => {
    at[n] = gl.getUniformLocation(pr, n);
  });
  Object.assign(FIELD, { gl, at, cv, t: 40 + Math.random() * 400 });
  cv.addEventListener("webglcontextlost", () => {
    FIELD.gl = null;
  });
  fieldSize();
  cv.classList.add("lit");
}
/* half the screen's size is plenty for something this soft */
function fieldSize() {
  const { cv, gl } = FIELD;
  if (!gl) return;
  cv.width = Math.max(2, Math.round(innerWidth * FIELD.fine));
  cv.height = Math.max(2, Math.round(innerHeight * FIELD.fine));
  gl.viewport(0, 0, cv.width, cv.height);
  fieldDraw();
}
/* the device can't keep up (guard.js): first the cloth is drawn coarser, then it holds still. true while there was something to give */
function fieldEases() {
  if (!FIELD.gl || FIELD.rests) return false;
  if (FIELD.fine > 0.3) {
    FIELD.fine = 0.25;
    fieldSize();
  } else FIELD.rests = true;
  return true;
}
const stillEyes = window.matchMedia("(prefers-reduced-motion: reduce)");
/* one picture of it */
function fieldDraw() {
  const { gl, at, cv } = FIELD;
  if (!gl) return;
  gl.uniform2f(at.size, cv.width, cv.height);
  gl.uniform1f(at.t, FIELD.t);
  gl.uniform1f(at.level, FIELD.level);
  gl.uniform3f(at.tint, ...FIELD.tint);
  gl.uniform1f(at.keyX, FIELD.x);
  gl.uniform1f(at.calm, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/* the clock of it: time passes by the second, never by the frame */
function fieldTick(now) {
  FIELD.raf = requestAnimationFrame(fieldTick);
  const gap = now - FIELD.last;
  if (gap < 32 || document.hidden || FIELD.rests) return;
  FIELD.last = now;
  const dt = Math.min(0.1, gap / 1000),
    rises = FIELD.aim > FIELD.level;
  FIELD.level += (FIELD.aim - FIELD.level) * (1 - Math.exp(-dt * (rises ? 16 : 3.2)));
  FIELD.aim *= Math.exp(-dt * 3);
  /* one colour at a time, and each goes over into the next */
  FIELD.tint = FIELD.tint.map((v, i) => v + (FIELD.want[i] - v) * (1 - Math.exp(-dt * 13)));
  const still = stillEyes.matches || document.body.classList.contains("calm");
  if (still && FIELD.level < 0.004 && rises === false) return;
  if (!still) FIELD.t += dt;
  fieldDraw();
}
/* something sounds: how loud, in which colour, and from which key */
function fieldHears(level, colour, x) {
  FIELD.aim = Math.max(FIELD.aim, Math.min(1, level));
  if (colour) {
    const n = parseInt(colour.slice(1), 16);
    FIELD.want = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.1));
  }
  if (x != null) FIELD.x += (x - FIELD.x) * 0.5;
}

/* start.js calls this: the lacquer and its lights */
function wireField() {
  fieldStart();
  window.addEventListener("resize", fieldSize);
  FIELD.raf = requestAnimationFrame(fieldTick);
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("field", "1.5");
