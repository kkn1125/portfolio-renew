// Run against the Vite dev server with Playwright available on NODE_PATH.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  try {
    const page = await browser.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto(process.argv[2] || "http://127.0.0.1:5168/");
    await page.locator(".wordmark").focus();
    await page.keyboard.press("/");
    await page.keyboard.type("copyResume");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "이력서 미리보기" });
    const field = dialog.getByLabel("복사할 항목");
    const preview = dialog.getByLabel("복사할 내용");
    const full = await preview.inputValue();
    const entries = new Map();
    const titles = await field.locator("option").allTextContents();
    for (const [index, title] of titles.entries()) {
      await field.selectOption({ index });
      const text = await preview.inputValue();
      assert.ok(text.trim() && full.includes(text), title);
      const name = index ? "항목 복사" : "전체 복사";
      await dialog.getByRole("button", { name }).click();
      await dialog.getByRole("status").filter({ hasText: /복사했습니다/ }).waitFor();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      assert.equal(copied.replaceAll("\r\n", "\n"), text, title);
      entries.set(title, text);
    }

    assert.ok(full.startsWith(entries.get("한 줄 소개") + "\n\n대표 성과\n"));
    assert.doesNotMatch(full, /^(?:#|[-*] )|undefined|\d+%|\d+ms/m);
    const lines = full.split("\n").filter(Boolean);
    assert.equal(new Set(lines).size, lines.length);
    const highlights = entries.get("대표 성과").split("\n\n");
    assert.equal(highlights.length, 3);
    assert.match(highlights[0], /카드톡.*1만 명 규모의 소켓 부하 테스트.*지수 백오프.*멈춤 현상 개선/s);
    assert.match(highlights[1], /Wedding Pro.*단일 SQL.*QueryBuilder/s);
    assert.match(highlights[2], /CMS.*기업.*1\+5C회에서 1회/s);
    const career = entries.get("개발 경력");
    assert.match(career, /과거 시점 재고 역산 로직 구현 및 검증/);
    assert.doesNotMatch(career, /건축/);
    assert.match(entries.get("기타 경력"), /건축/);
    assert.equal(entries.get("개인·팀 프로젝트").split("\n\n").length, 2);
    console.log("PASS /copyResume", entries.size, "clipboard checks");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
