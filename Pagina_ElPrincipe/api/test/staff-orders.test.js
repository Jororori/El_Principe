import test from "node:test";
import assert from "node:assert/strict";
import {
  orderStatuses,
  parseOrderStatus,
  StaffOrderError,
  validateOrderStatusTransition,
} from "../src/routes/staff-orders.js";

test("staff CRM accepts supported order statuses", () => {
  assert.deepEqual(orderStatuses, ["pending", "confirmed", "preparing", "ready", "completed", "cancelled"]);
  assert.equal(parseOrderStatus("preparing"), "preparing");
  assert.throws(() => parseOrderStatus("unknown"), StaffOrderError);
});

test("completed and cancelled orders are terminal", () => {
  assert.doesNotThrow(() => validateOrderStatusTransition("pending", "confirmed"));
  assert.throws(
    () => validateOrderStatusTransition("completed", "pending"),
    (error) => error instanceof StaffOrderError && error.status === 409,
  );
  assert.throws(
    () => validateOrderStatusTransition("cancelled", "confirmed"),
    (error) => error instanceof StaffOrderError && error.status === 409,
  );
});
