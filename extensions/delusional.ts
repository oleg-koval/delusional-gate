import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const subtotal = { type: "integer", minimum: 0, maximum: 25, multipleOf: 5 } as const;
const parameters = {
  type: "object",
  properties: { candidate: { type: "string", minLength: 1 }, intent: subtotal, feasibility: subtotal, verification: subtotal, approval: subtotal },
  required: ["candidate", "intent", "feasibility", "verification", "approval"],
  additionalProperties: false,
} as const;
type Preview = { candidate: string; intent: number; feasibility: number; verification: number; approval: number };
type Decision = { decision: "run"; candidate: string } | { decision: "regenerate" | "cancel" | "unavailable" | "invalid" };

function result(details: Decision, text: string) {
  return { details, content: [{ type: "text" as const, text }] };
}

export default function delusional(pi: ExtensionAPI) {
  pi.registerTool({
    name: "delusional_preview",
    label: "Delusional preview",
    description: "Open Pi's native Run, Regenerate, or Cancel picker for the exact delusional skill candidate and its readiness subtotals. Only details.decision=run approves that candidate.",
    parameters,
    executionMode: "sequential",
    async execute(_id, { candidate, intent, feasibility, verification, approval }: Preview, signal, _update, ctx) {
      if (ctx.mode !== "tui" || !ctx.hasUI) {
        return result({ decision: "unavailable" }, "A native approval chooser is unavailable in this session.");
      }
      const scores = [intent, feasibility, verification, approval];
      if (!candidate.trim() || /[\x00-\x09\x0b-\x1f\x7f-\x9f]/u.test(candidate) ||
          scores.some((score) => !Number.isInteger(score) || score < 0 || score > 25 || score % 5 !== 0)) {
        return result({ decision: "invalid" }, "Invalid candidate or readiness scores. Nothing was approved.");
      }
      const total = scores.reduce((sum, score) => sum + score, 0);
      const run = `Run · ${total}/100 readiness`;
      const recommendation = total < 80 ? " (Regenerate recommended)" : "";
      const title = `Readiness: ${total}/100${recommendation}\nIntent ${intent}/25 · Feasibility ${feasibility}/25 · Verification ${verification}/25 · Approval ${approval}/25\n\n${candidate}`;
      const cancelled = () => result({ decision: "cancel" }, "Preview cancelled. Do not execute the candidate.");
      if (signal?.aborted) return cancelled();
      try {
        const choice = await ctx.ui.select(title, [run, "Regenerate", "Cancel"], { signal });
        if (signal?.aborted) return cancelled();
        if (choice === run) return result({ decision: "run", candidate }, "Run selected for this exact candidate. Separate approval is still required for external writes.");
        if (choice === "Regenerate") return result({ decision: "regenerate" }, "Discard this candidate and prepare a fresh preview.");
        return cancelled();
      } catch {
        return cancelled();
      }
    },
  });
}
