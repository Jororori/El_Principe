const products = [
  { id: "multiusos", name: "Limpiador multiusos cítrico", description: "Limpia distintas superficies del hogar y deja un fresco aroma cítrico.", brand: "Brisa", category: "Limpieza", price: 12.90, tag: "MÁS ELEGIDO", style: "visual-bottle", color: "#55a9ce", stock: { Centro: 14, Norte: 8, Sur: 5 } },
  { id: "lavaloza", name: "Lavaloza concentrado", description: "Ayuda a remover la grasa de platos y utensilios con una pequeña cantidad.", brand: "Limpiox", category: "Cocina", price: 8.90, tag: "FAVORITO", style: "visual-bottle-wide", color: "#87b8ce", stock: { Centro: 5, Norte: 12, Sur: 9 } },
  { id: "desinfectante", name: "Desinfectante floral", description: "Desinfecta superficies y aporta un agradable aroma floral a tus espacios.", brand: "Príncipe", category: "Limpieza", price: 15.40, tag: "AROMA FRESCO", style: "visual-bottle", color: "#d0ad66", stock: { Centro: 7, Norte: 4, Sur: 11 } },
  { id: "esponjas", name: "Esponjas multiuso x 3", description: "Paquete de tres esponjas prácticas para lavar vajilla y limpiar la cocina.", brand: "Casa Clara", category: "Cocina", price: 4.90, tag: "PACK AHORRO", style: "visual-packet", color: "#d6bb71", stock: { Centro: 18, Norte: 13, Sur: 7 } },
  { id: "atomizador", name: "Limpiavidrios con atomizador", description: "Formato con atomizador para aplicar fácilmente sobre ventanas y espejos.", brand: "Brisa", category: "Limpieza", price: 11.20, tag: "", style: "visual-spray", color: "#86a7a4", stock: { Centro: 3, Norte: 0, Sur: 6 } },
  { id: "detergente", name: "Detergente para ropa 1 L", description: "Detergente líquido de un litro para el lavado cotidiano de tus prendas.", brand: "Hogar+", category: "Cuidado del hogar", price: 18.70, tag: "RENDIDOR", style: "visual-can", color: "#d3a174", stock: { Centro: 9, Norte: 6, Sur: 10 } },
  { id: "ambientador", name: "Ambientador para el hogar", description: "Perfuma tus ambientes y ayuda a mantener una sensación fresca en casa.", brand: "Casa Clara", category: "Cuidado del hogar", price: 9.90, tag: "", style: "visual-spray", color: "#c6929a", stock: { Centro: 6, Norte: 7, Sur: 2 } },
  { id: "organizador", name: "Canasta organizadora", description: "Canasta versátil para ordenar artículos del baño, cocina o lavandería.", brand: "Hogar+", category: "Organización", price: 22.90, tag: "NUEVO", style: "visual-packet", color: "#79b6cc", stock: { Centro: 4, Norte: 3, Sur: 5 } },
  { id: "baño", name: "Limpiador para baño", description: "Producto de limpieza para ayudar a remover suciedad de las superficies del baño.", brand: "Limpiox", category: "Baño", price: 13.90, tag: "", style: "visual-bottle", color: "#82a3b0", stock: { Centro: 0, Norte: 5, Sur: 8 } },
  { id: "papel-higienico", name: "Papel higiénico", description: "Papel higiénico para el uso diario en el baño de tu hogar.", brand: "Genial", category: "Baño", price: 40.50, tag: "", style: "visual-bottle", color: "#37b9ed", stock: { Centro: 0, Norte: 5, Sur: 8 } },
  { id: "suavizante", name: "Suavizante de telas lavanda", description: "Suavizante para tus prendas con delicado aroma a lavanda.", brand: "Brisa", category: "Cuidado del hogar", price: 14.50, tag: "AROMA DURADERO", style: "visual-bottle-wide", color: "#a594b8", stock: { Centro: 11, Norte: 9, Sur: 4 } },
  { id: "cloro", name: "Blanqueador desinfectante 1 L", description: "Blanqueador de un litro para las tareas de limpieza y desinfección del hogar.", brand: "Limpiox", category: "Limpieza", price: 7.50, tag: "ESENCIAL", style: "visual-bottle", color: "#7aa8b8", stock: { Centro: 20, Norte: 15, Sur: 12 } },
  { id: "bolsas-basura", name: "Bolsas de basura resistentes x 20", description: "Paquete de veinte bolsas resistentes para desechar residuos domésticos.", brand: "Casa Clara", category: "Cocina", price: 6.80, tag: "PACK AHORRO", style: "visual-packet", color: "#7f8c8d", stock: { Centro: 16, Norte: 10, Sur: 14 } },
  { id: "desengrasante", name: "Desengrasante de cocina extremo", description: "Ayuda a eliminar grasa adherida en superficies de la cocina.", brand: "Limpiox", category: "Cocina", price: 13.20, tag: "MÁS ELEGIDO", style: "visual-spray", color: "#d99b66", stock: { Centro: 8, Norte: 11, Sur: 5 } },
  { id: "paños-microfibra", name: "Paños de microfibra x 4", description: "Juego de cuatro paños reutilizables para limpiar y secar distintas superficies.", brand: "Hogar+", category: "Limpieza", price: 10.90, tag: "", style: "visual-packet", color: "#88b3a8", stock: { Centro: 12, Norte: 6, Sur: 9 } },
  { id: "jabon-manos", name: "Jabón líquido para manos avena", description: "Jabón líquido para el lavado diario de manos con aroma a avena.", brand: "Brisa", category: "Baño", price: 9.50, tag: "SUAVE", style: "visual-bottle", color: "#d4b886", stock: { Centro: 15, Norte: 14, Sur: 10 } },
  { id: "servilletas", name: "Servilletas de papel x 100", description: "Paquete de cien servilletas de papel para acompañar tus comidas.", brand: "Genial", category: "Cocina", price: 5.40, tag: "", style: "visual-packet", color: "#e0c999", stock: { Centro: 25, Norte: 18, Sur: 22 } },
  { id: "quitamanchas", name: "Quitamanchas en polvo 500 g", description: "Presentación de 500 g para ayudar a tratar manchas en las prendas.", brand: "Príncipe", category: "Cuidado del hogar", price: 16.90, tag: "RENDIDOR", style: "visual-can", color: "#c98a9e", stock: { Centro: 4, Norte: 8, Sur: 3 } },
  { id: "pastilla-inodoro", name: "Pastilla adhesiva para inodoro", description: "Pastilla adhesiva para mantener el inodoro fresco entre limpiezas.", brand: "Príncipe", category: "Baño", price: 6.20, tag: "NUEVO", style: "visual-packet", color: "#6cb2c9", stock: { Centro: 9, Norte: 0, Sur: 11 } },
  { id: "limpiapisos", name: "Limpiador de pisos madera", description: "Limpiador para el mantenimiento cotidiano de pisos de madera.", brand: "Hogar+", category: "Limpieza", price: 14.80, tag: "", style: "visual-bottle-wide", color: "#b58963", stock: { Centro: 7, Norte: 5, Sur: 6 } },
  { id: "cajas-apilables", name: "Set cajas organizadoras x 2", description: "Dos cajas apilables para organizar y aprovechar mejor tus espacios.", brand: "Hogar+", category: "Organización", price: 28.50, tag: "FAVORITO", style: "visual-packet", color: "#95a882", stock: { Centro: 3, Norte: 4, Sur: 2 } },
  { id: "guantes", name: "Guantes de látex talla M", description: "Guantes talla mediana para proteger tus manos durante la limpieza.", brand: "Casa Clara", category: "Limpieza", price: 5.90, tag: "", style: "visual-packet", color: "#d6a278", stock: { Centro: 19, Norte: 12, Sur: 8 } },
  { id: "papel-toalla", name: "Papel toalla absorbente x 2", description: "Paquete de dos rollos de papel toalla para absorber derrames y secar superficies.", brand: "Genial", category: "Cocina", price: 8.20, tag: "MÁS ELEGIDO", style: "visual-packet", color: "#4ba3c8", stock: { Centro: 14, Norte: 16, Sur: 11 } },
  { id: "difusor-varitas", name: "Difusor aromático vainilla", description: "Difusor con varitas para perfumar tus ambientes con aroma a vainilla.", brand: "Casa Clara", category: "Cuidado del hogar", price: 19.90, tag: "NUEVO", style: "visual-bottle", color: "#cfa57e", stock: { Centro: 5, Norte: 2, Sur: 7 } },
  { id: "escobilla-baño", name: "Escobilla sanitaria con base", description: "Escobilla con base para la limpieza y el orden del área del inodoro.", brand: "Hogar+", category: "Baño", price: 17.50, tag: "", style: "visual-can", color: "#8d9ea6", stock: { Centro: 6, Norte: 8, Sur: 4 } },
];

const storageKeys = { inventory: "principe-inventory-v1", cart: "principe-cart-v1", productView: "principe-product-view-v1", theme: "principe-theme-v1" };
const branches = ["Centro", "Norte", "Sur"];
const branchNames = { Centro: "AV. España", Norte: "Sede 2", Sur: "Sede 3" };
const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 2 });
const productGrid = document.querySelector("#product-grid");
const searchInput = document.querySelector("#product-search");
const categoryFilter = document.querySelector("#category-filter");
const brandFilter = document.querySelector("#brand-filter");
const branchFilter = document.querySelector("#branch-filter");
const priceMinRange = document.querySelector("#price-min-range");
const priceMaxRange = document.querySelector("#price-max-range");
const priceRangeSlider = document.querySelector("#price-range-slider");
const priceMinOutput = document.querySelector("#price-min-output");
const priceMaxOutput = document.querySelector("#price-max-output");
const sortOrder = document.querySelector("#sort-order");
const deliveryMethod = document.querySelector("#delivery-method");
const pickupBranch = document.querySelector("#pickup-branch");
const pickupFields = document.querySelector("#pickup-fields");
const deliveryFields = document.querySelector("#delivery-fields");
const deliveryAddress = document.querySelector("#delivery-address");
const deliveryDistrict = document.querySelector("#delivery-district");
const deliveryReference = document.querySelector("#delivery-reference");
const inventoryBranch = document.querySelector("#inventory-branch");
const toast = document.querySelector("#toast");
const storeView = document.querySelector("#store-view");
const main = document.querySelector("main");
const siteFooter = document.querySelector(".site-footer");
const cartDrawer = document.querySelector("#cart-drawer");
const scrim = document.querySelector("#scrim");
const cart = loadJson(storageKeys.cart, {});
const inventory = loadInventory();
let productView = loadJson(storageKeys.productView, "grid") === "list" ? "list" : "grid";
let darkTheme = loadJson(storageKeys.theme, "light") === "dark";
let toastTimer;
const catalogMinPrice = Math.min(...products.map((product) => product.price));
const catalogMaxPrice = Math.max(...products.map((product) => product.price));

function loadJson(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

function loadInventory() {
  const saved = loadJson(storageKeys.inventory, null);
  if (!saved || typeof saved !== "object") return Object.fromEntries(products.map((product) => [product.id, { ...product.stock }]));
  return Object.fromEntries(products.map((product) => {
    const stored = saved[product.id];
    return [product.id, Object.fromEntries(branches.map((branch) => {
      const quantity = stored && Number(stored[branch]);
      return [branch, Number.isInteger(quantity) && quantity >= 0 ? quantity : product.stock[branch]];
    }))];
  }));
}

function saveState() {
  try {
    localStorage.setItem(storageKeys.inventory, JSON.stringify(inventory));
    localStorage.setItem(storageKeys.cart, JSON.stringify(cart));
  } catch {
    showToast("No pudimos guardar los cambios en este navegador.");
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function setTheme(theme, persist = true) {
  darkTheme = theme === "dark";
  document.body.classList.toggle("dark-theme", darkTheme);
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    button.setAttribute("aria-pressed", String(darkTheme));
    button.setAttribute("aria-label", `Cambiar a tema ${darkTheme ? "claro" : "oscuro"}`);
    button.title = `Cambiar a tema ${darkTheme ? "claro" : "oscuro"}`;
    button.querySelector(".theme-toggle-icon").textContent = darkTheme ? "☀️" : "🌙";
    button.querySelector(".theme-toggle-label").textContent = darkTheme ? "Tema claro" : "Tema oscuro";
  });
  document.querySelector('meta[name="theme-color"]').content = darkTheme ? "#101a20" : "#048bc6";

  if (persist) {
    try {
      localStorage.setItem(storageKeys.theme, JSON.stringify(darkTheme ? "dark" : "light"));
    } catch {
      showToast("No pudimos guardar tu preferencia de tema en este navegador.");
    }
  }
}

function updateDeliveryFields() {
  const isDelivery = deliveryMethod.value === "delivery";
  pickupFields.hidden = isDelivery;
  deliveryFields.hidden = !isDelivery;
  pickupBranch.disabled = isDelivery;
  pickupBranch.required = !isDelivery;
  deliveryAddress.disabled = !isDelivery;
  deliveryAddress.required = isDelivery;
  deliveryDistrict.disabled = !isDelivery;
  deliveryDistrict.required = isDelivery;
  deliveryReference.disabled = !isDelivery;
}

function availableStock(product) {
  return branches.reduce((sum, branch) => sum + inventory[product.id][branch], 0);
}

function updatePriceRangeDisplay() {
  const minPrice = Number(priceMinRange.value);
  const maxPrice = Number(priceMaxRange.value);
  const priceSpan = catalogMaxPrice - catalogMinPrice;
  const startPercent = priceSpan ? ((minPrice - catalogMinPrice) / priceSpan) * 100 : 0;
  const endPercent = priceSpan ? ((maxPrice - catalogMinPrice) / priceSpan) * 100 : 100;
  priceMinOutput.textContent = money.format(minPrice);
  priceMaxOutput.textContent = money.format(maxPrice);
  priceMinRange.setAttribute("aria-valuetext", money.format(minPrice));
  priceMaxRange.setAttribute("aria-valuetext", money.format(maxPrice));
  priceRangeSlider.style.setProperty("--range-start", `${startPercent}%`);
  priceRangeSlider.style.setProperty("--range-end", `${endPercent}%`);
}

function initializePriceRange() {
  [priceMinRange, priceMaxRange].forEach((range) => {
    range.min = String(catalogMinPrice);
    range.max = String(catalogMaxPrice);
  });
  priceMinRange.value = String(catalogMinPrice);
  priceMaxRange.value = String(catalogMaxPrice);
  updatePriceRangeDisplay();
}

function handlePriceRangeChange(changedRange) {
  let minPrice = Number(priceMinRange.value);
  let maxPrice = Number(priceMaxRange.value);
  if (minPrice >= maxPrice) {
    if (changedRange === "min") minPrice = Math.max(catalogMinPrice, maxPrice - 0.1);
    else maxPrice = Math.min(catalogMaxPrice, minPrice + 0.1);
  }
  priceMinRange.value = minPrice.toFixed(2);
  priceMaxRange.value = maxPrice.toFixed(2);
  updatePriceRangeDisplay();
  renderProducts();
}

function visibleProducts() {
  const query = searchInput.value.trim().toLocaleLowerCase("es");
  const category = categoryFilter.value;
  const brand = brandFilter.value;
  const branch = branchFilter.value;
  const minPrice = Number(priceMinRange.value);
  const maxPrice = Number(priceMaxRange.value);
  let visible = products.filter((product) => {
    const matchesText = `${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase("es").includes(query);
    const matchesBranch = branch === "Todas" || inventory[product.id][branch] > 0;
    const matchesPrice = product.price >= minPrice && product.price <= maxPrice;
    return matchesText && matchesBranch && matchesPrice && (brand === "Todas" || product.brand === brand) && (category === "Todos" || product.category === category);
  });
  if (sortOrder.value === "price-asc") visible = visible.sort((a, b) => a.price - b.price);
  if (sortOrder.value === "price-desc") visible = visible.sort((a, b) => b.price - a.price);
  return visible;
}

function renderProducts() {
  const visible = visibleProducts();
  const selectedBranch = branchFilter.value;
  productGrid.classList.toggle("list-view", productView === "list");
  productGrid.replaceChildren();
  visible.forEach((product) => {
    const stock = selectedBranch === "Todas" ? availableStock(product) : inventory[product.id][selectedBranch];
    const card = document.createElement("article");
    card.className = "product-card";
    card.classList.toggle("out-of-stock", stock === 0);
    const art = document.createElement("div");
    art.className = "product-art";
    if (product.tag) {
      const tag = document.createElement("span");
      tag.className = "product-tag";
      tag.textContent = product.tag;
      art.append(tag);
    }
    const visual = document.createElement("div");
    visual.className = `product-visual ${product.style}`;
    visual.style.setProperty("--product-color", product.color);
    const symbol = document.createElement("span");
    symbol.className = "product-symbol";
    symbol.textContent = "P";
    visual.append(symbol);
    art.append(visual);

    const info = document.createElement("div");
    info.className = "product-info";
    const brand = document.createElement("div");
    brand.className = "product-brand";
    brand.textContent = product.brand;
    const name = document.createElement("h3");
    name.className = "product-name";
    name.textContent = product.name;
    const description = document.createElement("p");
    description.className = "product-description";
    description.textContent = product.description;
    const meta = document.createElement("div");
    meta.className = "product-meta";
    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = money.format(product.price);
    const stockLabel = document.createElement("span");
    stockLabel.className = "stock-label";
    stockLabel.textContent = stock === 0 ? "Agotado" : stock < 8 ? `Quedan ${stock}` : "Disponible";
    if (stock === 0) stockLabel.classList.add("out");
    else if (stock < 8) stockLabel.classList.add("low");
    meta.append(price, stockLabel);

    const actions = document.createElement("div");
    actions.className = "product-actions";
    const addButton = document.createElement("button");
    addButton.className = "add-button";
    addButton.type = "button";
    addButton.disabled = stock === 0;
    addButton.textContent = "🛒";
    addButton.setAttribute("aria-label", stock === 0 ? `${product.name} agotado` : `Agregar ${product.name} al carrito`);
    addButton.title = stock === 0 ? "Agotado" : "Agregar al carrito";
    addButton.addEventListener("click", () => addToCart(product.id));
    const detailsButton = document.createElement("button");
    detailsButton.className = "details-button";
    detailsButton.type = "button";
    detailsButton.setAttribute("aria-label", `Consultar detalles y sedes de ${product.name}`);
    detailsButton.textContent = "＋";
    detailsButton.addEventListener("click", () => {
      openChat();
      addChatMessage(`Quiero saber más sobre ${product.name}.`, "user");
      const availableAt = branches
        .filter((branch) => inventory[product.id][branch] > 0)
        .map((branch) => `${branchNames[branch]} (${inventory[product.id][branch]} ${inventory[product.id][branch] === 1 ? "unidad" : "unidades"})`);
      const availability = availableAt.length
        ? `Disponible en: ${availableAt.join(", ")}.`
        : "Actualmente está agotado en las tres sedes.";
      addChatMessage(`${product.name}: ${product.description} Marca ${product.brand}. Precio ${money.format(product.price)}. ${availability}`, "bot");
    });
    actions.append(addButton, detailsButton);
    info.append(brand, name, description, meta, actions);
    card.append(art, info);
    productGrid.append(card);
  });

  document.querySelector("#results-count").textContent = `${visible.length} ${visible.length === 1 ? "producto" : "productos"}`;
  document.querySelector("#no-products").hidden = visible.length > 0;
  productGrid.hidden = visible.length === 0;
  const active = [];
  if (brandFilter.value !== "Todas") active.push(brandFilter.value);
  if (categoryFilter.value !== "Todos") active.push(categoryFilter.value);
  if (selectedBranch !== "Todas") active.push(branchNames[selectedBranch]);
  if (Number(priceMinRange.value) > catalogMinPrice || Number(priceMaxRange.value) < catalogMaxPrice) {
    active.push(`${money.format(Number(priceMinRange.value))}–${money.format(Number(priceMaxRange.value))}`);
  }
  document.querySelector("#active-filters").hidden = active.length === 0;
  document.querySelector("#active-filter-label").textContent = active.length ? `Filtros: ${active.join(" · ")}` : "";
}

function setProductView(view) {
  productView = view;
  productGrid.classList.toggle("list-view", view === "list");
  document.querySelector("#grid-view-button").classList.toggle("active", view === "grid");
  document.querySelector("#grid-view-button").setAttribute("aria-pressed", String(view === "grid"));
  document.querySelector("#list-view-button").classList.toggle("active", view === "list");
  document.querySelector("#list-view-button").setAttribute("aria-pressed", String(view === "list"));
  try {
    localStorage.setItem(storageKeys.productView, JSON.stringify(view));
  } catch {
    showToast("No pudimos guardar tu preferencia de vista en este navegador.");
  }
}

function addToCart(productId, quantity = 1) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;
  const current = cart[productId] || 0;
  if (current + quantity > availableStock(product)) {
    showToast("No hay suficientes unidades disponibles en las sedes.");
    return;
  }
  cart[productId] = current + quantity;
  saveState();
  renderCart();
  renderProducts();
  showToast(`${product.name} se agrego al carrito.`);
}

function removeFromCart(productId) {
  delete cart[productId];
  saveState();
  renderCart();
  renderProducts();
}

function changeQuantity(productId, amount) {
  const next = (cart[productId] || 0) + amount;
  const product = products.find((item) => item.id === productId);
  if (next <= 0) return removeFromCart(productId);
  if (!product || next > availableStock(product)) return showToast("No hay más unidades disponibles.");
  cart[productId] = next;
  saveState();
  renderCart();
  renderProducts();
}

function renderCart() {
  const cartItems = document.querySelector("#cart-items");
  cartItems.replaceChildren();
  const entries = Object.entries(cart).filter(([id, quantity]) => products.some((product) => product.id === id) && quantity > 0);
  const quantity = entries.reduce((sum, [, count]) => sum + count, 0);
  const total = entries.reduce((sum, [id, count]) => sum + products.find((product) => product.id === id).price * count, 0);
  document.querySelector("#cart-count").textContent = String(quantity);
  document.querySelector("#drawer-item-count").textContent = `(${quantity})`;
  document.querySelector("#cart-subtotal").textContent = money.format(total);
  document.querySelector("#checkout-total").textContent = money.format(total);
  document.querySelector("#cart-empty").hidden = quantity > 0;
  document.querySelector("#cart-summary").hidden = quantity === 0;
  entries.forEach(([id, count]) => {
    const product = products.find((item) => item.id === id);
    const row = document.createElement("article");
    row.className = "cart-line";
    const thumb = document.createElement("span");
    thumb.className = "cart-thumb";
    thumb.textContent = "P";
    const details = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = product.name;
    const linePrice = document.createElement("p");
    linePrice.textContent = money.format(product.price);
    const controls = document.createElement("div");
    controls.className = "quantity-control";
    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.setAttribute("aria-label", `Quitar una unidad de ${product.name}`);
    decrease.textContent = "−";
    decrease.addEventListener("click", () => changeQuantity(id, -1));
    const amount = document.createElement("span");
    amount.textContent = String(count);
    const increase = document.createElement("button");
    increase.type = "button";
    increase.setAttribute("aria-label", `Agregar una unidad de ${product.name}`);
    increase.textContent = "+";
    increase.addEventListener("click", () => changeQuantity(id, 1));
    controls.append(decrease, amount, increase);
    details.append(name, linePrice, controls);
    const lineTotal = document.createElement("div");
    lineTotal.className = "cart-line-total";
    const lineTotalPrice = document.createElement("strong");
    lineTotalPrice.textContent = money.format(product.price * count);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-item";
    remove.textContent = "Quitar";
    remove.addEventListener("click", () => removeFromCart(id));
    lineTotal.append(lineTotalPrice, remove);
    row.append(thumb, details, lineTotal);
    cartItems.append(row);
  });
}

function openCart() {
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  scrim.hidden = false;
  document.querySelector("#cart-close").focus();
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  scrim.hidden = true;
}

function renderInventory() {
  const body = document.querySelector("#inventory-body");
  const head = document.querySelector("#inventory-head");
  const query = document.querySelector("#inventory-search").value.trim().toLocaleLowerCase("es");
  const perspective = inventoryBranch.value;
  const visibleBranches = perspective === "General" ? branches : [perspective];
  const generalView = perspective === "General";
  head.replaceChildren();
  ["PRODUCTO", "MARCA", "PRECIO", ...visibleBranches.map((branch) => `SEDE ${branchNames[branch].toUpperCase()}`), ...(generalView ? ["DISPONIBLE TOTAL"] : [])].forEach((label) => {
    const header = document.createElement("th");
    header.textContent = label;
    head.append(header);
  });
  body.replaceChildren();
  products.filter((product) => `${product.name} ${product.brand}`.toLocaleLowerCase("es").includes(query)).forEach((product) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const productLabel = document.createElement("span");
    productLabel.className = "inventory-product";
    const icon = document.createElement("span");
    icon.className = "inventory-product-icon";
    icon.textContent = "P";
    const name = document.createElement("span");
    name.textContent = product.name;
    productLabel.append(icon, name);
    nameCell.append(productLabel);
    row.append(nameCell);

    const brandCell = document.createElement("td");
    brandCell.textContent = product.brand;
    row.append(brandCell);
    const priceCell = document.createElement("td");
    priceCell.textContent = money.format(product.price);
    row.append(priceCell);

    visibleBranches.forEach((branch) => {
      const cell = document.createElement("td");
      const input = document.createElement("input");
      input.className = "stock-input";
      input.type = "number";
      input.min = "0";
      input.step = "1";
      input.value = String(inventory[product.id][branch]);
      input.setAttribute("aria-label", `${product.name}, stock en sede ${branchNames[branch]}`);
      input.addEventListener("change", () => {
        const next = Number(input.value);
        if (!Number.isInteger(next) || next < 0) {
          input.value = String(inventory[product.id][branch]);
          showToast("El inventario debe ser un número entero igual o mayor a cero.");
          return;
        }
        if (next < (cart[product.id] || 0)) {
          input.value = String(inventory[product.id][branch]);
          showToast("No puedes reducir el stock por debajo de las unidades reservadas en el carrito.");
          return;
        }
        inventory[product.id][branch] = next;
        saveState();
        renderInventory();
        renderProducts();
        renderCart();
      });
      cell.append(input);
      row.append(cell);
    });

    if (generalView) {
      const totalCell = document.createElement("td");
      totalCell.className = "combined-stock";
      totalCell.textContent = String(availableStock(product));
      row.append(totalCell);
    }
    body.append(row);
  });

  const selectedStock = products.reduce((sum, product) => sum + visibleBranches.reduce((branchSum, branch) => branchSum + inventory[product.id][branch], 0), 0);
  const lowStock = products.filter((product) => visibleBranches.reduce((sum, branch) => sum + inventory[product.id][branch], 0) < 5).length;
  const stats = document.querySelector("#inventory-stats");
  stats.replaceChildren();
  [
    [generalView ? "Unidades en las 3 sedes" : `Unidades en sede ${branchNames[perspective]}`, selectedStock],
    ["Productos en catálogo", products.length],
    ["Productos con stock bajo", lowStock],
  ].forEach(([label, value]) => {
    const stat = document.createElement("article");
    stat.className = "inventory-stat";
    const caption = document.createElement("span");
    caption.textContent = label;
    const number = document.createElement("strong");
    number.textContent = String(value);
    stat.append(caption, number);
    stats.append(stat);
  });

  document.querySelector("#inventory-table-title").textContent = generalView ? "Inventario general por producto" : `Inventario de sede ${branchNames[perspective]}`;
  document.querySelector("#inventory-table-description").textContent = generalView
    ? "Consulta y edita el inventario de las tres sedes."
    : `Consulta y edita únicamente las existencias de la sede ${branchNames[perspective]}.`;
  document.querySelector("#inventory-footnote-text").textContent = generalView
    ? "La vista general reúne las existencias de las tres sedes. El cliente ve el stock combinado."
    : "Solo se muestra el inventario de esta sede. El catálogo del cliente sigue sumando las existencias de las tres.";
}

function showStoreView() {
  document.body.classList.add("store-mode");
  main.hidden = true;
  siteFooter.hidden = true;
  storeView.hidden = false;
  document.querySelector("#chat-launcher").hidden = true;
  document.querySelector("#chat-panel").hidden = true;
  closeCart();
  renderInventory();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showShopView() {
  document.body.classList.remove("store-mode");
  main.hidden = false;
  siteFooter.hidden = false;
  storeView.hidden = true;
  document.querySelector("#chat-launcher").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openChat() {
  document.querySelector("#chat-panel").hidden = false;
  document.querySelector("#chat-launcher").hidden = true;
  document.querySelector("#chat-input").focus();
}

function addChatMessage(message, type) {
  const messages = document.querySelector("#chat-messages");
  const row = document.createElement("div");
  row.className = `chat-message ${type === "user" ? "user-message" : "bot-message"}`;
  if (type !== "user") {
    const mark = document.createElement("span");
    mark.className = "chat-bot-mark";
    mark.textContent = "♛";
    row.append(mark);
  }
  const text = document.createElement("p");
  text.textContent = message;
  row.append(text);
  messages.append(row);
  messages.scrollTop = messages.scrollHeight;
}

function addChatProduct(product) {
  const messages = document.querySelector("#chat-messages");
  const row = document.createElement("div");
  row.className = "chat-product-card";
  const mark = document.createElement("span");
  mark.textContent = "P";
  const label = document.createElement("strong");
  label.textContent = `${product.name} · ${money.format(product.price)}`;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Agregar";
  button.disabled = availableStock(product) === 0;
  button.addEventListener("click", () => addToCart(product.id));
  row.append(mark, label, button);
  messages.append(row);
}

function botReply(message) {
  const text = message.toLocaleLowerCase("es");
  if (/(sede|tienda|direccion|dirección|horario|abren|abierto)/.test(text)) {
    addChatMessage("Tenemos tres sedes: Av. España, Sede 2 y Sede 3. En el panel de tienda puedes consultar sus inventarios. Los horarios de atención se confirman directamente con cada sede.", "bot");
    return;
  }
  if (/(pedido|pedir|comprar|carrito|orden)/.test(text)) {
    const itemCount = Object.values(cart).reduce((sum, count) => sum + count, 0);
    if (itemCount) {
      addChatMessage(`¡Claro! Ya tienes ${itemCount} ${itemCount === 1 ? "producto" : "productos"} en el carrito. Abre tu carrito para elegir una sede y enviar la solicitud.`, "bot");
      addChatAction("Revisar mi carrito", () => {
        closeChat();
        openCart();
      });
    } else {
      addChatMessage("¡Con gusto! Primero agrega al carrito los productos que necesitas y después podrás enviarnos tu solicitud desde allí.", "bot");
      addChatAction("Ver productos", () => {
        closeChat();
        document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
      });
    }
    return;
  }
  if (/(precio|cuesta|vale|marca|disponible|stock|tienen|busco|buscando)/.test(text)) {
    const product = products.find((item) => text.includes(item.name.toLocaleLowerCase("es")) || text.includes(item.brand.toLocaleLowerCase("es")));
    if (product) {
      const stock = availableStock(product);
      addChatMessage(`${product.name} es de la marca ${product.brand}, cuesta ${money.format(product.price)} y ${stock ? `tenemos ${stock} unidades en total entre las tres sedes` : "está agotado temporalmente"}.`, "bot");
      addChatProduct(product);
    } else {
      addChatMessage("Puedo ayudarte a encontrar un producto. ¿Qué buscas: limpieza, cocina, baño u organización?", "bot");
      addChatAction("Explorar el catálogo", () => {
        closeChat();
        document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
      });
    }
    return;
  }
  addChatMessage("Puedo ayudarte con productos, marcas, precios, disponibilidad en las tres sedes o con tu pedido. ¿Qué necesitas?", "bot");
}

function addChatAction(label, action) {
  const row = document.createElement("div");
  row.className = "quick-replies";
  const button = document.createElement("button");
  button.textContent = label;
  button.addEventListener("click", action);
  row.append(button);
  document.querySelector("#chat-messages").append(row);
}

function closeChat() {
  document.querySelector("#chat-panel").hidden = true;
  document.querySelector("#chat-launcher").hidden = false;
}

document.querySelector("#shop-now").addEventListener("click", () => document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" }));
document.querySelector("#cart-open").addEventListener("click", openCart);
document.querySelector("#cart-close").addEventListener("click", closeCart);
scrim.addEventListener("click", closeCart);
document.querySelector("#continue-shopping").addEventListener("click", () => {
  closeCart();
  document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
});
document.querySelector("#clear-cart").addEventListener("click", () => {
  Object.keys(cart).forEach((id) => delete cart[id]);
  saveState();
  renderCart();
  renderProducts();
});
document.querySelector("#checkout-button").addEventListener("click", () => {
  updateDeliveryFields();
  document.querySelector("#checkout-dialog").showModal();
  document.querySelector("#customer-name").focus();
});
deliveryMethod.addEventListener("change", updateDeliveryFields);
document.querySelector("#checkout-close").addEventListener("click", () => document.querySelector("#checkout-dialog").close());
document.querySelector("#checkout-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.querySelector("#customer-name").value.trim();
  const contact = document.querySelector("#customer-contact").value.trim();
  const deliverySelected = deliveryMethod.value === "delivery";
  if (!name || !contact || !Object.keys(cart).length) return;
  const unavailable = Object.entries(cart).some(([id, count]) => {
    const product = products.find((item) => item.id === id);
    return !product || count > availableStock(product);
  });
  if (unavailable) {
    showToast("Revisa el carrito: el stock de uno de tus productos cambió.");
    return;
  }
  document.querySelector("#checkout-dialog").close();
  closeCart();
  Object.keys(cart).forEach((id) => delete cart[id]);
  saveState();
  renderCart();
  renderProducts();
  event.currentTarget.reset();
  updateDeliveryFields();
  const fulfillmentMessage = deliverySelected
    ? "Tu solicitud de delivery quedó preparada. Te contactaremos para confirmar cobertura y costo."
    : "Tu solicitud de recojo quedó preparada.";
  showToast(`¡Gracias, ${name}! ${fulfillmentMessage}`);
});

categoryFilter.addEventListener("change", renderProducts);
searchInput.addEventListener("input", renderProducts);
brandFilter.addEventListener("change", renderProducts);
branchFilter.addEventListener("change", renderProducts);
priceMinRange.addEventListener("input", () => handlePriceRangeChange("min"));
priceMaxRange.addEventListener("input", () => handlePriceRangeChange("max"));
sortOrder.addEventListener("change", renderProducts);
document.querySelector("#clear-filters").addEventListener("click", () => {
  searchInput.value = "";
  categoryFilter.value = "Todos";
  brandFilter.value = "Todas";
  branchFilter.value = "Todas";
  priceMinRange.value = String(catalogMinPrice);
  priceMaxRange.value = String(catalogMaxPrice);
  updatePriceRangeDisplay();
  renderProducts();
});
document.querySelector("#grid-view-button").addEventListener("click", () => setProductView("grid"));
document.querySelector("#list-view-button").addEventListener("click", () => setProductView("list"));
document.querySelector("#reset-catalog").addEventListener("click", () => {
  searchInput.value = "";
  document.querySelector("#clear-filters").click();
});

document.querySelector("#store-access").addEventListener("click", showStoreView);
document.querySelector("#back-to-shop").addEventListener("click", showShopView);
inventoryBranch.addEventListener("change", renderInventory);
document.querySelector("#inventory-search").addEventListener("input", renderInventory);
document.querySelector("#branch-info-button").addEventListener("click", () => showToast("Consulta disponibilidad por sede en el panel de cada producto."));
document.querySelector("#store-note-link").addEventListener("click", () => showToast("Sedes Av. España · Sede 2 · Sede 3. Elige dónde recoger tu pedido al finalizar."));
document.querySelectorAll(".theme-toggle").forEach((button) => {
  button.addEventListener("click", () => setTheme(darkTheme ? "light" : "dark"));
});

document.querySelector("#chat-launcher").addEventListener("click", openChat);
document.querySelector("#chat-close").addEventListener("click", closeChat);
document.querySelector("#chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#chat-input");
  const message = input.value.trim();
  if (!message) return;
  addChatMessage(message, "user");
  input.value = "";
  botReply(message);
});
document.querySelectorAll(".quick-replies button[data-chat-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.chatAction;
    button.parentElement.remove();
    if (action === "products") {
      addChatMessage("Ver productos", "user");
      addChatMessage("¡Claro! Tenemos productos de limpieza, cocina, baño, organización y cuidado del hogar. Puedes filtrar el catálogo por marca y precio.", "bot");
      addChatAction("Explorar el catálogo", () => {
        closeChat();
        document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
      });
    } else if (action === "branches") {
      addChatMessage("Consultar sedes", "user");
      botReply("¿En qué sedes tienen disponibilidad?");
    } else {
      addChatMessage("Hacer un pedido", "user");
      botReply("Quiero hacer un pedido");
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeCart();
    closeChat();
  }
});

updateDeliveryFields();
initializePriceRange();
renderProducts();
setProductView(productView);
setTheme(darkTheme ? "dark" : "light", false);
renderCart();
