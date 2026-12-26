#!/usr/bin/env node
/*
 * Gera as páginas publicadas a partir de fonte/curso.html:
 *   - index.html: apresentação, catálogo de módulos, glossário e projetos (sem o texto das aulas)
 *   - /flexbox/, /grid/ ...: uma página por módulo, só com as aulas dele
 *   - sitemap.xml
 *
 * Cada aula aparece em UMA única página. Repetir o texto na página inicial faz o
 * Google tratar as páginas dos módulos como cópias ("conteúdo de baixo valor").
 *
 * Edite só o fonte/curso.html e rode
 *   node tools/gerar-modulos.js
 * antes de enviar ao GitHub. Os arquivos gerados são recriados a cada vez.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SITE = 'https://aprendahtml.com.br';
const SUFIXO = ': aulas e exercícios grátis';

let fonte = fs.readFileSync(path.join(RAIZ, 'fonte', 'curso.html'), 'utf8');

const troca = (s, de, para, rotulo) => {
  const n = s.split(de).length - 1;
  if (n !== 1) throw new Error(`"${rotulo}": esperava 1 ocorrência, achei ${n}`);
  return s.replace(de, () => para);
};
const texto = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const corta = (s, max) => s.length <= max ? s : s.slice(0, s.lastIndexOf(' ', max - 1)).replace(/[,;:]$/, '') + '…';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
fonte = fonte.replace(/<meta name="robots" content="noindex">.*\n/, '');

/* 1. Dados do curso (quizzes, projetos, semanas e glossário) que ficam no JavaScript da fonte */
const LISTAS = {};
for (const nome of ['PROJ', 'WEEKS', 'QZ', 'GL']) {
  const a = fonte.indexOf(`const ${nome}=TR(`), i = a + `const ${nome}=TR(`.length;
  if (a < 0) throw new Error(`não achei a lista ${nome}`);
  const fim = [...fonte.slice(i).matchAll(/[\]}]\)(?=;|\.sort)/g)].map(x => i + x.index + 1)
    .find(k => { try { LISTAS[nome] = new Function(`return (${fonte.slice(i, k)})`)(); return true; } catch (e) { return false; } });
  if (!fim) throw new Error(`não consegui ler a lista ${nome}`);
  LISTAS[nome + '_txt'] = fonte.slice(i, fim);
}
const { PROJ, WEEKS, QZ, GL } = LISTAS;
// cada página recebe só os dados que usa
const comDados = (p, dados) => Object.entries(dados).reduce((s, [nome, v]) =>
  troca(s, `const ${nome}=TR(${LISTAS[nome + '_txt']})`, `const ${nome}=TR(${json(v)})`, nome), p);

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
  const rotulo = texto(/<span class="n">(.*?)<\/span>/s.exec(html)[1]), num = rotulo.replace(/\D+/g, '');
  const cat = { id: m[1], t, ...(g && { g: 1 }), tl: (g ? 'E' : '') + (num || rotulo.charAt(0)), h2: /<h2>(.*?)<\/h2>/s.exec(html)[1],
    p: (/<\/h2><\/div><p>(.*?)<\/p>/s.exec(html) || [, ''])[1], les: [...html.matchAll(/<article class="les" id="([^"]+)"/g)].map(x => x[1]) };
  if (cat.les.length !== aulas) throw new Error(`${m[1]}: há aula sem id`);
  return { id: m[1], a, b, html, t, g, h2, intro, aulas, com, cat };
});
const MOD_LIST = mods.map(({ id, t, g }) => (g ? { id, t, g: 1 } : { id, t }));

const INI_HERO = fonte.indexOf('<header class="band hero"'), INI_TRAIL = fonte.indexOf('<div class="trail">');
const FIM_TRAIL = fonte.indexOf('<section class="band resumo"');

/* 3. Uma página por módulo */
for (const m of mods) {
  let p = fonte;
  // só este módulo fica na página, sem os blocos da página inicial (de trás para a frente, para os índices não mudarem)
  p = p.slice(0, fimMain) + '</main>\n\n' + p.slice(fonte.indexOf('<section class="band share"', fimMain));
  for (const o of [...mods].reverse()) if (o.id !== m.id) p = p.slice(0, o.a) + p.slice(o.b);
  p = p.slice(0, INI_HERO) + p.slice(INI_TRAIL, FIM_TRAIL) + p.slice(fonte.indexOf('<main id="curso">'));
  p = p.replace(/href="#(inicio|modulos|essenciais|glossario|projetos)"/g, (_, h) => h === 'inicio' ? 'href="/"' : `href="/#${h}"`);
  p = comDados(p, { PROJ: [], WEEKS: [], GL: [], QZ: QZ[m.id] ? { [m.id]: QZ[m.id] } : {} });
  p = troca(p, `<section class="band mod" id="${m.id}"`, `<section class="band mod cur" id="${m.id}"`, 'seção');
  // o título do módulo é o h1 da página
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

/* 4. Página inicial: catálogo já escrito no HTML (sem depender de JavaScript) e nenhuma aula repetida */
{
  const nAulas = mods.reduce((n, m) => n + m.aulas, 0), nEd = (fonte.match(/<div class="pg"/g) || []).length;
  const nQuiz = Object.values(QZ).flat().length, dono = id => mods.find(m => m.cat.les.includes(id));
  const irPara = /const PROJ_GO=(\[.*?\]);/.exec(fonte)[1].match(/[\w-]+/g);
  // mesmo cartão de drawCards(), em fonte/curso.html: mude os dois juntos
  const cartao = ({ id, aulas, h2, intro, cat }) => { const q = (QZ[id] || []).length;
    return `<a class="mc" href="/${id}/"><span class="hd"><span class="tile" aria-hidden="true">${cat.tl}</span><span class="n">${aulas} aulas${q ? ` · quiz de ${q} perguntas` : ''}</span></span><h3>${esc(h2)}</h3><p>${esc(intro)}</p></a>`; };
  const blocos = {
    stats: [[mods.length, 'módulos'], [nAulas, 'aulas'], [nEd, 'editores ao vivo'], [nQuiz, 'perguntas de quiz'], [PROJ.length, 'projetos']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`),
    weeks: WEEKS.map(([w, t, p]) => `<div class="wk"><b>${w}</b><div class="bar${p ? ' pj' : ''}">${t}</div></div>`),
    mgrid: mods.filter(m => !m.g).map(cartao),
    xgrid: mods.filter(m => m.g).map(cartao),
    pgrid: PROJ.map((p, i) => { const d = dono(irPara[i]); if (!d) throw new Error('projeto sem aula: ' + irPara[i]);
      return `<a class="pj" href="/${d.id}/#${irPara[i]}"><span class="lv">${p.n}</span><h3>${p.t}</h3><p>${p.d}</p><ul>${p.r.map(x => `<li>${x}</li>`).join('')}</ul></a>`; }),
    glist: [...GL].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`),
  };
  let p = fonte.slice(0, fonte.indexOf('<main id="curso">')) + fonte.slice(fimMain + '</main>'.length);
  for (const [id, itens] of Object.entries(blocos))
    p = p.replace(new RegExp(`(<(div|dl) [^>]*id="${id}"[^>]*>)(</\\2>)`), (_, a, tag, f) => { blocos[id] = 0; return `${a}\n${itens.join('\n')}\n${f}`; });
  const faltou = Object.keys(blocos).filter(k => blocos[k]);
  if (faltou.length) throw new Error('bloco não encontrado: ' + faltou);
  // aqui o JavaScript só precisa saber quantas perguntas cada quiz tem
  p = comDados(p, { QZ: Object.fromEntries(Object.entries(QZ).map(([k, v]) => [k, v.map(() => 0)])) });
  p = troca(p, '<body>', `<body>\n<script>window.CURSO=${json(mods.map(m => m.cat))};window.EDITORES=${nEd};</script>`, 'body');
  fs.writeFileSync(path.join(RAIZ, 'index.html'), p);
}

/* 5. Sitemap */
const hoje = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [`${SITE}/`, ...mods.map(m => `${SITE}/${m.id}/`), ...['sobre', 'contato', 'privacidade', 'termos'].map(x => `${SITE}/${x}/`)].map(u => `  <url><loc>${u}</loc><lastmod>${hoje}</lastmod></url>`).join('\n') +
  '\n</urlset>\n');

console.log(`Página inicial e ${mods.length} páginas de módulo geradas.`);
