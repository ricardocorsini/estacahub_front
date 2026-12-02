import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const metodos = {
  decourtQuaresma: "Décourt–Quaresma",
  aokiVelloso: "Aoki–Velloso",
};
const criterios = {
  geotecnico_global: "Geotécnico · global",
  geotecnico_parcial: "Geotécnico · por parcelas",
  estrutural: "Estrutural",
};
const duasCasas = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

function carga(valorCSV, unidade) {
  expect(valorCSV).toBeTruthy();
  return duasCasas.format(Number(valorCSV)) + " " + unidade;
}

test("caso v1 coincide com o gabarito na tela e no memorial usando a API real", async ({ page }, testInfo) => {
  const { entrada, esperados } = JSON.parse(readFileSync(process.env.ESTACAHUB_REFERENCIA, "utf8"));
  async function cadastrar(rota, dados) {
    const resposta = await page.request.post(testInfo.config.metadata.apiURL + rota, { data: dados });
    expect(resposta.status(), "POST " + rota).toBe(201);
    return resposta.json();
  }

  // O contexto da página recebe o cookie HttpOnly emitido pela rota real de cadastro.
  await cadastrar("/auth/register", {
    nome: "Teste de carga", email: randomUUID() + "@example.com", senha: randomUUID(),
  });
  const obra = await cadastrar("/obras", { nome: "Caso interno v1" });
  const base = "/obras/" + obra.id;
  await cadastrar(base + "/estacas", entrada.estaca);
  await cadastrar(base + "/sondagens", entrada.sondagem);

  await page.goto(base + "/carga-admissivel");
  await page.getByLabel("Estaca", { exact: true }).selectOption({ label: entrada.estaca.nome });
  await page.getByLabel("Sondagem SPT").selectOption({ label: entrada.sondagem.nome });
  await page.getByText("Critérios de cálculo", { exact: true }).click();
  const opcoes = entrada.opcoes;
  await page.getByLabel("Desprezar o último metro de atrito").setChecked(opcoes.desprezaUltimoMetroAtrito);
  await page.getByLabel("Aplicar redutor de ponta por tipo de estaca").setChecked(opcoes.aplicaRedutorPonta);
  await page.getByLabel("Limitar a resistência de ponta à do fuste").setChecked(opcoes.limitaPontaPorAtrito);
  await page.getByLabel("Tratamento da ponta").selectOption(opcoes.tratamentoPonta);
  await page.getByRole("button", { name: "Calcular", exact: true }).click();

  const painel = page.getByRole("region", { name: "Cota analisada" });
  await expect(painel.getByText(entrada.estaca.nome + " · " + entrada.sondagem.nome)).toBeVisible();
  const seletor = painel.getByLabel("Cota de ponta", { exact: true });
  await expect(seletor).toHaveValue("8"); // Maior cota atendida nos dois métodos na memória manual.
  async function conferirCargas(cota, unidade) {
    const linhas = esperados.filter(linha => linha.cotaPontaM === cota);
    expect(linhas.map(linha => linha.metodo).sort()).toEqual(Object.keys(metodos).sort());
    for (const linha of linhas) {
      const grupo = painel.getByRole("group", { name: metodos[linha.metodo], exact: true });
      const valor = unidade === "tf" ? linha.cargaAdmissivelFinalTf : linha.cargaAdmissivelFinalKn;
      await expect(grupo.getByText(carga(valor, unidade), { exact: true })).toBeVisible();
      await expect(grupo.getByText(criterios[linha.criterioGovernante], { exact: true })).toBeVisible();
    }
  }
  for (const cota of ["8", "9", "7"]) {
    await seletor.selectOption(cota);
    await conferirCargas(cota, "tf");
  }
  await seletor.selectOption("8");
  await page.getByRole("button", { name: "kN", exact: true }).click();
  await conferirCargas("8", "kN");
  await painel.getByRole("button", { name: "Ver memorial da cota" }).click();
  await expect(page.getByRole("heading", { name: "Memorial da cota 8 m" })).toBeVisible();

  const tabela = page.getByRole("region", { name: "Resistências e cargas admissíveis" }).getByRole("table");
  const colunas = await tabela.getByRole("columnheader").allTextContents();
  for (const linha of esperados.filter(linha => linha.cotaPontaM === "8")) {
    const coluna = colunas.indexOf(metodos[linha.metodo]);
    expect(coluna).toBeGreaterThan(0);
    for (const [nome, campo] of [
      [/Resistência lateral/, "resistenciaLateralKn"],
      [/Resistência de ponta considerada/, "resistenciaPontaKn"],
    ]) {
      const parcela = tabela.getByRole("row").filter({ has: page.getByRole("rowheader", { name: nome }) });
      // A primeira coluna contém o cabeçalho da linha e as seguintes contêm valores.
      await expect(parcela.getByRole("cell").nth(coluna - 1)).toHaveText(carga(linha[campo], "kN"));
    }
  }
});
