/* A CONFERENCIA DO TRELLO, DTF (v3.385)

   Pedido do Henrique (24 e 26/11/2026), metodo A do wireframe: uma pagina
   propria dentro da Atividade, na mesma semana, que le o Trello e mostra
   cada pedido de DTF com a coluna do cartao, as tags e o link. A suite cobra:
     · entram os pedidos com DTF ou Silk no Departamento (v3.392); so Sublimação fica de fora
     · tags de DTF: as fixas (URGENTE, EVENTO, DTF ENVIADO) e so a etapa
       mais adiantada do ciclo FICHA OK, DTF MONTADO, REVISAR DTF, REVISAO H;
       acento e caixa nao importam (REVISAO H = REVISÃO H)
     · os avisos: so pelo nome, sem cartao, varios cartoes
     · os quatro quadros de numeros
     · o editor manda so id, numero e cliente (nada de valor)
     · a impressao e a folha da Atividade, com TAGS DO TRELLO logo depois
       do NOME; voltar devolve a Atividade e a impressao dela igual
     · erro do servidor aparece na tela e nao quebra nada
*/
import { abreNavegador, esperaPronto, editorAtual } from './ft_navegador.mjs';
import { pathToFileURL } from 'url';

const DIR = import.meta.dirname + '/';
const falhas = [];
function checa(r, o, e) {
  const ok = JSON.stringify(o) === JSON.stringify(e);
  console.log(`  ${ok ? 'OK ' : 'FALHOU'}  ${r.padEnd(54)} obtido=${JSON.stringify(o)} esperado=${JSON.stringify(e)}`);
  if (!ok) falhas.push(r);
}
const URL_ED = pathToFileURL(DIR + (process.env.FT_ARQ || editorAtual())).href;

const b = await abreNavegador();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
p.on('pageerror', e => falhas.push('erro na pagina: ' + e.message));

/* o editor abre como arquivo e fala com http://ft.test: a resposta
   inventada precisa das licencas de CORS, e o OPTIONS tambem */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS' };
const ped = (id, n, cliente, dia, dep, total, etapa) => ({ id, pedido: 'PD00' + n, cliente,
  vendedor: 'Dani', departamento: dep, entrega: dia + '/08/2026', sub: 0, per: total, total,
  etapa: etapa || '', plan: '2026-08-' + dia, planManual: false, concluidoEm: '', sumiu: false,
  entregaMudou: '', mesArq: '2026-08' });
const PEDIDOS = {
  a: ped('a', 4421, 'SUPERE SPORTS LTDA', '17', 'DTF', 141),
  b: ped('b', 4425, 'COLEGIO YOLANDA', '17', 'Sublimação', 260),
  c: ped('c', 4428, 'ATLETICA MEDICINA UFG', '18', 'DTF + Silk', 90),
  d: ped('d', 4430, 'ARENA CROSS', '18', 'DTF', 77),
  e: ped('e', 4439, 'TIA KAROL SPORTS', '21', 'DTF', 60),
  f: ped('f', 4441, 'NOMES DO QUADRO', '21', 'DTF', 30),
  g: ped('g', 4450, 'SO SILK', '22', 'Silk', 40),
  h: ped('h', 4451, 'SILK COM SUBLI', '22', 'Silk + Sublimação', 50),
};
await p.route('**/api/ft/atv/mes*', r => { const k = new URL(r.request().url()).searchParams.get('mes');
  r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
    body: JSON.stringify({ ok: true, mes: k, existe: k === '2026-08', carimbo: 'c1', versao: 1, pedidos: k === '2026-08' ? PEDIDOS : {} }) }); });
await p.route('**/api/ft/atv/carimbo*', r => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
  body: JSON.stringify({ ok: true, carimbos: { '2026-08': 'c1' } }) }));
let PEDIDOS_ENVIADOS = null, CHAMADAS = 0, ERRO = '';
const tg = (n, c) => ({ n, c });
await p.route('**/api/trello/conferencia', async r => {
  CHAMADAS++;
  PEDIDOS_ENVIADOS = JSON.parse(r.request().postData() || '{}').pedidos;
  if (ERRO) return r.fulfill({ status: 502, headers: CORS, contentType: 'application/json', body: JSON.stringify({ detail: ERRO }) });
  const cart = (titulo, coluna, tags, varios) => ({ titulo, url: 'https://trello.com/c/' + titulo.length, coluna, tags, varios: varios || 1 });
  await r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ ok: true,
    lidoEm: '2026-08-19T13:32:00Z', quadros: ['PRODUÇÃO'], resultado: {
      a: { como: 'numero', cartao: cart('PD004421 SUPERE', 'PRENSA DTF',
        [tg('URGENTE', 'red'), tg('CONFERIDO HENRIQUE', 'purple'), tg('MONTAGEM', 'orange'),
         tg('DTF ENTREGUE PARA IMPRESSÃO', 'green'), tg('revisao h', 'blue_light'), tg('REVISAR', 'yellow')]) },
      c: { como: 'nome', cartao: cart('ATLETICA MEDICINA', 'ARTE', [tg('ARTE APROVADA', 'green')]) },
      d: { como: 'numero', cartao: cart('4430 ARENA', 'IMPRESSÃO DTF', [tg('REVISAR', 'yellow'), tg('DTF ENTREGUE PARA IMPRESSAO', 'green')], 2) },
      e: { como: '', cartao: null },
      f: { como: 'numero', cartao: cart('PD004441 NOMES DO QUADRO', 'PRENSA', [tg('DTF', 'orange'), tg('CONF. HENRIQUE OK', 'blue'),
        tg('DTF MONTADO', 'lime_dark'), tg('REVISAR DTF', 'red'), tg('FICHA TÉCNICA OK!', 'red_light'), tg('REVISAO H', 'blue'),
        tg('DTF ENVIADO PARA GRUPO', 'green_light')]) },
      g: { como: 'numero', cartao: cart('PD004450 SO SILK', 'SILK', [tg('SILK', 'orange'), tg('URGENTE', 'red')]) },
      h: { como: '', cartao: null },
    } }) });
});

/* registrada por ultimo: o Playwright confere a ultima primeiro */
await p.route('**://ft.test/**', (r) => r.request().method() === 'OPTIONS'
  ? r.fulfill({ status: 204, headers: CORS }) : r.fallback());
await p.goto(URL_ED);
await esperaPronto(p);
await p.evaluate(() => {
  FT_SYNC.url = 'http://ft.test';
  ATV.hojeFixo = '2026-08-19';
  ATV.semana = '2026-08-17';
  atvAlternar(true);
});
await p.waitForFunction(() => !ATV.carregando && ATV.todasDaSemana.length === 8, null, { timeout: 30000 });

console.log('\n[1] o botao abre a Conferencia e le o Trello sozinho');
checa('o item Conferência do Trello existe no painel', await p.evaluate(() => !!document.getElementById('miAtvConf')), true);
await p.evaluate(() => document.getElementById('miAtvConf').click());
await p.waitForFunction(() => confLido() && !CONF.lendo, null, { timeout: 30000 });
checa('leu o Trello uma vez ao abrir', CHAMADAS, 1);
checa('titulo da pagina', await p.evaluate(() => document.querySelector('#atvPage .atv-cab h2').textContent), 'Conferência do Trello · Silk e DTF');
checa('mandou so os de silk e DTF, so id, numero e cliente', PEDIDOS_ENVIADOS,
  [{ id: 'a', pedido: 'PD004421', cliente: 'SUPERE SPORTS LTDA' }, { id: 'c', pedido: 'PD004428', cliente: 'ATLETICA MEDICINA UFG' },
   { id: 'd', pedido: 'PD004430', cliente: 'ARENA CROSS' }, { id: 'e', pedido: 'PD004439', cliente: 'TIA KAROL SPORTS' }, { id: 'f', pedido: 'PD004441', cliente: 'NOMES DO QUADRO' },
   { id: 'g', pedido: 'PD004450', cliente: 'SO SILK' }, { id: 'h', pedido: 'PD004451', cliente: 'SILK COM SUBLI' }]);

const linhas = () => p.evaluate(() => [...document.querySelectorAll('#atvPage .atv-linha.conf')].map(l => ({
  ped: l.querySelector('.ped').textContent,
  tags: [...l.querySelectorAll('.conf-tag')].map(t => t.textContent),
  aviso: l.querySelector('.conf-av').textContent,
  col: l.querySelector('.col').textContent,
  link: (l.querySelector('.conf-link') || {}).href || '' })));
let L = await linhas();
console.log('\n[2] as linhas');
checa('silk e DTF entram, so Sublimação fora', L.map(x => x.ped), ['PD004421', 'PD004428', 'PD004430', 'PD004439', 'PD004441', 'PD004450', 'PD004451']);
checa('o quadro separa DTF, silk e os dois', await p.evaluate(() => document.querySelector('#atvPage .c-ped .pe').textContent), '4 DTF · 2 silk · 1 DTF + silk');
checa('cartao de silk: so a tag fixa', L[5].tags, ['URGENTE']);
checa('fixas na ordem e so a ultima etapa do ciclo', L[0].tags, ['URGENTE', 'DTF ENTREGUE', 'revisao h']);
checa('nomes do quadro: DTF ENVIADO curto e REVISAO H', L[4].tags, ['DTF ENVIADO', 'REVISAO H']);
checa('ciclo sem REVISAO H mostra REVISAR DTF', await p.evaluate(() => confTagsDtf([{ n: 'FICHA TÉCNICA OK!' }, { n: 'DTF MONTADO' },
  { n: 'REVISAR DTF' }, { n: 'EVENTO' }]).map(t => t.n)), ['EVENTO', 'REVISAR DTF']);
checa('so FICHA TECNICA OK! mostra ela', await p.evaluate(() => confTagsDtf([{ n: 'DTF' }, { n: 'FICHA TÉCNICA OK!' }]).map(t => t.n)), ['FICHA TÉCNICA OK!']);
checa('CONF. HENRIQUE OK fica de fora', await p.evaluate(() => confTagsDtf([{ n: 'CONF. HENRIQUE OK' }]).length), 0);
checa('DTF e FICHA TECNICA OK! ficam de fora', L[4].tags.some(t => /^DTF$|FICHA/.test(t)), false);
checa('tag fora da regra (CONFERIDO HENRIQUE) nao aparece', L[0].tags.includes('CONFERIDO HENRIQUE'), false);
checa('sem acento casa: DTF ENTREGUE ... IMPRESSAO primeiro', L[2].tags, ['DTF ENTREGUE', 'REVISAR']);
checa('nome curto, e o inteiro no mouse', await p.evaluate(() => { const t = [...document.querySelectorAll('#atvPage .conf-tag')].find(x => x.textContent === 'DTF ENTREGUE');
  return [t.textContent, t.title]; }), ['DTF ENTREGUE', 'DTF ENTREGUE PARA IMPRESSÃO']);
checa('cartao sem nenhuma das 5', await p.evaluate(() => document.querySelectorAll('#atvPage .atv-linha.conf')[1].querySelector('.tags').textContent), 'nenhuma das tags da conferência');
checa('avisos', L.map(x => x.aviso), ['', 'SÓ PELO NOME', '2 CARTÕES COM O Nº', 'SEM CARTÃO', '', '', 'SEM CARTÃO']);
checa('coluna do Trello', L.map(x => x.col), ['PRENSA DTF', 'ARTE', 'IMPRESSÃO DTF', '', 'PRENSA', 'SILK', '']);
checa('link do cartão', [L[0].link, L[3].link], ['https://trello.com/c/15', '']);
checa('cor da tag vem do Trello (red)', await p.evaluate(() => getComputedStyle(document.querySelector('.conf-tag')).backgroundColor), 'rgb(201, 55, 44)');
checa('tag clara com texto escuro', await p.evaluate(() => getComputedStyle([...document.querySelectorAll('.conf-tag')][2]).color), 'rgb(23, 43, 77)');
checa('quadros: pedidos, achados, so nome, sem cartao', await p.evaluate(() =>
  [...document.querySelectorAll('#atvPage .atv-card .val')].map(v => v.textContent)), ['7', '5', '1', '2']);
checa('linha da conferencia nao tem etapa clicavel', await p.evaluate(() => document.querySelectorAll('#atvPage .atv-linha.conf .atv-chip').length), 0);

console.log('\n[2b] tags numa linha so, com o ... e o pop-up');
await p.setViewportSize({ width: 1440, height: 1000 });
await p.evaluate(() => { CONF.todas = true; atvDesenha(); });
let T = await p.evaluate(() => { const cel = document.querySelector('#atvPage .atv-linha.conf .tags');
  const vis = [...cel.querySelectorAll('.conf-tag')].filter(t => t.style.display !== 'none').map(t => t.textContent);
  const b = cel.querySelector('.conf-mais');
  return { altura: Math.round(cel.getBoundingClientRect().height), cabe: cel.scrollWidth <= cel.clientWidth + 0.5,
    vis, botao: b ? b.textContent : '', titulo: b ? b.title : '' }; });
checa('a celula das tags nao passa de uma linha', T.altura <= 30, true);
checa('nada transborda', T.cabe, true);
checa('aparece o ... quando nao cabe', T.botao, '…');
checa('as visiveis sao o comeco da lista, na ordem', T.vis, ['URGENTE', 'CONFERIDO HENRIQUE', 'MONTAGEM', 'DTF ENTREGUE', 'revisao h', 'REVISAR'].slice(0, T.vis.length));
checa('o titulo diz quantas faltam', T.titulo, 'mais ' + (6 - T.vis.length) + (6 - T.vis.length === 1 ? ' tag' : ' tags'));
await p.click('#atvPage .atv-linha.conf .conf-mais');
let pop = await p.evaluate(() => { const q = document.querySelector('.conf-pop');
  return q ? [...q.querySelectorAll('.conf-tag')].map(t => t.textContent) : null; });
checa('o pop-up mostra as outras tags', T.vis.concat(pop || []), ['URGENTE', 'CONFERIDO HENRIQUE', 'MONTAGEM', 'DTF ENTREGUE', 'revisao h', 'REVISAR']);
checa('o pop-up fica dentro da tela', await p.evaluate(() => { const r = document.querySelector('.conf-pop').getBoundingClientRect();
  return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), true);
await p.keyboard.press('Escape');
checa('Esc fecha o pop-up', await p.evaluate(() => !!document.querySelector('.conf-pop')), false);
await p.click('#atvPage .atv-linha.conf .conf-mais');
await p.mouse.click(700, 900);
checa('clicar fora fecha o pop-up', await p.evaluate(() => !!document.querySelector('.conf-pop')), false);
checa('em 1440 o link do cartão continua dentro da linha', await p.evaluate(() => {
  const l = document.querySelector('#atvPage .atv-linha.conf'); const a = l.querySelector('.conf-link');
  return a.getBoundingClientRect().right <= l.getBoundingClientRect().right; }), true);
checa('linha com 2 tags que cabem nao ganha o ...', await p.evaluate(() =>
  !document.querySelectorAll('#atvPage .atv-linha.conf')[2].querySelector('.conf-mais')), true);
await p.setViewportSize({ width: 1600, height: 1000 });
await p.evaluate(() => { CONF.todas = false; atvDesenha(); });
console.log('\n[2c] mostrar todas as tags');
await p.evaluate(() => document.getElementById('confTodas').click());
let TT = await p.evaluate(() => { const l = document.querySelector('#atvPage .atv-linha.conf');
  const pop = [...l.querySelectorAll('.conf-tag')].map(t => t.textContent);
  return { tags: pop, bt: document.getElementById('confTodas').textContent,
    vazio: document.querySelectorAll('#atvPage .atv-linha.conf')[1].querySelector('.tags').textContent }; });
checa('todas as tags do cartao, na ordem do Trello', TT.tags, ['URGENTE', 'CONFERIDO HENRIQUE', 'MONTAGEM', 'DTF ENTREGUE', 'revisao h', 'REVISAR']);
checa('a tag fora da lista tambem aparece', TT.tags.includes('URGENTE'), true);
checa('o botao vira Só as tags da conferência', TT.bt, 'Só as tags da conferência');
checa('cartao com tag fora da lista mostra a tag', await p.evaluate(() =>
  [...document.querySelectorAll('#atvPage .atv-linha.conf')[1].querySelectorAll('.conf-tag')].map(t => t.textContent)), ['ARTE APROVADA']);
checa('nao relê o Trello ao trocar', CHAMADAS, 1);
await p.evaluate(() => document.getElementById('confTodas').click());
checa('desligar volta para as 5 de DTF', await p.evaluate(() =>
  [...document.querySelector('#atvPage .atv-linha.conf').querySelectorAll('.conf-tag')].map(t => t.textContent)),
  ['URGENTE', 'DTF ENTREGUE', 'revisao h']);
console.log('\n[3] a impressao');
let papel = await p.evaluate(() => { CONF.ativo = true; const n = atvMontaImpressao();
  const f = document.querySelector('#atvPrint');
  const r = { folhas: n, ths: [...f.querySelectorAll('thead th')].map(t => t.textContent), h3: f.querySelector('h3').textContent,
    tags: [...f.querySelectorAll('tbody tr:not(.f-dia)')].map(tr => [...tr.querySelectorAll('.conf-ftag')].map(x => x.textContent)),
    pedidos: [...f.querySelectorAll('tbody td.ped')].map(t => t.textContent),
    caixas: [...f.querySelectorAll('.atv-f-res .cx .v')].map(v => v.textContent) };
  atvDesmontaImpressao(); return r; });
checa('folha com o titulo da conferencia', papel.h3, 'Conferência do Trello · Silk e DTF');
checa('TAGS DO TRELLO logo depois do NOME', papel.ths.slice(0, 4), ['Pedido', 'Nome', 'ETQ', 'Tags do Trello']);
checa('no papel, so os de silk e DTF', papel.pedidos, ['PD004421', 'PD004428', 'PD004430', 'PD004439', 'PD004441', 'PD004450', 'PD004451']);
checa('no papel, as tags na ordem', papel.tags[0], ['URGENTE', 'DTF ENTREGUE', 'revisao h']);
checa('no papel, os quatro quadros', papel.caixas, ['7', '5', '1', '2']);

console.log('\n[4] voltar para a Atividade');
await p.evaluate(() => document.getElementById('confVolta').click());
checa('a Atividade volta com as colunas dela', await p.evaluate(() =>
  [!!document.querySelector('#atvPage .atv-cab-lista:not(.conf)'), document.querySelector('#atvPage .atv-cab h2').textContent]),
  [true, 'Relatório de Atividade']);
papel = await p.evaluate(() => { atvMontaImpressao(); const f = document.querySelector('#atvPrint');
  const r = [f.querySelector('h3').textContent, [...f.querySelectorAll('thead th')].length, f.querySelectorAll('tbody td.ped').length];
  atvDesmontaImpressao(); return r; });
checa('a impressao da Atividade continua igual', papel, ['Relatório de Atividade', 10, 8]);

console.log('\n[4b] a lupa do DTF (v3.388): abre o Fourtime Companion');
await p.evaluate(() => confAbre());
await p.waitForFunction(() => confLido() && !CONF.lendo, null, { timeout: 30000 });
const LU = await p.evaluate(() => [...document.querySelectorAll('#atvPage .atv-linha.conf .ped .conf-lupa')].map(b => b.dataset.ped));
checa('uma lupa ao lado de cada numero de pedido', LU, ['PD004421', 'PD004428', 'PD004430', 'PD004439', 'PD004441', 'PD004450', 'PD004451']);
checa('pasta padrao do DTF 2026', await p.evaluate(() => dtfPasta()), 'G:\\Meu Drive\\# ETIQUETAS - VEGETAL - DTF\\DTF\\DTF 2026');
checa('o link do Companion', await p.evaluate(() => dtfLink('PD004580')),
  'fourtime-companion://buscar?pasta=G%3A%5CMeu%20Drive%5C%23%20ETIQUETAS%20-%20VEGETAL%20-%20DTF%5CDTF%5CDTF%202026&q=PD004580');
checa('a pasta trocada vale so nesta maquina', await p.evaluate(() => { localStorage.setItem('fourtime_pasta_dtf', 'D:\\DTF');
  const r = dtfLink('PD1'); localStorage.removeItem('fourtime_pasta_dtf'); return r; }), 'fourtime-companion://buscar?pasta=D%3A%5CDTF&q=PD1');
checa('o numero continua sendo o texto da celula', await p.evaluate(() => document.querySelector('#atvPage .atv-linha.conf .ped').textContent), 'PD004421');
checa('a lupa cabe na coluna do pedido', await p.evaluate(() => { const c = document.querySelector('#atvPage .atv-linha.conf .ped');
  return c.scrollWidth <= c.clientWidth + 0.5; }), true);
await p.evaluate(() => { window.__ir = null; });
await p.click('#atvPage .atv-linha.conf .conf-lupa');
await p.waitForTimeout(300);
checa('o clique avisa e a pagina continua no lugar', await p.evaluate(() => [!!document.querySelector('#atvPage .atv-linha.conf'),
  /Procurando "PD004421" no Fourtime Companion/.test(document.body.textContent)]), [true, true]);
checa('a lupa nao vai para o papel', await p.evaluate(() => { atvMontaImpressao(); const n = document.querySelectorAll('#atvPrint .conf-lupa').length;
  atvDesmontaImpressao(); return n; }), 0);
checa('a configuracao tem a Pasta do DTF', await p.evaluate(() => !!document.getElementById('cfgPastaDtf')), true);

console.log('\n[5] o Trello recusa');
ERRO = 'O Trello recusou a leitura (401) em boards.';
await p.evaluate(() => confAbre());
await p.waitForFunction(() => !CONF.lendo && CONF.erro, null, { timeout: 30000 });
checa('o erro aparece na tela', await p.evaluate(() => (document.querySelector('#atvPage .atv-prog .txt') || {}).textContent || ''),
  'Não consegui ler o Trello: O Trello recusou a leitura (401) em boards.');
checa('nao fica relendo sozinho depois do erro', await p.evaluate(async () => { const n = 0; await new Promise(s => setTimeout(s, 400)); return CONF.lendo; }), false);
ERRO = '';
await p.evaluate(() => document.getElementById('confLer').click());
await p.waitForFunction(() => confLido() && !CONF.lendo, null, { timeout: 30000 });
checa('Ler de novo funciona depois do erro', (await linhas()).length, 7);

console.log('\n[6] sair da Atividade desliga a Conferencia');
checa('fechar a secao volta CONF.ativo a falso', await p.evaluate(() => { atvAlternar(false); return CONF.ativo; }), false);

await b.close();
console.log('\n' + (falhas.length ? 'FALHAS: ' + falhas.join(' | ') : 'TUDO CERTO'));
process.exit(falhas.length ? 1 : 0);
