import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("deriva cotas somente com referência e conserva leituras por cota após reabrir", async ({ page }, testInfo) => {
  const api = testInfo.config.metadata.apiURL;
  async function criar(rota, dados) {
    const resposta = await page.request.post(api + rota, { data: dados });
    expect(resposta.status(), rota).toBe(201);
    return resposta.json();
  }

  await criar("/auth/register", { nome: "Teste SPT", email: randomUUID() + "@example.com", senha: randomUUID() });
  const obra = await criar("/obras", { nome: "Cotas de sondagem" });
  const rota = `/obras/${obra.id}/sondagens`;
  await criar(rota, {
    nome: "SP-01", dadosCabecalho: {}, leituras: [{ cota: -7.125 }, { cota: 0 }],
  });
  await page.goto(rota);

  const boca = page.getByLabel("Cota da boca (m)");
  const adicionar = page.getByRole("button", { name: "Adicionar", exact: true });
  const linhas = page.getByRole("table").locator("tbody tr");
  const profundidade = (i) => linhas.nth(i).getByRole("spinbutton").nth(0);
  const cota = (i) => linhas.nth(i).getByRole("spinbutton").nth(1);
  const duplicar = (i) => linhas.nth(i).getByRole("button", { name: "Duplicar leitura" }).click();
  async function salvarEReabrir() {
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Alterações salvas com sucesso.")).toBeVisible();
    await page.reload();
    await expect(boca).toBeVisible();
  }

  await adicionar.click();
  await expect(profundidade(2)).toHaveValue("1");
  await expect(cota(2)).toHaveValue("");
  await duplicar(0);
  await expect(profundidade(3)).toHaveValue("2");
  await expect(cota(3)).toHaveValue("");

  await boca.fill("0");
  await expect(cota(0)).toHaveValue("-7.125");
  await expect(cota(1)).toHaveValue("0");
  await expect(cota(2)).toHaveValue("-1.00");
  await expect(cota(3)).toHaveValue("-2.00");
  await adicionar.click();
  await expect(cota(4)).toHaveValue("-3.00");
  await duplicar(2);
  await expect(cota(5)).toHaveValue("-4.00");

  await profundidade(3).fill("0");
  await expect(cota(3)).toHaveValue("0.00");
  await salvarEReabrir();
  await expect(boca).toHaveValue("0");
  await expect(cota(4)).toHaveValue("-3");
  await expect(cota(5)).toHaveValue("-4");

  await boca.fill("-2");
  await expect(cota(2)).toHaveValue("-3.00");
  await profundidade(2).fill("");
  await expect(cota(2)).toHaveValue("");
  await cota(2).fill("-8.25");
  await boca.fill("");
  await expect(cota(2)).toHaveValue("-8.25");
  await expect(cota(3)).toHaveValue("");
  await salvarEReabrir();
  await expect(boca).toHaveValue("");
  await expect(profundidade(0)).toHaveValue("");
  await expect(cota(0)).toHaveValue("-7.125");
  await expect(cota(1)).toHaveValue("0");
  await expect(cota(2)).toHaveValue("-8.25");
  await expect(profundidade(3)).toHaveValue("0");
  await expect(cota(3)).toHaveValue("");
  await expect(cota(4)).toHaveValue("");
  await expect(cota(5)).toHaveValue("");

  // Sem boca, editar a profundidade de uma leitura por cota não cria uma referência.
  await profundidade(0).fill("2.5");
  await expect(cota(0)).toHaveValue("-7.125");
  await profundidade(0).fill("");
  await expect(cota(0)).toHaveValue("-7.125");
});
