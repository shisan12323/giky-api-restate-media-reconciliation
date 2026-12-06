import * as restate from "@restatedev/restate-sdk";

const TERMINAL = ["succeeded", "failed"];
const BILLING = ["refund_confirmed", "settled_without_refund"];

function expectValue(value, allowed) {
  if (!allowed.includes(value)) {
    throw new restate.TerminalError("Unexpected caller observation", { errorCode: 400 });
  }
}

export const mediaReview = restate.workflow({
  name: "GikyMediaReview",
  handlers: {
    run: async (context) => {
      const terminal = await context.promise("terminal-task-observation");
      if (terminal === "succeeded") {
        return { action: "result_ready_for_private_review" };
      }
      const disposition = await context.promise("accounting-disposition");
      return { action: "failure_reconciled", disposition };
    },
    observeTerminal: async (context, status) => {
      expectValue(status, TERMINAL);
      await context.promise("terminal-task-observation").resolve(status);
    },
    observeAccounting: async (context, disposition) => {
      expectValue(disposition, BILLING);
      await context.promise("accounting-disposition").resolve(disposition);
    },
  },
});

restate.serve({ services: [mediaReview], port: 9080 });
