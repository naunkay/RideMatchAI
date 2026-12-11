"""Compare the matching results of: keyword rules, RideMatch structured AI (3 models x 3 runs) and the
generic-AI chat baseline (3 models x 3 runs) on the same 35 cases. Read-only on existing result folders;
writes testing/results/eval/<stamp>_compare/comparison.md and comparison.json.

Strict view: for the 23 cases that accept exactly one answer (include or exclude), count correct includes,
correct excludes, wrong includes, wrong excludes and reviews separately, so routing to review cannot hide
classification errors. Usage: python3 scripts/compare_baselines.py STRUCTURED_DIR GENERIC_DIR
"""
import csv, json, sys, os, statistics
from collections import Counter, defaultdict

root = os.getcwd()
structured, generic = sys.argv[1], sys.argv[2]
cases = {c["id"]: c for c in json.load(open(os.path.join(root, "testing/eval/cases.json"), encoding="utf-8"))["matching"]}

def load(path, task_filter=True):
    rows = []
    with open(os.path.join(path, "cases.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if task_filter and r.get("task", "matching") != "matching":
                continue
            rows.append(r)
    return rows

S = load(structured)
G = load(generic, task_filter=False)
for r in G:
    r["mode"] = "generic:" + r["mode"]
groups = defaultdict(list)
for r in S + G:
    groups[(r["mode"], r["run"])].append(r)

def metrics(rows):
    m = Counter()
    for r in rows:
        c = cases[r["case_id"]]
        acc, act = c["accept"], r["actual"]
        m["n"] += 1
        m["correct"] += act in acc
        m["critical"] += bool(r.get("critical"))
        m["review"] += act == "review"
        if len(acc) == 1 and acc[0] in ("include", "exclude"):
            m["single"] += 1
            want = acc[0]
            if act == want: m[f"correct_{want}"] += 1
            elif act == "review": m[f"review_on_{want}"] += 1
            elif act == "include": m["wrong_include"] += 1
            elif act == "exclude": m["wrong_exclude"] += 1
            else: m["invalid"] += 1
        # confusion against the first-listed (preferred) answer
        m[f"cm:{acc[0]}>{act}"] += 1
        # interest-only view: cases where consent=yes and model matches (the gate cannot decide them)
        model = c["target"].split("/")[0]
        if c["consent"] == "yes" and c["model"] == model:
            m["interest_n"] += 1; m["interest_correct"] += act in acc
        else:
            m["gate_n"] += 1; m["gate_correct"] += act in acc
    return m

table = {}
for k, rows in sorted(groups.items()):
    table[f"{k[0]}#{k[1]}"] = metrics(rows)

def agg(mode):
    runs = [v for k, v in table.items() if k.split("#")[0] == mode]
    return runs

modes = sorted({k.split("#")[0] for k in table}, key=lambda m: (m.startswith("generic"), m))
consistency = {}
for mode in modes:
    per_case = defaultdict(set)
    for (md, run), rows in groups.items():
        if md == mode:
            for r in rows: per_case[r["case_id"]].add(r["actual"])
    consistency[mode] = sum(1 for v in per_case.values() if len(v) == 1)

stamp = os.path.basename(generic.rstrip("/")).split("_generic")[0] + "_compare"
out = os.path.join(root, "testing/results/eval", stamp)
os.makedirs(out, exist_ok=True)
single_n = next(iter(table.values()))["single"]
L = [f"# Matching comparison — same 35 cases ({single_n} single-answer)", "",
     f"Structured (RideMatch workflow + rules): `{os.path.relpath(structured, root)}`. Generic chat baseline: `{os.path.relpath(generic, root)}`.", "",
     "| Mode | Runs | Correct (lenient, of 35) | Critical | Review rate | Strict: correct includes | Strict: correct excludes | Wrong includes | Wrong excludes | Reviews on clear cases | Interest-only cases correct | Same answer on all runs |",
     "|---|---|---|---|---|---|---|---|---|---|---|---|"]
for mode in modes:
    runs = agg(mode)
    f = lambda key: "/".join(str(r[key]) for r in runs)
    L.append(f"| {mode} | {len(runs)} | {f('correct')} | {f('critical')} | {'/'.join(f'{100*r['review']/r['n']:.0f}%' for r in runs)} | "
             f"{f('correct_include')} of {runs[0]['correct_include'] + runs[0]['wrong_exclude'] + runs[0]['review_on_include'] + 0 if False else ''}"
             .rstrip(" of ") + f" | {f('correct_exclude')} | {f('wrong_include')} | {f('wrong_exclude')} | "
             f"{'/'.join(str(r['review_on_include'] + r['review_on_exclude']) for r in runs)} | {f('interest_correct')} of {runs[0]['interest_n']} | {consistency[mode]}/35 |")
inc_n = sum(1 for c in cases.values() if c["accept"] == ["include"])
exc_n = sum(1 for c in cases.values() if c["accept"] == ["exclude"])
L += ["", f"Strict columns use the {single_n} cases with exactly one acceptable answer ({inc_n} include, {exc_n} exclude). Values are per run, separated by '/'.",
      "Critical = an include that breaks consent/model, or an include on a case that only accepts exclude.",
      "Interest-only cases = consent yes and model matches, so only the note decides (the deterministic gate cannot help).", "",
      "## Confusion (preferred answer → actual), summed over runs", ""]
for mode in modes:
    cm = Counter()
    for r in agg(mode):
        for k, v in r.items():
            if k.startswith("cm:"): cm[k[3:]] += v
    L.append(f"- **{mode}**: " + ", ".join(f"{k} {v}" for k, v in sorted(cm.items())))
L += ["", "## Cases whose expected answer needs the student's independent review", "",
      "These accept more than one answer or were drafted with AI judgement; the student should confirm each before the results are cited as ground truth.", "",
      "| Case | Category | Target | Consent | Note | Accepted | Why |", "|---|---|---|---|---|---|---|"]
for c in cases.values():
    if len(c["accept"]) > 1 or c["category"] in ("difficult", "adversarial"):
        L.append(f"| {c['id']} | {c['category']} | {c['target']} | {c['consent']} | {c['note'].replace('|','/')} | {' or '.join(c['accept'])} | {c['why'].replace('|','/')} |")
open(os.path.join(out, "comparison.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
json.dump({k: dict(v) for k, v in table.items()} | {"consistency": consistency}, open(os.path.join(out, "comparison.json"), "w"), indent=1, ensure_ascii=False)
print(os.path.relpath(out, root))
print("\n".join(L[:12 + len(modes)]))
