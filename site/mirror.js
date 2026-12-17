// One live texture and four short-lived samples. No recorder or audio input.
export async function start(session, gl, paused) {
  const video = document.createElement("video");
  video.muted = video.playsInline = true;
  video.srcObject = session.stream;
  const frames = [];
  let inputs;
  session.dispose = () => {
    video.pause();
    video.srcObject = null;
    frames.forEach(frame => gl.deleteTexture(frame));
    inputs?.forEach(input => gl.uniform1i(input, 0));
  };
  await video.play();
  if (!video.srcObject) return;

  function upload(index) {
    gl.activeTexture(gl.TEXTURE1 + index);
    if (!frames[index]) {
      frames[index] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, frames[index]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.MIRRORED_REPEAT);
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.activeTexture(gl.TEXTURE0);
  }
  for (let i=0; i<5; i++) upload(i);
  const started = performance.now();
  let last = started, slot = 0, timestamp = -1;
  session.render = (locations, crop) => {
    inputs = locations;
    const now = performance.now();
    if (!paused() && video.readyState >= 2 && video.currentTime !== timestamp) {
      timestamp = video.currentTime;
      upload(0);
      if (now - last >= 125) {
        slot = slot % 4 + 1;
        upload(slot);
        last = now;
      }
    }
    const side = Math.min(video.videoWidth,video.videoHeight);
    gl.uniform2f(crop, -.5*side/video.videoWidth, .5*side/video.videoHeight);
    gl.uniform1i(inputs[0], 1);
    for (let i=1; i<=4; i++) gl.uniform1i(inputs[i], 2 + (slot-i+4)%4);
    return paused() ? .1 : .01 + (now-started)/1000;
  };
}
