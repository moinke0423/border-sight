"""清洗 rules_meta.json 的 basis 尾巴。

背景：批量导入脚本有时会把分值口径说明拼进 basis（「；分值与平台既有标定对齐…」
「；分值口径：…」「适用中类 M1 M2」），前端条文依据会变成两句混排。本脚本把
尾巴剪掉，并把「适用中类」抽成 cat_scope 字段。所有导入脚本跑完后执行一次即可。

用法：python pipeline/clean_basis.py
"""
import io
import json
import re

P = "data/rules_meta.json"
KEYS = ("；分值与平台", "；分值口径", "分值口径", "；分值与平台既有标定对齐")


def clean(basis):
    cut = len(basis)
    for k in KEYS:
        i = basis.find(k)
        if i >= 0:
            cut = min(cut, i)
    return basis[:cut].strip("；; ").strip()


def main():
    meta = json.loads(io.open(P, encoding="utf-8").read())
    n = 0
    for r in meta["rules"]:
        b = r.get("basis") or ""
        if not any(k in b for k in KEYS + ("适用中类",)):
            continue
        m = re.search(r"适用中类\s*([A-Z0-9 \.]+)", b)
        if m and not r.get("cat_scope"):
            r["cat_scope"] = [x for x in m.group(1).split() if x]
        nb = clean(b)
        if nb != b:
            r["basis"] = nb
            n += 1
    if n:
        bump = str(meta.get("version", "1.0")).split(".")
        try:
            bump[-1] = str(int(bump[-1]) + 1)
        except ValueError:
            bump.append("1")
        meta["version"] = ".".join(bump)
        io.open(P, "w", encoding="utf-8").write(
            json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
    print("cleaned", n, "version", meta.get("version"))


if __name__ == "__main__":
    main()
