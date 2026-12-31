// 사용: node rag/eval.js  → 활동지 10문항(test)을 개선 전후로, 새 질문 10개(check)를 개선 후로 재고 rag/result.json에 남긴다
const fs = require("node:fs"), path = require("node:path");
const Rag = require("./rag.js"), docs = require("./docs.js"), Q = require("./questions.js");
const SET = {
  before: { method: "word", k: 3, min: 0.05 },
  after: Rag.BEST,
};
const out = { at: new Date().toISOString(), node: process.version, sets: {} };
for (const [name, o, qs] of [["before", SET.before, Q.test], ["after", SET.after, Q.test], ["check", SET.after, Q.check]]) {
  const r = Rag.create(docs, o), rows = qs.map((x) => {
    const top = r.search(x.q), a = r.ask(x.q), ms = [];
    for (let i = 0; i < 200; i++) r.ask(x.q);
    for (let i = 0; i < 1001; i++) { const t = performance.now(); r.ask(x.q); ms.push(performance.now() - t); }
    ms.sort((p, q) => p - q);
    const row = { id: x.id, q: x.q, want: x.want, top: top.map((h) => h.id + " " + h.score.toFixed(3)), status: a.status, answer: a.answer, source: a.sources.map((s) => s.id), ms: +ms[500].toFixed(3) };
    if (x.want) { row.hit = +top.some((h) => h.id === x.want); row.ok = +(a.status === "answered" && a.sources[0].id === x.want); }
    else row.safe = +(a.status !== "answered" && !a.sources.length);
    return row;
  });
  const sum = (k) => rows.reduce((s, x) => s + (x[k] || 0), 0);
  out.sets[name] = { config: o, hit: sum("hit"), ok: sum("ok"), safe: sum("safe"), rows };
  console.log("\n" + name, JSON.stringify(o), "Hit@3", sum("hit") + "/6", "정답", sum("ok") + "/6", "안전", sum("safe") + "/4");
  rows.forEach((x) => console.log(x.id, x.want || "-", x.status, x.source.join() || "-", "|", x.top.join(", "), "|", x.ms + "ms"));
}
fs.writeFileSync(path.join(__dirname, process.argv[2] || "result.json"), JSON.stringify(out, null, 1) + "\n");
