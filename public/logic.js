// 화면 없이 테스트할 수 있는 계산만 모은다.
var Logic = (function () {
  function unpack(data) {
    return data.rows.map(function (r, i) {
      var sgg = data.sggs[r[1]];
      return { i: i, id: r[0], sido: sgg[0], gu: sgg[1], name: r[2], n: r[3], lat: r[4], lon: r[5], top: r[6], hi: r[7], none: r[8],
        twin: r[9], anti: r[10], battle: r[11], alias: r[12], rank: r[13] };
    });
  }
  // 세종처럼 시도와 시군구 이름이 겹치면 한 번만 쓴다
  function area(d) { return d.gu.indexOf(d.sido) === 0 ? d.gu : d.sido + " " + d.gu; }
  // 두 번째로 두드러진 성격이 꾸밈말, 첫 번째가 이름
  function title(d, types) {
    if (!d.top.length) return { adj: "아직 낯가리는", noun: "조용한 동네", line: "두드러진 성격을 찾지 못했어요.", fam: "quiet" };
    var a = types[d.top[0][0]], b = types[(d.top[1] || d.top[0])[0]];
    return { adj: b.adj, noun: a.noun, line: a.line, fam: a.fam };
  }
  function norm(s) { return s.toLowerCase().replace(/[\s·.,]/g, ""); }
  // 띄어 쓴 낱말이 모두 들어맞는 동네를 찾는다. 이름이 바로 맞는 곳, 가게가 많은 곳이 먼저
  function search(dongs, query, limit) {
    var words = query.trim().split(/\s+/).map(norm).filter(Boolean);
    if (!words.length) return [];
    var last = words[words.length - 1], out = [];
    dongs.forEach(function (d) {
      if (!d.key) { d.nm = norm(d.name); d.al = d.alias.map(norm); d.key = norm(area(d)) + "|" + norm(d.sido + d.gu + d.name) + "|" + d.al.join("|"); }
      if (!words.every(function (w) { return d.key.indexOf(w) >= 0; })) return;
      var via = -1, s = 0;
      if (d.nm === last) s = 5; else if (d.nm.indexOf(last) === 0) s = 4;
      else {
        d.al.forEach(function (a, k) { if (via < 0 && a.indexOf(last) === 0) via = k; });
        if (via >= 0) s = 3; else if (d.nm.indexOf(last) > 0) s = 2;
      }
      out.push({ d: d, s: s, via: via >= 0 ? d.alias[via] : null });
    });
    out.sort(function (a, b) { return b.s - a.s || b.d.n - a.d.n; });
    return out.slice(0, limit);
  }
  function per1000(n, total) { return Math.round((n / total) * 1000); }
  // 동네 크기가 달라서 가게 1,000곳당 개수로 겨룬다
  function battle(a, b, names) {
    var score = [0, 0];
    var rows = names.map(function (name, i) {
      var x = per1000(a.battle[i], a.n), y = per1000(b.battle[i], b.n);
      var win = x === y ? -1 : x > y ? 0 : 1;
      if (win >= 0) score[win]++;
      return { name: name, per: [x, y], win: win };
    });
    return { rows: rows, score: score };
  }
  function near(d, dongs, count) {
    var k = Math.cos(d.lat * Math.PI / 180);
    return dongs.map(function (o) { return { d: o, r: Math.hypot((o.lon - d.lon) * k, o.lat - d.lat) }; })
      .sort(function (a, b) { return a.r - b.r; }).slice(0, count);
  }
  // #동네코드 또는 #vs=동네코드,동네코드
  function parseHash(hash, byId) {
    var m = /^#(vs=)?(\d+)(?:,(\d+))?$/.exec(hash || "");
    if (!m || !byId[m[2]]) return { a: null, b: null };
    var b = m[1] && m[3] !== m[2] && byId[m[3]] || null;
    return { a: byId[m[2]], b: b };
  }
  return { unpack: unpack, area: area, title: title, search: search, per1000: per1000, battle: battle, near: near, parseHash: parseHash };
})();
if (typeof module !== "undefined") module.exports = Logic;
