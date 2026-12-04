"""Génère content/universe.json, docs/LIEUX.md et docs/GRAPHE.md depuis univers_data.py.
Usage : python3 -I gen_universe10.py <racine_du_depot>"""
import json, sys, os, hashlib, importlib.util
from collections import defaultdict, OrderedDict

root = sys.argv[1]
spec = importlib.util.spec_from_file_location("d", os.path.join(os.path.dirname(__file__), "univers_data.py"))
d = importlib.util.module_from_spec(spec); spec.loader.exec_module(d)

corps_ids = [c[0] for c in d.CORPS]
corps_nom = {c[0]: c[1] for c in d.CORPS}
arcs = OrderedDict((a[0], dict(id=a[0], nom=a[1], resume=a[2])) for a in d.ARCS)

facts = OrderedDict()   # id -> dict
def add_fact(fid, texte, source, typ=None):
    assert fid not in facts, f"connaissance révélée deux fois : {fid} ({source})"
    if typ is None:
        typ = {"R": "rumeur", "F": "fait", "K": "fait", "A": "accord", "V": "revelation"}[fid[0]]
    facts[fid] = dict(id=fid, type=typ, texte=texte, source=source)

add_fact("F-BOUCLE", "La journée recommence après la supernova, et je m'en souviens.", "evenement:premiere_boucle")
personnages = []
for pid, nom, lieu, rums in d.PNJ:
    for rid, txt in rums:
        add_fact(rid, txt, f"pnj:{pid}")
    personnages.append(dict(id=pid, nom=nom, lieu=lieu, donne=[r for r, _ in rums]))
personnages.append(dict(id="vime", nom="Vime", lieu="ce2", absente=True, donne=[]))

def split_fact(s, default_id):
    s = s.strip()
    head = s.split("=", 1)[0]
    if "=" in s and head.replace("-", "").isalnum() and head.upper() == head and "-" in head:
        return head, s.split("=", 1)[1].strip()
    return default_id, s

def pos(lid):
    h = hashlib.sha256(lid.encode()).digest()
    lat = round((h[0] / 255) * 150 - 75, 1)
    lon = round((int.from_bytes(h[1:3], "big") / 65535) * 360 - 180, 1)
    return dict(lat=lat, lon=lon)

lieux = []
for arc, bloc in d.LIEUX.items():
    assert arc in arcs, arc
    for line in bloc.strip().splitlines():
        p = [x.strip() for x in line.split(" | ")]
        assert 6 <= len(p) <= 7, f"ligne mal formée : {line[:60]}"
        lid, corps, nom, indice, savoir, requis = p[:6]
        assert corps in corps_ids, (lid, corps)
        fid, txt = split_fact(savoir, f"K-{lid}")
        add_fact(fid, txt, f"lieu:{lid}")
        revele = [fid]
        if len(p) == 7:
            for extra in p[6].split(" ;; "):
                eid, etxt = split_fact(extra, None)
                assert eid, extra
                add_fact(eid, etxt, f"lieu:{lid}")
                revele.append(eid)
        req = [] if requis == "-" else [r.strip() for r in requis.split(",")]
        interieur = lid in d.INTERIEURS
        lieux.append(dict(id=lid, arc=arc, corps=corps, nom=nom, indice=indice,
                          position=None if interieur else pos(lid), interieur=interieur,
                          requis=req, revele=revele))

# ---------- validations ----------
ids_l = [l["id"] for l in lieux]
assert len(ids_l) == len(set(ids_l)), "id de lieu en double"
for l in lieux:
    for r in l["requis"]:
        assert r in facts, f"{l['id']} requiert {r}, qui n'existe pas"
for f in d.FINS:
    for r in f["requis"]:
        assert r in facts, (f["id"], r)
for pnj in personnages:
    assert pnj["lieu"] in ids_l or pnj["lieu"] in corps_ids, pnj

# atteignabilité par propagation du savoir
known = {"F-BOUCLE"} | {r for p in personnages for r in p["donne"]}
vis, ordre = set(), []
changed = True
while changed:
    changed = False
    for l in lieux:
        if l["id"] not in vis and set(l["requis"]) <= known:
            vis.add(l["id"]); ordre.append(l["id"]); known |= set(l["revele"]); changed = True
unreach = [l["id"] for l in lieux if l["id"] not in vis]
assert not unreach, f"lieux inatteignables : {unreach}"
for f in d.FINS:
    assert set(f["requis"]) <= known, f["id"]

# chemin critique : fermeture arrière depuis V-CHOIX
revealer = {fid: l for l in lieux for fid in l["revele"]}
crit, pile = set(), ["V-CHOIX"]
while pile:
    fid = pile.pop()
    l = revealer.get(fid)
    if l is None or l["id"] in crit:
        continue
    crit.add(l["id"]); pile.extend(l["requis"])
for l in lieux:
    l["critique"] = l["id"] in crit

# lieux qui ne servent à rien (ni requis ailleurs, ni révélation) : signalés, pas bloquants
requis_partout = {r for l in lieux for r in l["requis"]} | {r for f in d.FINS for r in f["requis"]}
feuilles = [l["id"] for l in lieux if not (set(l["revele"]) & requis_partout)]

corps = []
for cid, nom, typ, parent, grav, taille, arc, meca, pal in d.CORPS:
    corps.append(dict(id=cid, nom=nom, type=typ, parent=parent, gravite=grav, taille=taille,
                      arc=arc, mecanique=meca, palette=pal,
                      nb_lieux=sum(1 for l in lieux if l["corps"] == cid)))

U = OrderedDict(
    meta=dict(projet="NewShip", jalon="M0", statut="propose", version="0.1.0", langue="fr", echelle="x10",
              note="Squelette ×10 : textes longs générés hors ligne en M5 ; nombres provisoires (calibrage M1/M2 puis VALEURS.md)."),
    boucle=dict(duree_s=1320, avertissement_s=1200, reveil=dict(corps="osier", lieu="os12")),
    peuples=dict(joueur=dict(id="vanniers", nom="Les Vanniers", monde="osier", vaisseau="La Nasse"),
                 disparu=dict(id="tisserands", nom="Les Tisserands", ecriture="glyphes-nœuds", outil_lecture="Le Peigne")),
    mecaniques_globales=dict(voyage_par_fil=dict(appris_par="V-VOYAGE-FIL",
        resume="Accroché au Peigne au moment où un fil est tendu, on est tiré jusqu'au monde qu'il relie.")),
    arcs=list(arcs.values()),
    corps=corps,
    personnages=personnages,
    connaissances=list(facts.values()),
    lieux=lieux,
    fins=d.FINS,
)
os.makedirs(os.path.join(root, "content"), exist_ok=True)
with open(os.path.join(root, "content", "universe.json"), "w", encoding="utf-8") as fh:
    json.dump(U, fh, ensure_ascii=False, indent=1); fh.write("\n")

# ---------- docs/LIEUX.md ----------
types = defaultdict(int)
for f in facts.values(): types[f["type"]] += 1
md = ["# Lieux — NewShip · M0 ×10", "",
      "> Généré depuis `content/universe.json` (ne pas éditer à la main).",
      f"> **{len(lieux)} lieux**, **{len(facts)} connaissances** ({', '.join(f'{v} {k}s' for k, v in sorted(types.items()))}), "
      f"**{len(corps)} corps**, **{len(arcs)} arcs** (dont la finale).",
      f"> ★ = chemin critique ({len(crit)} lieux). Colonne « Requiert » : savoir nécessaire pour y accéder.", ""]
for a in arcs.values():
    ls = [l for l in lieux if l["arc"] == a["id"]]
    md += [f"## {a['nom']} — {len(ls)} lieux", "", f"*{a['resume']}*", "",
           "| | id | Corps | Lieu | Indice | Requiert | Révèle |", "|---|---|---|---|---|---|---|"]
    for l in ls:
        md.append(f"| {'★' if l['critique'] else ''} | `{l['id']}` | {corps_nom[l['corps']]} | {l['nom']} | {l['indice']} | "
                  f"{', '.join(l['requis']) or '—'} | {', '.join(l['revele'])} |")
    md.append("")
md += ["## Personnages et rumeurs", "", "| Personnage | Où | Rumeurs données |", "|---|---|---|"]
for p in personnages:
    md.append(f"| {p['nom']} | `{p['lieu']}` | {', '.join(p['donne']) or '—'} |")
md += ["", "## Connaissances", "", "| id | Type | Texte | Source |", "|---|---|---|---|"]
for f in facts.values():
    md.append(f"| `{f['id']}` | {f['type']} | {f['texte']} | {f['source']} |")
open(os.path.join(root, "docs", "LIEUX.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")

# ---------- docs/GRAPHE.md ----------
nid = lambda s: s.replace("-", "_")
g = ["# Graphe de connaissances — NewShip · M0 ×10", "",
     "> Généré depuis `content/universe.json` (ne pas éditer à la main).",
     "> Un graphe par arc pour rester lisible. Flèche pleine : **requis** ; pointillée : **révélé**.",
     "> Les connaissances venues d'un autre arc sont marquées ⇢.", "",
     "## Vue d'ensemble : les arcs vers la Graine", "", "```mermaid", "flowchart LR"]
dep_arcs = defaultdict(set)
for l in lieux:
    for r in l["requis"]:
        src = revealer.get(r)
        if src and src["arc"] != l["arc"]:
            dep_arcs[(src["arc"], l["arc"])].add(r)
for a in arcs.values():
    g.append(f'  {a["id"]}["{a["nom"]}"]')
for (s, t), rs in sorted(dep_arcs.items()):
    g.append(f'  {s} -->|{len(rs)}| {t}')
g += ["  classDef crit stroke:#d8a7ff,stroke-width:3px", "```", ""]
for a in arcs.values():
    ls = [l for l in lieux if l["arc"] == a["id"]]
    g += [f"## {a['nom']}", "", "```mermaid", "flowchart LR",
          "  classDef lieu fill:#c9a66b,stroke:#8a6a3f,color:#1a1208",
          "  classDef crit fill:#c9a66b,stroke:#d8a7ff,stroke-width:3px,color:#1a1208",
          "  classDef fait fill:#1f3a4a,stroke:#9fe3e8,color:#e8f4ff",
          "  classDef ext fill:#2a2f45,stroke:#9fe3e8,color:#e8f4ff,stroke-dasharray:4 3",
          "  classDef cle fill:#f1ead8,stroke:#d8a7ff,color:#1a1208,stroke-width:3px"]
    local = {fid for l in ls for fid in l["revele"]}
    used = set()
    for l in ls:
        cls = "crit" if l["critique"] else "lieu"
        g.append(f'  {l["id"]}["{"★ " if l["critique"] else ""}{l["nom"]}"]:::{cls}')
        for r in l["requis"]:
            used.add(r); g.append(f"  {nid(r)} --> {l['id']}")
        for r in l["revele"]:
            if r.startswith("K-") and r not in requis_partout:
                continue  # savoir « d'ambiance » non requis : on ne l'affiche pas
            used.add(r); g.append(f"  {l['id']} -.-> {nid(r)}")
    for r in sorted(used):
        cls = "cle" if r[0] in "AV" else ("fait" if r in local else "ext")
        label = r if r in local else f"⇢ {r}"
        g.append(f'  {nid(r)}["{label}"]:::{cls}')
    g += ["```", ""]
open(os.path.join(root, "docs", "GRAPHE.md"), "w", encoding="utf-8").write("\n".join(g) + "\n")

print(f"OK : {len(corps)} corps, {len(lieux)} lieux, {len(facts)} connaissances {dict(types)}")
print(f"chemin critique : {len(crit)} lieux -> {sorted(crit)}")
print(f"tous les lieux et les 3 fins sont atteignables ; lieux 'd'ambiance' (savoir non requis) : {len(feuilles)}")
print("lieux par arc :", {a: sum(1 for l in lieux if l['arc'] == a) for a in arcs})
