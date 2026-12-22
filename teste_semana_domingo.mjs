/* A SEMANA COMECA NO DOMINGO (v3.389)

   Pedido do Henrique (14/12/2026): a fabrica passou a trabalhar no domingo,
   e pedidos planejados no domingo 13/12/2026 (CLUBE JAO ADM e GOLD
   EMPREENDIMENTOS, finalizados) sumiram da Atividade: a semana ia de
   segunda a sabado e o domingo nao era de semana nenhuma.

   A suite monta a mesma situacao e cobra:
     · a semana vai de domingo a sabado, sete dias, e o domingo e o 1o
     · o pedido do domingo 13 aparece na semana de 13 a 19
     · nenhum dia de dezembro fica fora de semana: cada pedido do mes cai
       em exatamente uma semana (a soma das semanas e o total do mes)
     · uma segunda-feira guardada por versao antiga vira o domingo anterior
     · o atrasado cai no domingo, primeiro da fila
     · o calendario do pedido comeca no domingo
     · a Conferencia do Trello tambem tem o domingo
     · a configuracao aceita 7 dias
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
const ped = (id, n, cliente, plan, etapa, extra) => Object.assign({ id, pedido: 'PD00' + n, cliente,
  vendedor: 'Dani', departamento: 'DTF', entrega: plan.split('-').reverse().join('/'), sub: 0, per: 50,
  total: 50, etapa: etapa || '', plan, planManual: true, concluidoEm: '', sumiu: false,
  entregaMudou: '', mesArq: '2026-12' }, extra || {});
/* os tres reais, como estao no indice de 2026-12, e mais um por dia */
const PEDIDOS = {
  jao: ped('jao', 4456, 'CLUBE JAÓ ADM', '2026-12-13', 'finalizado', { concluidoEm: '2026-12-13', rolou: ['2026-12-12'] }),
  gold: ped('gold', 4469, 'GOLD EMPREENDIMENTOS', '2026-12-13', 'finalizado', { concluidoEm: '2026-12-13', rolou: ['2026-12-11'] }),
  op: ped('op', 4457, 'CLUBE JAO OPERACIONAL', '2026-12-14', 'costura', { rolou: ['2026-12-12', '2026-12-13'] }),
  /* planejado no domingo e com a entrega ja vencida: atrasado */
  atr: ped('atr', 4400, 'ATRASADO DE NOVEMBRO', '2026-12-13', 'corte', { entrega: '30/11/2026' }),
};
for (let d = 1; d <= 31; d++) {
  const iso = '2026-12-' + String(d).padStart(2, '0');
  PEDIDOS['d' + d] = ped('d' + d, 5000 + d, 'DIA ' + d, iso, d < 13 ? 'finalizado' : 'corte');
}
await p.route('**/api/ft/atv/mes*', r => { const k = new URL(r.request().url()).searchParams.get('mes');
  r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
    body: JSON.stringify({ ok: true, mes: k, existe: k === '2026-12', carimbo: 'c1', versao: 1, pedidos: k === '2026-12' ? PEDIDOS : {} }) }); });
await p.route('**/api/ft/atv/carimbo*', r => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
  body: JSON.stringify({ ok: true, carimbos: { '2026-12': 'c1' } }) }));
await p.route('**/api/trello/conferencia', r => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
  body: JSON.stringify({ ok: true, lidoEm: '2026-12-14T13:00:00Z', quadros: [], resultado: {} }) }));
await p.route('**://ft.test/**', (r) => r.request().method() === 'OPTIONS'
  ? r.fulfill({ status: 204, headers: CORS }) : r.fallback());
/* o rótulo 'semana de hoje' olha o relógio: hoje é fixo, 14/12/2026 */
await p.clock.setFixedTime(new Date('2026-12-14T12:00:00'));
await p.goto(URL_ED);
await esperaPronto(p);

/* a versao antiga guardou a SEGUNDA 14 no navegador */
await p.evaluate(() => {
  FT_SYNC.url = 'http://ft.test';
  ATV.hojeFixo = '2026-12-14';
  try { localStorage.setItem(ATV_SEM_CHAVE, '2026-12-14'); } catch (e) {}
  ATV.semana = '';
  ATV.semana = atvSemanaGuardada();
  atvAlternar(true);
});
await p.waitForFunction(() => !ATV.carregando && ATV.todasDaSemana.length > 0, null, { timeout: 30000 });

console.log('\n[1] a semana vai de domingo a sabado');
let r = await p.evaluate(() => ({ semana: ATV.semana, dias: atvDiasDaSemana(),
  nomes: atvPorDia().map(g => g.nome), tit: atvSemanaTitulo() }));
checa('a segunda guardada pela versao antiga virou o domingo 13', r.semana, '2026-12-13');
checa('sete dias, de 13 a 19', r.dias, ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16',
  '2026-12-17', '2026-12-18', '2026-12-19']);
checa('  o domingo e o primeiro', r.nomes, ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']);
checa('  o titulo', r.tit, '13 a 19 de dezembro de 2026');

console.log('\n[2] os pedidos do domingo 13 aparecem');
r = await p.evaluate(() => {
  const g = atvPorDia();
  const dom = g[0].todas.map(l => l.cliente).sort();
  const seg = g[1].todas.map(l => l.cliente).sort();
  const tela = [...document.querySelectorAll('#atvPage .atv-linha')].map(l => l.textContent).join(' ');
  return { dom, seg, naTela: ['CLUBE JAÓ ADM', 'GOLD EMPREENDIMENTOS', 'CLUBE JAO OPERACIONAL'].map(n => tela.includes(n)) };
});
checa('no domingo: JAO ADM, GOLD, o do dia 13 e o atrasado', r.dom,
  ['ATRASADO DE NOVEMBRO', 'CLUBE JAÓ ADM', 'DIA 13', 'GOLD EMPREENDIMENTOS']);
checa('na segunda: JAO OPERACIONAL e o do dia 14', r.seg, ['CLUBE JAO OPERACIONAL', 'DIA 14']);
checa('  e os tres estao desenhados na tela', r.naTela, [true, true, true]);

console.log('\n[3] o atrasado cai no domingo, primeiro da fila');
r = await p.evaluate(() => { const g = atvPorDia()[0]; return { primeiro: g.linhas[0].cliente, grupo: atvGrupoDe(g.linhas[0]) }; });
checa('o atrasado esta no domingo', r.grupo, '2026-12-13');
checa('  e e o primeiro do dia', r.primeiro, 'ATRASADO DE NOVEMBRO');

console.log('\n[4] nenhum dia de dezembro fica sem semana');
r = await p.evaluate(() => {
  const todos = Object.values(ATV.meses['2026-12'].pedidos).filter(x => !x.sumiu);
  const conta = {};
  let soma = 0;
  for (const ini of ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']) {
    const fim = atvISO(atvMais(atvDeISO(ini), 6));
    todos.forEach(x => { if (atvDaSemana(x, ini, fim)) { conta[x.id] = (conta[x.id] || 0) + 1; soma++; } });
  }
  return { total: todos.length, soma, emDuas: Object.values(conta).filter(n => n > 1).length,
    semSemana: todos.filter(x => !conta[x.id]).map(x => x.plan) };
});
checa('cada pedido cai em exatamente uma semana', [r.soma, r.emDuas], [r.total, 0]);
checa('  e nenhum fica de fora', r.semSemana, []);

console.log('\n[5] a semana anterior e a de 6 a 12, e os domingos tambem');
await p.evaluate(() => atvTrocaSemana(-1));
await p.waitForFunction(() => !ATV.carregando, null, { timeout: 30000 });
r = await p.evaluate(() => ({ semana: ATV.semana, tit: atvSemanaTitulo(),
  dom: atvPorDia()[0].todas.map(l => l.cliente),
  aviso: ATV.linhas.filter(l => l.rolado).map(l => l.cliente + ' ' + l.plan).sort() }));
checa('a anterior comeca no domingo 6', r.semana, '2026-12-06');
checa('  6 a 12 de dezembro', r.tit, '6 a 12 de dezembro de 2026');
checa('  o domingo 6 tem o pedido do dia 6', r.dom, ['DIA 6']);
/* os tres tem `rolou` dentro de 6 a 12 e hoje estao em 13 ou 14: a semana
   antiga mostra de onde eles sairam, como ja mostrava */
checa('  o aviso de saida continua na semana de onde sairam', r.aviso,
  ['CLUBE JAO OPERACIONAL 2026-12-12', 'CLUBE JAÓ ADM 2026-12-12', 'GOLD EMPREENDIMENTOS 2026-12-11']);
await p.evaluate(() => atvTrocaSemana(1));
await p.waitForFunction(() => !ATV.carregando, null, { timeout: 30000 });
r = await p.evaluate(() => ({ semana: ATV.semana, sub: document.getElementById('atvSemSub').textContent }));
checa('voltar da a semana de hoje', [r.semana, r.sub], ['2026-12-13', 'semana de hoje']);

console.log('\n[6] o calendario do pedido comeca no domingo');
/* o calendario so abre para quem planeja (admin) */
await p.evaluate(() => { Object.assign(FT_EU, { carregado: true, papel: 'admin', pode: ['atividade'] }); atvAtualizaAcesso(); atvDesenha(); });
await p.evaluate(() => { const b = document.querySelector('.atv-cal-bt[data-id="op"]'); b.scrollIntoView({ block: 'center' }); b.click(); });
await p.waitForFunction(() => document.getElementById('atvCal').classList.contains('on'), null, { timeout: 8000 });
r = await p.evaluate(() => ({
  cab: [...document.querySelectorAll('#atvCal .atv-cal-sem span')].map(s => s.textContent).join(''),
  primeiro: document.querySelector('#atvCal .atv-cal-grade button').dataset.iso,
  sel: (document.querySelector('#atvCal .sel') || {}).dataset.iso,
  sem: [...document.querySelectorAll('#atvCal .nasemana')].map(x => x.dataset.iso) }));
checa('cabecalho D S T Q Q S S', r.cab, 'DSTQQSS');
checa('  a grade comeca num domingo (29/11)', r.primeiro, '2026-11-29');
checa('  o dia do pedido marcado e o 14', r.sel, '2026-12-14');
checa('  a semana sombreada e 13 a 19', [r.sem.length, r.sem[0], r.sem[6]], [7, '2026-12-13', '2026-12-19']);
await p.evaluate(() => window.atvCalFecha && atvCalFecha());

console.log('\n[7] a Conferencia do Trello tambem tem o domingo');
r = await p.evaluate(() => confPorDia().map(g => g.nome + ' ' + g.chave)[0]);
checa('o primeiro dia da Conferencia e o domingo 13', r, 'Domingo 2026-12-13');

console.log('\n[8] a configuracao aceita 7 dias');
r = await p.evaluate(() => {
  const cn = document.getElementById('cfgCapDias');
  const tem = [...cn.options].map(o => o.value);
  cn.value = '7'; cn.dispatchEvent(new Event('change'));
  const dias = ATV_CAP.dias, sem = atvDiasDaSemana().length;
  cn.value = '6'; cn.dispatchEvent(new Event('change'));
  return { tem, dias, sem, volta: ATV_CAP.dias, semCom6: atvDiasDaSemana().length };
});
checa('as opcoes sao 5, 6 e 7 dias', r.tem, ['5', '6', '7']);
checa('  7 fica gravado', r.dias, 7);
checa('  e a semana mostra os 7 dias com qualquer capacidade', [r.sem, r.semCom6], [7, 7]);

await b.close();
console.log('\n' + '='.repeat(76));
if (falhas.length) { console.log('FALHARAM ' + falhas.length + ':\n  - ' + falhas.join('\n  - ')); process.exit(1); }
console.log('SEMANA DE DOMINGO A SABADO: nenhum pedido sem semana');
