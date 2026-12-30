"""상가(상권)정보 zip을 읽어 행정동 x 업종 소분류 개수로 줄인다.
사용: python -I scripts/count.py 원본.zip 출력.json"""
import csv, io, json, sys, time, zipfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor


def count_file(args):
    path, name = args
    cells, dongs, cats, bad, legal = Counter(), {}, {}, 0, Counter()
    lat, lon, seen = Counter(), Counter(), Counter()
    with zipfile.ZipFile(path).open(name) as f:
        r = csv.reader(io.TextIOWrapper(f, "utf-8-sig", newline=""))
        h = {c: i for i, c in enumerate(next(r))}
        sm, smn, big, mid = h["상권업종소분류코드"], h["상권업종소분류명"], h["상권업종대분류명"], h["상권업종중분류명"]
        d, dn, sg, sd = h["행정동코드"], h["행정동명"], h["시군구명"], h["시도명"]
        x, y, ld = h["경도"], h["위도"], h["법정동명"]
        for row in r:
            if len(row) != len(h) or not row[d] or not row[sm]:
                bad += 1
                continue
            cells[(row[d], row[sm])] += 1
            legal[(row[d], row[ld])] += 1
            dongs[row[d]] = [row[sd], row[sg], row[dn]]
            cats[row[sm]] = [row[big], row[mid], row[smn]]
            try:
                lon[row[d]] += float(row[x]); lat[row[d]] += float(row[y]); seen[row[d]] += 1
            except ValueError:
                pass
    pos = {k: [round(lat[k] / n, 5), round(lon[k] / n, 5)] for k, n in seen.items()}
    return cells, dongs, cats, bad, pos, legal


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    t = time.time()
    src, out = sys.argv[1], sys.argv[2]
    names = sorted((i.file_size, i.filename) for i in zipfile.ZipFile(src).infolist() if i.filename.endswith(".csv"))
    cells, dongs, cats, bad, pos, legal = Counter(), {}, {}, 0, {}, Counter()
    with ProcessPoolExecutor(4) as ex:
        for c, d, k, b, p, l in ex.map(count_file, [(src, n) for _, n in reversed(names)]):
            cells.update(c); dongs.update(d); cats.update(k); bad += b; pos.update(p); legal.update(l)
    by = {}
    for (d, k), n in cells.items():
        by.setdefault(d, {})[k] = n
    names = {}
    for (d, l), n in legal.most_common():
        names.setdefault(d, {})[l] = n
    json.dump({"legal": names, "dongs": dongs, "cats": cats, "counts": by, "pos": pos}, open(out, "w", encoding="utf8"), ensure_ascii=False)
    print(f"가게 {sum(cells.values()):,} / 행정동 {len(dongs):,} / 업종 {len(cats)} / 건너뜀 {bad} / {time.time()-t:.0f}초")
