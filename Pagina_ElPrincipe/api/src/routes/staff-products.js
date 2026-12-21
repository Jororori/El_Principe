import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { zipSync } from "fflate";
import multer from "multer";
import { readSheet } from "read-excel-file/node";
import { requireEmployee } from "../auth.js";
import { pool } from "../db.js";
import { parseProductInput, ProductInputError, productIdFromSku } from "../product-fields.js";

const router = Router();
const uploadsDirectory = fileURLToPath(new URL("../../uploads/", import.meta.url));
const workbookLimit = 10000;
const workbookExpandedLimit = 30 * 1024 * 1024;
const stockColumns = ["CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"];
const stockHeaders = ["index", ...stockColumns];
const stockColumnWidths = [10, 24, 18, 42, 18, 18, 14];
const allowedImageTypes = new Map([
  ["image/jpeg", { extension: ".jpg", signature: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff }],
  ["image/png", { extension: ".png", signature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ["image/webp", {
    extension: ".webp",
    signature: (buffer) => buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
  }],
]);

const workbookUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (path.extname(file.originalname).toLowerCase() !== ".xlsx") {
      return callback(new Error("Selecciona un archivo .xlsx."));
    }
    return callback(null, true);
  },
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      return callback(new Error("La imagen debe ser JPG, PNG o WebP."));
    }
    return callback(null, true);
  },
});

function uploadSingle(upload, field, message) {
  return (req, res, next) => {
    upload.single(field)(req, res, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(status).json({ error: status === 413 ? message : error.message });
      }
      return res.status(400).json({ error: error.message });
    });
  };
}

function cellText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function numericCell(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return value;
  const text = String(value).trim().replace(",", ".");
  return text === "" ? null : Number(text);
}

class WorkbookInputError extends Error {
  constructor(errors) {
    super("El archivo tiene errores de formato o de datos.");
    this.errors = errors;
  }
}

function validateWorkbookArchive(buffer) {
  const signature = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const endRecord = buffer.lastIndexOf(signature);
  if (endRecord < 0 || endRecord + 22 > buffer.length) {
    throw new WorkbookInputError(["El archivo no es un Excel .xlsx válido."]);
  }
  const entryCount = buffer.readUInt16LE(endRecord + 10);
  const directorySize = buffer.readUInt32LE(endRecord + 12);
  const directoryOffset = buffer.readUInt32LE(endRecord + 16);
  const commentLength = buffer.readUInt16LE(endRecord + 20);
  if (
    entryCount === 0xffff
    || directorySize === 0xffffffff
    || directoryOffset === 0xffffffff
    || endRecord + 22 + commentLength !== buffer.length
    || entryCount > 1000
    || directoryOffset + directorySize > endRecord
  ) {
    throw new WorkbookInputError(["El archivo Excel está dañado o supera los límites permitidos."]);
  }

  let offset = directoryOffset;
  let expandedSize = 0;
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (offset + 46 > directoryOffset + directorySize || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new WorkbookInputError(["El archivo Excel está dañado o supera los límites permitidos."]);
    }
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const fileCommentLength = buffer.readUInt16LE(offset + 32);
    const nextOffset = offset + 46 + nameLength + extraLength + fileCommentLength;
    if (
      compressedSize === 0xffffffff
      || uncompressedSize === 0xffffffff
      || nextOffset > directoryOffset + directorySize
    ) {
      throw new WorkbookInputError(["El archivo Excel está dañado o supera los límites permitidos."]);
    }
    expandedSize += uncompressedSize;
    if (expandedSize > workbookExpandedLimit) {
      throw new WorkbookInputError(["El contenido descomprimido del archivo supera el límite de 30 MB."]);
    }
    offset = nextOffset;
  }
  if (offset !== directoryOffset + directorySize) {
    throw new WorkbookInputError(["El archivo Excel está dañado o supera los límites permitidos."]);
  }
}

async function parseStockWorkbook(buffer) {
  validateWorkbookArchive(buffer);
  let sheet;
  try {
    sheet = await readSheet(buffer);
  } catch {
    throw new WorkbookInputError(["El archivo no es un Excel .xlsx válido."]);
  }
  if (!Array.isArray(sheet) || !sheet.length) throw new WorkbookInputError(["El archivo no contiene una hoja de cálculo."]);
  if (sheet.length > workbookLimit + 1) {
    throw new WorkbookInputError([`El archivo supera el límite de ${workbookLimit} filas de productos.`]);
  }

  const headers = new Map();
  const headerRow = Array.isArray(sheet[0]) ? sheet[0] : [];
  headerRow.forEach((value, column) => {
    const header = cellText(value).toUpperCase();
    if (header) headers.set(header, column);
  });
  const missingHeaders = stockColumns.filter((header) => !headers.has(header));
  if (missingHeaders.length) {
    throw new WorkbookInputError([`Faltan estas columnas: ${missingHeaders.join(", ")}.`]);
  }

  const rows = [];
  const errors = [];
  const seenSkus = new Set();
  for (let rowNumber = 2; rowNumber <= sheet.length; rowNumber += 1) {
    const row = Array.isArray(sheet[rowNumber - 1]) ? sheet[rowNumber - 1] : [];
    const valueAt = (header) => row[headers.get(header)] ?? null;
    const sku = cellText(valueAt("CODIGO"));
    const name = cellText(valueAt("NOMBRE_PRODUCTO"));
    const unit = cellText(valueAt("UNIDAD_MEDIDA"));
    const cost = numericCell(valueAt("COSTO_INC_IGV"));
    const price = numericCell(valueAt("PRECIO_VENTA"));
    const stock = numericCell(valueAt("STOCK"));
    if (!sku && !name && unit === "" && cost === null && price === null && stock === null) continue;

    const rowErrors = [];
    if (!sku || sku.length > 80) rowErrors.push("CODIGO debe tener entre 1 y 80 caracteres");
    if (!name || name.length < 2 || name.length > 100) rowErrors.push("NOMBRE_PRODUCTO debe tener entre 2 y 100 caracteres");
    if (!unit || unit.length > 20) rowErrors.push("UNIDAD_MEDIDA debe tener entre 1 y 20 caracteres");
    if (cost !== null && (!Number.isFinite(cost) || cost < 0 || cost > 999999.99)) rowErrors.push("COSTO_INC_IGV debe ser un número no negativo");
    if (price === null || !Number.isFinite(price) || price < 0 || price > 999999.99) rowErrors.push("PRECIO_VENTA debe ser un número no negativo");
    if (!Number.isInteger(stock) || stock < 0 || stock > 10000000) rowErrors.push("STOCK debe ser un número entero entre 0 y 10 000 000");
    if (sku && seenSkus.has(sku)) rowErrors.push("CODIGO está duplicado en el archivo");
    if (sku) seenSkus.add(sku);

    if (rowErrors.length) {
      errors.push(`Fila ${rowNumber}: ${rowErrors.join("; ")}.`);
    } else {
      rows.push({ sku, name, unit, cost, price, stock });
    }
    if (errors.length >= 30) break;
  }

  if (errors.length) throw new WorkbookInputError(errors);
  if (!rows.length) throw new WorkbookInputError(["El archivo no contiene productos para importar."]);
  return rows;
}

function xmlEscape(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function columnName(columnNumber) {
  let result = "";
  let remaining = columnNumber;
  while (remaining > 0) {
    const remainder = (remaining - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return result;
}

function createStockWorkbook(rows) {
  const columns = stockColumnWidths.map((width, index) =>
    `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
  ).join("");
  const worksheetRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      if (value === null || value === undefined || value === "") return "";
      const reference = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
      const style = rowIndex === 0 ? ' s="1"' : "";
      if (typeof value === "number" && Number.isFinite(value)) {
        return `<c r="${reference}"${style}><v>${value}</v></c>`;
      }
      return `<c r="${reference}" t="inlineStr"${style}><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${worksheetRows}</sheetData><autoFilter ref="A1:G${Math.max(rows.length, 1)}"/></worksheet>`;
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Stock" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet,
  };
  return Buffer.from(zipSync(Object.fromEntries(
    Object.entries(files).map(([name, content]) => [name, new TextEncoder().encode(content)]),
  )));
}

function sendWorkbook(res, rows, filename) {
  const buffer = createStockWorkbook(rows);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.send(buffer);
}

async function findBranch(branchId) {
  if (typeof branchId !== "string" || !/^[a-z0-9-]{1,60}$/.test(branchId)) return null;
  const result = await pool.query("SELECT id, name FROM branches WHERE id = $1", [branchId]);
  return result.rows[0] ?? null;
}

function handleWorkbookError(error, res, next) {
  if (error instanceof WorkbookInputError) return res.status(400).json({ error: error.message, details: error.errors });
  return next(error);
}

router.use(requireEmployee);

router.get("/products", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.sku, p.unit, p.name, p.description, p.brand, p.category, p.cost, p.price,
              p.tag, p.color, p.image_url, p.active, p.branch_id, b.name AS branch_name
       FROM products p
       LEFT JOIN branches b ON b.id = p.branch_id
       ORDER BY p.active DESC, p.name`,
    );
    return res.json({
      products: result.rows.map((product) => ({
        ...product,
        cost: product.cost === null ? null : Number(product.cost),
        price: Number(product.price),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/products", async (req, res, next) => {
  let product;
  try {
    product = parseProductInput(req.body);
  } catch (error) {
    if (error instanceof ProductInputError) return res.status(400).json({ error: error.message });
    return next(error);
  }
  const { branchId, initialStock } = req.body;
  if (!Number.isInteger(initialStock) || initialStock < 0 || initialStock > 10000000) {
    return res.status(400).json({ error: "El stock inicial debe ser un número entero no negativo." });
  }
  const branch = await findBranch(branchId);
  if (!branch) return res.status(400).json({ error: "Selecciona una sede válida para el producto." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const id = productIdFromSku(product.sku, branch.id);
    const result = await client.query(
      `INSERT INTO products (id, branch_id, sku, unit, name, description, brand, category, cost, price, tag, color)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, branch_id, sku, unit, name, description, brand, category, cost, price, tag, color, image_url, active`,
      [id, branch.id, product.sku, product.unit, product.name, product.description, product.brand, product.category, product.cost, product.price, product.tag, product.color],
    );
    await client.query(
      `INSERT INTO inventory (product_id, branch_id, quantity)
       VALUES ($1, $2, $3)`,
      [id, branch.id, initialStock],
    );
    await client.query("COMMIT");
    return res.status(201).json({
      product: { ...result.rows[0], cost: result.rows[0].cost === null ? null : Number(result.rows[0].cost), price: Number(result.rows[0].price) },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe un producto con ese código." });
    return next(error);
  } finally {
    client.release();
  }
});

router.put("/products/:productId", async (req, res, next) => {
  const { productId } = req.params;
  if (!/^[a-z0-9-]{1,60}$/.test(productId)) return res.status(400).json({ error: "El identificador del producto no es válido." });
  let product;
  try {
    product = parseProductInput(req.body);
  } catch (error) {
    if (error instanceof ProductInputError) return res.status(400).json({ error: error.message });
    return next(error);
  }

  try {
    const result = await pool.query(
      `UPDATE products
       SET sku = $1, unit = $2, name = $3, description = $4, brand = $5, category = $6,
           cost = $7, price = $8, tag = $9, color = $10
       WHERE id = $11
       RETURNING id, sku, unit, name, description, brand, category, cost, price, tag, color, image_url, active`,
      [product.sku, product.unit, product.name, product.description, product.brand, product.category, product.cost, product.price, product.tag, product.color, productId],
    );
    if (!result.rowCount) return res.status(404).json({ error: "No se encontró ese producto." });
    return res.json({
      product: { ...result.rows[0], cost: result.rows[0].cost === null ? null : Number(result.rows[0].cost), price: Number(result.rows[0].price) },
    });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Ya existe un producto con ese código." });
    return next(error);
  }
});

router.patch("/products/:productId/status", async (req, res, next) => {
  const { productId } = req.params;
  const { active } = req.body ?? {};
  if (!/^[a-z0-9-]{1,60}$/.test(productId)) return res.status(400).json({ error: "El identificador del producto no es válido." });
  if (typeof active !== "boolean") return res.status(400).json({ error: "El estado debe indicar si el producto está activo." });

  try {
    const result = await pool.query(
      "UPDATE products SET active = $1 WHERE id = $2 RETURNING id, active",
      [active, productId],
    );
    if (!result.rowCount) return res.status(404).json({ error: "No se encontró ese producto." });
    return res.json({ product: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.get("/products/template", async (_req, res, next) => {
  try {
    return sendWorkbook(res, [
      stockHeaders,
      [1, "COD-001", "UND", "Ejemplo de producto", 5.5, 8.9, 20],
      [2, "COD-002", "LITRO", "Otro producto", null, 12, 0],
    ], "plantilla-stock.xlsx");
  } catch (error) {
    return next(error);
  }
});

router.get("/products/export", async (req, res, next) => {
  const branch = await findBranch(req.query.branchId);
  if (!branch) return res.status(400).json({ error: "Selecciona una sede válida para exportar." });
  try {
    const result = await pool.query(
      `SELECT p.sku, p.unit, p.name, p.cost, p.price, COALESCE(i.quantity, 0) AS stock
       FROM products p
       LEFT JOIN inventory i ON i.product_id = p.id AND i.branch_id = $1
       WHERE p.sku IS NOT NULL AND p.sku <> ''
         AND (p.branch_id = $1 OR (
           p.branch_id IS NULL
           AND NOT EXISTS (SELECT 1 FROM products scoped WHERE scoped.branch_id = $1 AND scoped.sku = p.sku)
         ))
       ORDER BY p.name`,
      [branch.id],
    );
    const rows = [
      stockHeaders,
      ...result.rows.map((product, index) => [
        index + 1,
        product.sku,
        product.unit,
        product.name,
        product.cost === null ? null : Number(product.cost),
        Number(product.price),
        Number(product.stock),
      ]),
    ];
    return sendWorkbook(res, rows, `stock-${branch.id}.xlsx`);
  } catch (error) {
    return next(error);
  }
});

router.post("/products/import/preview", uploadSingle(workbookUpload, "file", "El archivo supera el límite de 10 MB."), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: "Selecciona un archivo .xlsx para revisar." });
  const branch = await findBranch(req.query.branchId);
  if (!branch) return res.status(400).json({ error: "Selecciona una sede válida para importar." });

  let rows;
  try {
    rows = await parseStockWorkbook(req.file.buffer);
  } catch (error) {
    return handleWorkbookError(error, res, next);
  }
  try {
    const skus = rows.map((row) => row.sku);
    const current = await pool.query(
      `SELECT p.sku, p.name, COALESCE(i.quantity, 0) AS stock
       FROM products p
       LEFT JOIN inventory i ON i.product_id = p.id AND i.branch_id = $1
       WHERE p.branch_id = $1 AND p.sku = ANY($2::text[])`,
      [branch.id, skus],
    );
    const bySku = new Map(current.rows.map((product) => [product.sku, product]));
    const preview = rows.slice(0, 10).map((row) => ({
      sku: row.sku,
      name: row.name,
      currentStock: bySku.has(row.sku) ? Number(bySku.get(row.sku).stock) : null,
      importedStock: row.stock,
    }));
    return res.json({
      branch,
      rows: rows.length,
      creates: rows.filter((row) => !bySku.has(row.sku)).length,
      updates: rows.filter((row) => bySku.has(row.sku)).length,
      stockChangesOnlyAtSelectedBranch: true,
      preview,
      previewTruncated: rows.length > preview.length,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/products/import", uploadSingle(workbookUpload, "file", "El archivo supera el límite de 10 MB."), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: "Selecciona un archivo .xlsx para importar." });
  const branch = await findBranch(req.query.branchId);
  if (!branch) return res.status(400).json({ error: "Selecciona una sede válida para importar." });

  let rows;
  try {
    rows = await parseStockWorkbook(req.file.buffer);
  } catch (error) {
    return handleWorkbookError(error, res, next);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const skus = rows.map((row) => row.sku);
    const products = await client.query(
      `INSERT INTO products (id, branch_id, sku, unit, name, description, brand, category, cost, price, tag, color)
       SELECT data.id, $1, data.sku, data.unit, data.name, '', 'El Príncipe', 'Limpieza', data.cost, data.price, '', '#048bc6'
       FROM unnest($2::text[], $3::text[], $4::text[], $5::text[], $6::numeric[], $7::numeric[])
         AS data(id, sku, unit, name, cost, price)
       ON CONFLICT (branch_id, sku) WHERE branch_id IS NOT NULL DO UPDATE SET
         unit = EXCLUDED.unit, name = EXCLUDED.name,
         cost = COALESCE(EXCLUDED.cost, products.cost), price = EXCLUDED.price
       RETURNING id, branch_id, sku, (xmax = 0) AS created`,
      [
        branch.id,
        skus.map((sku) => productIdFromSku(sku, branch.id)),
        skus,
        rows.map((row) => row.unit),
        rows.map((row) => row.name),
        rows.map((row) => row.cost),
        rows.map((row) => row.price),
      ],
    );
    await client.query(
      `INSERT INTO inventory (product_id, branch_id, quantity)
       SELECT p.id, $1, data.stock
       FROM unnest($2::text[], $3::integer[]) AS data(sku, stock)
       JOIN products p ON p.sku = data.sku AND p.branch_id = $1
       ON CONFLICT (product_id, branch_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
      [branch.id, skus, rows.map((row) => row.stock)],
    );
    await client.query("COMMIT");
    const creates = products.rows.filter((product) => product.created).length;
    return res.json({
      imported: rows.length,
      created: creates,
      updated: rows.length - creates,
      branch,
      stockChangesOnlyAtSelectedBranch: true,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ error: "Un código de producto entra en conflicto con otro registro. Revisa los códigos del archivo." });
    return next(error);
  } finally {
    client.release();
  }
});

router.post("/products/:productId/image", uploadSingle(imageUpload, "image", "La imagen supera el límite de 5 MB."), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: "Selecciona una imagen JPG, PNG o WebP." });
  const type = allowedImageTypes.get(req.file.mimetype);
  if (!type.signature(req.file.buffer)) return res.status(400).json({ error: "El contenido no coincide con el tipo de imagen permitido." });
  const productId = req.params.productId;
  if (!/^[a-z0-9-]{1,60}$/.test(productId)) return res.status(400).json({ error: "El identificador del producto no es válido." });

  try {
    const existing = await pool.query("SELECT id FROM products WHERE id = $1", [productId]);
    if (!existing.rowCount) return res.status(404).json({ error: "No se encontró ese producto." });
    await mkdir(uploadsDirectory, { recursive: true });
    const filename = `${randomUUID()}${type.extension}`;
    await writeFile(path.join(uploadsDirectory, filename), req.file.buffer, { flag: "wx" });
    try {
      const result = await pool.query(
        "UPDATE products SET image_url = $1 WHERE id = $2 RETURNING id, image_url",
        [`/uploads/${filename}`, productId],
      );
      return res.json({ product: result.rows[0] });
    } catch (error) {
      const { unlink } = await import("node:fs/promises");
      await unlink(path.join(uploadsDirectory, filename));
      throw error;
    }
  } catch (error) {
    return next(error);
  }
});

export { createStockWorkbook, parseStockWorkbook };
export default router;
