"""Convertit les tables LMS officielles de l'OMS (5-19 ans) en module JS.
Source : https://github.com/WorldHealthOrganization/anthroplus (GPL >= 3)
Usage : python3 scripts/build-who.py <dossier contenant bfawho2007.txt et hfawho2007.txt>"""
import sys, pathlib
src = pathlib.Path(sys.argv[1])
def table(name):
    out = {"M": [], "F": []}
    for line in (src / name).read_text().splitlines()[1:]:
        if not line.strip():
            continue
        sex, age, l, m, s = line.split()
        rows = out["M" if sex == "1" else "F"]
        assert int(age) == 60 + len(rows) or int(age) == 61 + len(rows), (name, age)
        rows.append((int(age), float(l), float(m), float(s)))
    return out
def js(t):
    return "{" + ",".join(f"{k}:{{from:{r[0][0]},lms:[{','.join('[%g,%g,%g]' % x[1:] for x in r)}]}}" for k, r in t.items()) + "}"
print("// Généré par scripts/build-who.py. Références OMS 2007, 5-19 ans, par mois d'âge.")
print("// Source : https://github.com/WorldHealthOrganization/anthroplus (GPL >= 3), © Organisation mondiale de la Santé.")
print(f"export const BMI = {js(table('bfawho2007.txt'))};")
print(f"export const HEIGHT = {js(table('hfawho2007.txt'))};")
