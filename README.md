# React + Vite

Frontend do EstacaHub/EstacaCalc com React, Vite e Tailwind CSS.

## Autenticação e endereço da API

Crie `.env.local` a partir de `.env.example` para desenvolvimento. O build de
produção usa `.env.production` e aponta para:

```text
https://api.estacahub.com/api
```

A sessão é mantida por cookie `HttpOnly`, portanto todas as chamadas usam
`credentials: include`. Cadastro, login, restauração da sessão, proteção das
rotas e logout estão centralizados em `AuthContext`.

```bash
npm ci
npm run dev
npm run build
```

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


## Tarefas pendentes 

### Dados de Obra
- Em Dados de Obra vamos definir melhor o que é obrigatório e o que não é. 
- Opcional: mapa para selecionar uma coordenada do google maps. 
- Verificar se a foto não é melhor mais formato padrão paisagem. 

### Sondagens

- No lançamento de sondagem precisamos criar alguns alertas/erros. Por exemplo: Solo ausente, NSPT = 0, Esqueceu de colocar o tipo de solo... não colocou a quantidade de solo suficiente para a profundidade da sondagem. Aviso para nível de água ausente... NSPT com vírgula, negativo etc. 
- No lançamento da leitura, os inputs estão apertados. Arrumar. 
- Criar o crtl + Z no lançamento da sondagem. 
- Melhorar a imagem baixada do relatório. Está ruim.
- Inserir comando para duplicar sondagem.
- Melhorias no layout dessa tela. 

### Tela da edição de obra

- Essa tela é a que aparece logo após clicar em uma obra. Se torna dispensável a escolha de obra nessa tela, acaba ficando poluído. Remover. Fazer isso, utilizando o plugin no GPT com o github. 

### ESTACAS 

- Melhorar o mini-mapa. Precisa ter uma locação maior, e melhor organizado na tela. Além disso, exportar um bom dxf, com eixos, e tudo que for necessário.

### CARGA ADMÍSSÍVEL 

- Organizar melhor a tela, para informações mais visíveis. 





## Relatórios da obra

Em **Relatórios**, selecione uma ou todas as estacas e sondagens, ajuste os critérios e clique em **Preparar relatórios**. O servidor calcula cada par no modo por sondagem pelos métodos Décourt–Quaresma e Aoki–Velloso. As quatro saídas usam a mesma preparação e data de emissão.

| Saída | Conteúdo |
| --- | --- |
| XLSX | Dez abas com identificação, cadastros, leituras SPT, resumo, curvas numéricas, parâmetros e memória de ponta e fuste. |
| PDF compacto | Quadro de atendimento por par, carga prevista, cota e capacidades dos dois métodos. |
| PDF completo | Resumo, cadastros, leituras, curvas, gráfico e memorial detalhado em uma cota por par. |
| JSON | Contrato de intercâmbio `estacahub-relatorio` 1.0.0. O [JSON Schema](public/schemas/relatorio-v1.json) usa o padrão 2020-12. |

No JSON, associe `analises[].estacaId` e `sondagemId` aos registros dos vetores exportados. `cotaAtendeM` é a maior cota amostrada em que os dois métodos alcançam a carga prevista positiva. Quando o campo é nulo, o memorial mostra a cota mais profunda calculada. Pares com erro de perfil têm `estado: "indisponivel"`, código e mensagem. Falhas de sessão ou comunicação interrompem a preparação. Em obras sem pares, as saídas contêm os cadastros disponíveis. Cotas e profundidades estão em metros, diâmetros em centímetros e as unidades de força constam nos campos. Valores ausentes usam `null`.

## Teste de carga admissível com API real

Na raiz do frontend, use `npm run test:e2e:carga-real` para conferir a tela em Chromium com a FastAPI e um PostgreSQL temporário. O teste compara as cotas de 9, 8 e 7 m com os dois métodos do [caso-padrão interno v1](https://github.com/ricardocorsini/estacahub_back/tree/02c80c98bdacce289ee2b4b95107525bb6b93370/tests/referencias/carga_admissivel_v1). Na cota de 8 m, verifica também a troca de tf para kN, o critério governante e as resistências de ponta e fuste no memorial. As comparações usam os valores do CSV arredondados a duas casas, como na interface.

### Preparação local ou em CI (Linux)

Use Node compatível com o Vite do projeto, Python compatível com o backend e os binários de servidor PostgreSQL `initdb` e `pg_ctl` no PATH. Execute com um usuário comum do sistema, como exige o `initdb`. O Git do backend precisa conter o commit do caso-padrão vinculado acima. O teste lê os arquivos dessa revisão e executa a API da árvore de trabalho atual.

```bash
# Na raiz de estacahub_front, com o backend clonado ao lado.
export ESTACAHUB_BACK=../estacahub_back
python -m venv "$ESTACAHUB_BACK/.venv"
source "$ESTACAHUB_BACK/.venv/bin/activate"
python -m pip install -r "$ESTACAHUB_BACK/requirements.txt"
npm ci
npx playwright install --with-deps chromium
npm run test:e2e:carga-real
```

Em distribuições que instalam os utilitários do PostgreSQL fora do PATH, inclua o diretório indicado por `pg_config --bindir`. Em um checkout raso do backend, obtenha a referência com `git -C "$ESTACAHUB_BACK" fetch origin 02c80c98bdacce289ee2b4b95107525bb6b93370`.

A cada execução, o comando cria um cluster em diretório temporário, escolhe uma porta local para o banco, inicia a API em `127.0.0.1:8186` e o frontend em `127.0.0.1:5186`. As duas portas HTTP precisam estar livres. A conta, a obra, a estaca e a sondagem são criadas pelas rotas reais no banco do teste. Ao fim da execução, inclusive em falha de asserção, o cluster é encerrado e os dados são removidos. A suíte habitual com API simulada continua disponível em `npm run test:e2e`.
