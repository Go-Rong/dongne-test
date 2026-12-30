"""data/agg.json(전국 집계)으로 동네 성격을 계산해 public/data.js를 만든다.
사용: python -I scripts/build.py"""
import json, math, sys
from operator import mul
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
K = 150          # 작은 동네의 우연한 쏠림을 전국 평균 쪽으로 당기는 세기
MIN_N = 5        # 이보다 적은 가게 수로는 "평균의 몇 배"라고 말하지 않는다
TINY = 30        # 이보다 적으면 성격을 정하지 않는다
SMALL = 150      # 가게가 이보다 적으면 "재미로만" 안내

# id: (계열, 꾸밈말, 이름, 한 줄 설명, 업종 코드 앞부분)
TYPES = {
    "night": ("play", "밤이 긴", "올빼미", "해가 지면 그제야 간판이 켜져요.", "I21101 I21102 I21103 I21104 R10407"),
    "cafe": ("eat", "카페인 넘치는", "커피 애호가", "약속 장소를 정하기 쉬운 동네예요.", "I21201 I21001 I21008"),
    "study": ("work", "공부 열심히 하는", "모범생", "저녁마다 가방 멘 학생들이 지나가요.", "P10501 P10615 P10609 P10611 P10601 R10202"),
    "rice": ("eat", "밥심으로 사는", "집밥파", "점심 메뉴는 고민해도 굶을 일은 없어요.", "I20101 I20102 I20105 I20106"),
    "meat": ("eat", "고기 굽는", "고기 대장", "저녁 바람에 숯불 냄새가 섞여 있어요.", "I20107 I20108 I20109 I20110 I21103"),
    "snack": ("eat", "야식 못 참는", "배달 단골", "치킨이냐 피자냐, 매일 밤 고민해요.", "I21003 I21004 I21005 I21006 I21007"),
    "fish": ("eat", "해산물에 진심인", "회 한 접시파", "바다가 멀어도 횟집은 가까워요.", "I20301 I20111 I20112 G20505"),
    "gym": ("play", "운동하는", "운동 마니아", "작심삼일을 여러 번 할 수 있는 동네예요.", "R10311 R10307 R10312 R10313 R10308 R10316 R10306 P10603 P10605"),
    "game": ("play", "놀 줄 아는", "오락부장", "한 판만 더 하다가 하루가 가요.", "R10406 R10404 R10405 R10310 R10309 R10414 N11003"),
    "beauty": ("style", "거울 자주 보는", "멋쟁이", "머리도 손톱도 걸어서 해결돼요.", "S20701 S20702 S20703 S20803 G21503"),
    "fashion": ("style", "옷 좋아하는", "패셔니스타", "구경만 하려다 쇼핑백을 들고 나와요.", "G209 G21701"),
    "care": ("style", "건강 챙기는", "건강 박사", "아플 때 어느 병원 갈지 고를 수 있어요.", "Q101 Q102 G21501 G21502"),
    "market": ("life", "장바구니 든", "장보기 고수", "저녁거리는 동네 안에서 다 구해요.", "G20501 G20502 G20503 G20504 G20506 G20509 G20404"),
    "car": ("life", "시동 거는", "자동차 박사", "차에서 이상한 소리가 나도 걱정 없어요.", "S203 S204 G202 G203 G21401"),
    "fix": ("life", "뭐든 고치는", "맥가이버", "못 하나부터 보일러까지 다 있어요.", "G210 S201 S205 S206 G21201"),
    "office": ("work", "명함 많은", "일잘러", "평일 점심시간이 가장 붐벼요.", "M103 M104 M105 M107 M109 M112 M114 N108"),
    "travel": ("play", "짐 싸는", "여행자", "하룻밤 묵어 가는 사람이 많아요.", "I101 G21802 N105 N10901"),
    "home": ("life", "집 보러 다니는", "집 꾸미기 달인", "이사와 인테리어 이야기가 끊이지 않아요.", "L10203 M11201 G211 G20906"),
    "pet": ("life", "산책 자주 하는", "반려동물 집사", "강아지가 사람보다 길을 잘 알아요.", "G22001 M11101"),
    "solo": ("life", "혼자서도 잘 사는", "자취 만렙", "편의점과 빨래방이 살림의 절반이에요.", "G20405 S20902 I10201 G22201"),
}
FAMILIES = {"eat": "먹는 동네", "play": "노는 동네", "work": "배우고 일하는 동네", "style": "가꾸는 동네", "life": "살림하는 동네"}

# 눈에 띄는 가게 찾기에 쓰는 업종의 쉬운 이름
ITEMS = {
    "I21201": "카페", "I21006": "치킨집", "I21001": "빵집", "I21003": "피자집", "I21007": "분식집", "I21004": "버거집",
    "I20202": "마라탕집", "I20201": "중국집", "I20501": "쌀국수집", "I20301": "초밥·횟집", "I20109": "곱창집",
    "I20107": "돼지고깃집", "I20108": "소고깃집", "I20105": "국숫집", "I20102": "국밥·찌개집", "I21103": "호프집", "I21104": "술집",
    "I21002": "떡집", "I21008": "빙수·아이스크림집", "I20103": "족발·보쌈집", "R10407": "노래방", "R10406": "PC방", "R10310": "당구장", "R10309": "볼링장",
    "R10311": "골프 연습장", "R10307": "헬스장", "R10202": "독서실·스터디카페", "R10410": "복권 판매점", "P10501": "입시·교과 학원",
    "P10609": "음악 학원", "P10611": "미술 학원", "P10601": "태권도·무술 학원", "P10603": "요가·필라테스", "S20701": "미용실",
    "S20703": "네일숍", "S20901": "세탁소", "S20902": "셀프 빨래방", "S20801": "목욕탕", "S20301": "자동차 정비소", "S20302": "세차장",
    "G20405": "편의점", "G21501": "약국", "G21901": "꽃집", "G21301": "서점", "G21701": "금은방", "G20503": "정육점", "G20506": "과일·채소 가게",
    "G20509": "반찬 가게", "G22001": "반려동물 용품점", "G22201": "중고 가게", "G21001": "철물점", "G20902": "여성 옷가게", "G20904": "한복집", "G20802": "휴대폰 가게", "G21602": "안경점",
    "M11101": "동물병원", "M11301": "사진관", "M10402": "세무사 사무소", "M10301": "변호사 사무소", "L10203": "부동산",
    "Q10211": "한의원", "Q10210": "치과", "Q10208": "성형외과", "Q10204": "피부과·비뇨기과", "I10102": "모텔·여관", "I10103": "펜션", "S21101": "예식장",
}
BATTLE = [("I21006", "치킨집"), ("I21201", "카페"), ("G20405", "편의점"), ("I21104", "술집"), ("P10501", "입시·교과 학원"), ("S20701", "미용실"), ("R10307", "헬스장"), ("R10407", "노래방")]


SHORT = {"경상북도": "경북", "경상남도": "경남", "충청북도": "충북", "충청남도": "충남", "전북특별자치도": "전북", "전남광주통합특별시": "전남광주"}


def short(sido):
    return SHORT.get(sido, sido[:2])


def main():
    sys.stdout.reconfigure(encoding="utf8")
    agg = json.loads((ROOT / "data/agg.json").read_text(encoding="utf8"))
    counts, dongs = agg["counts"], agg["dongs"]
    codes = {t: [c for c in agg["cats"] if any(c.startswith(p) for p in v[4].split())] for t, v in TYPES.items()}
    for t, v in TYPES.items():
        for p in v[4].split():
            assert any(c.startswith(p) for c in agg["cats"]), f"{t}: 없는 업종 {p}"
    assert all(c in agg["cats"] for c in ITEMS)

    total = {}
    for d in counts.values():
        for c, n in d.items():
            total[c] = total.get(c, 0) + n
    allshops = sum(total.values())
    share = {t: sum(total.get(c, 0) for c in cs) / allshops for t, cs in codes.items()}
    size = {d: sum(v.values()) for d, v in counts.items()}
    num = {d: {t: sum(counts[d].get(c, 0) for c in cs) for t, cs in codes.items()} for d in counts}
    lq = {d: {t: math.log((num[d][t] + K * share[t]) / (size[d] + K) / share[t]) for t in TYPES} for d in counts}

    base = [d for d in counts if size[d] >= SMALL]
    z = {d: {} for d in counts}
    for t in TYPES:
        xs = [lq[d][t] for d in base]
        m = sum(xs) / len(xs)
        sd = math.sqrt(sum((x - m) ** 2 for x in xs) / len(xs))
        for d in counts:
            z[d][t] = (lq[d][t] - m) / sd

    # 다른 시도에서 닮은 동네, 정반대 동네 찾기 (알아볼 만한 크기의 동네만)
    unit = {}
    for d in counts:
        v = [z[d][t] for t in TYPES]
        norm = math.sqrt(sum(x * x for x in v)) or 1
        unit[d] = [x / norm for x in v]
    famous = [(d, unit[d], dongs[d][0]) for d in counts if size[d] >= 500]

    order = sorted(counts, key=lambda d: (dongs[d][0], dongs[d][1], dongs[d][2]))
    index = {d: i for i, d in enumerate(order)}
    tkeys, ikeys = list(TYPES), list(ITEMS)
    place = {t: {d: i + 1 for i, d in enumerate(sorted(base, key=lambda d: -z[d][t]))} for t in TYPES}
    ishare = {c: total[c] / allshops for c in ITEMS}
    sggs, rows = [], []
    for d in order:
        n = size[d]
        # 가게 수가 충분하고 전국 평균보다 많은 성격만 쓴다. 없으면 "낯가리는 동네"로 보여 준다
        need = MIN_N if n >= SMALL else 3
        good = [t for t in TYPES if n >= TINY and num[d][t] >= need and num[d][t] / n >= 1.1 * share[t]]
        good.sort(key=lambda t: -z[d][t])
        top = [[tkeys.index(t), round(num[d][t] / n / share[t], 1), num[d][t]] for t in good[:3]]
        hi = []
        for c, p in ishare.items():
            k = counts[d].get(c, 0)
            r = k / n / p
            if n >= TINY and k >= MIN_N and r >= 1.3:
                hi.append((math.log((k + K * p) / (n + K) / p), ikeys.index(c), k, round(r, 1)))
        hi.sort(reverse=True)
        none = [(n * p, ikeys.index(c)) for c, p in ishare.items() if c not in counts[d] and n * p >= 3]
        u, sido = unit[d], dongs[d][0]
        sims = [(sum(map(mul, u, v)), o) for o, v, s in famous if s != sido] if top else []
        sgg = [short(sido), dongs[d][1]]
        if sgg not in sggs:
            sggs.append(sgg)
        name = dongs[d][2]
        alias = [a for a, k in agg["legal"][d].items() if a != name and k >= 5]
        rows.append([d, sggs.index(sgg), name.replace(".", "·"), n, agg["pos"][d][0], agg["pos"][d][1], top,
                     [list(h[1:]) for h in hi[:4]], max(none)[1] if none else -1,
                     index[max(sims)[1]] if sims else -1, index[min(sims)[1]] if sims else -1,
                     [counts[d].get(c, 0) for c, _ in BATTLE], alias, place[good[0]].get(d, 0) if good else 0])
    data = {
        "asOf": "2026년 9월", "shops": allshops, "ranked": len(base), "small": SMALL, "families": FAMILIES, "battle": [n for _, n in BATTLE],
        "types": [{"fam": v[0], "adj": v[1], "noun": v[2], "line": v[3]} for v in TYPES.values()],
        "items": list(ITEMS.values()), "sggs": sggs, "rows": rows,
    }
    p = ROOT / "public/data.js"
    p.write_text("// scripts/build.py가 만든 파일. 직접 고치지 않는다.\nvar DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf8", newline="\n")
    # 동네 찾기 도우미가 쓰는 업종별 가게 수. 도우미를 쓸 때만 불러온다
    shops = {"items": list(ITEMS.values()), "share": [float(f"{ishare[c]:.4g}") for c in ITEMS], "rows": [[counts[d].get(c, 0) for c in ITEMS] for d in order]}
    (ROOT / "public/shops.js").write_text("// scripts/build.py가 만든 파일. 직접 고치지 않는다.\nvar SHOPS = " + json.dumps(shops, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf8", newline="\n")
    print(f"{len(rows)}곳, {p.stat().st_size/1024:.0f}KB, 성격 없음 {sum(not r[6] for r in rows)}곳")
    if "-v" in sys.argv:
        for t in TYPES:
            best = sorted(place[t], key=place[t].get)[:4]
            print(TYPES[t][2], [" ".join([short(dongs[d][0])] + dongs[d][1:]) for d in best])


main()
