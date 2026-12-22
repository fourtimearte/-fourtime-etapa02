# -*- coding: utf-8 -*-
"""A ORDEM DENTRO DO DIA, NO SERVIDOR (v3.390)

  1. o campo `ordem` e aceito (1 a 9999), vazio apaga, lixo e recusado;
  2. mudar o planejamento de dia apaga a ordem do dia antigo; escolher o
     mesmo dia de novo nao apaga;
  3. a virada do que nao foi feito apaga a ordem (era do dia que acabou);
  4. arrastar para um dia de OUTRO MES no mesmo lote (plan e depois ordem,
     os dois com o mes de origem) leva a ordem junto para o arquivo novo;
  5. a varredura nao encosta na ordem.

Roda sem Drive: as leituras e gravacoes do indice sao trocadas por um
dicionario em memoria.
"""
import os, sys, tempfile, importlib, contextlib, json

os.environ["FT_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "teste.db")
os.environ["FT_TOKEN"] = "2026@Fourtime"
os.environ.pop("FT_DRIVE_CREDENCIAIS", None)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fastapi.testclient import TestClient
from fastapi import HTTPException
import server
importlib.reload(server)
server.init_db()

falhas = []


def checa(rotulo, obtido, esperado):
    ok = obtido == esperado
    print(u"  %s  %-58s obtido=%r esperado=%r"
          % ("OK    " if ok else "FALHOU", rotulo, obtido, esperado))
    if not ok:
        falhas.append(rotulo)


def reg(**k):
    base = {"id": "X", "pedido": "PD1", "plan": "2026-12-15", "etapa": "corte", "planManual": True}
    base.update(k)
    return base


print("\n[1] o campo ordem")
doc = {"pedidos": {"X": reg()}}
server._atv_aplica(doc, "X", "ordem", 3, "t")
checa("ordem 3 gravada", doc["pedidos"]["X"].get("ordem"), 3)
server._atv_aplica(doc, "X", "ordem", "7", "t")
checa("  texto '7' vira 7", doc["pedidos"]["X"].get("ordem"), 7)
server._atv_aplica(doc, "X", "ordem", "", "t")
checa("  vazio apaga", "ordem" in doc["pedidos"]["X"], False)
for ruim in ("abc", 0, 10000, -2):
    try:
        server._atv_aplica(doc, "X", "ordem", ruim, "t")
        checa("  recusa %r" % (ruim,), "aceitou", "400")
    except HTTPException as e:
        checa("  recusa %r" % (ruim,), e.status_code, 400)

print("\n[2] mudar de dia apaga a ordem")
doc = {"pedidos": {"X": reg(ordem=2)}}
server._atv_aplica(doc, "X", "plan", "2026-12-15", "t")
checa("mesmo dia de novo: a ordem fica", doc["pedidos"]["X"].get("ordem"), 2)
server._atv_aplica(doc, "X", "plan", "2026-12-16", "t")
checa("  outro dia: a ordem sai", "ordem" in doc["pedidos"]["X"], False)

print("\n[3] a virada apaga a ordem")
docs = {"2026-12": {"pedidos": {"X": reg(plan="2026-12-10", ordem=4),
                                "Y": reg(id="Y", plan="2026-12-15", ordem=1)}}}
server._atv_rola(docs, lambda m: docs.setdefault(m, {"pedidos": {}}), "2026-12-15")
checa("o que rolou perdeu a ordem", "ordem" in docs["2026-12"]["pedidos"]["X"], False)
checa("  o que ja estava na semana manteve", docs["2026-12"]["pedidos"]["Y"].get("ordem"), 1)

print("\n[4] arrastar para outro mes leva a ordem junto")
MEM = {"2026-12": {"pedidos": {"X": reg(plan="2026-12-31", ordem=1)}},
       "2027-01": {"pedidos": {"Z": reg(id="Z", plan="2027-01-01", ordem=1)}}}
server._atv_mes_le = lambda mes: (json.loads(json.dumps(MEM.setdefault(mes, {"pedidos": {}}))), "fid", "m")
def grava(mes, doc, fid):
    MEM[mes] = json.loads(json.dumps(doc))
    return fid, "carimbo-" + mes
server._atv_mes_grava = grava
server._atv_trava = lambda mes: contextlib.nullcontext()
for nome in ("exige_atividade", "exige_token", "exige_editor_atual", "exige_orcamentos"):
    setattr(server, nome, lambda *a, **k: {"nome": "teste"})
cli = TestClient(server.app)
r = cli.post("/api/ft/atv/recado", json={"recados": [
    {"mes": "2026-12", "id": "X", "campo": "plan", "valor": "2027-01-01"},
    {"mes": "2026-12", "id": "X", "campo": "ordem", "valor": 1},
    {"mes": "2027-01", "id": "Z", "campo": "ordem", "valor": 2}]})
checa("o lote passou", r.status_code, 200)
checa("  X saiu de dezembro", "X" in MEM["2026-12"]["pedidos"], False)
x = MEM["2027-01"]["pedidos"].get("X") or {}
checa("  X chegou em janeiro com plan e ordem", [x.get("plan"), x.get("ordem")], ["2027-01-01", 1])
checa("  Z desceu para 2", MEM["2027-01"]["pedidos"]["Z"].get("ordem"), 2)

print("\n[4b] a etiqueta feita (v3.391)")
MEM["2026-12"]["pedidos"]["W"] = reg(id="W")
_ve = server.exige_atividade
def so_ve(req, planejar=False):
    if planejar:
        raise HTTPException(status_code=403, detail="so admin")
    return {"nome": "Daiane"}
server.exige_atividade = so_ve
manda = lambda *rs: cli.post("/api/ft/atv/recado", json={"recados": [dict(mes="2026-12", id="W", campo=c, valor=v) for c, v in rs]}).status_code
checa("quem so ve pode marcar etq", manda(("etq", "1")), 200)
e1 = MEM["2026-12"]["pedidos"]["W"].get("etq") or {}
checa("  com o nome de quem marcou", e1.get("quem"), "Daiane")
checa("  marcar de novo nao troca a hora", [manda(("etq", "1")), MEM["2026-12"]["pedidos"]["W"]["etq"]], [200, e1])
checa("quem so ve continua sem mudar etapa", manda(("etapa", "corte")), 403)
checa("  nem escondida junto de etq", manda(("etq", "1"), ("plan", "2026-12-20")), 403)
checa("tirar a marca apaga", [manda(("etq", "")), "etq" in MEM["2026-12"]["pedidos"]["W"]], [200, False])
server.exige_atividade = _ve

print("\n[5] a varredura nao encosta na ordem")
import inspect
fonte = inspect.getsource(server._atv_varre) if hasattr(server, "_atv_varre") else ""
checa("_atv_varre nao fala de ordem", '"ordem"' in fonte, False)

print("\n" + "=" * 76)
if falhas:
    print("FALHARAM %d:" % len(falhas))
    for f in falhas:
        print("  - " + f)
    sys.exit(1)
print("ORDEM DO DIA NO SERVIDOR: ok")
