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
  reset();
  copy.textContent = "Copy command";
  setup.showModal();
};
const example = document.querySelector("#example");
const demo = document.querySelector("#demo");
const title = document.querySelector("h1");
const letters = [];
for (const node of [...title.childNodes]) {
  if (node.nodeType !== Node.TEXT_NODE) continue;
  node.replaceWith(...Array.from(node.data, char => {
    const letter = document.createElement("span");
    letter.textContent = char === " " ? "\u00a0" : char;
    letters.push(letter);
    return letter;
  }));
}
const orbit = document.querySelector("#orbit");
letters.forEach((letter, i) => {
  const glyph = document.createElement("i");
  glyph.textContent = letter.textContent;
  glyph.style.setProperty("--angle", (102 + i * 7) + "deg");
  glyph.style.setProperty("--radius", "calc(" + (23 + i * i * .085) + " * var(--u))");
  glyph.style.fontSize = "calc(" + (1.2 + i * .21) + " * var(--u))";
  orbit.append(glyph);
});

let flight = [];
const reset = () => {
  flight.forEach(animation => animation.cancel());
  flight = [];
};
function launch() {
  if (paused || reduced.matches || flight.length) return;
  const box = example.getBoundingClientRect();
  const vanish = box.top + box.height * .91;
  flight = letters.map((letter, i) => {
    const rect = letter.getBoundingClientRect();
    const dx = innerWidth / 2 - rect.left - rect.width / 2;
    const dy = vanish - rect.top - rect.height / 2;
    return letter.animate(Array.from({length: 32}, (_, j) => {
      const f = j / 31, angle = f * 5, r = 1 - f;
      const left = dx - r * (dx * Math.cos(angle) - dy * Math.sin(angle));
      const top = dy - r * (dx * Math.sin(angle) + dy * Math.cos(angle));
      return {transform: `translate(${left}px,${top}px) rotate(${angle}rad) scale(${r})`};
    }), {duration: 720, delay: i * 22, fill:"forwards"});
  });
  flight.push(canvas.animate([{transform:"scale(1)"},{transform:"scale(2.6)"}],
    {duration:1100, easing:"ease-in", fill:"forwards"}));
}
example.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  example.setPointerCapture(event.pointerId);
  launch();
};
example.onpointercancel = reset;
window.addEventListener("blur", reset);
example.oncontextmenu = event => event.preventDefault();
example.onclick = async () => {
  launch();
  const current = flight;
  await Promise.allSettled(current.map(animation => animation.finished));
  if (current !== flight || setup.open || demo.open) return;
  demo.showModal();
  reset();
};
document.addEventListener("keydown", event => { if (event.key === "Escape") reset(); });
document.querySelector("#try").onclick = () => {
  demo.close();
  const install = document.querySelector("#install");
  install.focus();
  install.click();
};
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
  if (stop) reset();
  document.body.classList.toggle("still", stop);
  example.querySelector("b").textContent = stop || reduced.matches ? "Show rewrite" : "Hold to rewrite";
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
    setTimeout(() => { hint.textContent = "A prompt skill for Claude Code + Codex"; }, 1800);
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
      vec2 p = (gl_FragCoord.xy - size*.5)*vec2(1.,-1.) / min(size.y,size.x*1.42);
      float phase = (variant-37.)*2.39996;
      float r = length(p);
      float a = atan(p.y,p.x+.0001);
      float flow = smoothstep(.23,.36,r)*(1.-smoothstep(.38,.57,r));
      float ripple = sin(t*.67+phase+34.*r)+.32*sin(a*8.+t);
      vec2 uv = p + flow*(vec2(-p.y,p.x)*.052*ripple - aim*.074);
      uv -= aim*.025*(1.-smoothstep(.16,.27,r));
      if(abs(uv.y)>.36) uv.y=sign(uv.y)*(.36+.17*(1.-exp(-5.88*(abs(uv.y)-.36))));
      vec3 ink = texture(iris,uv/vec2(1.6,1.067)+.5).rgb;
      // Project sparks from successive depths along the golden corridor.
      vec2 ray = p - vec2(.0,.211) + aim*.025;
      float depth = -log(max(.001,length(ray)));
      float angle = atan(ray.y,ray.x+.0001);
      float dust = pow(max(0.,cos(47.*angle+phase+sin(angle*13.))),54.);
      float spark = pow(max(0.,cos(depth*7.+t*1.7+sin(angle*21.)*5.)),22.);
      ink += vec3(1.,.72,.26)*dust*spark*(1.-smoothstep(.02,.19,length(ray)));
      ink *= 1.-.85*smoothstep(.48,.78,abs(p.y));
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
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, wrap, gl.MIRRORED_REPEAT);
  }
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
  playback(true);
  motion.hidden = true;
  hint.textContent = "A prompt skill for Claude Code + Codex";
});
