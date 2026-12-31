const Rag = require("./rag.js"), docs = require("./docs.js"), Q = require("./questions.js");
for (const [method, faq] of [["word", false], ["bigram", false], ["bigram", true]]) {
  const r = Rag.create(docs, { method, faq, k: 5, min: 0 });
  console.log("\n" + method, faq ? "+예상 질문" : "", "청크", r.chunks.length, "최대 길이", Math.max(...r.chunks.map((c) => c.text.length)));
  for (const x of Q.dev) { const h = r.search(x.q); console.log(x.id, x.want || "없음", "순위", h.findIndex((y) => y.id === x.want) + 1, h.map((y) => y.id + " " + y.score.toFixed(3)).join(", ")); }
}
