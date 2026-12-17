const canvas = document.querySelector("canvas");
const stage = document.querySelector("main");
const motion = document.querySelector("#motion");
const hint = document.querySelector("#hint");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = n => Math.max(-1, Math.min(1, n));
let paused = reduced.matches;
let seed, x, y, time, frame, last;
let draw, pull = 0;
const wakes = new Float32Array(24);
function disturb(a, b, strength) {
  if (paused || reduced.matches) return;
  if (strength < 1 && time - wakes[2] < .065) return;
  wakes.copyWithin(4, 0, 20);
  wakes.set([a, b, time, strength]);
}

const setup = document.querySelector("#setup");
const copy = document.querySelector("#copy");
document.querySelector("#install").onclick = () => {
  reset();
  copy.textContent = "Copy command";
  stopMirror();
  setup.showModal();
};
const example = document.querySelector("#example");
document.querySelector("#show").onclick = () => example.click();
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
  glyph.style.setProperty("--radius", "calc(" + (32 + i * i * .045) + " * var(--u))");
  glyph.style.fontSize = "calc(" + (1.2 + i * .13) + " * var(--u))";
  orbit.append(glyph);
});

let flight = [];
const reset = () => {
  if (flight.length) window.portalAudio?.steer(x, y);
  flight.forEach(animation => animation.cancel());
  flight = [];
};
function launch() {
  if (paused || reduced.matches || flight.length) return;
  window.portalAudio?.steer(x, y, 1);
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
  if (!flight.length) window.portalAudio?.steer(x, y, 1);
  stopMirror();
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
  wakes.fill(0);
  window.portalAudio?.steer(x, y);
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
  disturb(x, y, .94);
  window.portalAudio?.steer(x, y);
  draw?.();
}

function drag(event) {
  const box = stage.getBoundingClientRect();
  steer((event.clientX - box.left) * 2 / box.width - 1, (event.clientY - box.top) * 2 / box.height - 1);
}

stage.onpointerdown = event => {
  stage.setPointerCapture(event.pointerId);
  drag(event);
  disturb(x, y, 1);
};
stage.onpointermove = event => {
  if (stage.hasPointerCapture(event.pointerId)) drag(event);
  else if (event.pointerType === "mouse") {
    disturb(event.clientX * 2 / innerWidth - 1, event.clientY * 2 / innerHeight - 1, .42);
  }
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
  const elapsed = Math.min(50, now - last) / 1000;
  time += elapsed;
  pull += ((flight.length ? 1 : 0) - pull) * (1 - Math.exp(-elapsed * 3));
  last = now;
  draw();
  frame = requestAnimationFrame(tick);
}

function playback(stop) {
  paused = stop;
  if (stop) {
    reset();
    pull = 0;
    wakes.fill(0);
    draw?.();
  }
  document.body.classList.toggle("still", stop);
  if (mirror?.render) mirrorHint();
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
    setTimeout(() => { hint.textContent = ""; }, 1800);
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
    uniform sampler2D iris, live, past1, past2, past3, past4;
    uniform vec2 crop;
    uniform float mirrorAge;
    uniform vec2 size, aim;
    uniform float t, variant, gravity;
    uniform vec4 wake[6];
    vec2 spin(vec2 v, float angle){
      float c = cos(angle), s = sin(angle);
      return mat2(c,s,-s,c)*v;
    }
    out vec4 color;
    void main(){
      vec2 p = (gl_FragCoord.xy - size*.5)*vec2(1.,-1.) / min(size.y,size.x*1.42);
      float phase = (variant-37.)*2.39996;
      vec2 original = p;
      float paint = smoothstep(.225,.32,length(p));
      float energy = 0.;
      for(int i=0;i<6;i++) {
        float age = t - wake[i].z;
        if(age>1.8 || wake[i].w==0.) continue;
        vec2 center = wake[i].xy * size*.5 / min(size.y,size.x*1.42);
        vec2 delta = p-center;
        float d = dot(delta,delta);
        float force = wake[i].w * exp(-d*44.-age*2.7) * paint;
        p += spin(delta,force*1.3)-delta;
        energy += force;
      }
      float r = length(p);
      float a = atan(p.y,p.x+.0001);
      float flow = smoothstep(.23,.36,r)*(1.-smoothstep(.38,.57,r));
      float ripple = sin(t*.67+phase+34.*r)+.32*sin(a*8.+t);
      float ribbon = sin(11.*a + 32.*r + phase + 1.6*sin(5.*a-1.1*t) - t*.7);
      float bend = flow*(.09*ripple + .036*ribbon) + gravity*paint*2.8/(1.+r*3.);
      vec2 uv = spin(p,bend)*(1.+gravity*paint*.53) - flow*aim*.074;
      uv -= aim*.025*(1.-smoothstep(.16,.27,r));
      if(abs(uv.y)>.36) uv.y=sign(uv.y)*(.36+.17*(1.-exp(-5.88*(abs(uv.y)-.36))));
      vec3 ink = texture(iris,uv/vec2(1.6,1.067)+.5).rgb;
      // Sparse arcs follow the curled paint, with a different orbit on each ring.
      float ring = floor(r*92.);
      float trail = fract(a/6.2831853 * 24. + ring*7.37 + t*(.15+.18*sin(ring)) + phase);
      float streak = smoothstep(.8,.98,trail)*(1.-smoothstep(.98,1.,trail));
      float grain = abs(fract(r*92.)-.5);
      float glint = exp(-grain*grain*72.)*pow(max(0.,sin(ring*23.)),4.)*flow;
      ink += vec3(1.,.79,.41)*glint*streak*(.7+min(energy,1.)+gravity);
      float light = pow(.5+.5*ribbon, 13.) * flow;
      ink += vec3(.96,.43,.09)*light*(.34+gravity);
      ink += vec3(.18,.62,.97)*min(energy,1.)*pow(.5+.5*cos(r*170.+a*7.-t*5.),8.);
      ink += vec3(1.,.51,.13)*exp(-abs(length(original)-.278)*130.)*(.25+gravity);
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
      if(mirrorAge > 0. && r < .34){
        float dream = smoothstep(.7,3.,mirrorAge);
        vec2 q = p*3.1;
        float radius = length(q);
        float theta = a + dream*(.38*sin(radius*5.+t*.6)+dot(aim,q)) + gravity*4.;
        // Expansion brings the kaleidoscope toward the center without tracking faces.
        vec2 here = crop*q;
        vec3 current = texture(live,.5+here).rgb;
        float still = distance(current,texture(past3,.5+here).rgb);
        float closer = distance(current,texture(past3,.5+here*.82).rgb);
        float expansion = smoothstep(.02,.24,still-closer);
        float facet = abs(mod(theta+.524,1.048)-.524);
        vec2 glass = radius*vec2(cos(facet),sin(facet))*1.6-vec2(.78,.28);
        vec2 lens = mix(q,glass,dream*smoothstep(.35,.91,radius+.36*expansion));
        vec2 coord = .5 + crop*lens*(1.+gravity*1.6);
        vec3 face = texture(live,coord).rgb;
        float lum = dot(face,vec3(.299,.587,.114));
        vec3 fire = .53+.47*cos(vec3(.1,2.1,4.2)+lum*8.+radius*3.+phase);
        vec3 vision = mix(face,fire*(lum+.35),dream*(.38+.53*smoothstep(.2,.8,radius)));
        // Difference pairs disappear when movement stops. Each pair curls further inward.
        for(int i=0;i<4;i++){
          float age = float(i);
          vec2 pos = .5 + crop*spin(lens,.12*age)*(1.+age*.16);
          vec3 delta;
          if(i==0) delta=texture(live,pos).rgb-texture(past1,pos).rgb;
          else if(i==1) delta=texture(past1,pos).rgb-texture(past2,pos).rgb;
          else if(i==2) delta=texture(past2,pos).rgb-texture(past3,pos).rgb;
          else delta=texture(past3,pos).rgb-texture(past4,pos).rgb;
          float echo = smoothstep(.10,.75,length(delta));
          vision += dream*echo*(.55+.45*cos(vec3(.2,2.,4.)+age*1.8))*.72;
        }
        ink = mix(ink,vision,1.-smoothstep(.245,.34,r));
      }
      color = vec4(ink,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  function upload(texture) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  upload(image);
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
    gl.texParameteri(gl.TEXTURE_2D, wrap, gl.MIRRORED_REPEAT);
  }
  const detail = new Image();
  detail.fetchPriority = "low";
  detail.src = "iris.webp";
  detail.decode().then(() => {
    upload(detail);
    draw();
  }).catch(error => console.warn("Keeping the low-resolution iris", error));
  const uniform = key => gl.getUniformLocation(program, key);
  const inputs = ["live","past1","past2","past3","past4"].map(uniform);
  const age = uniform("mirrorAge"), crop = uniform("crop");
  // Redraw the last displayed textures at export resolution, without advancing the video.
  document.querySelector("#photo").onclick = () => {
    if (!mirror?.render || gl.isContextLost()) return;
    const portrait = document.createElement("canvas");
    portrait.width = portrait.height = 1024;
    const ctx = portrait.getContext("2d");
    try {
      // The mirror fades out at radius .34. Keep a narrow ring of the painted iris.
      canvas.width = canvas.height = 1366;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.arc(512, 512, 512, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(canvas, -171, -171);
    } finally {
      resize();
    }
    const link = document.createElement("a");
    link.download = "delusional-avatar.png";
    link.href = portrait.toDataURL("image/png");
    link.click();
    privacy.textContent = "Profile photo · 1024 × 1024 PNG";
  };
  const wake = uniform("wake[0]"), gravity = uniform("gravity");
  const size = uniform("size"), aim = uniform("aim"), t = uniform("t"), variant = uniform("variant");
  return () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(aim, x, y);
    gl.uniform1f(t, time);
    gl.uniform1f(variant, seed);
    gl.uniform4fv(wake, wakes);
    gl.uniform1f(gravity, pull);
    gl.uniform1f(age, mirror?.render?.(inputs, crop) || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

function resize() {
  const ratio = Math.min(devicePixelRatio, 2, (mirror?.render ? 960 : 1920) / Math.max(stage.clientWidth, stage.clientHeight));
  canvas.width = Math.round(stage.clientWidth * ratio);
  canvas.height = Math.round(stage.clientHeight * ratio);
  draw();
}

const camera = document.querySelector("#camera");
const privacy = document.querySelector("#privacy");
const notice = privacy.textContent;
let mirror;
function mirrorHint() {
  privacy.textContent = paused ? "Mirror paused · Press ▶ to resume" : "Drag to bend · Hold the mirror to rewrite";
}
function stopMirror(message = notice) {
  if (!mirror) return;
  const previous = mirror;
  mirror = null;
  previous.stream?.getTracks().forEach(track => track.stop());
  previous.dispose?.();
  camera.textContent = "Use my camera";
  camera.setAttribute("aria-pressed", "false");
  privacy.textContent = message;
  document.body.classList.remove("mirroring");
  if (previous.render) resize();
}
camera.onclick = async () => {
  if (mirror) return stopMirror();
  const session = mirror = {};
  camera.textContent = "Cancel";
  camera.setAttribute("aria-pressed", "true");
  privacy.textContent = "Waiting for camera permission…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video:{facingMode:"user",width:{ideal:640},height:{ideal:480}}, audio:false
    });
    if (session !== mirror) return stream.getTracks().forEach(track => track.stop());
    session.stream = stream;
    camera.textContent = "Stop camera";
    stream.getVideoTracks()[0].onended = () => {
      if (session === mirror) stopMirror("Camera disconnected");
    };
    privacy.textContent = "Starting the mirror…";
    const {start} = await import("./mirror.js");
    if (session !== mirror) return;
    await start(session, canvas.getContext("webgl2"), () => paused);
    if (session !== mirror) return;
    document.body.classList.add("mirroring");
    mirrorHint();
    resize();
  } catch (error) {
    if (session === mirror) stopMirror(error.name === "NotAllowedError" ?
      "Camera blocked. The demo still works." : "Camera unavailable. Try the demo.");
  }
};
window.addEventListener("pagehide", () => stopMirror());
document.addEventListener("visibilitychange", () => { if (document.hidden) stopMirror(); });
playback(paused);
const art = new Image();
art.src = "iris-small.webp";
art.decode().then(() => {
  const gl = canvas.getContext("webgl2", {alpha:false});
  if (!gl) throw Error("WebGL 2 unavailable");
  draw = renderer(gl, art);
  if (navigator.mediaDevices?.getUserMedia) {
    camera.hidden = privacy.hidden = false;
    canvas.addEventListener("webglcontextlost", () => stopMirror());
  }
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
  hint.textContent = "";
});
