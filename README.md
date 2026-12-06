# Reconcile media task status and accounting separately with Restate

This Restate example takes observations from applications already authorized to read a [Giky API](https://gikyapi.com/) task and its accounting evidence. One internal workflow key represents one existing task. The workflow waits for a separate terminal task observation and, for a failed task, an explicit accounting disposition. It does not infer a refund from a failed or needs_review task.

Use Node.js 22 or later. The local SDK server and Restate runtime can be exercised with the commands in the workflow, or use the isolated CI run linked in the release. The fixture starts three workflow instances and verifies a completed task, a failure held pending accounting evidence and a failure that has verified no-refund settlement. It also verifies that needs_review is not treated as terminal and a duplicate signal with the same idempotency key does not resume the workflow twice.

This example accepts only small enums, uses synthetic data, and performs no Giky request, generation, refund or published deployment. Authentication of your task and accounting readers stays in the calling application. See the [Giky API docs](https://gikyapi.com/docs/) for the authorized task statuses and instructions for checking the actual ledger.
