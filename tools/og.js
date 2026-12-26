#!/usr/bin/env node
/* Gera og/<módulo>.jpg (imagem de compartilhamento) e apple-touch-icon.png.
 * Precisa do Playwright. Rode antes do gerar-modulos.js quando criar um módulo
 * ou mudar o título de um: node tools/og.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const RAIZ = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(RAIZ, 'fonte', 'curso.html'), 'utf8');
const logo = fs.readFileSync(path.join(RAIZ, 'favicon.svg'), 'utf8');
const partes = src.split(/(?=<section class="band mod" id=")/).slice(1);
// FONTES: pasta opcional com o @fontsource instalado, para gerar sem internet
const F = process.env.FONTES;
const ff = (n, p, w) => `@font-face{font-family:'${n}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${F}/${p}/files/${p}-latin-${w}-normal.woff2`, 'base64')})}`;
const fontes = F ? ff('Bricolage Grotesque', 'bricolage-grotesque', 800) + ff('Source Sans 3', 'source-sans-3', 600) + ff('JetBrains Mono', 'jetbrains-mono', 600)
  : "@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Source+Sans+3:wght@600&family=JetBrains+Mono:wght@600');";
const css = fontes + `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;padding:64px 80px;background:radial-gradient(circle at 1px 1px,#d6ceba 1.6px,transparent 0) 0 0/26px 26px,#fbf8f1;color:#1b1b1f;font:600 28px 'Source Sans 3';display:flex;flex-direction:column}
.t{display:flex;align-items:center;gap:18px;font:800 32px 'Bricolage Grotesque'}.t svg{width:60px}.t i{margin-left:auto;font:600 24px 'Source Sans 3';background:#ffe45c;border:3px solid #1b1b1f;border-radius:12px;padding:12px 20px;box-shadow:5px 5px 0 #1b1b1f}
h1{font:800 84px/1.06 'Bricolage Grotesque';letter-spacing:-.02em;margin:auto 0;text-wrap:balance}h1 span{background:linear-gradient(transparent 58%,#ffe45c 58%)}
.b{display:flex;gap:16px}.b b{font:600 23px 'JetBrains Mono';background:#fff;border:3px solid #1b1b1f;border-radius:12px;padding:12px 18px;box-shadow:4px 4px 0 #1b1b1f}`;
(async () => {
  const nav = await chromium.launch(), ids = [];
  fs.mkdirSync(path.join(RAIZ, 'og'), { recursive: true });
  await Promise.all([0, 1, 2, 3].map(async k => {
    const pg = await nav.newPage({ viewport: { width: 1200, height: 630 } });
    for (let i = k; i < partes.length; i += 4) {
      const s = partes[i], id = /id="([^"]+)"/.exec(s)[1], h2 = /<h2>(.*?)<\/h2>/s.exec(s)[1].replace(/<[^>]+>/g, ''), n = (s.match(/<article class="les"/g) || []).length;
      // só anuncia o que o módulo realmente tem
      const quiz = new RegExp(`['"]?${id}['"]?:\\[\\s*\\{q:`).test(src), ex = /class="ex"|data-treino=/.test(s);
      const selos = [`${n} aulas`, [quiz && 'quiz', ex && 'exercícios'].filter(Boolean).join(' e '), /class="pg"/.test(s) && 'editor ao vivo'].filter(Boolean);
      await pg.setContent(`<style>${css}</style><div class="t">${logo}aprendahtml.com.br<i>grátis e em português</i></div><h1><span>${h2}</span></h1><div class="b">${selos.map(x => `<b>${x}</b>`).join('')}</div>`);
      await pg.evaluate(() => document.fonts.ready);
      await pg.screenshot({ path: path.join(RAIZ, 'og', id + '.jpg'), type: 'jpeg', quality: 82 });
      ids.push(id);
    }
  }));
  const pg = await nav.newPage({ viewport: { width: 180, height: 180 } });
  await pg.setContent(`<body style="margin:0;background:#1b1b1f">${logo.replace('<svg', '<svg width="180" height="180"')}`);
  await pg.screenshot({ path: path.join(RAIZ, 'apple-touch-icon.png') });
  await nav.close();
  console.log(ids.length + ' imagens geradas.');
})();
