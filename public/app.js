(function () {
  var $ = function (id) { return document.getElementById(id); };
  var dongs = Logic.unpack(DATA), types = DATA.types, byId = {};
  dongs.forEach(function (d) { byId[d.id] = d; });
  var css = getComputedStyle(document.documentElement), colors = {};
  Object.keys(DATA.families).concat("quiet").forEach(function (f) { colors[f] = css.getPropertyValue("--" + f).trim(); });
  var famColor = function (d) { return colors[Logic.title(d, types).fam]; };
  var full = function (d) { return Logic.area(d) + " " + d.name; };
  var num = function (n) { return n.toLocaleString("ko-KR"); };
  // a: 보고 있는 동네, b: 대결 상대, asking: 대결 상대를 고르는 중
  var state = { a: null, b: null, asking: false, wide: false };

  // 글자는 항상 textContent로 넣는다
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "on") n.addEventListener("click", attrs.on); else if (k === "style") n.style.cssText = attrs.style; else n.setAttribute(k, attrs[k]);
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) { n.append(c); });
    return n;
  }
  function btn(text, on, cls) { return el("button", { type: "button", class: cls || "", on: on }, text); }

  // ---- 검색
  var input = $("search"), list = $("list"), found = [], cur = 0;
  function closeList() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
  function mark(i) {
    cur = i;
    Array.prototype.forEach.call(list.children, function (li, k) { li.setAttribute("aria-selected", k === i); });
    input.setAttribute("aria-activedescendant", "opt" + i);
    list.children[i].scrollIntoView({ block: "nearest" });
  }
  // 동네가 없고 사람 이름처럼 보이면 간판 찾기로 이어 준다
  function asName() { return NameLogic.parse(input.value).name; }
  function suggest() {
    found = Logic.search(dongs, input.value, 30);
    if (!input.value.trim()) return closeList();
    list.replaceChildren.apply(list, found.length ? found.map(function (f, i) {
      var li = el("li", { role: "option", id: "opt" + i }, [f.d.name, el("small", {}, Logic.area(f.d) + (f.via ? ", " + f.via + " 포함" : ""))]);
      li.addEventListener("mousedown", function (e) { e.preventDefault(); });
      li.addEventListener("click", function () { choose(f.d); });
      return li;
    }) : [el("li", { class: "empty" }, asName() ? el("a", { href: nameUrl(asName()) }, "그런 동네는 없어요. '" + asName() + "' 이름이 걸린 간판을 찾아볼까요?") : "찾는 동네가 없어요. 시·군·구 이름이나 주소에 쓰는 동 이름으로 찾아보세요.")]);
    list.hidden = false; input.setAttribute("aria-expanded", "true"); list.scrollTop = 0;
    if (found.length) mark(0);
  }
  input.addEventListener("input", suggest);
  input.addEventListener("focus", function () { if (input.value) suggest(); });
  input.addEventListener("blur", closeList);
  input.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    if (e.key === "Escape") return closeList();
    if (!list.hidden && !found.length && e.key === "Enter" && asName()) { location.href = nameUrl(asName()); return; }
    if (list.hidden || !found.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mark((cur + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length); }
    if (e.key === "Enter") { e.preventDefault(); choose(found[cur].d); }
  });

  function choose(d) {
    if (state.asking) { if (d === state.a) return; state.b = d; } else { state.a = d; state.b = null; }
    state.asking = false; state.wide = false;
    input.value = ""; closeList(); input.blur();
    render(true); window.scrollTo(0, 0);
  }

  // ---- 결과
  function sign(d, more) {
    var t = Logic.title(d, types);
    return el("div", { class: "sign", style: "background:" + colors[t.fam] }, [
      el("p", { class: "where" }, full(d)), el("h2", {}, t.adj + " " + t.noun), more ? el("p", {}, t.line) : "",
      more && d.rank && d.rank <= 100 ? el("p", { class: "rank" }, t.noun + " 기질 전국 " + d.rank + "위 (" + num(DATA.ranked) + "곳 중)") : "",
    ]);
  }
  function bars(rows, color) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.ratio; }).concat(2));
    return el("ul", {}, rows.map(function (r) {
      return el("li", { class: "bar" }, [
        el("div", {}, [el("span", {}, [r.name, el("small", {}, num(r.count) + "곳")]), el("b", {}, r.ratio + "배")]),
        el("i", { "aria-hidden": "true", style: "--w:" + r.ratio / max * 100 + "%;--avg:" + 100 / max + "%;--c:" + color }),
      ]);
    }));
  }
  function nameUrl(n) { return "name.html#" + encodeURIComponent(n); }
  function go(label, d) { return el("button", { type: "button", class: "go", on: function () { choose(d); } }, [el("small", {}, label), full(d)]); }

  function renderOne(d) {
    var sheet = el("div", { class: "sheet" }), c = famColor(d);
    if (d.hi.length) sheet.append(el("h3", {}, "유난히 많은 가게"), bars(d.hi.map(function (h) { return { name: DATA.items[h[0]], count: h[1], ratio: h[2] }; }), c));
    if (d.top.length) sheet.append(el("h3", {}, "숨은 기질"), bars(d.top.map(function (t) { return { name: types[t[0]].noun, count: t[2], ratio: t[1] }; }), c));
    if (d.hi.length || d.top.length) sheet.append(el("p", { class: "note key" }, "전국 평균. 가게 100곳 중 몇 곳인지로 비교해요."));
    if (d.none >= 0) sheet.append(el("p", { class: "note" }, "이만한 동네면 있을 법한데 데이터에 없는 곳: " + DATA.items[d.none]));
    if (d.twin >= 0) sheet.append(el("h3", {}, "다른 지역에서 찾은 인연"), el("div", { class: "row" }, [go("가장 닮은 동네", dongs[d.twin]), go("정반대 동네", dongs[d.anti])]));
    var names = window.DONG_NAMES && DONG_NAMES[d.id];
    if (names) sheet.append(el("h3", {}, "간판에 자주 보이는 이름"), el("div", { class: "row" }, names.map(function (n) { return el("a", { class: "namesign", href: nameUrl(n[0]) }, [n[0], el("small", {}, n[1] + "곳")]); })));
    var msg = el("p", { class: "note", role: "status" });
    sheet.append(el("div", { class: "row", style: "margin-top:24px" }, [
      btn("다른 동네와 대결하기", ask, "main-btn"), btn("카드 이미지 저장", function () { saveCard(d, msg); }), btn("링크 복사", function () { copyLink(msg); }),
    ]), msg);
    sheet.append(el("p", { class: "note" }, "가게 " + num(d.n) + "곳으로 계산했어요." + (d.n < DATA.small ? " 가게가 적은 동네라 몇 곳만 달라져도 결과가 바뀔 수 있어요." : "")));
    $("result").replaceChildren(sign(d, true), sheet);
  }

  function renderVs(a, b) {
    var r = Logic.battle(a, b, DATA.battle), s = r.score, ca = famColor(a), cb = famColor(b);
    if (ca === cb) cb = "#9aa1ab";
    var head = s[0] === s[1] ? s[0] + " 대 " + s[1] + ", 비겼어요!" : (s[0] > s[1] ? a : b).name + " 승리! " + Math.max(s[0], s[1]) + " 대 " + Math.min(s[0], s[1]);
    var msg = el("p", { class: "note", role: "status" });
    var side = function (row, i) { return el("span", { class: row.win < 0 ? "" : row.win === i ? "win" : "lose" }, num(row.per[i]) + "곳"); };
    $("result").replaceChildren(el("div", { class: "vs" }, [sign(a), sign(b)]), el("div", { class: "sheet" }, [
      el("p", { class: "score" }, head), el("p", { class: "note", style: "text-align:center" }, "가게 1,000곳 중 더 많은 쪽이 이겨요."),
      el("ul", {}, r.rows.map(function (row) {
        return el("li", { class: "duel" }, [el("div", {}, [side(row, 0), el("span", {}, row.name), side(row, 1)]),
          el("p", { "aria-hidden": "true" }, [el("i", { style: "background:" + ca + ";flex:" + row.per[0] }), el("i", { style: "background:" + cb + ";flex:" + row.per[1] })])]);
      })),
      el("div", { class: "row", style: "margin-top:20px" }, [btn("상대 바꾸기", ask, "main-btn"), btn(a.name + " 결과로 돌아가기", function () { choose(a); }), btn("링크 복사", function () { copyLink(msg); })]), msg,
    ]));
  }
  function ask() { state.asking = true; renderAsk(); window.scrollTo(0, 0); input.focus(); }

  function chip(name, gu) {
    var d = dongs.filter(function (x) { return x.name === name && x.gu === gu; })[0];
    return btn(d.sido + " " + d.name, function () { choose(d); });
  }
  function renderAsk() {
    $("q").textContent = state.asking ? state.a.name + "의 대결 상대는?" : state.a ? "다른 동네 찾기" : "우리 동네는 어떤 성격일까?";
    document.body.classList.toggle("has-result", !!state.a);
  }

  function render(push) {
    renderAsk();
    if (!state.a) $("result").replaceChildren(); else if (state.b) renderVs(state.a, state.b); else renderOne(state.a);
    drawMap();
    var h = !state.a ? "" : state.b ? "#vs=" + state.a.id + "," + state.b.id : "#" + state.a.id;
    if (push && location.hash !== h) history.pushState(null, "", h || location.pathname + location.search);
    document.title = (state.a ? state.a.name + (state.b ? " 대 " + state.b.name : "") + " | " : "") + "동네 성격 테스트";
  }

  // ---- 지도: 처음엔 전국, 동네를 고르면 그 주변
  var canvas = $("map"), shown = [];
  function drawMap() {
    var local = state.a && !state.b && !state.wide;
    $("maptitle").textContent = local ? "주변 동네" : "전국 동네 " + num(dongs.length) + "곳";
    $("zoom").hidden = !state.a || !!state.b; $("zoom").textContent = local ? "전국 보기" : "주변 보기";
    var w = canvas.clientWidth, ratio = window.devicePixelRatio || 1, box, set;
    if (!w) return;
    if (local) {
      var around = Logic.near(state.a, dongs, 26), r = around[around.length - 1].r * 1.08 || 0.01, kk = Math.cos(state.a.lat * Math.PI / 180);
      box = { w: state.a.lon - r / kk, e: state.a.lon + r / kk, s: state.a.lat - r, n: state.a.lat + r };
      set = around.map(function (x) { return x.d; });
    } else { box = { w: 125.7, e: 129.75, s: 33.1, n: 38.65 }; set = dongs; }
    var k = Math.cos((box.s + box.n) / 2 * Math.PI / 180), wide = (box.e - box.w) * k, tall = box.n - box.s;
    var h = Math.min(Math.round(w * tall / wide), 640), scale = Math.min(w / wide, h / tall), ox = (w - wide * scale) / 2, oy = (h - tall * scale) / 2;
    canvas.style.height = h + "px"; canvas.width = w * ratio; canvas.height = h * ratio;
    var g = canvas.getContext("2d"); g.scale(ratio, ratio);
    shown = set.map(function (d) {
      return { d: d, r: local ? 5 + Math.sqrt(d.n) / 5 : 1.4 + Math.sqrt(d.n) / 28,
        x: Math.min(w - 6, Math.max(6, ox + (d.lon - box.w) * k * scale)), y: Math.min(h - 6, Math.max(6, oy + (box.n - d.lat) * scale)) };
    }).sort(function (a, b) { return b.d.n - a.d.n; });
    var on = shown.filter(function (p) { return p.d === state.a || p.d === state.b; });
    shown.concat(on).forEach(function (p) {
      var hit = on.indexOf(p) >= 0;
      g.beginPath(); g.arc(p.x, p.y, hit ? Math.max(p.r, 7) : p.r, 0, 7); g.fillStyle = famColor(p.d); g.fill();
      if (hit) { g.lineWidth = 3; g.strokeStyle = "#1f2933"; g.stroke(); } else if (local) { g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.stroke(); }
    });
    // 이름표는 겹치지 않는 것만 쓴다 (고른 동네가 먼저)
    var used = [];
    g.textAlign = "center"; g.lineJoin = "round";
    on.concat(local ? shown : []).forEach(function (p, i) {
      var hit = i < on.length;
      g.font = (hit ? "700 16px" : "400 14px") + ' "Noto Sans KR","Malgun Gothic",sans-serif';
      var tw = g.measureText(p.d.name).width, x = Math.min(w - tw / 2 - 5, Math.max(tw / 2 + 5, p.x)), y = p.y + Math.max(p.r, 7) + 16;
      var up = p.y - Math.max(p.r, 7) - 6, b = null;
      // 아래가 막히면 위에 쓴다
      (y > h - 5 ? [up] : hit ? [y, up] : [y]).some(function (ty) {
        var t = [x - tw / 2 - 3, ty - 14, x + tw / 2 + 3, ty + 5];
        if (used.some(function (u) { return t[0] < u[2] && t[2] > u[0] && t[1] < u[3] && t[3] > u[1]; })) return false;
        y = ty; b = t; return true;
      });
      if (!b) return;
      used.push(b);
      g.lineWidth = 4; g.strokeStyle = "#eae7df"; g.strokeText(p.d.name, x, y); g.fillStyle = "#1f2933"; g.fillText(p.d.name, x, y);
    });
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", $("maptitle").textContent + ". 검색창에서도 고를 수 있어요.");
  }
  function pointAt(e) {
    var b = canvas.getBoundingClientRect(), best = null, min = 28;
    shown.forEach(function (p) { var q = Math.max(0, Math.hypot(p.x - (e.clientX - b.left), p.y - (e.clientY - b.top)) - p.r); if (q < min) { min = q; best = p.d; } });
    return best;
  }
  canvas.addEventListener("click", function (e) { var d = pointAt(e); if (d) choose(d); });
  canvas.addEventListener("mousemove", function (e) { var d = pointAt(e); canvas.title = d ? full(d) : ""; });
  $("zoom").addEventListener("click", function () { state.wide = !state.wide; drawMap(); });
  window.addEventListener("resize", drawMap);

  // ---- 공유
  function copyLink(msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(
      function () { msg.textContent = "링크를 복사했어요."; }, function () { msg.textContent = "복사하지 못했어요. 주소창의 주소를 복사해 주세요."; });
  }
  function wrap(g, text, width) {
    return text.split(" ").reduce(function (ls, w) {
      var last = ls[ls.length - 1], next = last ? last + " " + w : w;
      if (last && g.measureText(next).width > width) ls.push(w); else ls[ls.length - 1] = next;
      return ls;
    }, [""]);
  }
  function drawCard(d) {
    var c = el("canvas", { width: 1080, height: 1350 }), g = c.getContext("2d"), t = Logic.title(d, types), body = '"Noto Sans KR","Malgun Gothic",sans-serif';
    var ink = "#1f2933";
    g.fillStyle = "#f3f1ec"; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = colors[t.fam]; g.fillRect(60, 60, 960, 640);
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 6; g.strokeRect(78, 78, 924, 604);
    g.fillStyle = "#fff"; g.font = "500 42px " + body; g.fillText(full(d), 125, 180, 830);
    g.font = "400 118px " + css.getPropertyValue("--sign");
    var y = 325; wrap(g, t.adj + " " + t.noun, 830).forEach(function (l) { g.fillText(l, 120, y); y += 130; });
    g.font = "400 36px " + body; g.fillText(t.line, 125, 635, 830);
    g.fillStyle = ink; g.font = "700 40px " + body; y = 795;
    var rows = d.hi.length ? d.hi.map(function (h) { return [DATA.items[h[0]], h[2]]; }) : d.top.map(function (s) { return [types[s[0]].noun + " 기질", s[1]]; });
    if (rows.length) g.fillText(d.hi.length ? "유난히 많은 가게" : "숨은 기질", 80, y);
    g.font = "400 40px " + body;
    rows.forEach(function (r) {
      y += 88; g.textAlign = "left"; g.fillText(r[0], 80, y); g.textAlign = "right"; g.fillText("전국 평균의 " + r[1] + "배", 1000, y);
      g.fillStyle = "#d9d5cb"; g.fillRect(80, y + 26, 920, 2); g.fillStyle = ink;
    });
    g.textAlign = "left"; g.fillStyle = "#5b6470"; g.font = "400 28px " + body;
    g.fillText("동네 성격 테스트 | 소상공인시장진흥공단 상가정보, " + DATA.asOf, 80, 1285);
    return c;
  }
  function saveCard(d, msg) {
    var t = Logic.title(d, types), text = full(d) + t.adj + t.noun;
    Promise.all([document.fonts.load('118px "Do Hyeon"', text), document.fonts.load('40px "Noto Sans KR"', text)]).catch(function () {}).then(function () {
      drawCard(d).toBlob(function (blob) {
        if (!blob) { msg.textContent = "이미지를 만들지 못했어요. 화면을 캡처해 주세요."; return; }
        var url = URL.createObjectURL(blob);
        el("a", { href: url, download: "동네성격_" + full(d).replace(/ /g, "_") + ".png" }).click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        msg.textContent = "카드 이미지를 저장했어요.";
      }, "image/png");
    });
  }

  // ---- 동네 찾기 도우미
  var agent = null, waitingFor = null, loading = null;
  function loadShops() {
    if (window.SHOPS) return Promise.resolve();
    if (!loading) loading = new Promise(function (ok) {
      var s = el("script", { src: "shops.js" });
      s.onload = ok;
      s.onerror = function () { loading = null; s.remove(); ok(); };
      document.head.append(s);
    });
    return loading;
  }
  function find(text) {
    if (!text.trim()) { $("ftext").focus(); return; }
    $("fout").replaceChildren(el("p", { class: "know" }, "조건을 확인하고 있어요."));
    loadShops().then(function () {
      var r;
      if (agent && waitingFor === "ask") r = agent.answer(text);
      else { agent = Agent.create(dongs, window.SHOPS); r = agent.start(text); }
      showFind(r);
    });
  }
  function showFind(r) {
    var out = [], c = r.cond, know = [];
    var join = function (g) { return g.map(function (x) { return x.label; }).join(", "); };
    waitingFor = r.status === "ask" || r.status === "approve" ? r.status : null;
    if (c.want.length || c.avoid.length || c.region) {
      know.push("지역 ", el("b", {}, c.region ? c.region.label : "전국"));
      if (c.want.length) know.push(" / 많으면 좋은 곳 ", el("b", {}, join(c.want)));
      if (c.avoid.length) know.push(" / 적으면 좋은 곳 ", el("b", {}, join(c.avoid)));
      out.push(el("p", { class: "know" }, know));
    }
    if (c.nodata.length && r.status !== "ask") out.push(el("p", { class: "know" }, c.nodata.join(", ") + " 정보는 가게 데이터에 없어서 빼고 찾았어요."));
    if (c.unknown.length) out.push(el("p", { class: "know" }, "알아듣지 못한 말: " + c.unknown.join(", ")));
    if (r.message) out.push(el("p", { class: "asks" }, r.message));
    if (r.status === "approve") out.push(el("div", { class: "row" }, [btn("전국에서 찾기", function () { showFind(agent.approve(true)); }, "main-btn"), btn("그만 찾기", function () { showFind(agent.approve(false)); })]));
    if (r.status === "ask") {
      out.push(el("div", { class: "row" }, ["카페", "음식점", "술집", "학원", "병원", "헬스장", "조용한 곳"].map(function (t) { return btn(t, function () { find(t); }); })));
      if (c.place) out.push(el("div", { class: "row" }, btn(c.place.name + " 성격 보기", function () { choose(c.place); }, "main-btn")));
    }
    if (r.list.length) {
      if (r.status === "done") out.push(el("p", { class: "asks" }, r.total > r.list.length ? "맞는 동네 " + num(r.total) + "곳 중 " + r.list.length + "곳을 추천해요" : "맞는 동네 " + r.total + "곳을 찾았어요"));
      if (r.lowered && r.status === "done") out.push(el("p", { class: "know" }, "맞는 곳이 적어서 기준을 전국 평균의 1.5배에서 1.2배로 낮췄어요."));
      out.push(el("ul", { class: "finds" }, r.list.map(function (f) {
        var line = function (m) { return el("li", {}, [m.label + " " + num(m.count) + "곳, 평균의 ", el("b", {}, (Math.round(m.ratio * 10) / 10) + "배")]); };
        var t = Logic.title(f.d, types);
        return el("li", {}, [el("div", { class: "sign", style: "background:" + colors[t.fam] }, [el("p", { class: "where" }, Logic.area(f.d)), el("h2", {}, f.d.name)]),
          el("ul", {}, f.want.concat(f.avoid).map(line)), btn("이 동네 성격 보기", function () { choose(f.d); })]);
      })));
      if (r.status === "done" && r.list.length > 1) out.push(el("div", { class: "row" }, btn(r.list[0].d.name + (hasFinal(r.list[0].d.name) ? "과 " : "와 ") + r.list[1].d.name + " 비교하기", function () {
        var p = Agent.create(dongs, window.SHOPS).compare(r.list[0].d.id, r.list[1].d.id).pair;
        if (p) { state.a = p.a; state.b = p.b; state.asking = false; render(true); window.scrollTo(0, 0); }
      })));
      out.push(el("p", { class: "note" }, DATA.asOf + " 상가정보 기준이에요. 폐업했거나 새로 생긴 가게는 다를 수 있어요."));
    }
    if (r.search) out.push(el("div", { class: "row" }, btn("동네 이름으로 찾기", function () { window.scrollTo(0, 0); input.focus(); })));
    if (r.log.length) out.push(el("details", { class: "steps" }, [el("summary", {}, "도우미가 한 일 (도구 " + r.calls + "번)"), el("ol", {}, r.log.map(function (s) { return el("li", {}, s.tool + ": " + s.note); }))]));
    $("fout").replaceChildren.apply($("fout"), out);
    $("ftext").placeholder = r.status === "ask" ? "예: 카페, 서점" : "예: 대구에서 카페 많고 조용한 동네";
    if (r.status === "ask") { $("ftext").value = ""; $("ftext").focus(); }
  }
  function hasFinal(w) { return (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0; }
  $("fform").addEventListener("submit", function (e) { e.preventDefault(); find($("ftext").value); });
  ["대구에서 카페 많고 조용한 동네", "홍대 근처 술집", "공부하기 좋은 동네"].forEach(function (t) {
    $("fchips").append(btn(t, function () { waitingFor = null; $("ftext").value = t; find(t); }));
  });

  // ---- 시작
  $("chips").append("구경하기", chip("하양읍", "경산시"), chip("범어4동", "수성구"), chip("서교동", "마포구"), chip("우1동", "해운대구"),
    btn("아무 데나", function () { var pool = dongs.filter(function (d) { return d.n >= 500; }); choose(pool[Math.floor(Math.random() * pool.length)]); }));
  Object.keys(DATA.families).forEach(function (f) { $("legend").append(el("li", {}, [el("i", { style: "background:" + colors[f] }), DATA.families[f]])); });
  $("foot").textContent = "소상공인시장진흥공단 상가(상권)정보(" + DATA.asOf + " 기준, 전국 " + num(DATA.shops) + "곳)로 계산했어요. 폐업했거나 새로 생긴 가게는 다를 수 있고, 성격은 재미로 붙인 이름이에요.";
  function fromHash() { var s = Logic.parseHash(location.hash, byId); state.a = s.a; state.b = s.b; state.asking = state.wide = false; input.value = ""; closeList(); render(false); }
  $("home").addEventListener("click", function (e) { e.preventDefault(); state.a = state.b = null; state.asking = false; render(true); window.scrollTo(0, 0); });
  window.addEventListener("popstate", fromHash);
  fromHash();
  if (document.fonts) document.fonts.ready.then(drawMap);
})();
