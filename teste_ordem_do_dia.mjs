/* A ORDEM DENTRO DO DIA (v3.390)

   Pedido do Henrique (17/12/2026): a alca de cada pedido na Atividade so
   levava para outro dia; ele quer arrastar para cima e para baixo dentro do
   mesmo dia e a ordem ficar guardada.

   A suite cobra:
     · dia que ninguem arrumou continua com a regra antiga (atrasado primeiro)
     · arrastar dentro do dia troca a posicao, numera o dia (1, 2, 3...) e
       manda so recados de `ordem`, sem mexer no planejamento
     · soltar no mesmo lugar nao manda nada
     · arrastar para outro dia manda o plan e a posicao no dia novo
     · com filtro ligado, o que esta escondido nao perde o lugar
     · a ordem volta igual depois de recarregar do servidor
     · a folha impressa segue a mesma ordem
*/
import { abreNavegador, esperaPronto, editorAtual } from './ft_navegador.mjs';
import { pathToFileURL } from 'url';

const DIR = import.meta.dirname + '/';
const falhas = [];
function checa(r, o, e) {
  const ok = JSON.stringify(o) === JSON.stringify(e);
  console.log(`  ${ok ? 'OK ' : 'FALHOU'}  ${r.padEnd(58)} obtido=${JSON.stringify(o)} esperado=${JSON.stringify(e)}`);
  if (!ok) falhas.push(r);
}
const URL_ED = pathToFileURL(DIR + (process.env.FT_ARQ || editorAtual())).href;
const b = await abreNavegador();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
p.on('pageerror', e => falhas.push('erro na pagina: ' + e.message));

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS' };
const ped = (id, cliente, plan, etapa, extra) => Object.assign({ id, pedido: 'PD' + id, cliente,
  vendedor: 'Dani', departamento: 'DTF', entrega: '30/12/2026', sub: 0, per: 50, total: 50,
  etapa: etapa || 'corte', plan, planManual: true, concluidoEm: '', sumiu: false, entregaMudou: '' }, extra || {});
/* terca 15/12: quatro pedidos, um atrasado (entrega vencida) e um de silk */
let PEDIDOS = {
  A: ped('A', 'ALFA', '2026-12-15'),
  B: ped('B', 'BRAVO', '2026-12-15', 'corte', { entrega: '10/12/2026' }),
  C: ped('C', 'CHARLIE', '2026-12-15', 'costura'),
  D: ped('D', 'DELTA', '2026-12-15'),
  E: ped('E', 'ECO', '2026-12-16', 'costura'),
  F: ped('F', 'FOX', '2026-12-16'),
};
const RECADOS = [];
await p.route('**/api/ft/atv/mes*', r => { const k = new URL(r.request().url()).searchParams.get('mes');
  r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
    body: JSON.stringify({ ok: true, mes: k, existe: k === '2026-12', carimbo: 'c1', versao: 1, pedidos: k === '2026-12' ? PEDIDOS : {} }) }); });
await p.route('**/api/ft/atv/carimbo*', r => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
  body: JSON.stringify({ ok: true, carimbos: { '2026-12': 'c1' } }) }));
await p.route('**/api/ft/atv/recado', r => {
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
  const corpo = JSON.parse(r.request().postData() || '{}');
  (corpo.recados || []).forEach(x => {
    RECADOS.push(x);
    const q = PEDIDOS[x.id];
    if (!q) return;
    if (x.campo === 'plan') { if (q.plan !== x.valor) delete q.ordem; q.plan = x.valor; }
    else if (x.campo === 'ordem') { if (x.valor === '' || x.valor == null) delete q.ordem; else q.ordem = +x.valor; }
    else q[x.campo] = x.valor;
  });
  r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
    body: JSON.stringify({ ok: true, meses: ['2026-12'], carimbos: { '2026-12': 'c1' }, salvoEm: new Date().toISOString() }) });
});
await p.route('**://ft.test/**', r => r.request().method() === 'OPTIONS'
  ? r.fulfill({ status: 204, headers: CORS }) : r.fallback());
await p.goto(URL_ED);
await esperaPronto(p);
await p.evaluate(() => {
  FT_SYNC.url = 'http://ft.test';
  Object.assign(FT_EU, { carregado: true, papel: 'admin', pode: ['atividade'] });
  ATV.hojeFixo = '2026-12-17';
  ATV.semana = '2026-12-13';
  atvAlternar(true);
});
await p.waitForFunction(() => !ATV.carregando && ATV.todasDaSemana.length > 0, null, { timeout: 30000 });
await p.evaluate(() => { atvAtualizaAcesso && atvAtualizaAcesso(); atvDesenha(); });

const ordem = dia => p.evaluate(d => [...document.querySelectorAll('.atv-dia[data-dia="' + d + '"] .atv-linha:not(.rolou)')]
  .map(l => l.dataset.id), dia);
const filaVazia = () => p.waitForFunction(() => !ATV.fila.length && !ATV.enviando, null, { timeout: 15000 });

/* arrasta a linha `id` e solta logo acima (antes=true) ou logo abaixo da linha `alvo` */
async function arrasta(id, alvo, antes) {
  await p.evaluate(i => document.querySelector('.atv-linha[data-id="' + i + '"]').scrollIntoView({ block: 'center' }), id);
  await p.waitForTimeout(200);
  const a = await p.evaluate(i => { const r = document.querySelector('.atv-linha[data-id="' + i + '"] .atv-puxador').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(a.x + 6, a.y + 8, { steps: 3 });
  await p.waitForTimeout(150);
  /* mede o alvo depois de o arraste comecar: a original encolhe */
  const t = await p.evaluate(([i, ant]) => { const r = document.querySelector('.atv-linha[data-id="' + i + '"]').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: ant ? r.y + r.height * 0.25 : r.y + r.height * 0.75 }; }, [alvo, antes]);
  await p.mouse.move(t.x, t.y, { steps: 14 });
  await p.waitForTimeout(250);
  /* o buraco ja abriu e empurrou as linhas: confere de novo o lado certo */
  const t2 = await p.evaluate(([i, ant]) => { const r = document.querySelector('.atv-linha[data-id="' + i + '"]').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: ant ? r.y + 3 : r.y + r.height - 3 }; }, [alvo, antes]);
  await p.mouse.move(t2.x, t2.y, { steps: 4 });
  await p.waitForTimeout(250);
  await p.mouse.up();
  await p.waitForTimeout(800);
  await filaVazia().catch(() => {});
}

console.log('\n[1] dia que ninguem arrumou: regra antiga');
checa('terca: o atrasado (BRAVO) primeiro, o resto como vinha', await ordem('2026-12-15'), ['B', 'A', 'C', 'D']);
checa('  o titulo da alca fala da ordem', await p.evaluate(() => document.querySelector('.atv-puxador').title),
  'Arraste para outro dia ou para mudar a ordem do dia');

console.log('\n[2] arrastar DELTA para cima de ALFA, no mesmo dia');
RECADOS.length = 0;
await arrasta('D', 'A', true);
checa('a terca fica B, D, A, C', await ordem('2026-12-15'), ['B', 'D', 'A', 'C']);
checa('  so recados de ordem, nenhum plan', [...new Set(RECADOS.map(x => x.campo))], ['ordem']);
checa('  o dia inteiro numerado 1 a 4', ['B', 'D', 'A', 'C'].map(i => PEDIDOS[i].ordem), [1, 2, 3, 4]);
checa('  o planejamento de DELTA nao mudou', PEDIDOS.D.plan, '2026-12-15');
checa('  nada sobrou do arraste na tela', await p.evaluate(() => document.querySelectorAll('.atv-voando,.atv-linha.fantasma,.atv-buraco').length), 0);

console.log('\n[3] soltar no mesmo lugar nao manda nada');
RECADOS.length = 0;
await arrasta('A', 'C', true);
checa('a terca continua B, D, A, C', await ordem('2026-12-15'), ['B', 'D', 'A', 'C']);
checa('  nenhum recado', RECADOS.length, 0);

console.log('\n[4] o atrasado tambem pode descer');
RECADOS.length = 0;
await arrasta('B', 'C', false);
checa('a terca fica D, A, C, B', await ordem('2026-12-15'), ['D', 'A', 'C', 'B']);
checa('  numerado de novo', ['D', 'A', 'C', 'B'].map(i => PEDIDOS[i].ordem), [1, 2, 3, 4]);

console.log('\n[5] arrastar ALFA para a quarta, entre ECO e FOX');
RECADOS.length = 0;
await arrasta('A', 'F', true);
checa('a quarta fica E, A, F', await ordem('2026-12-16'), ['E', 'A', 'F']);
checa('  a terca fica D, C, B', await ordem('2026-12-15'), ['D', 'C', 'B']);
checa('  o plan vai antes da ordem', RECADOS.findIndex(x => x.id === 'A' && x.campo === 'plan') <
  RECADOS.findIndex(x => x.id === 'A' && x.campo === 'ordem'), true);
checa('  ALFA no dia 16, na posicao 2', [PEDIDOS.A.plan, PEDIDOS.A.ordem], ['2026-12-16', 2]);

console.log('\n[6] com o filtro de Costura, o escondido nao perde o lugar');
await p.evaluate(() => { ATV.filtro = { tipo: 'etapa', valor: 'costura' }; atvMonta(); });
checa('com o filtro so CHARLIE aparece na terca', await ordem('2026-12-15'), ['C']);
RECADOS.length = 0;
await arrasta('E', 'C', false);   /* ECO para a terca, abaixo de CHARLIE */
checa('  na tela: C, E', await ordem('2026-12-15'), ['C', 'E']);
await p.evaluate(() => { ATV.filtro = {}; atvMonta(); });
checa('sem filtro a terca fica D, C, E, B', await ordem('2026-12-15'), ['D', 'C', 'E', 'B']);

console.log('\n[7] recarregar do servidor traz a mesma ordem');
await p.evaluate(() => { ATV.meses = {}; atvVistosAoAbrir = null; });
await p.evaluate(() => atvTrocaSemana(1));
await p.waitForFunction(() => !ATV.carregando, null, { timeout: 30000 });
await p.evaluate(() => atvTrocaSemana(-1));
await p.waitForFunction(() => !ATV.carregando && ATV.todasDaSemana.length > 0, null, { timeout: 30000 });
checa('a terca volta D, C, E, B', await ordem('2026-12-15'), ['D', 'C', 'E', 'B']);
checa('  a quarta volta A, F', await ordem('2026-12-16'), ['A', 'F']);

console.log('\n[8] a folha impressa segue a mesma ordem');
const papel = await p.evaluate(() => { atvMontaImpressao(); const t = [...document.querySelectorAll('#atvPrint')].map(x => x.textContent).join(' ');
  const pos = n => t.indexOf(n); const r = ['DELTA', 'CHARLIE', 'ECO', 'BRAVO'].map(pos); atvDesmontaImpressao(); return r; });
checa('DELTA, CHARLIE, ECO, BRAVO nessa ordem no papel', papel.every((v, i) => v > 0 && (i === 0 || v > papel[i - 1])), true);

await b.close();
console.log('\n' + '='.repeat(76));
if (falhas.length) { console.log('FALHARAM ' + falhas.length + ':\n  - ' + falhas.join('\n  - ')); process.exit(1); }
console.log('ORDEM DO DIA: arrastar dentro do dia guarda a posicao');
