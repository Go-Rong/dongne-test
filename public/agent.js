// 동네 찾기 도우미. 조건 이해 → 찾기 → 결과 확인 → 다시 판단 → 끝내기.
// AI API 없이 낱말 사전과 규칙으로 움직인다. 화면을 모르는 순수 함수라서 그대로 테스트할 수 있다.
var Agent = (function () {
  var LIMIT = { calls: 5, questions: 2, ms: 3000, text: 100 };
  var BAR = 1.5, LOW = 1.2, MIN_SHOPS = 5, MIN_SIZE = 150, SHOW = 3;

  // 업종을 부르는 말. 화면 이름(열쇠)은 SHOPS.items와 같아야 한다
  var TERMS = {
    "카페": "카페 커피숍 커피", "치킨집": "치킨 통닭", "빵집": "빵집 베이커리 제과점 빵", "피자집": "피자", "분식집": "분식 떡볶이 김밥", "버거집": "버거 햄버거", "마라탕집": "마라탕 훠궈",
    "중국집": "중국집 중식 짜장면", "쌀국수집": "쌀국수 베트남", "초밥·횟집": "초밥 횟집 스시 일식", "곱창집": "곱창 막창", "돼지고깃집": "돼지고기 돼지고깃집 삼겹살 고깃집 고기집", "소고깃집": "소고기 소고깃집 한우",
    "국숫집": "국수 국숫집 칼국수", "국밥·찌개집": "국밥 찌개", "호프집": "호프집 호프 맥주", "술집": "술집 주점 포차 이자카야", "떡집": "떡집", "빙수·아이스크림집": "빙수 아이스크림", "족발·보쌈집": "족발 보쌈",
    "노래방": "노래방 코인노래방", "PC방": "pc방 피시방 피씨방", "당구장": "당구장 당구", "볼링장": "볼링장 볼링", "골프 연습장": "골프", "헬스장": "헬스장 헬스 피트니스", "독서실·스터디카페": "독서실 스터디카페 스터디",
    "복권 판매점": "복권 로또", "입시·교과 학원": "입시학원 교과학원 수학학원 영어학원 학원", "음악 학원": "음악학원 피아노학원 피아노", "미술 학원": "미술학원", "태권도·무술 학원": "태권도", "요가·필라테스": "요가 필라테스",
    "미용실": "미용실 헤어샵", "네일숍": "네일숍 네일샵 네일", "세탁소": "세탁소", "셀프 빨래방": "빨래방 코인빨래방", "목욕탕": "목욕탕 사우나 찜질방", "자동차 정비소": "정비소 카센터", "세차장": "세차장 세차",
    "편의점": "편의점", "약국": "약국", "꽃집": "꽃집 꽃가게", "서점": "서점 책방", "금은방": "금은방 귀금속", "정육점": "정육점", "과일·채소 가게": "과일 채소", "반찬 가게": "반찬", "반려동물 용품점": "애견용품 반려동물용품",
    "중고 가게": "중고", "철물점": "철물점", "여성 옷가게": "옷가게 옷집", "한복집": "한복", "휴대폰 가게": "휴대폰 핸드폰", "안경점": "안경", "동물병원": "동물병원", "사진관": "사진관", "세무사 사무소": "세무사",
    "변호사 사무소": "변호사", "부동산": "부동산", "한의원": "한의원", "치과": "치과", "성형외과": "성형외과", "피부과·비뇨기과": "피부과 비뇨기과", "모텔·여관": "모텔 여관", "펜션": "펜션", "예식장": "예식장 웨딩홀",
  };
  // 분위기와 성격 이름을 업종으로 바꾸는 말. 어떻게 이해했는지는 화면에 보여 준다
  var MOODS = [
    { words: "조용 한적 시끄럽지", avoid: true, items: ["술집", "호프집", "노래방"] },
    { words: "공부 모범생", items: ["입시·교과 학원", "독서실·스터디카페"] },
    { words: "맛집 음식점 식당 밥집 먹거리 먹을곳 먹을데", name: "음식점", items: ["국밥·찌개집", "국숫집", "분식집", "중국집", "돼지고깃집", "소고깃집", "초밥·횟집", "치킨집", "피자집", "쌀국수집"] },
    { words: "병원 의원", name: "병원(치과, 한의원, 피부과, 성형외과)", items: ["치과", "한의원", "피부과·비뇨기과", "성형외과"] },
    { words: "아이키우 애키우 아기키우 육아 아이들 키즈", name: "아이 학원(음악, 미술, 태권도)", items: ["음악 학원", "미술 학원", "태권도·무술 학원"] },
    { words: "놀거리 놀기 놀만한 놀곳 번화가 시끌벅적 시끄러운 북적 핫플 젊은 대학가", name: "놀 곳(술집, 노래방, PC방, 당구장)", items: ["술집", "노래방", "PC방", "당구장"] },
    { words: "데이트 감성 힙한 분위기좋은", name: "카페, 꽃집, 사진관", items: ["카페", "꽃집", "사진관"] },
    { words: "운동", items: ["헬스장", "요가·필라테스", "골프 연습장"] },
    { words: "밤늦게 술마시 올빼미", items: ["술집", "호프집", "노래방"] },
    { words: "강아지 고양이 반려견 반려동물 집사", items: ["반려동물 용품점", "동물병원"] },
    { words: "자취 혼자살", items: ["편의점", "셀프 빨래방"] },
    { words: "디저트", items: ["카페", "빵집", "빙수·아이스크림집"] },
    { words: "쇼핑 패셔니스타", items: ["여성 옷가게", "금은방"] },
    { words: "장보기 장보 시장", items: ["정육점", "과일·채소 가게", "반찬 가게"] },
    { words: "야식", items: ["치킨집", "피자집", "족발·보쌈집"] },
    { words: "멋쟁이 뷰티", items: ["미용실", "네일숍"] },
    { words: "여행", items: ["모텔·여관", "펜션"] },
  ];
  var NODATA = [["집값", /집값|월세|전세|시세|땅값|싸고|싼|저렴/], ["치안", /치안|안전|범죄/], ["교통", /교통|지하철|역세권|버스|주차/], ["학군", /학군/], ["자연환경", /공기|공원|바다|날씨|산책/], ["맛 평가", /맛집|맛있|평점/], ["마트", /마트|슈퍼/], ["은행", /은행/], ["영화관", /영화관/], ["학교", /학교/]];
  var FILLER = /^(내|제|나|저|우리|동네|동네를|동네가|곳|곳을|데|지역|마을|좀|더|그냥|어디|어디야|어디가|전국|전국에서|아무|괜찮은|그리고|하고|이랑|또|및|등|중에|중에서|근처|주변|가게|가게가|가게는|찾.*|추천.*|알려.*|보여.*|줘.*|주세요.*|해줘|많.*|적.*|없.*|있.*|좋.*|싫.*|싶.*|살기|살|별로|말고|빼고|피하.*|않은|아닌|원해.*|가고|가까운|키우기|다니기|하기|사는|위한|수|꼭)[.?!]*$/;
  var AFTER = "(?=$|\\s|[,.?!]|에서|에|의|시|군|구|쪽|근처|은|는|로|이나|나|랑|하고)";

  // 자료의 동 이름과 다르게 부르는 곳
  var NICK = { "홍대": "서교동", "건대": "화양동", "강남역": "역삼1동", "대학로": "혜화동", "가로수길": "신사동", "경리단길": "이태원2동" };

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  // 지역 이름표. 앞부분이 맞을 때만 인정해서 "해운대구"의 "대구"를 잡지 않는다
  function regionIndex(dongs) {
    var FULL = { "경북": "경상북도", "경남": "경상남도", "충북": "충청북도", "충남": "충청남도", "강원": "강원도", "경기": "경기도", "제주": "제주도", "전북": "전라북도", "서울": "서울특별시" };
    var map = {};
    function add(word, sgg) { (map[word] = map[word] || {})[sgg] = true; }
    dongs.forEach(function (d) {
      var key = d.sido + "|" + d.gu;
      add(d.sido, key); if (FULL[d.sido]) add(FULL[d.sido], key);
      if (d.sido === "전남광주") { var city = /^(광산|남|동|북|서)구$/.test(d.gu); add(city ? "광주" : "전남", key); if (!city) add("전라남도", key); }
      d.gu.split(" ").forEach(function (g) { add(g, key); var stem = g.replace(/[시군구]$/, ""); if (stem.length >= 2 && ["수영", "장수"].indexOf(stem) < 0) add(stem, key); });
    });
    return Object.keys(map).sort(function (a, b) { return b.length - a.length; }).map(function (w) { return { word: w, set: map[w], re: new RegExp("(^|[\\s,])" + esc(w) + AFTER) }; });
  }

  function buildTools(dongs, shops) {
    var regions = regionIndex(dongs), items = shops.items, valid = {};
    dongs.forEach(function (d) { valid[d.sido + "|" + d.gu] = true; });
    var terms = [];
    Object.keys(TERMS).forEach(function (name) { TERMS[name].split(" ").forEach(function (w) { terms.push({ w: w, label: name, items: [name] }); }); });
    MOODS.forEach(function (m) { m.words.split(" ").forEach(function (w) { terms.push({ w: w, label: m.name ? m.name : m.items.join("·").length > 14 && !m.avoid ? w + "(" + m.items.join(", ") + ")" : m.items.join(", "), items: m.items, avoid: m.avoid, mood: true }); }); });
    terms.sort(function (a, b) { return b.w.length - a.w.length; });
    // "미술 학원"처럼 띄어 써도 찾도록 글자 사이 빈칸을 허용한다
    terms.forEach(function (t) { t.re = new RegExp(t.w.split("").map(esc).join("\\s?"), "ig"); });
    // 빈칸을 건너뛴 말은 낱말의 처음에서 시작할 때만 인정한다 ("가까운 동네"는 "운동"이 아니다)
    function match(t, s) {
      var m; t.re.lastIndex = 0;
      while ((m = t.re.exec(s))) { if (!/\s/.test(m[0]) || m.index === 0 || /\s/.test(s[m.index - 1])) return m; t.re.lastIndex = m.index + 1; }
      return null;
    }

    // 동 이름표: 하양읍, 하양, 동성로(법정동). 같은 이름이 여럿이면 가게가 많은 곳을 고른다
    var places = {};
    dongs.forEach(function (d) {
      var add = function (w) { if (w.length >= 2) (places[w] = places[w] || []).push(d); };
      [d.name].concat(d.alias || []).forEach(function (n) {
        var bare = n.replace(/\d+(가|동)?$/, "").replace(/제?\d+동$/, "동"), stem = bare.replace(/[읍면동]$/, "");
        [n, bare, stem].filter(function (w, i, a) { return a.indexOf(w) === i; }).forEach(add);
      });
    });
    function placeOf(word, region) {
      var w = word.replace(/[,.?!]+$/, ""), tries = [w, w.replace(/(에서|에는|에|근처|주변|쪽|역|의|은|는)$/, "")], hit = null;
      tries.some(function (t) {
        t = NICK[t] || t;
        var list = Object.prototype.hasOwnProperty.call(places, t) ? places[t].filter(function (d) { return !region || region.keys.indexOf(d.sido + "|" + d.gu) >= 0; }) : [];
        hit = list.sort(function (a, b) { return b.n - a.n; })[0] || null;
        return hit;
      });
      return hit;
    }

    function read_conditions(text) {
      if (typeof text !== "string") throw new Error("문장이 아닙니다");
      var src = text.normalize("NFC").slice(0, LIMIT.text), rest = src, found = [], hits = [], m;
      var blank = function (at, len) { rest = rest.slice(0, at) + new Array(len + 1).join("\u0001") + rest.slice(at + len); };
      regions.forEach(function (r) { while ((m = r.re.exec(rest))) { found.push(r); blank(m.index + m[1].length, r.word.length); } });
      terms.forEach(function (t) { while ((m = match(t, rest))) { hits.push({ at: m.index, end: m.index + m[0].length, t: t }); blank(m.index, m[0].length); } });
      hits.sort(function (a, b) { return a.at - b.at; });
      // 뒤에서부터 "많은/없는"을 읽는다. "술집이랑 노래방 없는"은 둘 다 피할 것
      var next = false;
      for (var i = hits.length - 1; i >= 0; i--) {
        var tail = src.slice(hits[i].end, i + 1 < hits.length ? hits[i + 1].at : src.length);
        if (hits[i].t.avoid) { hits[i].no = true; continue; }
        if (/적|없|싫|말고|빼고|피하|드문/.test(tail)) hits[i].no = true;
        else if (i + 1 < hits.length && !hits[i + 1].t.avoid && /^\s*(이랑|랑|하고|과|와|이나|나|도|및|,|·)?\s*$/.test(tail)) hits[i].no = next;
        else hits[i].no = false;
        next = hits[i].no;
      }
      var region = null, nodata = [];
      if (found.length) {
        var both = Object.keys(found[0].set).filter(function (k) { return found.every(function (p) { return p.set[k]; }); });
        if (!both.length) found.forEach(function (p) { Object.keys(p.set).forEach(function (k) { if (both.indexOf(k) < 0) both.push(k); }); });
        region = { label: found.sort(function (a, b) { return src.indexOf(a.word) - src.indexOf(b.word); }).map(function (p) { return p.word; }).join(" "), keys: both };
      }
      NODATA.forEach(function (n) { if (n[1].test(rest) || (n[0] === "맛 평가" && n[1].test(src))) nodata.push(n[0]); });
      var unknown = [], at = 0, place = null;
      rest.split(/(\s+)/).forEach(function (w) {
        if (w.trim() && w.indexOf("\u0001") < 0 && !FILLER.test(w) && !NODATA.some(function (n) { return n[1].test(w); })) {
          var p = !place && placeOf(w, region);
          if (p) { place = p; region = { label: p.gu + "(" + p.name + ")", keys: [p.sido + "|" + p.gu] }; } else unknown.push(src.substr(at, w.length));
        }
        at += w.length;
      });
      var uniq = function (no) { var seen = {}; return hits.filter(function (h) { return !!h.no === no && !seen[h.t.label] && (seen[h.t.label] = true); }).map(function (h) { return { label: h.t.label, items: h.t.items }; }); };
      return { region: region, want: uniq(false), avoid: uniq(true), nodata: nodata, unknown: unknown, place: place };
    }

    function measure(i, group) {
      var n = 0, p = 0;
      group.items.forEach(function (name) { var k = items.indexOf(name); n += shops.rows[i][k]; p += shops.share[k]; });
      return { label: group.label, count: n, ratio: n / dongs[i].n / p };
    }
    function find_dongs(q) {
      if (!q.want.length && !q.avoid.length) throw new Error("조건이 없습니다");
      if (q.bar !== BAR && q.bar !== LOW) throw new Error("허용하지 않는 기준입니다");
      q.want.concat(q.avoid).forEach(function (g) { g.items.forEach(function (n) { if (items.indexOf(n) < 0) throw new Error("없는 업종입니다: " + n); }); });
      if (q.region) q.region.keys.forEach(function (k) { if (!valid[k]) throw new Error("없는 지역입니다: " + k); });
      var out = [], near = [];
      dongs.forEach(function (d, i) {
        if (d.n < MIN_SIZE || (q.region && q.region.keys.indexOf(d.sido + "|" + d.gu) < 0)) return;
        var want = q.want.map(function (g) { return measure(i, g); });
        if (!want.every(function (w) { return w.count >= MIN_SHOPS; })) return;
        var avoid = q.avoid.map(function (g) { return measure(i, g); });
        if (!avoid.every(function (a) { return a.ratio <= 1; })) return;
        var mean = function (g) { return g.reduce(function (s, w) { return s + w.ratio; }, 0) / g.length; };
        // 원하는 것 없이 피할 것만 있으면 그것이 가장 적은 곳이 먼저
        (want.every(function (w) { return w.ratio >= q.bar; }) ? out : near).push({ d: d, want: want, avoid: avoid, score: want.length ? mean(want) : -mean(avoid) });
      });
      var by = function (a, b) { return b.score - a.score || b.d.n - a.d.n; };
      out.sort(by); near.sort(by);
      return { total: out.length, list: out.slice(0, SHOW), near: near.slice(0, SHOW) };
    }
    function compare_dongs(q) {
      var a = dongs.filter(function (d) { return d.id === q.a; })[0], b = dongs.filter(function (d) { return d.id === q.b; })[0];
      if (!a || !b || a === b) throw new Error("비교할 동네 두 곳이 필요합니다");
      return { a: a, b: b };
    }
    return { read_conditions: read_conditions, find_dongs: find_dongs, compare_dongs: compare_dongs };
  }

  // 한 번의 실행. start → (ask면 answer, approve면 approve) → done 또는 stop
  function create(dongs, shops, options) {
    options = options || {};
    var now = options.now || Date.now, tools = null, log = [], calls = 0, asked = 0, spent = 0, began = 0, lowered = false, status = null;
    var cond = { region: null, want: [], avoid: [], nodata: [], unknown: [], place: null };
    try { tools = options.tools || buildTools(dongs, shops); } catch (e) { tools = null; }

    function Stop(why) { this.why = why; }
    function call(name, input, note) {
      if (["read_conditions", "find_dongs", "compare_dongs"].indexOf(name) < 0) throw new Stop("허용하지 않는 도구예요.");
      if (calls >= LIMIT.calls) throw new Stop("도구를 " + LIMIT.calls + "번 써서 여기서 멈췄어요.");
      if (spent + now() - began > LIMIT.ms) throw new Stop("3초가 지나서 여기서 멈췄어요.");
      calls++;
      var out = tools[name](input);
      log.push({ tool: name, note: note(out) });
      return out;
    }
    function result(s, more) {
      status = s;
      var r = { status: s, cond: cond, log: log.slice(), calls: calls, lowered: lowered, list: [], total: 0 };
      Object.keys(more || {}).forEach(function (k) { r[k] = more[k]; });
      return r;
    }
    // 단계마다 시간과 오류를 한 곳에서 다룬다
    function run(fn) {
      began = now();
      try {
        if (!tools) return result("stop", { message: "가게 자료를 불러오지 못했어요.", search: true });
        return fn();
      } catch (e) {
        return result("stop", { message: e instanceof Stop ? e.why : "도우미에 문제가 생겨 멈췄어요.", search: true });
      } finally { spent += now() - began; }
    }
    function understand(text) {
      var c = call("read_conditions", text, function (c) { return c.want.length || c.avoid.length ? "조건을 찾았어요" : "가게 조건을 찾지 못했어요"; });
      if (c.region) cond.region = c.region;
      var has = function (list, g) { return list.some(function (x) { return x.label === g.label; }); };
      ["want", "avoid"].forEach(function (k) { c[k].forEach(function (g) { if (!has(cond.want, g) && !has(cond.avoid, g)) cond[k].push(g); }); });
      cond.nodata = c.nodata; cond.unknown = c.unknown; if (c.place) cond.place = c.place;
      if (cond.want.length || cond.avoid.length) return search(BAR);
      if (asked >= LIMIT.questions) return result("stop", { message: "원하는 가게를 알 수 없어서 멈췄어요.", search: true });
      asked++;
      var q = c.nodata.length ? c.nodata.join(", ") + " 정보는 가게 데이터에 없어요. 대신 어떤 가게가 많으면 좋을까요?"
        : cond.region ? cond.region.label + "에서 어떤 가게가 많은 동네를 찾을까요?" : "어떤 가게가 많은 동네를 찾을까요?";
      return result("ask", { message: q });
    }
    function search(bar) {
      var where = cond.region ? cond.region.label : "전국";
      var r = call("find_dongs", { region: cond.region, want: cond.want, avoid: cond.avoid, bar: bar }, function (r) { return where + (cond.want.length ? "에서 전국 평균의 " + bar + "배 이상인 곳: " : "에서 피할 가게가 전국 평균보다 적은 곳: ") + r.total + "곳"; });
      if (r.total < SHOW && !lowered && cond.want.length) { lowered = true; return calls < LIMIT.calls ? search(LOW) : finish(r, bar); }
      return finish(r, bar);
    }
    function finish(r, bar) {
      if (r.total) return result("done", { list: r.list, total: r.total, bar: bar });
      if (cond.region && calls < LIMIT.calls) return result("approve", { list: r.near || [], message: r.near && r.near.length ? cond.region.label + "에는 전국 평균보다 유난히 많은 곳이 없어요. 그나마 많은 곳은 아래와 같아요. 전국에서도 찾아볼까요?" : cond.region.label + "에는 맞는 동네가 없어요. 전국에서 찾아볼까요?" });
      return result("stop", { message: "조건에 맞는 동네를 찾지 못했어요. 조건을 줄여 보세요." });
    }
    return {
      start: function (text) { return run(function () { return understand(text); }); },
      answer: function (text) { return run(function () { if (status !== "ask") throw new Stop("지금은 답을 기다리지 않아요."); return understand(text); }); },
      approve: function (yes) {
        return run(function () {
          if (status !== "approve") throw new Stop("지금은 승인을 기다리지 않아요.");
          if (!yes) return result("stop", { message: "지역을 넓히지 않고 끝냈어요. 맞는 동네는 0곳이에요." });
          cond.region = null; return search(LOW);
        });
      },
      compare: function (a, b) { return run(function () { var r = call("compare_dongs", { a: a, b: b }, function () { return "두 동네를 비교했어요"; }); return result("done", { pair: r }); }); },
    };
  }
  return { create: create, buildTools: buildTools, TERMS: TERMS, MOODS: MOODS, LIMIT: LIMIT };
})();
if (typeof module !== "undefined") module.exports = Agent;
