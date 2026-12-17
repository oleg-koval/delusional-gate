const soundButton = document.querySelector("#sound");

function createSound(ctx) {
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(ctx.destination);
  const field = ctx.createStereoPanner();
  field.connect(output);
  const echo = ctx.createDelay();
  echo.delayTime.value = .47;
  const feedback = ctx.createGain();
  feedback.gain.value = .38;
  echo.connect(feedback).connect(echo);
  feedback.connect(output);

  function tone(hz, level, target) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = hz;
    gain.gain.value = level;
    oscillator.connect(gain).connect(target);
    oscillator.start();
    return {oscillator, gain};
  }

  const voices = [110, 110.7, 165, 331, 440].map((hz, i) => {
    const {oscillator} = tone(hz, [.31, .22, .14, .09, .065][i], field);
    tone(.07 + .041 * i, 5 + i * 3, oscillator.detune);
    return oscillator;
  });
  tone(.052, .24, field.pan);

  function bell(hz) {
    const now = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - .8;
    pan.connect(output);
    pan.connect(echo);
    for (const ratio of [1, 2.71, 4.12]) {
      const {oscillator, gain} = tone(hz * ratio, 0, pan);
      gain.gain.linearRampToValueAtTime(.17 / ratio, now + .035);
      gain.gain.exponentialRampToValueAtTime(.0001, now + 4 / ratio);
      oscillator.stop(now + 4 / ratio);
    }
  }

  let timer, last = -Infinity, settle;
  function rain() {
    if (ctx.state === "running") bell([330, 440, 494, 554, 660, 830][Math.floor(Math.random() * 6)]);
    timer = setTimeout(rain, 3200 + Math.random() * 4500);
  }
  timer = setTimeout(rain, 700);
  output.gain.setTargetAtTime(.17, ctx.currentTime, .35);
  return {
    ctx,
    steer(x, y, pull = 0) {
      clearTimeout(settle);
      if (pull) settle = setTimeout(() => this.steer(x, y), 1200);
      const now = ctx.currentTime;
      field.pan.setTargetAtTime(x * .7, now, .16);
      voices.forEach((voice, i) => {
        voice.detune.setTargetAtTime(-y * 110 + pull * (120 + 125 * i), now, pull ? .4 : .18);
      });
      if ((pull || Math.abs(x) + Math.abs(y) > .6) && now - last > .65) {
        last = now;
        bell(pull ? 880 : 440 * 2 ** (Math.round(x * 4) / 12));
      }
    },
    stop() {
      clearTimeout(timer);
      clearTimeout(settle);
      output.gain.setTargetAtTime(0, ctx.currentTime, .022);
      setTimeout(() => ctx.close().catch(() => {}), 160);
    },
  };
}

function mute() {
  window.portalAudio?.stop();
  window.portalAudio = null;
  soundButton.setAttribute("aria-pressed", "false");
}

soundButton.hidden = !window.AudioContext;
soundButton.onclick = async () => {
  if (window.portalAudio) return mute();
  let ctx;
  try {
    ctx = new AudioContext();
    window.portalAudio = createSound(ctx);
    soundButton.title = "Toggle ambient sound";
    soundButton.setAttribute("aria-pressed", "true");
    await ctx.resume();
  } catch {
    if (window.portalAudio && window.portalAudio.ctx !== ctx) return;
    if (!window.portalAudio && ctx) ctx.close().catch(() => {});
    mute();
    soundButton.title = "Audio unavailable. Tap to retry.";
  }
};

document.addEventListener("visibilitychange", () => {
  const current = window.portalAudio;
  if (!current) return;
  const change = document.hidden ? current.ctx.suspend() : current.ctx.resume();
  change.catch(() => { if (window.portalAudio === current) mute(); });
});
window.addEventListener("pagehide", mute);
