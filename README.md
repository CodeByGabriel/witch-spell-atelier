# Witch Spell Atelier

Simulador de magia **fan-made** (feito por fã) inspirado em *Witch Hat Atelier*.
Você desenha um diagrama de feitiço à mão livre num canvas estilo papel — um
**anel**, um **sigilo** primário e **sinais** modificadores — e o sistema
reconhece o desenho, compila uma representação intermediária e renderiza
**efeitos animados** no canvas.

É um projeto de estudo e diversão: vanilla JavaScript + Vite + HTML5 Canvas, sem
frameworks pesados.

> ## ⚠️ Aviso de projeto fan-made (não-oficial)
> Este é um projeto **não-oficial, não-comercial e sem afiliação** com os
> detentores dos direitos de *Witch Hat Atelier* (Kamome Shirahama / Kodansha e
> parceiros). **Nenhum** asset, arte ou símbolo oficial é usado ou reproduzido
> aqui — os sigilos, sinais, termos e efeitos são **interpretações fan-made
> originais**, não regras canônicas. Feito apenas para aprender e brincar.

---

## Como rodar

Requisitos: Node.js 20+.

```bash
npm install     # instala o Vite
npm start       # sobe o dev server em http://127.0.0.1:5173
npm test        # roda a suíte de testes (parser + compilador) no Node
npm run build   # gera a versão de produção em dist/
```

Abra `http://127.0.0.1:5173`, desenhe um **anel** e um **sigilo** no centro e
**feche o anel** para conjurar.

> **Nota sobre `npm install`:** se aparecer um erro de certificado
> (`UNABLE_TO_VERIFY_LEAF_SIGNATURE` / `unable to verify the first certificate`),
> sua rede provavelmente está interceptando o TLS (proxy corporativo/antivírus).
> Soluções, da mais segura para a menos: apontar `NODE_EXTRA_CA_CERTS` para o
> certificado raiz da sua rede; usar outra rede; ou, por sua conta e risco em
> ambiente local, `npm config set strict-ssl false` (e reverter depois).

### Rodar sem instalar nada (fallback)

O app é ES modules puro e carrega o dicionário via `fetch`, então roda em
qualquer servidor estático — sem Vite. Útil se o `npm install` estiver bloqueado:

```bash
node serve.mjs   # abre em http://127.0.0.1:4178
```

O Vite continua necessário para o **build de produção** (`npm run build`) e o
deploy no GitHub Pages.

---

## Como o sistema funciona (a pipeline)

```
Desenho livre (pointer events)
  → Parser   (limpa → detecta anel → classifica → agrupa → reconhece)  ⇒ GlyphAST
  → Compiler (valida → agrega sinais → direção/qualidade/duração)       ⇒ SpellIR
  → Renderer (papel + tinta + 5 sistemas de partículas no canvas)
```

A cada traço adicionado o app **recomputa** toda a pipeline; um loop
`requestAnimationFrame` separado anima os efeitos.

### 1. Entrada (`src/input/`)
Eventos de ponteiro viram pontos em coordenadas do canvas (com correção da escala
CSS), são afinados por distância mínima e o traço é descartado se for curto demais.
Traços ganham ids sequenciais (`s1`, `s2`, …).

### 2. Parser → GlyphAST (`src/parser/`)
- **Limpeza:** suavização leve com kernel `[0.25, 0.5, 0.25]`.
- **Anel** (`ringDetector` + `topologicalFloodFill`): ajusta um círculo aos traços
  longos e mede a cobertura angular (anel **aberto**); depois rasteriza a tinta e
  faz um *flood fill* do exterior (4-vizinhos) para decidir se o anel está
  **fechado**. A transição aberto→fechado dispara o `activationEvent`. É a regra
  central: **anel fechado = feitiço ativo / anel aberto = preparado**.
- **Classificação + camadas:** cada traço ganha coordenadas polares relativas ao
  anel e é colocado numa camada (`center / middle / outer / ringBoundary`).
- **Agrupamento:** traços próximos viram *candidatos* de símbolo (BFS).
- **Reconhecimento** (`symbolRecognizer` + `templateMatcher` + `signRotation`):
  cada candidato é rasterizado num grid `40×40` (três espessuras) e comparado a
  cada template do dicionário por sobreposição + checagens estruturais. **Sinais**
  são primeiro girados de volta à pose canônica na base do anel (**270°**) antes
  de comparar — a rotação necessária *é* o significado direcional do sinal.
- **Montagem do GlyphAST:** escolhe o **sigilo primário**, junta **signs[]**,
  **unknowns[]**, marca múltiplos sigilos/anéis como não suportados, calcula
  métricas globais e **warnings**.

### 3. Compiler → SpellIR (`src/compiler/`)
Valida e **rejeita** quando: não há anel; há múltiplos anéis; há múltiplos sigilos
primários; falta sigilo; confiança do primário `< 0.62`; ou o elemento não é
suportado. Sendo válido, agrega os sinais em **manifestações** (`aura` / `column`
/ `levitation` / `convergence` / `dispersion`), soma deltas semânticos e calcula:
- **Direção:** modelo **3D local ao papel** — `z` sai do papel, `x/y` inclinam pela
  superfície; **força aumenta a inclinação** (até ~76°). Sinais opostos balanceados
  se cancelam → reto para cima (`z = 1`).
- **Qualidade / estabilidade / duração:** guiadas pela **limpeza** (neatness).
  Desenhos limpos rendem feitiços mais longos e estáveis (duração `0.65–8.5s`);
  bagunçados mas reconhecíveis viram um estouro curto; contaminação reduz a
  estabilidade.

### 4. Renderer (`src/renderer/`)
`canvasRenderer` desenha o papel, as guias e a tinta no `glyphCanvas`; o
`spellEffectRenderer` lê o SpellIR a cada frame. A **aparência** vem do elemento
(7 sistemas de partículas: `fire / water / wind / earth / light / ice / lightning`,
cada um com cor, forma e trilhas próprias) e o **movimento** vem da manifestação —
um campo de força compartilhado: `column` (feixe vertical), `levitation` (órbita),
`convergence` (sucção a um ponto), `dispersion` (explosão), `vortex` (redemoinho),
`barrier` (anel protetor), `pulse` (pulsação) e `aura` (subida ambiente). Por cima,
há **brilho ambiente** colorido sob o anel, um **flash de ativação** e *bloom*
aditivo. `force` controla velocidade/quantidade, `direction` projeta a emissão em
3D, e `spread / focus / range / gravity / stability` moldam o resto.

---

## Dicionário (interpretações fan-made)

Em `src/dictionary/`:
- **7 sigilos** (`sigils.json`): os 5 elementos canônicos — `fire` (triângulo ↑),
  `water` (triângulo ↓), `wind` (ziguezague), `earth` (quadrado), `light`
  (asterisco) — mais 2 sigilos *niche* fan-made: `ice` (hexágono) e `lightning`
  (raio em ziguezague). O lore permite sigilos fora dos 5 (não-proibidos).
- **19 sinais** (`signs.json`): manifestações (`column`, `levitation`,
  `convergence`, `dispersion`, `vortex`, `barrier`, `pulse`), direção
  (`guide-arrow`, `inward-tick`) e modificadores dedicados (`amplify`, `dampen`,
  `focus`, `disperse-wide`, `extend`, `contract`, `sustain`, `fade`, `anchor`,
  `surge`). Inspirados nos ~35 *keystones* do lore, como interpretações próprias.
- **6 feitiços de exemplo** (`sample-spells.json`) mostrados no painel de
  referência.

Cada glifo é um `strokeTemplate` de coordenadas normalizadas (0..1). Todos são
**desenhos originais** — nada de símbolos oficiais.

---

## Ferramentas de autoria (`tools/`)

- **strokeTemplateMaker** — desenhe um glifo e copie o JSON normalizado para o
  dicionário.
- **strokeTemplateViewer** — visualiza todos os templates do dicionário.
- **sigilSignDetectorLab** — desenhe um símbolo e veja o reconhecimento (top
  matches, status, rotação).
- **spellEffectLab** — ajuste os campos do SpellIR com sliders e veja os efeitos
  em tempo real.

Acesse pelos links no rodapé do app ou direto em `/tools/<nome>.html`.

---

## Testes

`npm test` roda a suíte do Node (`node --test`) cobrindo o **parser** (detecção de
anel, reconhecimento) e o **compilador** (validações, direção 3D, duração por
limpeza, manifestações). São 26 testes em `tests/`.

---

## Estrutura

```
src/
  input/       captura de ponteiro e armazenamento de traços
  parser/      anel, flood fill, agrupamento, templates, reconhecimento → GlyphAST
  compiler/    regras semânticas, direção, qualidade, builder → SpellIR
  renderer/    papel, tinta, efeitos de partículas por elemento
  ui/          painéis, abas, medidores, referência de dicionário
  debug/       árvore JSON dos diagnósticos (Parser / AST / IR)
  dictionary/  sigilos, sinais e feitiços de exemplo (fan-made)
  utils/       geometria compartilhada
tools/         4 ferramentas de autoria
tests/         suíte node --test
```

---

## Deploy (Vercel)

O projeto está pronto para a Vercel (Vite estático). Há um `vercel.json` com o
preset `vite`, `outputDirectory: dist` e cache dos assets.

1. Importe o repositório em [vercel.com/new](https://vercel.com/new) — a Vercel
   detecta o Vite e usa `npm install` → `npm run build` → publica `dist/`.
2. (Opcional) Via CLI: `npm i -g vercel` e então `vercel` / `vercel --prod`.
3. Após o primeiro deploy, troque `og:url`/`og:image` no `index.html` pela URL
   absoluta da Vercel (ex.: `https://seu-app.vercel.app/og-image.svg`) para o
   preview do LinkedIn aparecer certinho.

## Deploy (GitHub Pages)

O workflow em `.github/workflows/deploy.yml` builda com Vite e publica `dist/` no
GitHub Pages a cada push na branch `main`. Em **Settings → Pages**, defina
**Source: GitHub Actions**. O `base: "./"` do Vite mantém os caminhos relativos
funcionando em `https://<usuario>.github.io/witch-spell-atelier/`.

---

## Créditos e referência

Reimplementação de estudo, escrita do zero, inspirada no comportamento do projeto
de referência [`ytnrvdf/wha-spell-simulator`](https://github.com/ytnrvdf/wha-spell-simulator).
Nenhum arquivo ou asset foi copiado — apenas o **comportamento** do sistema serviu
de referência. Licença MIT (apenas para o código original deste repositório); veja
`LICENSE`.
