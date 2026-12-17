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
    await button.waitFor();
    assert.equal(await page.evaluate(() => window.options), undefined);
    await button.click();
    await page.locator(".mirroring").waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => window.options.audio), false);
    await button.click();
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
