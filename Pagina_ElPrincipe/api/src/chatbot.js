const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

const mainMenu = [
  { label: "Ver productos", option: { type: "catalog" } },
  { label: "Consultar sedes", option: { type: "branches" } },
  { label: "Abrir carrito", option: { type: "open_cart" } },
  { label: "Hablar con personal", option: { type: "staff" } },
];

async function findProducts(client, { offset = 0, productId = null } = {}) {
  const result = await client.query(
    `SELECT p.id, p.sku, p.name, p.description, p.brand, p.price,
            COALESCE(
              jsonb_agg(
                jsonb_build_object('id', b.id, 'name', b.name, 'quantity', COALESCE(i.quantity, 0))
                ORDER BY b.id
              ) FILTER (WHERE b.id IS NOT NULL),
              '[]'::jsonb
            ) AS branches,
            COALESCE(SUM(i.quantity), 0)::integer AS stock_total,
            COUNT(*) OVER()::integer AS total_count
     FROM products p
     LEFT JOIN branches b ON TRUE
     LEFT JOIN inventory i ON i.product_id = p.id AND i.branch_id = b.id
     WHERE p.active = TRUE AND ($1::text IS NULL OR p.id = $1)
     GROUP BY p.id
     ORDER BY p.name
     LIMIT 8 OFFSET $2`,
    [productId, offset],
  );
  return result.rows.map((product) => ({
    ...product,
    price: Number(product.price),
    stock_total: Number(product.stock_total),
    total_count: Number(product.total_count),
  }));
}

function formatProduct(product) {
  const stock = product.branches.map((branch) => `${branch.name}: ${branch.quantity}`).join(" · ");
  return `${product.name} (${product.brand}) — ${money.format(product.price)}. Existencias: ${product.stock_total}${stock ? ` (${stock})` : ""}.`;
}

function chatReply(reply, choices = mainMenu, extra = {}) {
  return { reply, choices, needsStaff: false, selectedLabel: "Continuar", ...extra };
}

export async function generateChatReply(client, option) {
  if (option.type === "main_menu") {
    return chatReply("¿En qué puedo ayudarte? Elige una opción:", mainMenu, { selectedLabel: "Menú principal" });
  }

  if (option.type === "catalog" || option.type === "more_products") {
    const offset = option.type === "more_products" ? option.offset : 0;
    const products = await findProducts(client, { offset });
    if (!products.length) {
      return chatReply(
        offset === 0 ? "No hay productos activos para mostrar en este momento." : "No hay más productos para mostrar.",
        [
          { label: "Ver productos desde el inicio", option: { type: "catalog" } },
          { label: "Menú principal", option: { type: "main_menu" } },
        ],
        { selectedLabel: option.type === "catalog" ? "Ver productos" : "Ver más productos" },
      );
    }
    const choices = products.map((product) => ({
      label: `${product.name} · ${product.brand} · ${money.format(product.price)}`,
      option: { type: "product", productId: product.id },
    }));
    if (offset + products.length < products[0].total_count) {
      choices.push({ label: "Ver más productos", option: { type: "more_products", offset: offset + products.length } });
    }
    choices.push({ label: "Menú principal", option: { type: "main_menu" } });
    return chatReply("Elige un producto para consultar sus detalles y existencias:", choices, {
      action: { type: "browse_catalog" },
      selectedLabel: option.type === "catalog" ? "Ver productos" : "Ver más productos",
    });
  }

  if (option.type === "product" || option.type === "add_to_cart") {
    const [product] = await findProducts(client, { productId: option.productId });
    if (!product) {
      return chatReply("Ese producto ya no está disponible. Elige otra opción:", [
        { label: "Ver productos", option: { type: "catalog" } },
        { label: "Menú principal", option: { type: "main_menu" } },
      ], { selectedLabel: "Consultar producto" });
    }
    if (option.type === "add_to_cart") {
      if (product.stock_total < 1) {
        return chatReply(`${product.name} está agotado en este momento.`, [
          { label: "Ver otros productos", option: { type: "catalog" } },
          { label: "Menú principal", option: { type: "main_menu" } },
        ], { selectedLabel: `Agregar ${product.name} al carrito` });
      }
      return chatReply(`${product.name} se agregó al carrito. ${formatProduct(product)}`, [
        { label: "Seguir comprando", option: { type: "catalog" } },
        { label: "Abrir carrito", option: { type: "open_cart" } },
        { label: "Menú principal", option: { type: "main_menu" } },
      ], {
        action: { type: "add_to_cart", productId: product.id, quantity: 1 },
        selectedLabel: `Agregar ${product.name} al carrito`,
      });
    }
    const choices = [
      ...(product.stock_total > 0
        ? [{ label: "Agregar 1 al carrito", option: { type: "add_to_cart", productId: product.id } }]
        : []),
      { label: "Ver otros productos", option: { type: "catalog" } },
      { label: "Menú principal", option: { type: "main_menu" } },
    ];
    return chatReply(formatProduct(product), choices, { selectedLabel: `Consultar ${product.name}` });
  }

  if (option.type === "open_cart") {
    return chatReply("Abre el carrito para revisar tus productos y continuar con los datos de entrega o recojo.", [
      { label: "Seguir comprando", option: { type: "catalog" } },
      { label: "Menú principal", option: { type: "main_menu" } },
    ], { action: { type: "open_cart" }, selectedLabel: "Abrir carrito" });
  }

  if (option.type === "staff") {
    return chatReply("Registré tu solicitud para que el personal la revise desde el panel de administración.", [
      { label: "Menú principal", option: { type: "main_menu" } },
    ], { needsStaff: true, selectedLabel: "Hablar con personal" });
  }

  if (option.type === "branches") {
    const branchQuery = await client.query("SELECT name FROM branches ORDER BY id");
    const names = branchQuery.rows.map((branch) => branch.name);
    return chatReply(names.length
      ? `Nuestras sedes son: ${names.join(", ")}. Al finalizar tu compra puedes elegir recojo en una sede o delivery.`
      : "Puedes elegir recojo en sede o delivery al finalizar tu compra.", mainMenu, { selectedLabel: "Consultar sedes" });
  }

  return chatReply("Elige una de las opciones para continuar:", mainMenu);
}
