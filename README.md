# aprendahtml

Código do site [aprendahtml.com.br](https://aprendahtml.com.br), publicado pelo GitHub Pages a partir da branch `main`.

## Como o site está organizado

- `index.html`: o curso inteiro. **É o único arquivo de conteúdo que se edita à mão.**
- `flexbox/`, `grid/`, `javascript/`... (uma pasta por módulo): páginas geradas automaticamente a partir do `index.html`, cada uma com um só módulo, título e descrição próprios para o Google.
- `i18n-en.js` e `i18n-es.js`: traduções, baixadas só por quem escolhe inglês ou espanhol.
- `sitemap.xml`: também é gerado automaticamente.
- `privacidade/index.html`: política de privacidade, editada à mão.
- `og/`: imagem de cada módulo que aparece ao compartilhar o link, gerada por `node tools/og.js`.
- `404.html`, `og.png`, `favicon.svg`, `robots.txt`, `ads.txt`, `CNAME`: arquivos fixos do site.

## Depois de editar o `index.html`

Rode o gerador para atualizar as páginas dos módulos e o sitemap, e envie tudo junto:

```bash
node tools/gerar-modulos.js
```
