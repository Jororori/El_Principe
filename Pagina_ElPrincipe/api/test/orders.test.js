import test from "node:test";
import assert from "node:assert/strict";
import { requireCustomer } from "../src/auth.js";
import { OrderError, parseOrder } from "../src/routes/orders.js";

test("only signed-in customer accounts can submit orders", () => {
  const invoke = (account) => {
    const response = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    let nextCalled = false;
    requireCustomer({ session: { account } }, response, () => { nextCalled = true; });
    return { response, nextCalled };
  };

  const guest = invoke(undefined);
  assert.equal(guest.response.statusCode, 401);
  assert.match(guest.response.body.error, /cuenta de cliente/);
  assert.equal(guest.nextCalled, false);

  const employee = invoke({ role: "employee" });
  assert.equal(employee.response.statusCode, 403);
  assert.equal(employee.nextCalled, false);

  const customer = invoke({ role: "customer" });
  assert.equal(customer.response.statusCode, 200);
  assert.equal(customer.nextCalled, true);
});

test("valid pickup orders combine repeated product lines", () => {
  const order = parseOrder({
    name: "Ana Pérez",
    phone: "999 123 456",
    fulfillment: "pickup",
    branchId: "centro",
    items: [
      { productId: "cloro", quantity: 1 },
      { productId: "cloro", quantity: 2 },
    ],
  });

  assert.equal(order.items.length, 1);
  assert.deepEqual(order.items[0], { productId: "cloro", quantity: 3 });
  assert.equal(order.branchId, "centro");
});

test("orders reject missing pickup branches and invalid quantities", () => {
  assert.throws(
    () => parseOrder({ name: "Ana", phone: "999123456", fulfillment: "pickup", items: [{ productId: "cloro", quantity: 1 }] }),
    (error) => error instanceof OrderError && /sede/.test(error.message),
  );
  assert.throws(
    () => parseOrder({ name: "Ana", phone: "999123456", fulfillment: "delivery", address: "Calle 123", district: "Centro", items: [{ productId: "cloro", quantity: 0 }] }),
    (error) => error instanceof OrderError && /cantidad/.test(error.message),
  );
});
