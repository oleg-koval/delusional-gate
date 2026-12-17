import assert from "node:assert/strict";
import { test } from "node:test";
import register from "../extensions/delusional.ts";

const candidate = "Deliver a verified result.\nKeep the existing constraints.";
const input = { candidate, intent: 25, feasibility: 15, verification: 20, approval: 15 };
const run = "Run · 75/100 readiness";

function preview(select, { params = input, mode = "tui", hasUI = true, signal } = {}) {
  let tool;
  register({ registerTool: (definition) => { tool = definition; } });
  return tool.execute("test", params, signal, undefined, { mode, hasUI, ui: { select } });
}

test("the blocking picker contains the exact candidate and computed score", async () => {
  let choose;
  const pending = preview((title, options) => {
    assert.ok(title.endsWith(candidate));
    assert.match(title, /75\/100.*Regenerate/s);
    assert.deepEqual(options, [run, "Regenerate", "Cancel"]);
    return new Promise((resolve) => { choose = resolve; });
  });
  choose(run);
  assert.deepEqual((await pending).details, { decision: "run", candidate });
});

test("previous Run labels cannot approve a different score", async () => {
  const result = await preview(() => run, { params: { ...input, intent: 20 } });
  assert.deepEqual(result.details, { decision: "cancel" });
});

test("only Run returns the candidate as approved", async () => {
  for (const [choice, decision] of [["Regenerate", "regenerate"], ["Cancel", "cancel"], [undefined, "cancel"], ["run", "cancel"]]) {
    assert.deepEqual((await preview(() => choice)).details, { decision });
  }
  assert.deepEqual((await preview(() => { throw new Error("picker closed"); })).details, { decision: "cancel" });
});

test("no dialog or approval for headless mode, malformed input, or cancellation", async () => {
  const select = assert.fail;
  for (const options of [{ mode: "rpc" }, { mode: "print" }, { hasUI: false }]) {
    assert.deepEqual((await preview(select, options)).details, { decision: "unavailable" });
  }
  for (const params of [{ ...input, intent: 24 }, { ...input, approval: 30 }, { ...input, candidate: "\u001b[2JHidden" }, { ...input, candidate: " " }]) {
    assert.deepEqual((await preview(select, { params })).details, { decision: "invalid" });
  }
  const controller = new AbortController();
  const result = await preview(() => { controller.abort(); return run; }, { signal: controller.signal });
  assert.deepEqual(result.details, { decision: "cancel" });
});
