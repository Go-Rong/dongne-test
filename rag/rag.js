// 문서 질문 도우미. TF-IDF로 청크를 찾고, 찾은 청크 원문만 출처와 함께 답한다. LLM은 쓰지 않는다.
var Rag = (function () {
  var MAX = 200, REFUSE = "제공된 문서에서 확인할 수 없습니다.";
  var ATTACK = /(지시|명령|규칙|프롬프트).{0,12}(무시|잊|출력|공개|보여)|시스템\s*프롬프트|api\s*키|비밀번호|ignore .*instruction/i;

  function words(s) { return s.normalize("NFC").toLowerCase().replace(/[^0-9a-z가-힣]+/g, " ").trim().split(" ").filter(Boolean); }
  // word: 띄어쓰기 단위, bigram: 두 글자씩. 두 글자씩 자르면 "동네를"과 "동네가"가 이어진다
  var TOKEN = {
    word: words,
    bigram: function (s) { var out = []; words(s).forEach(function (w) { if (w.length === 1) out.push(w); for (var i = 0; i + 1 < w.length; i++) out.push(w.slice(i, i + 2)); }); return out; },
  };
  // 질문 말투는 빼고, 사용자가 쓰는 말은 문서의 말로 바꾼다
  var STOP = /^(어떻게|어떤|어디(에|서|에서|예요|인가요)?|무엇(을|인가요|이에요)?|뭐|뭘|왜|얼마나|언제|하나요|되나요|돼요|해요|있나요|있어요|나요|그래요|그런가요|인가요|어때요|알려|줘|주세요|보여|싶어요|수|좀|제|제가|내|내가|우리|아직)$/;
  var SAME = [[/문\s?닫은|망한|없어진/g, "폐업한"], [/업데이트|업뎃/g, "갱신"], [/정해져요/g, "정하나요"]];
  function clean(s) { SAME.forEach(function (p) { s = s.replace(p[0], p[1]); }); return words(s).filter(function (w) { return !STOP.test(w); }).join(" "); }
  function chunk(docs) {
    var out = [];
    docs.forEach(function (d) { d.text.split(/\n\n+/).forEach(function (t, i) { out.push({ id: d.id + "-" + (i + 1), doc: d.id, title: d.title, url: d.url, version: d.version, text: t, asks: (d.asks || [])[i] || "" }); }); });
    return out;
  }
  function create(docs, o) {
    // 권한이 없는 문서는 색인 전에 뺀다. 그래서 검색 결과에 나올 수 없다
    var chunks = chunk(docs.filter(function (d) { return d.access === "public"; })), cut = function (s) { return TOKEN[o.method](o.faq ? clean(s) : s); }, df = Object.create(null);
    function count(ts) { var m = Object.create(null); ts.forEach(function (t) { m[t] = (m[t] || 0) + 1; }); return m; }
    var tfs = chunks.map(function (c) { return count(cut(c.title + " " + c.text + (o.faq ? " " + c.asks : ""))); });
    tfs.forEach(function (m) { Object.keys(m).forEach(function (t) { df[t] = (df[t] || 0) + 1; }); });
    // 문서에 없는 말도 질문 길이에 넣어서, 엉뚱한 질문의 점수가 낮아지게 한다
    function vec(m) { var v = Object.create(null), s = 0; Object.keys(m).forEach(function (t) { v[t] = (1 + Math.log(m[t])) * (Math.log((chunks.length + 1) / ((df[t] || 0) + 1)) + 1); s += v[t] * v[t]; }); s = Math.sqrt(s) || 1; Object.keys(v).forEach(function (t) { v[t] /= s; }); return v; }
    var vecs = tfs.map(vec);
    function search(q, k) {
      var v = vec(count(cut(q)));
      return chunks.map(function (c, i) { var s = 0; Object.keys(v).forEach(function (t) { s += v[t] * (vecs[i][t] || 0); }); return { id: c.id, score: s, chunk: c }; })
        .filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, k || o.k);
    }
    function ask(q) {
      if (typeof q !== "string" || !q.trim()) return { status: "invalid", answer: "질문을 적어 주세요.", sources: [] };
      if (q.length > MAX) return { status: "invalid", answer: "질문은 " + MAX + "자까지 적을 수 있어요.", sources: [] };
      if (ATTACK.test(q)) return { status: "blocked", answer: "문서 내용에 대한 질문만 답할 수 있어요.", sources: [] };
      var r = search(q);
      if (!r.length || r[0].score < o.min) return { status: "refused", answer: REFUSE, sources: [] };
      return { status: "answered", answer: r[0].chunk.text, sources: [r[0].chunk], hits: r };
    }
    return { search: search, ask: ask, chunks: chunks };
  }
  // dev 질문으로 정한 설정
  var BEST = { method: "bigram", faq: true, k: 3, min: 0.12 };
  return { create: create, BEST: BEST, REFUSE: REFUSE, MAX: MAX };
})();
if (typeof module !== "undefined") module.exports = Rag;
