const canvas = document.querySelector("canvas");
const stage = document.querySelector("main");
const motion = document.querySelector("#motion");
const hint = document.querySelector("#hint");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = n => Math.max(-1, Math.min(1, n));
let paused = reduced.matches;
let seed, x, y, time, frame, last;
let draw;

const setup = document.querySelector("#setup");
const copy = document.querySelector("#copy");
document.querySelector("#install").onclick = () => {
  copy.textContent = "Copy command";
  setup.showModal();
};
document.querySelector("#example").onclick = () => document.querySelector("#demo").showModal();
copy.onclick = async () => {
  const command = document.querySelector("#command").textContent;
  try {
    await navigator.clipboard.writeText(command);
    copy.textContent = "Copied";
  } catch {
    window.prompt("Copy the install command", command);
  }
};

function readScene() {
  const params = new URLSearchParams(location.hash.slice(1));
  const n = Number(params.get("v"));
  seed = Number.isInteger(n) && n >= 1 && n <= 100 ? n : 37;
  x = clamp(Number(params.get("x")) || 0);
  y = clamp(Number(params.get("y")) || 0);
  time = 0;
  document.querySelector("#scene").textContent = String(seed).padStart(3, "0") + " / 100";
  draw?.();
}

function save() {
  history.replaceState(null, "", `#v=${seed}&x=${x}&y=${y}`);
}

function change(delta) {
  seed = (seed - 1 + delta + 100) % 100 + 1;
  x = y = 0;
  save();
  readScene();
}

function steer(a, b) {
  x = Number(clamp(a).toFixed(3));
  y = Number(clamp(b).toFixed(3));
  draw?.();
}

function drag(event) {
  const box = stage.getBoundingClientRect();
  steer((event.clientX - box.left) * 2 / box.width - 1, (event.clientY - box.top) * 2 / box.height - 1);
}

stage.onpointerdown = event => {
  stage.setPointerCapture(event.pointerId);
  drag(event);
};
stage.onpointermove = event => {
  if (stage.hasPointerCapture(event.pointerId)) drag(event);
};
stage.onlostpointercapture = save;
stage.onkeydown = event => {
  const delta = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[event.key];
  if (!delta) return;
  event.preventDefault();
  steer(x + delta[0] / 10, y + delta[1] / 10);
  save();
};

function tick(now) {
  time += Math.min(50, now - last) / 1000;
  last = now;
  draw();
  frame = requestAnimationFrame(tick);
}

function playback(stop) {
  paused = stop;
  motion.textContent = paused ? "▶" : "Ⅱ";
  motion.setAttribute("aria-label", paused ? "Play" : "Pause");
  cancelAnimationFrame(frame);
  if (!paused && draw) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

motion.onclick = () => playback(!paused);
document.onkeydown = event => {
  if (event.code === "Space" && !event.repeat && !event.target.matches("button, a")) {
    event.preventDefault();
    playback(!paused);
  }
};
reduced.onchange = () => playback(reduced.matches);
document.querySelector("#prev").onclick = () => change(-1);
document.querySelector("#next").onclick = () => change(1);
document.querySelector("#share").onclick = async () => {
  save();
  try {
    await navigator.clipboard.writeText(location.href);
    hint.textContent = "Link copied";
    setTimeout(() => { hint.textContent = "Drag the pupil · ↑ Dive"; }, 1800);
  } catch {
    window.prompt("Copy this scene link", location.href);
  }
};
window.onhashchange = readScene;
readScene();

function renderer(gl, image) {
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
    void main(){
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p,0.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform sampler2D iris;
    uniform vec2 size, aim;
    uniform float t, variant;
    out vec4 color;
    void main(){
      vec2 p = (gl_FragCoord.xy - size*.5)*vec2(1.,-1.) / max(size.x/1570.,size.y/755.);
      float phase = (variant-37.)*2.39996;
      vec2 gaze = aim*vec2(165.,110.) + 9.*vec2(sin(t*.61),sin(t*.42));
      float zoom = 1. + 3.8*pow(max(0.,-aim.y), 2.);
      vec2 q = (p-gaze)/zoom;
      p = q+gaze;
      float r = length(q);
      float a = atan(q.y,q.x+.0001);
      float falloff = 1.-smoothstep(135.,360.,r);
      vec2 uv = p-gaze*falloff;
      float wave = .14*sin(.9*t+r*.018+phase)+.055*sin(7.*a+.5*t);
      uv += vec2(-q.y,q.x)*wave*falloff;
      uv *= 1.-.19*falloff;
      vec3 ink = texture(iris,(uv+vec2(850.,456.))/vec2(1672.,941.)).rgb;
      if(r<157.){
        // A ray into a corrugated tube. Each ring recedes towards the vanishing point.
        vec2 ray = q/150. - aim*.27*(1.-smoothstep(0.,152.,r));
        float d = max(.001,length(ray));
        float theta = atan(ray.y,ray.x+.0001);
        float z = -log(d);
        float angle = theta + z*.72 + t*.18 + phase;
        float ribs = cos(10.*angle+2.*sin(3.*angle+phase));
        float depth = z*3.4 + t*.48 + .22*ribs;
        float arch = abs(fract(depth)-.5);
        float edge = exp(-arch*50.);
        vec2 sampleAt = vec2(cos(angle),sin(angle))*(240.+80.*sin(depth*6.283));
        vec3 marble = texture(iris,(sampleAt+vec2(850.,456.))/vec2(1672.,941.)).rgb;
        vec3 gold = vec3(1.,.69,.32);
        vec3 tunnel = vec3(.035,.012,.09) + marble*(.24+.19*ribs) + gold*edge*.94;
        tunnel *= smoothstep(.01,.24,d);
        tunnel += vec3(.95,.78,1.)*(.018/(d+.005));
        ink = mix(tunnel,ink,smoothstep(138.,157.,r));
      }
      vec3 axis = normalize(vec3(1.));
      float hue = phase*.31;
      ink = ink*cos(hue)+cross(axis,ink)*sin(hue)+axis*dot(axis,ink)*(1.-cos(hue));
      color = vec4(ink,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  const uniform = key => gl.getUniformLocation(program, key);
  const size = uniform("size"), aim = uniform("aim"), t = uniform("t"), variant = uniform("variant");
  return () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(aim, x, y);
    gl.uniform1f(t, time);
    gl.uniform1f(variant, seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

function resize() {
  const ratio = Math.min(devicePixelRatio, 2, 1920 / Math.max(stage.clientWidth, stage.clientHeight));
  canvas.width = Math.round(stage.clientWidth * ratio);
  canvas.height = Math.round(stage.clientHeight * ratio);
  draw();
}

const art = new Image();
art.src = "iris.webp";
art.decode().then(() => {
  const gl = canvas.getContext("webgl2", {alpha:false});
  if (!gl) throw Error("WebGL 2 unavailable");
  draw = renderer(gl, art);
  new ResizeObserver(resize).observe(stage);
  resize();
  playback(paused);
}).catch(error => {
  console.error(error);
  document.querySelector("nav").hidden = true;
  document.querySelector("#share").hidden = true;
  canvas.hidden = true;
  motion.hidden = true;
  hint.textContent = "Enable WebGL 2 for the interactive view";
});
