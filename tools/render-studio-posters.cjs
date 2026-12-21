// Capture the studio's first WebGL frame at the exact aspect ratio of .studio-view.
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const mode of ["light", "dark"]) {
      const page = await browser.newPage({
        colorScheme: mode,
        viewport: { width: 1190, height: 1088 },
      });
      await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent =
            ".studio-view { position:absolute; inset:0; width:100%; height:100%; margin:0; }";
          document.head.append(style);
        });
        // Read before the browser clears the WebGL drawing buffer after paint.
        const observer = new MutationObserver(() => {
          const canvas = document.querySelector(".studio-stage canvas.ready");
          if (!canvas) return;
          observer.disconnect();
          window.poster = canvas.toDataURL("image/webp", 0.95);
        });
        observer.observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ["class"],
        });
      });
      await page.goto(process.argv[2] || "http://127.0.0.1:5168/");
      await page.waitForFunction(() => window.poster);
      const poster = await page.evaluate(() => window.poster);
      assert.match(poster, /^data:image\/webp;base64,/);
      const bytes = Buffer.from(poster.split(",")[1], "base64");
      assert.ok(bytes.length > 20000, "Empty studio frame");
      writeFileSync(
        join(__dirname, "../public/studio", `workspace-${mode}.webp`),
        bytes,
      );
      console.log(mode, bytes.length);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
