# aprendahtml

Código do site [aprendahtml.com.br](https://aprendahtml.com.br), publicado pelo GitHub Pages a partir da branch `main`.

## Como o site está organizado

- `fonte/curso.html`: o curso inteiro. **É o arquivo de conteúdo que se edita à mão.** Tem `noindex`, para não competir com as páginas publicadas.
- `index.html`: página inicial, **gerada**. Tem o catálogo, o glossário e os projetos, sem o texto das aulas.
- `flexbox/`, `grid/`, `javascript/`... (uma pasta por módulo): páginas **geradas**, cada uma só com o seu módulo.
- `i18n-en.js` e `i18n-es.js`: traduções, baixadas só por quem escolhe inglês ou espanhol.
- `sitemap.xml`: também é gerado automaticamente.
- `sobre/`, `contato/`, `privacidade/`, `termos/`: páginas editadas à mão.
- `og/`: imagem de cada módulo que aparece ao compartilhar o link, gerada por `node tools/og.js`.
- `404.html`, `og.png`, `favicon.svg`, `robots.txt`, `ads.txt`, `CNAME`: arquivos fixos do site.

## Depois de editar o `fonte/curso.html`

Rode o gerador para atualizar a página inicial, as páginas dos módulos e o sitemap, e envie tudo junto:

```bash
node tools/gerar-modulos.js
```
