# Biblioteca da comunidade do Parametric 3D Lab

Modelos criados por quem usa o [Parametric 3D Lab](https://bjmvictor.github.io/parametric-3d-lab/). O que é publicado aqui aparece na seção **Comunidade** do app. *([English below](#english))*

## Enviar um modelo

Não precisa programar:

1. Monte a peça no [app](https://bjmvictor.github.io/parametric-3d-lab/).
2. No painel da direita, em **Comunidade**, clique em **Enviar meu modelo** e preencha nome, descrição e licença.
3. O GitHub abre com tudo preenchido. Marque as declarações e envie.

A resposta sai em até 7 dias. Por enquanto entram apenas presets: combinações feitas com os modelos do app, sem imagem nem fonte enviada do computador. Desenhos em SVG, preto e branco, são aceitos.

Valem todos os geradores do app com o botão de envio, inclusive **clickers** (texto, teclado e personalizado) e **capinhas de celular**.

### O que é aceito

- Peça sua, ou que você tem permissão para publicar.
- Sem marcas, escudos, logotipos ou personagens de terceiros.
- Nas capinhas, a logo da Apple não pode ser desenhada; o furo redondo, que mostra a do aparelho, pode.
- Sem conteúdo ofensivo, sexual, de ódio, nem armas.
- Sem telefone ou outro dado pessoal no texto da peça.
- Diferente do que já existe, com nome e descrição claros.

A automação também confere se a malha é fechada, se não há partes soltas além das previstas (como a tampa do clicker ou os botões da capinha) e se a peça funciona com outros nomes.

**Corrigir um modelo seu:** envie de novo e informe o `id` (o nome da pasta) no formulário. **Retirar ou denunciar:** [abra uma denúncia](../../issues/new?template=denuncia.yml).

## Para quem revisa

1. Abra o link da issue e confira a peça com um nome curto e um longo.
2. Aplique a etiqueta **aprovado**. A automação testa, gera a capa e abre um pull request; se algo falhar, ela avisa o autor na issue.
3. Confira a capa e o link no pull request e aceite. O modelo aparece no app em alguns minutos.

Para recusar, escreva um motivo curto, aplique **recusado** e feche a issue.

Para testar no computador (Node 22): clone o app em `app/`, rode `npm ci` lá dentro e depois `node scripts/check.mjs`. A versão do app usada nos testes está fixada em `.github/workflows/`; atualize-a quando o app ganhar modelos ou campos novos.

## Licenças

- **Modelos (`models/`):** cada um tem a sua, em `info.json`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (pode vender, com crédito) ou [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) (não pode vender).
- **Scripts:** [GPL-3.0 ou posterior](LICENSE), como o app.

## English

Models made by [Parametric 3D Lab](https://bjmvictor.github.io/parametric-3d-lab/) users. What is published here appears in the app's **Community** section.

**To submit a model**, no coding needed: build your piece in the app, click **Submit my model** in the Community section, fill in the details, then tick the boxes in the GitHub form that opens. You get an answer within 7 days. Every generator with the submit button works, including **clickers** and **phone cases**.

**Accepted:** your own work (or work you may publish), with no third-party brands, crests, logos or characters, no offensive, sexual or hateful content, no weapons, and no personal data in the text. Phone cases cannot have the Apple logo drawn on them; the round window that shows the phone's own logo is fine.

**To fix your model**, submit it again and enter its `id` (the folder name) in the form. **To remove or report one**, [open a report](../../issues/new?template=denuncia.yml).

**Licenses:** each model has its own, in `info.json` (CC BY 4.0 or CC BY-NC 4.0). The scripts are under GPL-3.0 or later.
