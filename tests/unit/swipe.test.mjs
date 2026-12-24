import { test } from "node:test";
import assert from "node:assert/strict";
import { swipeAction } from "../../src/features/appointments/utils/swipe.ts";

for (const [status, left, right] of [
  ["agendado", "cancel", "complete"],
  ["realizado", "reopen", null],
  ["iniciado", null, "complete"],
  ["cancelado", null, null],
  ["desconhecido", null, null],
]) {
  test(status, () => {
    assert.equal(swipeAction(status, -96), left);
    assert.equal(swipeAction(status, 96), right);
    for (const dx of [-95, 0, 95]) assert.equal(swipeAction(status, dx), null);
  });
}
