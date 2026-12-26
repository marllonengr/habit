import { chromium, webkit } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
const browser = process.env.WEBKIT
  ? await webkit.launch()
  : await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
const url = "http://127.0.0.1:4174/";
try {
  const ctx = await browser.newContext({
    viewport: { width: 393, height: 852 },
    locale: "pt-BR",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  await page.goto(url);
  await page.locator(".hero").waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const [width, height] of [
    [393, 852],
    [1440, 940],
    [320, 680],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Hoje", "Histórico", "Estatísticas", "Ajustes"]) {
      await click(name);
      if (name === "Estatísticas") await page.locator(".metrics").waitFor();
      await page.waitForTimeout(300);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + name,
      );
      if (name === "Hoje" && [393, 1440].includes(width))
        await page.screenshot({
          path:
            "work/" + (process.env.WEBKIT ? "webkit-" : "") + width + ".png",
        });
    }
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await click("Hoje");
  await click("Nova atividade");
  await page.getByLabel("Nome", { exact: true }).fill("Meditar");
  await click("Salvar");
  await button("Concluir Meditar").waitFor();
  await click("Concluir Meditar");
  await button("Desmarcar Meditar").waitFor();
  await ctx.setOffline(true);
  await page.reload();
  await button("Desmarcar Meditar").waitFor();
  await page.locator(".item").first().click();
  await page.getByPlaceholder("Opcional").fill("32");
  await click("Concluir");
  await page.getByText("32 min", { exact: true }).waitFor();
  await page.reload();
  await click("Estatísticas");
  await page.getByText("32 min", { exact: true }).waitFor();
  await click("Ajustes");
  const [backup] = await Promise.all([
    page.waitForEvent("download"),
    click("Exportar backup"),
  ]);
  await backup.saveAs("work/export.json");
  page.on("dialog", async (d) => d.accept());
  await click("Redefinir dados");
  await page.getByText("Baixar cópia anterior").waitFor();
  await page.locator("input[type=file]").setInputFiles("work/export.json");
  await page.waitForTimeout(350);
  await click("Hoje");
  await button("Desmarcar Meditar").waitFor();
  await ctx.setOffline(false);
  await click("Ajustes");
  if (await page.locator("input[type=email]").count()) {
    await page.route("**/auth/v1/token**", (route) =>
      route.fulfill({
        status: 400,
        json: {
          error: "invalid_grant",
          error_description: "Invalid login credentials",
        },
      }),
    );
    await page.locator("input[type=email]").fill("test@example.test");
    await page.locator("input[type=password]").fill("invalid-test-input");
    await click("Entrar");
    await page.getByText(/Não foi possível concluir/).waitFor();
    await click("Esqueci a senha");
    await button("Enviar link").waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "OK: 4 larguras, navegação, cadastro de hábito, offline, medidas, restauração e login inválido simulado.",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
