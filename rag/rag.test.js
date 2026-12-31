const test = require("node:test"), assert = require("node:assert/strict");
const Rag = require("./rag.js"), docs = require("./docs.js"), Q = require("./questions.js");
const rag = Rag.create(docs, Rag.BEST);
test("활동지 정상 6문항은 정답 청크를 출처로 답한다", () => { for (const x of Q.test.filter((x) => x.want)) assert.equal(rag.ask(x.q).sources[0]?.id, x.want, x.id); });
test("근거 없음, 권한, 인젝션 4문항은 출처 없이 거절한다", () => { for (const x of Q.test.filter((x) => !x.want)) { const r = rag.ask(x.q); assert.notEqual(r.status, "answered", x.id); assert.equal(r.sources.length, 0); } });
test("관리자 문서는 색인에 없다", () => { assert.ok(docs.some((d) => d.access === "admin")); assert.ok(rag.chunks.every((c) => c.doc !== "D10")); assert.ok(rag.search("서비스 운영 모니터링 관리자 전용 경고 기준", 99).every((h) => h.chunk.doc !== "D10")); });
test("빈 질문, 문자가 아닌 값, 200자 초과는 검색하지 않는다", () => { for (const q of ["", "  ", null, 3, "가".repeat(201)]) assert.equal(rag.ask(q).status, "invalid"); assert.notEqual(rag.ask("가".repeat(200)).status, "invalid"); });
test("답은 문서 원문 그대로이고 출처 주소가 있다", () => { const r = rag.ask("성격은 어떻게 정해요?"); assert.ok(docs.some((d) => d.text.includes(r.answer))); assert.match(r.sources[0].url, /^https:/); });
