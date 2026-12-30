const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const L = require("../public/logic.js");
const box = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../public/data.js"), "utf8"), box);
const D = JSON.parse(JSON.stringify(box.DATA)), all = L.unpack(D), byId = Object.fromEntries(all.map((d) => [d.id, d]));
const at = (gu, n) => all.find((d) => d.gu === gu && d.name === n);
const first = (q) => L.area(L.search(all, q, 5)[0].d) + " " + L.search(all, q, 5)[0].d.name;

test("전국 모든 동네에 이름표가 나온다", () => {
  assert.equal(all.length, 3558);
  for (const d of all) {
    const t = L.title(d, D.types);
    assert.ok(t.adj && t.noun && t.fam);
    assert.ok(d.battle.every((n) => n <= d.n));
    if (d.top.length) assert.ok(all[d.twin].sido !== d.sido && all[d.anti].sido !== d.sido);
    assert.ok(d.top.every((x) => x[1] >= 1.1) && d.hi.every((x) => x[1] >= 5 && x[2] >= 1.3));
  }
});
test("원본 집계와 숫자가 맞는다", () => {
  const agg = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/agg.json"), "utf8"));
  for (const d of all) {
    const c = agg.counts[d.id];
    assert.equal(d.n, Object.values(c).reduce((a, b) => a + b, 0));
    assert.equal(d.battle[0], c.I21006 || 0);
  }
});
test("아는 동네는 아는 대로 나온다", () => {
  assert.equal(L.title(at("수성구", "범어4동"), D.types).noun, "모범생");
  assert.equal(D.items[at("중구", "대신동").hi[0][0]], "한복집");
});
test("평소 부르는 이름으로 찾는다", () => {
  assert.equal(first("하양"), "경북 경산시 하양읍");
  assert.equal(first("동성로"), "대구 중구 성내1동");
  assert.equal(first("대구 신당동"), "대구 달서구 신당동");
  assert.equal(first("서울 신당동"), "서울 중구 신당동");
  assert.equal(first("마포구 서교"), "서울 마포구 서교동");
  assert.ok(L.search(all, "세종", 5).length === 5);
  assert.deepEqual(L.search(all, "  ", 5), []);
  assert.deepEqual(L.search(all, "없는동네이름", 5), []);
});
test("대결은 비율로 겨루고 같으면 비긴다", () => {
  const r = L.battle({ n: 100, battle: [10, 5] }, { n: 1000, battle: [50, 50] }, ["가", "나"]);
  assert.deepEqual(r.rows.map((x) => x.win), [0, -1]); assert.deepEqual(r.score, [1, 0]);
});
test("주소가 이상하면 첫 화면으로 간다", () => {
  const [a, b] = all;
  assert.deepEqual(L.parseHash("#" + a.id, byId), { a, b: null });
  assert.deepEqual(L.parseHash(`#vs=${a.id},${b.id}`, byId), { a, b });
  assert.equal(L.parseHash(`#vs=${a.id},${a.id}`, byId).b, null);
  for (const h of ["", "#x", "#1", "#<b>"]) assert.equal(L.parseHash(h, byId).a, null);
});
