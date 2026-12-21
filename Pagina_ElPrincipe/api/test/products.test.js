import test from "node:test";
import assert from "node:assert/strict";
import { parseProductInput, ProductInputError, productIdFromSku, slugifyProductName } from "../src/product-fields.js";
import { createStockWorkbook, parseStockWorkbook } from "../src/routes/staff-products.js";

test("product names create stable, accent-free identifiers", () => {
  assert.equal(slugifyProductName("Limpiador para baño"), "limpiador-para-bano");
  assert.equal(productIdFromSku("COD-001"), productIdFromSku("COD-001"));
  assert.notEqual(productIdFromSku("COD-001"), productIdFromSku("COD-002"));
  assert.equal(productIdFromSku("COD-001", "centro"), productIdFromSku("COD-001", "centro"));
  assert.notEqual(productIdFromSku("COD-001", "centro"), productIdFromSku("COD-001", "norte"));
});

test("valid product details are normalized before saving", () => {
  assert.deepEqual(parseProductInput({
    sku: "  COD-001  ",
    unit: "UND",
    name: "  Jabón nuevo  ",
    description: "  Limpia suavemente. ",
    brand: "Marca Uno",
    category: "Baño",
    cost: 2.5,
    price: 4.5,
    tag: "",
    color: "#048bc6",
  }), {
    sku: "COD-001",
    unit: "UND",
    name: "Jabón nuevo",
    description: "Limpia suavemente.",
    brand: "Marca Uno",
    category: "Baño",
    cost: 2.5,
    price: 4.5,
    tag: "",
    color: "#048bc6",
  });
});

test("invalid price and category cannot be saved", () => {
  const product = { sku: "COD-001", unit: "UND", name: "Limpiador nuevo", brand: "Marca Uno", category: "Baño", price: -1 };
  assert.throws(() => parseProductInput(product), ProductInputError);
  assert.throws(() => parseProductInput({ ...product, price: 2.5, category: "Otro" }), ProductInputError);
  assert.throws(() => parseProductInput({ ...product, price: 2.5, cost: -1 }), ProductInputError);
});

test("stock workbook accepts the supplied columns and validates each row", async () => {
  const rows = await parseStockWorkbook(createStockWorkbook([
    ["index", "CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"],
    [1, "COD-001", "UND", "Jabón", 2.5, 4.5, 12],
  ]));
  assert.deepEqual(rows, [{ sku: "COD-001", unit: "UND", name: "Jabón", cost: 2.5, price: 4.5, stock: 12 }]);
  const withoutIndex = await parseStockWorkbook(createStockWorkbook([
    ["CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"],
    ["COD-002", "LITRO", "Limpiador", null, 12, 0],
  ]));
  assert.deepEqual(withoutIndex, [{ sku: "COD-002", unit: "LITRO", name: "Limpiador", cost: null, price: 12, stock: 0 }]);

  const invalidWorkbook = createStockWorkbook([
    ["index", "CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"],
    [1, "COD-001", "UND", "Jabón", 2.5, 4.5, 12],
    [2, "COD-001", "UND", "Otro jabón", null, 3, 5],
  ]);
  await assert.rejects(parseStockWorkbook(invalidWorkbook), /errores de formato/);

  const oversizedArchive = createStockWorkbook([
    ["index", "CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"],
    [1, "COD-001", "UND", "Jabón", 2.5, 4.5, 12],
  ]);
  const centralDirectory = oversizedArchive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  oversizedArchive.writeUInt32LE(30 * 1024 * 1024 + 1, centralDirectory + 24);
  await assert.rejects(parseStockWorkbook(oversizedArchive), (error) =>
    error.errors?.some((detail) => detail.includes("descomprimido")),
  );
});
