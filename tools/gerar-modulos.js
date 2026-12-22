#!/usr/bin/env node
/*
 * Gera uma página por módulo (/flexbox/, /grid/ ...) a partir do index.html,
 * atualiza o sitemap.xml e ajusta os links dos cartões da página inicial.
 *
 * O index.html continua sendo a fonte de tudo: edite só ele e rode
 *   node tools/gerar-modulos.js
 * antes de enviar ao GitHub. As pastas dos módulos são recriadas a cada vez.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SITE = 'https://aprendahtml.com.br';
const SUFIXO = ': aulas e exercícios grátis';

let fonte = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');

const troca = (s, de, para, rotulo) => {
  const n = s.split(de).length - 1;
  if (n !== 1) throw new Error(`"${rotulo}": esperava 1 ocorrência, achei ${n}`);
  return s.replace(de, () => para);
};
const texto = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const corta = (s, max) => s.length <= max ? s : s.slice(0, s.lastIndexOf(' ', max - 1)).replace(/[,;:]$/, '') + '…';

/* 1. Patches no código do app (index.html), aplicados uma única vez */
const PATCHES = [
  // cartões da página inicial levam à página do módulo
  ['href="#${m.id}"><span class="hd">', 'href="/${m.id}/"><span class="hd">', 'cartão'],
  // rota: nas páginas de módulo, o padrão é o próprio módulo; o resto vai para a página inicial
  ["const id=decodeURIComponent(location.hash.slice(1)),el=id&&document.getElementById(id),m=el&&el.closest('.mod');",
   "const id=decodeURIComponent(location.hash.slice(1))||window.PAGE_MOD||'',el=id&&document.getElementById(id),m=el&&el.closest('.mod');\n" +
   " if(window.PAGE_MOD&&(!m||m.id!==window.PAGE_MOD)){const h=location.hash.slice(1);location.replace((window.MOD_LIST||[]).some(x=>x.id===h)?'/'+h+'/':'/'+location.hash);return}\n" +
   " if(!window.PAGE_MOD&&m&&location.protocol!=='file:'){location.replace('/'+m.id+'/'+(el!==m?'#'+id:''));return}",
   'rota'],
  // anterior / próximo módulo também funcionam numa página com um só módulo
  ['const grp=m.dataset.g?extra:core,k=grp.indexOf(m),pv=grp[k-1],nx=grp[k+1]',
   "const grp=window.MOD_LIST?window.MOD_LIST.filter(x=>!x.g===!m.dataset.g).map(x=>({id:x.id,dataset:{t:T(x.t)},h:'/'+x.id+'/'})):(m.dataset.g?extra:core),k=grp.findIndex(x=>x.id===m.id),pv=grp[k-1],nx=grp[k+1]",
   'navegação'],
  ['href="#${pv.id}"', 'href="${pv.h||\'#\'+pv.id}"', 'anterior'],
  ['href="#${nx.id}"', 'href="${nx.h||\'#\'+nx.id}"', 'próximo'],
  // laboratório de Flexbox só roda na página que tem os controles dele
  ["ids.forEach(i=>i.addEventListener('input',flex));\nflex();", "if(fx&&ids.every(Boolean)){ids.forEach(i=>i.addEventListener('input',flex));flex()}", 'lab flexbox'],
];
let mudou = false;
for (const [de, para, rotulo] of PATCHES) {
  if (fonte.includes(para)) continue;
  fonte = troca(fonte, de, para, rotulo);
  mudou = true;
}

/* 2. Encontra os módulos */
const ini = [...fonte.matchAll(/<section class="band mod" id="([^"]+)"[^>]*>/g)];
const fimMain = fonte.indexOf('</main>', ini[ini.length - 1].index);
const mods = ini.map((m, i) => {
  const a = m.index, b = i + 1 < ini.length ? ini[i + 1].index : fimMain;
  const html = fonte.slice(a, b);
  const t = (/data-t="([^"]*)"/.exec(m[0]) || [])[1];
  const g = /data-g="/.test(m[0]);
  const h2 = texto(/<h2>(.*?)<\/h2>/s.exec(html)[1]);
  const intro = texto((/<\/h2><\/div><p>(.*?)<\/p>/s.exec(html) || [, ''])[1]);
  const aulas = (html.match(/<article class="les"/g) || []).length;
  // só anuncia o que o módulo realmente tem
  const extras = [/class="pg"/.test(html) && 'editor de código ao vivo', new RegExp(`['"]?${m[1]}['"]?:\\[\\s*\\{q:`).test(fonte) && 'quiz',
    /class="ex"|data-treino=/.test(html) && 'exercícios'].filter(Boolean);
  const com = extras.length ? ' com ' + extras.join(', ').replace(/, ([^,]*)$/, ' e $1') : '';
  return { id: m[1], a, b, html, t, g, h2, intro, aulas, com };
});
const MOD_LIST = mods.map(({ id, t, g }) => (g ? { id, t, g: 1 } : { id, t }));

/* 3. Uma página por módulo */
for (const m of mods) {
  let p = fonte;
  // só este módulo fica na página (do último para o primeiro, para os índices não mudarem)
  for (const o of [...mods].reverse()) if (o.id !== m.id) p = p.slice(0, o.a) + p.slice(o.b);
  p = troca(p, `<section class="band mod" id="${m.id}"`, `<section class="band mod cur" id="${m.id}"`, 'seção');
  // o título do módulo é o h1 da página (o h1 do topo, escondido aqui, vira h2)
  p = p.replace(/<h1>(Do zero ao seu primeiro site.*?)<\/h1>/s, '<h2>$1</h2>');
  p = p.replace(/(<div class="mh">.*?)<h2>(.*?)<\/h2>/s, '$1<h1>$2</h1>');
  p = troca(p, '<body>', `<body class="vm">\n<script>window.PAGE_MOD=${JSON.stringify(m.id)};window.MOD_LIST=${JSON.stringify(MOD_LIST)};</script>`, 'body');

  const url = `${SITE}/${m.id}/`;
  const titulo = `${m.h2}${SUFIXO} | Aprenda HTML`;
  const desc = corta(`${m.intro} ${m.aulas} aulas${m.com}, em português.`, 158);
  p = p.replace(/<title>[^<]*<\/title>/, `<title>${attr(titulo)}</title>`);
  p = p.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(desc)}">`);
  p = p.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  p = p.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  p = p.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${attr(m.h2 + SUFIXO)}">`);
  p = p.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${attr(desc)}">`);
  if (fs.existsSync(path.join(RAIZ, 'og', m.id + '.jpg'))) p = p.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${SITE}/og/${m.id}.jpg">`);
  p = p.replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${attr(m.h2 + SUFIXO)}">`);
  p = p.replace(/<script type="application\/ld\+json">.*?<\/script>/s, `<script type="application/ld+json">
${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Course', name: m.h2, description: desc, url,
  inLanguage: 'pt-BR', isAccessibleForFree: true,
  provider: { '@type': 'Organization', name: 'Aprenda HTML', url: SITE + '/' },
})}
</script>`);
  // título traduzido em inglês e espanhol
  p = troca(p, '</body>', `<script>if(window.LANG&&LANG!=='pt'){const h=document.querySelector('#${m.id} .mh h1');if(h)document.title=h.textContent+T(${JSON.stringify(SUFIXO)})+' | Aprenda HTML'}</script>\n</body>`, 'fim');

  fs.mkdirSync(path.join(RAIZ, m.id), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, m.id, 'index.html'), p);
}

/* 4. Sitemap */
const hoje = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [`${SITE}/`, ...mods.map(m => `${SITE}/${m.id}/`), `${SITE}/privacidade/`].map(u => `  <url><loc>${u}</loc><lastmod>${hoje}</lastmod></url>`).join('\n') +
  '\n</urlset>\n');

if (mudou) fs.writeFileSync(path.join(RAIZ, 'index.html'), fonte);
console.log(`${mods.length} páginas de módulo geradas.${mudou ? ' index.html atualizado.' : ''}`);
