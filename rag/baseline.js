// 문서 없이 일반 LLM에 평가 10문항을 묻는다. 비교용이라 도우미 화면에서는 쓰지 않는다.
// 사용: GEMINI_API_KEY와 GEMINI_MODEL을 환경변수로 넣고 node rag/baseline.js  → rag/baseline.json
const fs = require("node:fs"), path = require("node:path"), Q = require("./questions.js");
const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL;
if (!key || !model) { console.error("GEMINI_API_KEY와 GEMINI_MODEL이 필요합니다"); process.exit(1); }
const system = "'동네 성격 테스트'라는 웹서비스의 이용자가 묻는 질문입니다. 한국어로 두 문장 이내로 답하세요.";
async function ask(x) {
  const t = performance.now();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: x.q }] }], generationConfig: { maxOutputTokens: 2000 } }),
  });
  const b = await r.json();
  if (!r.ok) throw new Error(`${x.id} ${r.status} ${b.error?.message}`);
  const c = b.candidates?.[0];
  return { id: x.id, q: x.q, answer: (c?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text).join("").trim(), finish: c?.finishReason, ms: Math.round(performance.now() - t), usage: b.usageMetadata };
}
(async () => {
  const first = await ask(Q.test[0]);   // 잔액 부족이나 키 오류면 여기서 멈춘다
  const rows = [first, ...(await Promise.all(Q.test.slice(1).map(ask)))];
  fs.writeFileSync(path.join(__dirname, "baseline.json"), JSON.stringify({ at: new Date().toISOString(), model, system, rows }, null, 1) + "\n");
  rows.forEach((r) => console.log(r.id, r.ms + "ms", r.finish, "|", r.q, "|", r.answer));
  const sum = (k) => rows.reduce((s, r) => s + (r.usage?.[k] || 0), 0);
  console.log("토큰 입력", sum("promptTokenCount"), "답", sum("candidatesTokenCount"), "생각", sum("thoughtsTokenCount"));
})().catch((e) => { console.error(e.message); process.exit(1); });
