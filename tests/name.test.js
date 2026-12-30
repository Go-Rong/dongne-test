const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const L = require("../public/namelogic.js"), dir = path.join(__dirname, "../public/names");
const box = { S: {}, SHARD: (i, d) => { box.S[i] = d; } }; vm.createContext(box);
for (const f of fs.readdirSync(dir)) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), box);
const M = box.META, get = (n) => L.unpack(n, box.S[L.shardOf(n, M.shards)][n], M);

test("모든 이름이 찾는 파일에 있고 숫자가 맞는다", () => {
  assert.equal(Object.keys(box.S).length, M.shards);
  let total = 0;
  for (const [i, s] of Object.entries(box.S)) for (const [k, v] of Object.entries(s)) {
    total++;
    if (L.shardOf(k, M.shards) !== +i || v[0] < 1 || v[1][1] > v[0] || v[3][1] > v[0] || v[4].some((x) => !x[0].startsWith(k) || !M.cats[x[1]] || !M.dongs[x[2]]) || !v[5].length || v[5][1] > v[0] || v[5].some((x, j) => j % 2 === 0 && !M.dongs[x])) assert.fail(k);
  }
  assert.ok(total > 90000);
});
test("성을 떼고 찾는다", () => {
  assert.deepEqual(L.parse("김영희"), { name: "영희", cut: "김" });
  assert.deepEqual(L.parse(" 영희 "), { name: "영희" });
  assert.deepEqual(L.parse("남궁민수"), { name: "민수", cut: "남궁" });
  assert.deepEqual(L.parse("영희".normalize("NFD")), { name: "영희" });
  for (const x of ["", "a", "솔", "Kim", "ㅇㅇ", "뷁영희", "김수한무거북이"]) assert.ok(L.parse(x).error, x);
});
test("다른 말은 섞이지 않는다", () => {
  const shops = (n) => get(n).shops.map((s) => s.shop).join();
  assert.ok(!/정수기/.test(shops("정수")) && !/선미용실/.test(shops("선미")) && !/진수성찬/.test(shops("진수")));
  for (const [n] of M.rank) assert.ok(!["유흥주점", "안마원", "모텔·여관"].includes(get(n).taste?.name), n);
});
test("순위는 많은 순서이고 자료와 같다", () => {
  M.rank.forEach(([n, c], i) => { assert.equal(get(n).n, c); if (i) assert.ok(M.rank[i - 1][1] >= c); });
  assert.deepEqual({ ...L.place(M.rank[0][0], M.rank[0][1], M.rank) }, { at: 1, of: M.rank.length, listed: true });
  assert.equal(L.place("없음", 0, M.rank).at, M.rank.length + 1);
});
test("없는 이름, 조사, 주소", () => {
  assert.equal(get("뷁뷁").n, 0);
  assert.equal(L.josa("영희", "은", "는"), "영희는"); assert.equal(L.josa("지영", "은", "는"), "지영은");
  assert.deepEqual(L.parseHash("#" + encodeURIComponent("영희,철수")), ["영희", "철수"]);
  assert.deepEqual(L.parseHash("#영희,영희"), ["영희"]);
  for (const h of ["", "#%", "#<b>", "#a,b"]) assert.deepEqual(L.parseHash(h), []);
});
test("이름과 동네가 서로 이어진다", () => {
  const ctx = {}; vm.createContext(ctx);
  for (const f of ["data.js", "dongnames.js"]) vm.runInContext(fs.readFileSync(path.join(dir, "..", f), "utf8"), ctx);
  // 두 화면의 동네 번호와 코드가 같아야 링크가 맞는다
  assert.equal(M.dongs.length, ctx.DATA.rows.length);
  ctx.DATA.rows.forEach((r, i) => { assert.equal(M.dongs[i][0], r[0]); assert.ok(M.dongs[i][1].endsWith(r[2])); });
  const ids = new Set(ctx.DATA.rows.map((r) => r[0])), rank = new Set(M.rank.map((r) => r[0]));
  const list = Object.entries(ctx.DONG_NAMES); assert.ok(list.length > 500);
  for (const [id, names] of list) { assert.ok(ids.has(id), id); for (const [n, c] of names) assert.ok(rank.has(n) && c >= 2 && c <= get(n).n, id + n); }
});
