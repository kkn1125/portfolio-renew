// Run against the Vite dev server with Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.argv[2] || "http://127.0.0.1:5168/";
const paths = [
  "/portfolio/onflou/cardtalk",
  "/portfolio/side/nuvia",
  "/portfolio/side/game-rpg",
  "/portfolio/fov/kalis",
  "/portfolio/side/snappoll",
];

async function check(browser, width, height, mode, count, reduced = false) {
  const colorScheme = width === 1440 ? "dark" : "light";
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme,
    hasTouch: width < 500,
    reducedMotion: width === 768 ? "no-preference" : "reduce",
  });
  if (reduced)
    await page.addInitScript(() =>
      localStorage.setItem("studio-motion", "reduce"),
    );
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  const featuredProjects = paths.slice(0, count).reverse();
  await page.route("**/src/common/portfolio.config.ts*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body:
        "export const PORTFOLIO_CONFIG=" +
        JSON.stringify({ mode, featuredProjects }),
    }),
  );
  if (mode === "3d" && !reduced) {
    await page.goto(new URL("about", base).href);
    await page.locator(".wordmark").click();
    const poster = page.locator(".studio-view");
    await poster.waitFor({ state: "attached" });
    assert.ok(
      (await poster.getAttribute("src")).endsWith(
        `/workspace-${colorScheme}.webp`,
      ),
    );
    assert.ok(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector("#wrapper"))
            .backgroundColor ===
          getComputedStyle(document.querySelector(".site-header"))
            .backgroundColor,
      ),
    );
    await poster.evaluate((img) => img.decode());
  } else await page.goto(base);
  await page.waitForSelector("#career", { state: "attached" });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
  if (mode === "flat") {
    assert.equal(await page.locator(".personal-project").count(), 2);
    assert.equal(await page.locator(".studio").count(), 0);
    assert.ok(
      !requests.some((url) =>
        /\.glb|\/studio\/workspace|\/deps\/three/.test(url),
      ),
    );
  } else {
    if (!reduced) await page.waitForSelector("canvas.ready");
    else assert.ok(!requests.some((url) => url.endsWith(".glb")));
    const rooms = page.locator(".room-link");
    assert.deepEqual(
      await rooms.evaluateAll((links) => links.map((el) => el.pathname)),
      featuredProjects,
    );
    const articles = page.locator(".plan-projects article");
    const chair = page.getByRole("button", {
      name: "의자에서 일어나 기지개 켜기",
    });
    if (reduced) assert.equal(await chair.count(), 0);
    if (!reduced) {
      const seat = await chair.boundingBox();
      assert.ok(seat.width >= 44);
      if (width < 500) await chair.tap();
      else if (width === 768) await chair.press("Enter");
      else await chair.click();
      await page.waitForFunction((x) => {
        const el = document.querySelector(".chair-hit");
        return (
          el.getAttribute("aria-disabled") === "true" &&
          el.getBoundingClientRect().x < x - 20
        );
      }, seat.x);
      await page.waitForSelector(".chair-hit:not([aria-disabled])");
      assert.ok(Math.abs((await chair.boundingBox()).x - seat.x) < 12);
      const toy = page.getByRole("button", { name: "문어 인형 뒤집기" });
      const hearts = toy.locator("span");
      const hiddenHearts = () =>
        hearts.evaluateAll((nodes) =>
          nodes.every((el) => getComputedStyle(el).opacity === "0"),
        );
      assert.equal(await hearts.count(), 3);
      assert.ok(await hiddenHearts());
      if (width < 500) await toy.tap();
      else await toy.click();
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll(".plush-hit span")).some(
          (el) => Number(getComputedStyle(el).opacity) > 0,
        ),
      );
      await page.waitForSelector('.plush-hit[aria-pressed="true"]');
      await hearts.evaluateAll((nodes) =>
        Promise.all(
          nodes.flatMap((el) => el.getAnimations().map((a) => a.finished)),
        ),
      );
      assert.ok(await hiddenHearts());
      if (width === 1440) {
        await page.mouse.wheel(0, 500);
        await page.waitForFunction(() => scrollY > 0 && scrollY < 500);
        await page.waitForFunction(() => scrollY === 500);
      }
    }
    await page.locator(".studio-action").click();
    await page.waitForFunction(
      () =>
        Math.abs(
          document.querySelector("#selected").getBoundingClientRect().top -
            document.querySelector(".site-header").offsetHeight,
        ) < 2 &&
        !document.documentElement.classList.contains("lenis-scrolling"),
    );
    const pointAtRoom = async (i) => {
      const box = await rooms.nth(i).boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      if (width < 500) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    };
    const checkStop = async (i) => {
      await page.waitForFunction((index) => {
        const sheet = document.querySelector(".plan-sheet");
        const article = document.querySelectorAll(".plan-projects article")[
          index
        ];
        const top =
          sheet.offsetLeft === article.parentElement.offsetLeft
            ? sheet.getBoundingClientRect().bottom
            : document.querySelector(".site-header").offsetHeight;
        return (
          !document.documentElement.classList.contains("lenis-scrolling") &&
          Math.abs(article.getBoundingClientRect().top - top) < 2 &&
          document
            .querySelectorAll(".room-link")
            [index].getAttribute("aria-current") === "step"
        );
      }, i);
      await page
        .locator(".plan-sheet .plan-callout")
        .waitFor({ state: "visible" });
      assert.ok(
        await articles.nth(i).evaluate((article) => {
          const path = document.querySelector(".plan-callout path");
          const y =
            path.getPointAtLength(path.getTotalLength()).y +
            path.ownerSVGElement.getBoundingClientRect().top;
          return (
            y > article.querySelector("h3").getBoundingClientRect().bottom &&
            y < article.querySelector("p").getBoundingClientRect().top
          );
        }),
      );
    };
    await checkStop(0);
    assert.equal(await page.locator(".room-link:visible").count(), count);
    if (!reduced) {
      for (const [step, i] of [...featuredProjects.keys(), 0].entries()) {
        if (step === 1) {
          await page.mouse.move(width * 0.5, height * 0.55);
          const previous = await page
            .locator(".plan-callout path")
            .getAttribute("d");
          await page.mouse.wheel(0, 110);
          await page.waitForFunction(() => {
            const top = document
              .querySelector(".project-plan")
              .getBoundingClientRect().top;
            return (
              top < document.querySelector(".site-header").offsetHeight - 5
            );
          });
          await page.locator(".plan-callout").waitFor({ state: "hidden" });
          assert.equal(
            await page.locator(".plan-callout path").getAttribute("d"),
            previous,
          );
        } else if (step) await pointAtRoom(i);
        await checkStop(i);
        await page.waitForFunction(
          (index) =>
            document
              .querySelectorAll(".room-link")
              [index].classList.contains("current"),
          i,
        );
        await page.waitForFunction((index) => {
          const walk = document.querySelector(".plan-route.current .walk");
          const article = document.querySelectorAll(".plan-projects article")[
            index
          ];
          return (
            walk &&
            getComputedStyle(article).opacity === "1" &&
            [
              ...document.querySelectorAll(".plan-room.current .plan-line"),
              walk,
            ].every(
              (line) =>
                parseFloat(getComputedStyle(line).strokeDashoffset) === 0,
            )
          );
        }, i);
        const route = await page
          .locator(".plan-route.current .walk")
          .getAttribute("d");
        if (i === 0) assert.match(route, /^M42 245H/);
        assert.match(
          route,
          new RegExp(i < Math.ceil(count / 2) ? "V205$" : "V285$"),
        );
        if (width === 390 && i === 2) {
          const control = await page
            .getByRole("button", { name: "움직임 줄이기" })
            .boundingBox();
          const before = (await articles.nth(i).boundingBox()).y;
          for (const state of ["reduce", "full"]) {
            // Touch the sticky button without Playwright scrolling it into view.
            await page.touchscreen.tap(
              control.x + control.width / 2,
              control.y + control.height / 2,
            );
            await page.waitForSelector(`.studio[data-motion="${state}"]`);
            if (state === "full")
              await page.waitForSelector(".plan-route.current");
            await page.waitForFunction(
              ([index, y]) =>
                Math.abs(
                  document
                    .querySelectorAll(".plan-projects article")
                    [index].getBoundingClientRect().top - y,
                ) < 2,
              [i, before],
            );
          }
        }
      }
    }
    await pointAtRoom(count - 1);
    await checkStop(count - 1);
    if (width === 1440) {
      await page.mouse.wheel(0, -115);
      await checkStop(count - 2);
      await pointAtRoom(count - 1);
      await checkStop(count - 1);
    }
    const top = await page.evaluate(() => scrollY);
    await pointAtRoom(count - 1);
    await page.waitForURL("**" + featuredProjects.at(-1));
    await page.waitForSelector(".detail-grid");
    assert.ok(!(await page.locator("html.lenis").count()));
    await page.goBack();
    await page.waitForSelector(".project-plan");
    await page
      .locator(".plan-projects img")
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 3, top);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS", width, height, mode, count, reduced ? "reduced" : "");
}

(async () => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    await check(browser, 1440, 900, "flat", 4);
    await check(browser, 1440, 900, "3d", 4);
    await check(browser, 768, 1024, "3d", 3);
    await check(browser, 390, 844, "3d", 5);
    await check(browser, 320, 568, "3d", 4, true);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
