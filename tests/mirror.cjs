// With Playwright available, serve site/ on localhost and run node tests/mirror.cjs <url>.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async options => {
        window.options = options;
        const source = document.createElement("canvas");
        source.getContext("2d").fillRect(0, 0, 300, 150);
        const stream = source.captureStream(30);
        window.track = stream.getVideoTracks()[0];
        if (window.delay) await new Promise(resolve => { window.release = resolve; });
        return stream;
      };
    });
    await page.goto(process.argv[2]);
    const button = page.locator("#camera");
    const photo = page.locator("#photo");
    await button.waitFor();
    assert.equal(await photo.isVisible(), false);
    assert.equal(await page.evaluate(() => window.options), undefined);
    await button.click();
    await page.locator(".mirroring").waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => window.options.audio), false);
    const [download] = await Promise.all([page.waitForEvent("download"), photo.click()]);
    assert.equal(download.suggestedFilename(), "delusional-avatar.png");
    const png = await require("node:fs/promises").readFile(await download.path());
    const pixels = await page.evaluate(async data => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = image.width;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3];
      return [image.width, image.height, alpha(0, 0), alpha(900, 900), alpha(512, 512), alpha(512, 30)];
    }, png.toString("base64"));
    assert.deepEqual(pixels, [1024, 1024, 0, 0, 255, 255]);
    await button.click();
    assert.equal(await photo.isVisible(), false);
    assert.equal(await page.evaluate(() => window.track.readyState), "ended");
    await page.evaluate(() => { window.delay = true; });
    await button.click();
    await button.click();
    await page.evaluate(() => window.release());
    assert.equal(await page.evaluate(() => window.track.readyState), "ended");
  } finally {
    await browser.close();
  }
})();
