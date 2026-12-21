import { createHash } from "node:crypto";

const categories = ["Limpieza", "Cocina", "Baño", "Organización", "Cuidado del hogar"];

export class ProductInputError extends Error {}

export function slugifyProductName(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/g, "");
}

export function productIdFromSku(sku, branchId = "") {
  const readable = slugifyProductName(sku).slice(0, 43) || "producto";
  const suffix = createHash("sha256").update(branchId ? `${branchId}:${sku}` : sku).digest("hex").slice(0, 12);
  return `sku-${readable}-${suffix}`;
}

export function parseProductInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ProductInputError("Completa los datos del producto.");
  }
  const sku = typeof body.sku === "string" ? body.sku.trim() : "";
  const unit = typeof body.unit === "string" ? body.unit.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const brand = typeof body.brand === "string" ? body.brand.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const tag = typeof body.tag === "string" ? body.tag.trim() : "";
  const color = typeof body.color === "string" && body.color.trim() ? body.color.trim() : "#048bc6";
  const cost = body.cost === "" || body.cost === undefined || body.cost === null ? null : body.cost;
  const price = body.price;

  if (sku.length < 1 || sku.length > 80) throw new ProductInputError("El código debe tener entre 1 y 80 caracteres.");
  if (unit.length < 1 || unit.length > 20) throw new ProductInputError("La unidad de medida debe tener entre 1 y 20 caracteres.");
  if (name.length < 2 || name.length > 100) {
    throw new ProductInputError("El nombre debe tener entre 2 y 100 caracteres.");
  }
  if (description.length > 500) throw new ProductInputError("La descripción no puede superar los 500 caracteres.");
  if (brand.length < 2 || brand.length > 60) throw new ProductInputError("La marca debe tener entre 2 y 60 caracteres.");
  if (!categories.includes(category)) throw new ProductInputError("Selecciona una categoría válida.");
  if (cost !== null && (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0 || cost > 999999.99)) {
    throw new ProductInputError("El costo debe ser un número entre 0 y 999 999.99.");
  }
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 999999.99) {
    throw new ProductInputError("El precio debe ser un número entre 0 y 999 999.99.");
  }
  if (tag.length > 40) throw new ProductInputError("La etiqueta no puede superar los 40 caracteres.");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new ProductInputError("El color debe estar en formato hexadecimal.");

  return { sku, unit, name, description, brand, category, cost, price, tag, color };
}
