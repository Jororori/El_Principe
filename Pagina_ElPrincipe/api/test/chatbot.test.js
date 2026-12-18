import assert from "node:assert/strict";
import test from "node:test";
import { generateChatReply } from "../src/chatbot.js";
import { parseOption } from "../src/routes/chat.js";

const product = {
  id: "detergente-1",
  name: "Detergente",
  brand: "Casa",
  price: "8.5",
  description: "",
  branches: [{ name: "Centro", quantity: 3 }],
  stock_total: 3,
  total_count: 1,
};

test("API accepts button options and rejects free-form messages", () => {
  assert.deepEqual(parseOption({ option: { type: "catalog" } }), { option: { type: "catalog" } });
  assert.deepEqual(parseOption({ text: "Quiero consultar un producto" }), { error: "Selecciona una opción del chatbot." });
});

test("main menu offers actions as buttons without querying for text", async () => {
  let queried = false;
  const result = await generateChatReply({ query: async () => { queried = true; } }, { type: "main_menu" });
  assert.equal(queried, false);
  assert.deepEqual(result.choices.map((choice) => choice.option.type), [
    "catalog",
    "branches",
    "open_cart",
    "staff",
  ]);
});

test("catalog options select products and support pagination", async () => {
  const client = {
    query: async () => ({
      rows: Array.from({ length: 8 }, (_, index) => ({ ...product, id: `detergente-${index}`, total_count: 10 })),
    }),
  };
  const result = await generateChatReply(client, { type: "catalog" });

  assert.equal(result.choices[0].option.type, "product");
  assert.equal(result.choices[0].option.productId, "detergente-0");
  assert.deepEqual(result.choices[8].option, { type: "more_products", offset: 8 });
});

test("product details offer an add-to-cart button and adding returns a cart action", async () => {
  const client = { query: async () => ({ rows: [product] }) };

  const details = await generateChatReply(client, { type: "product", productId: product.id });
  assert.match(details.reply, /Detergente/);
  assert.deepEqual(details.choices[0].option, { type: "add_to_cart", productId: product.id });

  const added = await generateChatReply(client, { type: "add_to_cart", productId: product.id });
  assert.deepEqual(added.action, { type: "add_to_cart", productId: product.id, quantity: 1 });
  assert.equal(added.selectedLabel, "Agregar Detergente al carrito");
});

test("staff handoff records a request and branch options show store locations", async () => {
  const staffResult = await generateChatReply({ query: async () => assert.fail("No database query expected") }, { type: "staff" });
  assert.equal(staffResult.needsStaff, true);

  const branchResult = await generateChatReply(
    { query: async () => ({ rows: [{ name: "Centro" }, { name: "Norte" }] }) },
    { type: "branches" },
  );
  assert.match(branchResult.reply, /Centro, Norte/);
  assert.equal(branchResult.choices[0].option.type, "catalog");
});
