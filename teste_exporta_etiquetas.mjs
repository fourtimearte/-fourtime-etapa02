/* EXPORTAR ETIQUETAS NA CONFERÊNCIA (v3.391)
   · o JSON de cada pedido é IGUAL ao do item PEDIDO INTEIRO do Copiar
   · vários saem um embaixo do outro, com uma linha em branco
   · marcar como feito grava só `etq`, e a tag aparece
   · pedido já feito pergunta antes; pedido que não abre fica de fora */
import { abreNavegador, esperaPronto, editorAtual } from './ft_navegador.mjs';
import { pathToFileURL } from 'url';
const DIR = import.meta.dirname + '/', FOTO = process.env.FT_FOTO || '';
const falhas = []; let n = 0;
function checa(r, o, e) {
  const ok = JSON.stringify(o) === JSON.stringify(e); n++;
  console.log(`  ${ok ? 'OK ' : 'FALHOU'}  ${r.padEnd(58)}${ok ? '' : ` obtido=${JSON.stringify(o)} esperado=${JSON.stringify(e)}`}`);
  if (!ok) falhas.push(r);
}
/* a ordem das chaves não importa no JSON */
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const b = await abreNavegador();
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('pageerror', e => falhas.push('erro na pagina: ' + e.message));
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const ped = (id, cliente, plan, x) => Object.assign({ id, pedido: 'PD00' + id, cliente, vendedor: 'Dani', departamento: 'DTF',
  entrega: '30/12/2026', sub: 0, per: 12, total: 12, etapa: 'corte', plan, planManual: true, sumiu: false }, x || {});
const PEDIDOS = {
  '4610': ped('4610', 'ANDRE LUIZ', '2026-12-22'), '4611': ped('4611', 'VIAMAO & CIA', '2026-12-22'),
  '4612': ped('4612', 'JA FEITO', '2026-12-23', { etq: { em: '2026-12-21T13:00:00Z', quem: 'Daiane' } }),
  '4613': ped('4613', 'NAO ABRE', '2026-12-23'), '4614': ped('4614', 'SEM PECA', '2026-12-23'),
  '4615': ped('4615', 'SILK E SUBLI', '2026-12-24', { departamento: 'Silk + Sublimação' }), '4616': ped('4616', 'SO SUBLI', '2026-12-24', { departamento: 'DTF + Sublimação' }) };
const ARQ = {}, RECADOS = [];
const json = (r, o, st) => r.fulfill({ status: st || 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(o) });
await p.route('**://ft.test/**', r => {
  const u = new URL(r.request().url());
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
  if (u.pathname === '/api/ft/atv/mes') { const k = u.searchParams.get('mes');
    return json(r, { ok: true, mes: k, existe: true, carimbo: 'c1', versao: 1, pedidos: k === '2026-12' ? PEDIDOS : {} }); }
  if (u.pathname === '/api/ft/atv/carimbo') return json(r, { ok: true, carimbos: { '2026-12': 'c1' } });
  if (u.pathname === '/api/trello/conferencia') return json(r, { ok: true, lidoEm: '2026-12-22T12:00:00Z', quadros: [],
    resultado: Object.fromEntries(Object.keys(PEDIDOS).map(k => [k, { cartao: null }])) });
  if (u.pathname === '/api/ft/atv/recado') { RECADOS.push(...JSON.parse(r.request().postData()).recados);
    return json(r, { ok: true, meses: [], carimbos: {}, salvoEm: new Date().toISOString() }); }
  const m = u.pathname.match(/^\/api\/ft\/abrir\/(\d+)$/);
  if (m) return ARQ[m[1]] ? json(r, { ok: true, nome: m[1] + '.ft', conteudo: ARQ[m[1]], destino: 'organizado' })
    : json(r, { detail: 'Arquivo fora da pasta de orçamentos.' }, 403);
  return json(r, { ok: true });
});
await p.goto(pathToFileURL(DIR + (process.env.FT_ARQ || editorAtual())).href);
await esperaPronto(p);

console.log('\n[1] o pacote do arquivo é o mesmo do botão Copiar');
const PX = c => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${c}"/></svg>`).toString('base64');
const doc = (num, cli, layouts) => ({ header: { pedido: num, cliente: cli, vendedor: 'Dani', departamento: 'DTF', entrega: '30/12/2026', embalagem: 'Individual' }, layouts });
const lay = (img, tam, x) => Object.assign({ ref: 'FT-010-000M - CAMISETA MASC', genero: 'masc', tecidos: ['DRYFIT POLIESTER 100%', 'ALGODAO 100%'], cores: ['Preto', 'Branco'], cor: 'Preto',
  design: [{ tag: 'DTF', cores: ['001', '012'] }], grade: 'adulto', tamanhos: tam, obs: '', img }, x || {});
const casos = { '4610': doc('4610', 'ANDRE LUIZ', [lay(PX('red'), { P: { q: '2', u: '10,00' }, M: { q: '5', u: '' }, '10A': { q: '3', u: '' } }), lay(PX('red'), { GG: { q: '1', u: '' } }), lay(PX('blue'), { G: { q: '1', u: '' } }, { design: [{ tag: 'Silk', cores: [] }] })]),
  '4611': doc('PD004611', 'VIAMAO & CIA "SUL"', [lay(null, { '2A': { q: '12', u: '' } }, { grade: 'infantil' })]) };
for (const id of Object.keys(casos)) {
  const r = await p.evaluate(async d => { aplicaEstado(migraDoc(d), 'x.ft', ''); await new Promise(k => setTimeout(k, 900));
    const salvo = JSON.parse(JSON.stringify(coletaEstado()));
    return { salvo, menu: dtfDados().pedido, meu: etqPacoteDoArquivo(salvo) }; }, casos[id]);
  ARQ[id] = r.salvo;
  checa('pedido ' + id + ': igual ao PEDIDO INTEIRO do menu', canon(r.meu), canon(r.menu));
  checa('  tem peças de verdade (12)', r.meu.total.pecas, 12);
}
/* v3.392: só layout SEM sublimação leva etiqueta; o número do layout não muda */
const tec = (...t) => ({ design: t.map(tag => ({ tag, cores: [] })) });
ARQ['4615'] = doc('4615', 'SILK E SUBLI', [lay(PX('red'), { P: { q: '4', u: '' } }, tec('Subli')), lay(PX('blue'), { M: { q: '6', u: '' } }, tec('Silk')),
  lay(PX('red'), { G: { q: '9', u: '' } }, tec('Silk', 'Subli')), lay(PX('green'), { G: { q: '2', u: '' } }, tec('DTF'))]);
ARQ['4616'] = doc('4616', 'SO SUBLI', [lay(PX('red'), { P: { q: '4', u: '' } }, tec('Subli'))]);
const misto = await p.evaluate(d => { const x = etqPacoteDoArquivo(d); return [x.tecnica, x.layouts.map(L => L.n), x.total.pecas, x.grupos.flatMap(g => g.layouts), etqForaSubli(d)]; }, ARQ['4615']);
checa('silk + sublimação: só os layouts 2 e 4, com 8 peças', misto, ['PEDIDO', [2, 4], 8, [2, 4], 2]);
ARQ['4614'] = doc('4614', 'SEM PECA', [lay(null, {})]);

console.log('\n[2] marcar na lista');
await p.evaluate(() => { FT_SYNC.url = 'http://ft.test'; Object.assign(FT_EU, { carregado: true, papel: 'editor', nome: 'Daiane', pode: ['atividade'] });
  ATV.hojeFixo = '2026-12-22'; ATV.semana = '2026-12-20'; confAbre(); });
await p.waitForFunction(() => document.querySelectorAll('.atv-linha.conf').length === 7 && CONF.lidoEm, null, { timeout: 30000 });
const bt = () => p.evaluate(() => { const x = document.getElementById('confEtq'); return [x.textContent, x.disabled]; });
checa('nada marcado: botão apagado', await bt(), ['Exportar etiquetas', true]);
await p.click('.conf-sel.dia[data-dia="2026-12-22"]');
checa('marcar o dia marca os 2 dele', await bt(), ['Exportar etiquetas (2)', false]);
checa('  a tag ETQ só no já feito', await p.evaluate(() => [...document.querySelectorAll('.conf-etq')].map(x => x.dataset.id)), ['4612']);
await p.evaluate(() => atvDesenha());
checa('  redesenhar não perde a seleção', await bt(), ['Exportar etiquetas (2)', false]);
if (FOTO) await p.screenshot({ path: FOTO + '/lista.png' });

console.log('\n[3] o modal');
await p.click('#confEtq');
await p.waitForSelector('#etqFundo.on');
const txt = await p.inputValue('#etqTxt');
const partes = txt.split('\n\n').map(x => JSON.parse(x));
checa('2 JSON separados por uma linha em branco', partes.map(x => x.pedido.numero), ['PD004610', 'PD004611']);
checa('  cada JSON numa linha só', txt.split('\n').length, 3);
await p.waitForTimeout(400);
if (FOTO) await p.screenshot({ path: FOTO + '/modal.png' });
await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
await p.click('#etqCopia');
await p.waitForFunction(() => document.getElementById('etqCopia').textContent === 'Copiado', null, { timeout: 5000 });
checa('  copiar leva o texto inteiro', await p.evaluate(() => navigator.clipboard.readText()).catch(() => 'sem leitura'), txt);
checa('  copiar não marca nada sozinho', RECADOS.length, 0);

console.log('\n[4] marcar como feito');
await p.click('#etqFeito');
await p.waitForFunction(() => !ATV.fila.length && !ATV.enviando, null, { timeout: 15000 });
checa('só recados etq, um por pedido', RECADOS.map(r => [r.id, r.campo, r.valor, r.mes]), [['4610', 'etq', '1', '2026-12'], ['4611', 'etq', '1', '2026-12']]);
checa('  a tag aparece nos três', await p.evaluate(() => [...document.querySelectorAll('.conf-etq')].map(x => x.dataset.id).sort()), ['4610', '4611', '4612']);
checa('  e a seleção limpa', await bt(), ['Exportar etiquetas', true]);

console.log('\n[5] já feito pergunta; o que não abre fica de fora');
const marca = id => p.click('.atv-linha.conf[data-id="' + id + '"] .conf-sel');
await marca('4610'); await marca('4613'); await marca('4614'); await marca('4615'); await marca('4616');
await p.click('#confEtq'); await p.waitForSelector('#ftEscFundo.on');
checa('avisa que 1 já tem etiqueta', await p.textContent('#ftEscTitulo'), '1 pedido já tem etiqueta feita');
await p.click('#ftEscBts .ft-esc-bt:nth-child(2)');
await p.waitForSelector('#etqFundo.on');
checa('"todos mesmo assim" traz o 4610', (await p.inputValue('#etqTxt')).split('\n\n').map(x => JSON.parse(x).pedido.numero), ['PD004610', 'PD004615']);
checa('  o modal diz quantos de sublimação ficaram de fora', await p.evaluate(() => [...document.querySelectorAll('.etq-it .r')].map(x => x.textContent).filter(t => /sublima/.test(t))),
  ['2 layouts · 8 peças · 2 de sublimação fora', 'só tem layout de sublimação']);
if (FOTO) { await p.waitForTimeout(400); await p.screenshot({ path: FOTO + '/modal-subli.png' }); }
checa('  os 3 com problema em vermelho', await p.evaluate(() => [...document.querySelectorAll('.etq-it.erro .r')].map(x => x.textContent.slice(0, 9))), ['não abriu', 'sem peças', 'só tem la']);
RECADOS.length = 0; await p.click('#etqFeito');
await p.waitForFunction(() => !ATV.fila.length && !ATV.enviando, null, { timeout: 15000 });
checa('  marca só o que saiu no JSON', RECADOS.map(r => r.id), ['4610', '4615']);

console.log('\n[6] tirar a marca, e o papel');
RECADOS.length = 0;
await p.click('.conf-etq[data-id="4612"]'); await p.waitForSelector('#ftEscFundo.on'); await p.click('#ftEscBts .principal');
await p.waitForFunction(() => !ATV.fila.length && !ATV.enviando && !document.querySelector('.conf-etq[data-id="4612"]'), null, { timeout: 15000 });
checa('clicar na tag tira a marca', RECADOS.map(r => [r.id, r.campo, r.valor]), [['4612', 'etq', '']]);
checa('a folha tem a coluna ETQ', await p.evaluate(() => { atvMontaImpressao(); const x = document.getElementById('atvPrint');
  const r = [[...x.querySelectorAll('thead tr:first-child th, tr th')].slice(0, 3).map(t => t.textContent), (x.textContent.match(/ETQ/g) || []).length >= 3]; atvDesmontaImpressao(); return r; }), [['Pedido', 'Nome', 'ETQ'], true]);
await b.close();
console.log('\n' + (falhas.length ? 'FALHARAM ' + falhas.length + ' de ' + n + ':\n  - ' + falhas.join('\n  - ') : 'EXPORTAR ETIQUETAS: ' + n + ' de ' + n));
process.exit(falhas.length ? 1 : 0);
