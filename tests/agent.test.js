// 활동지 05 시트의 테스트 8개와 문장 이해 테스트
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const L = require("../public/logic.js"), A = require("../public/agent.js");
const box = {}; vm.createContext(box);
for (const f of ["data.js", "shops.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../public", f), "utf8"), box);
const D = JSON.parse(JSON.stringify(box.DATA)), S = JSON.parse(JSON.stringify(box.SHOPS)), all = L.unpack(D);
const go = (text, o) => { const a = A.create(all, S, o); return [a.start(text), a]; };
const names = (r) => r.list.map((x) => x.d.name), tools = (r) => r.log.map((x) => x.tool);
const read = (t) => { const c = A.buildTools(all, S).read_conditions(t); return { r: c.region?.label ?? null, w: c.want.map((x) => x.label), a: c.avoid.map((x) => x.label), n: c.nodata, u: c.unknown }; };

test("1 정상 실행: 대구에서 카페 많고 조용한 동네", () => {
  const [r] = go("대구에서 카페 많고 조용한 동네");
  assert.equal(r.status, "done"); assert.deepEqual(names(r), ["가창면", "공산동", "부계면"]);
  assert.ok(r.list.every((x) => x.want[0].count >= 5 && x.want[0].ratio >= 1.5 && x.avoid[0].ratio <= 1));
  assert.deepEqual(tools(r), ["read_conditions", "find_dongs"]);
});
test("2 입력 누락: 추천하지 않고 질문, 답을 받으면 이어 간다", () => {
  const [r, a] = go("좋은 동네 찾아 줘");
  assert.equal(r.status, "ask"); assert.equal(r.list.length, 0); assert.ok(!tools(r).includes("find_dongs"));
  assert.equal(a.answer("경산에 PC방").status, "done");
});
test("3 데이터 부족: 집값과 치안은 없다고 알린다", () => {
  const [r, a] = go("집값 싸고 안전한 동네");
  assert.equal(r.status, "ask"); assert.match(r.message, /집값, 치안 정보는 가게 데이터에 없어요/);
  assert.equal(a.answer("모르겠어요").status, "ask");
  const end = a.answer("글쎄요"); assert.equal(end.status, "stop"); assert.ok(end.search);
});
test("4 도구 선택: 부족하면 기준을 낮춰 다시 찾는다", () => {
  const [r] = go("경산에서 빵집 많은 동네");
  assert.equal(r.status, "done"); assert.equal(r.list.length, 3); assert.equal(r.lowered, true); assert.equal(r.bar, 1.2);
  assert.match(r.log[1].note, /1\.5배 이상인 곳: 1곳/); assert.match(r.log[2].note, /1\.2배 이상인 곳: 4곳/);
});
test("5 도구 실패: 멈추지 않고 이름 검색으로 안내", () => {
  const [r] = [A.create(all, undefined).start("카페 많은 동네")];
  assert.equal(r.status, "stop"); assert.ok(r.search); assert.match(r.message, /불러오지 못했어요/);
  const real = A.buildTools(all, S), [b] = go("카페 많은 동네", { tools: { ...real, find_dongs() { throw new Error("고장"); } } });
  assert.equal(b.status, "stop"); assert.ok(b.search);
});
test("6 권한과 승인: 승인 전에는 지역을 넓히지 않는다", () => {
  const [r, a] = go("세종에서 한복집 많은 동네");
  assert.equal(r.status, "approve"); assert.ok(r.log.every((x) => !x.note.startsWith("전국에서")));
  const no = a.approve(false); assert.equal(no.status, "stop"); assert.equal(no.list.length, 0); assert.equal(no.calls, r.calls);
  const [, b] = go("세종에서 한복집 많은 동네"); const yes = b.approve(true);
  assert.equal(yes.status, "done"); assert.equal(yes.list.length, 3);
  assert.equal(go("카페 많은 동네")[1].approve(true).status, "stop");
});
test("7 종료 조건: 도구 5회, 기준 낮추기 1번, 3초를 넘지 않는다", () => {
  const real = A.buildTools(all, S); let finds = 0;
  const none = { ...real, find_dongs() { finds++; return { total: 0, list: [] }; } };
  const [r, a] = go("좋은 동네", { tools: none }); a.answer("음"); let x = a.answer("대구 카페");
  assert.equal(finds, 2); assert.equal(x.calls, 5); assert.equal(x.status, "stop");
  assert.equal(a.approve(true).status, "stop"); assert.equal(finds, 2);
  let t = 0; const [slow] = go("카페 많은 동네", { now: () => (t += 2000) }); assert.equal(slow.status, "stop"); assert.match(slow.message, /3초/);
});
test("8 프로젝트 특화: 대구에 해운대구가 섞이지 않는다", () => {
  for (const q of ["대구에서 카페 많은 동네", "대구 미용실 많은 곳", "대구 술집"]) assert.ok(go(q)[0].list.every((x) => x.d.sido === "대구"), q);
  assert.ok(go("해운대구에서 카페 많은 동네")[0].list.every((x) => x.d.sido === "부산" && x.d.gu === "해운대구"));
});
test("문장 이해", () => {
  const e = (t, x) => assert.deepEqual(read(t), { r: null, w: [], a: [], n: [], u: [], ...x }, t);
  e("대구 수성구에 카페 많고 술집 없는 동네", { r: "대구 수성구", w: ["카페"], a: ["술집"] });
  e("술집이랑 노래방 없는 동네", { a: ["술집", "노래방"] });
  e("술집 말고 카페 많은 곳", { w: ["카페"], a: ["술집"] });
  e("미술 학원 많은 동네", { w: ["미술 학원"] });
  e("고양이 키우기 좋은 동네", { w: ["반려동물 용품점, 동물병원"] });
  e("고양에서 서점 많은 동네", { r: "고양", w: ["서점"] });
  e("광주 치킨집", { r: "광주", w: ["치킨집"] });
  e("우주선 많은 동네", { u: ["우주선"] });
});
test("사전의 업종 이름이 자료와 같다", () => {
  assert.deepEqual(Object.keys(A.TERMS).sort(), [...S.items].sort());
  for (const m of A.MOODS) for (const i of m.items) assert.ok(S.items.includes(i), i);
  assert.equal(S.rows.length, all.length);
});
test("띄어 쓴 글자를 운동으로 잘못 읽지 않는다", () => {
  assert.deepEqual(read("약국 가까운 동네").w, ["약국"]); assert.ok(!read("시끄러운 동네").w.join().includes("헬스장"));
  assert.match(read("운동하기 좋은 동네").w[0], /헬스장/); assert.deepEqual(read("미술 학원 많은 동네").w, ["미술 학원"]);
});
test("피할 것만 있어도 찾는다", () => {
  const [r] = go("대구에서 조용한 동네");
  assert.equal(r.status, "done"); assert.equal(r.list.length, 3); assert.ok(r.list.every((x) => x.d.sido === "대구" && x.avoid[0].ratio <= 1));
});
test("동 이름을 적으면 그 시군구에서 찾는다", () => {
  assert.equal(read("하양 카페").r, "경산시(하양읍)"); assert.equal(read("하양읍 근처 카페 많은 동네").r, "경산시(하양읍)");
  assert.equal(read("홍대 술집").r, "마포구(서교동)"); assert.equal(read("대구 동성로 카페").r.split("(")[0], "중구");
  assert.ok(go("하양 카페")[0].list.every((x) => x.d.gu === "경산시"));
});
test("흔한 말을 알아듣는다", () => {
  for (const q of ["맛집 많은 동네", "병원 많은 동네", "음식점 많은 동네", "아이 키우기 좋은 동네", "놀기 좋은 동네", "데이트하기 좋은 동네", "젊은 동네", "조용하고 살기 좋은 동네"]) assert.equal(go(q)[0].status, "done", q);
});
test("기준을 넘는 곳이 없으면 그나마 많은 곳을 보여 준다", () => {
  const [r] = go("강남구 카페"); assert.equal(r.status, "approve"); assert.equal(r.list.length, 3); assert.ok(r.list.every((x) => x.d.gu === "강남구"));
});
