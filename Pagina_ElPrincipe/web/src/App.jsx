import { useEffect, useMemo, useRef, useState } from "react";

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const initialCheckout = { name: "", phone: "", fulfillment: "pickup", branchId: "", address: "", district: "", reference: "" };
const initialProductForm = { sku: "", unit: "UND", name: "", description: "", brand: "", category: "Limpieza", cost: "", price: "", tag: "", color: "#048bc6", initialStock: "0" };
const orderStatusLabels = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  preparing: "Preparando",
  ready: "Listo para entrega",
  completed: "Completado",
  cancelled: "Cancelado",
};

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.details?.join("\n") || result.error || "No se pudo completar la solicitud.");
  return result;
}

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem("elprincipe.cart") || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

function App() {
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState(null);
  const [cart, setCart] = useState(readCart);
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("all");
  const [branchView, setBranchView] = useState("all");
  const [sort, setSort] = useState("featured");
  const [viewMode, setViewMode] = useState(() => localStorage.getItem("elprincipe.view") === "list" ? "list" : "grid");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("elprincipe.theme") === "dark");
  const [page, setPage] = useState("shop");
  const [inventory, setInventory] = useState([]);
  const [staffProducts, setStaffProducts] = useState([]);
  const [staffTab, setStaffTab] = useState("orders");
  const [staffOrders, setStaffOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderStatusEdits, setOrderStatusEdits] = useState({});
  const [orderStatusBusy, setOrderStatusBusy] = useState("");
  const [inventoryBranch, setInventoryBranch] = useState("all");
  const [inventorySearch, setInventorySearch] = useState("");
  const [stockEdits, setStockEdits] = useState({});
  const [productSearch, setProductSearch] = useState("");
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(initialProductForm);
  const [productBranchId, setProductBranchId] = useState("");
  const [productImageFile, setProductImageFile] = useState(null);
  const [stockFile, setStockFile] = useState(null);
  const [stockPreview, setStockPreview] = useState(null);
  const [stockImportError, setStockImportError] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const stockFileInput = useRef(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkout, setCheckout] = useState(initialCheckout);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("customer");
  const [customerAuthAction, setCustomerAuthAction] = useState("register");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    { from: "bot", text: "¡Hola! Soy el asistente de El Príncipe. Pregúntame por un producto o te ayudo a armar tu pedido." },
  ]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");

  const refreshCatalog = async () => {
    const [catalogResult, branchResult] = await Promise.all([api("/products"), api("/branches")]);
    setProducts(catalogResult.products);
    setBranches(branchResult.branches);
  };

  useEffect(() => {
    Promise.all([refreshCatalog(), api("/auth/me")])
      .then(([, sessionResult]) => setAccount(sessionResult.account))
      .catch((error) => setLoadError(error.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    localStorage.setItem("elprincipe.cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("elprincipe.view", viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem("elprincipe.theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!productBranchId && branches.length) setProductBranchId(branches[0].id);
  }, [branches, productBranchId]);

  const brands = useMemo(() => [...new Set(products.map((product) => product.brand))].sort((a, b) => a.localeCompare(b, "es")), [products]);
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    const result = products.filter((product) => {
      const matchesSearch = !query || `${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase("es").includes(query);
      const matchesBrand = brand === "all" || product.brand === brand;
      return matchesSearch && matchesBrand;
    });
    if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result.sort((a, b) => b.price - a.price);
    return result;
  }, [products, search, brand, sort]);

  const cartItems = useMemo(
    () => Object.entries(cart)
      .map(([productId, quantity]) => ({ product: products.find((item) => item.id === productId), quantity }))
      .filter((item) => item.product && Number.isInteger(item.quantity) && item.quantity > 0),
    [cart, products],
  );
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  function availableStock(product, branchId = branchView) {
    if (branchId !== "all") return Number(product.stock_by_branch[branchId] || 0);
    return product.stockTotal;
  }

  function addToCart(product) {
    const available = availableStock(product);
    if (available < 1) return;
    if ((cart[product.id] || 0) >= Math.min(available, 99)) {
      setNotice("No hay más unidades disponibles en la vista seleccionada.");
      return;
    }
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }));
    setNotice(`${product.name} se agregó al carrito.`);
  }

  function changeQuantity(productId, amount) {
    setCart((current) => {
      const product = products.find((item) => item.id === productId);
      const nextQuantity = (current[productId] || 0) + amount;
      if (!product || nextQuantity < 1) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      if (nextQuantity > Math.min(product.stockTotal, 99)) return current;
      return { ...current, [productId]: nextQuantity };
    });
  }

  function openAuth(mode, customerAction = "register") {
    setAuthMode(mode);
    if (mode === "customer") setCustomerAuthAction(customerAction);
    setAuthOpen(true);
    setAuthPassword("");
  }

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const registering = authMode === "customer" && customerAuthAction === "register";
      const path = registering ? "/auth/register" : "/auth/login";
      const body = registering
        ? { name: authName, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword, accountType: authMode === "employee" ? "employee" : "customer" };
      const result = await api(path, { method: "POST", body: JSON.stringify(body) });
      setAccount(result.account);
      setAuthOpen(false);
      setAuthPassword("");
      setNotice(result.account.role === "employee" ? "Sesión de personal iniciada." : "Tu cuenta está lista.");
      if (result.account.role === "employee" && page === "staff") {
        await Promise.all([loadInventory(), loadStaffProducts(), loadStaffOrders()]);
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
      setAccount(null);
      setPage("shop");
      setInventory([]);
      setNotice("Cerraste sesión.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function openStaff() {
    setPage("staff");
    if (account?.role === "employee") {
      await Promise.all([loadInventory(), loadStaffProducts(), loadStaffOrders()]);
    } else {
      openAuth("employee");
    }
  }

  async function loadInventory() {
    try {
      const result = await api("/staff/inventory");
      setInventory(result.inventory);
    } catch (error) {
      if (error.message.includes("Inicia sesión")) openAuth("employee");
      else setNotice(error.message);
    }
  }

  async function loadStaffProducts() {
    try {
      const result = await api("/staff/products");
      setStaffProducts(result.products);
    } catch (error) {
      if (error.message.includes("Inicia sesión")) openAuth("employee");
      else setNotice(error.message);
    }
  }

  async function loadStaffOrders() {
    try {
      const result = await api("/staff/orders");
      setStaffOrders(result.orders);
    } catch (error) {
      if (error.message.includes("Inicia sesión")) openAuth("employee");
      else setNotice(error.message);
    }
  }

  async function saveOrderStatus(order) {
    const status = orderStatusEdits[order.id] ?? order.status;
    if (status === order.status) return;
    if (status === "cancelled" && !window.confirm("¿Cancelar este pedido? Las unidades reservadas volverán al inventario.")) return;

    setOrderStatusBusy(order.id);
    try {
      const result = await api(`/staff/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setStaffOrders((current) => current.map((item) => item.id === order.id ? { ...item, status: result.order.status } : item));
      setOrderStatusEdits((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      if (status === "cancelled") await Promise.all([loadInventory(), refreshCatalog()]);
      setNotice(`Pedido actualizado: ${orderStatusLabels[status]}.`);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setOrderStatusBusy("");
    }
  }

  function openProductForm(product = null) {
    setEditingProductId(product?.id ?? null);
    setProductImageFile(null);
    setProductForm(product
      ? {
          sku: product.sku ?? "",
          unit: product.unit ?? "UND",
          name: product.name,
          description: product.description,
          brand: product.brand,
          category: product.category,
          cost: product.cost === null || product.cost === undefined ? "" : String(product.cost),
          price: String(product.price),
          tag: product.tag,
          color: product.color,
          image_url: product.image_url,
        }
      : initialProductForm);
    setProductFormOpen(true);
  }

  async function submitProduct(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { initialStock, image_url, ...productFields } = productForm;
      const payload = {
        ...productFields,
        cost: productForm.cost === "" ? null : Number(productForm.cost),
        price: Number(productForm.price),
      };
      const isEditing = editingProductId !== null;
      if (!isEditing && !productBranchId) throw new Error("Selecciona una sede para crear el producto.");
      const saved = await api(isEditing ? `/staff/products/${editingProductId}` : "/staff/products", {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(isEditing ? payload : {
          ...payload,
          branchId: productBranchId,
          initialStock: Number(initialStock),
        }),
      });
      let imageError = "";
      if (productImageFile) {
        const formData = new FormData();
        formData.append("image", productImageFile);
        try {
          await api(`/staff/products/${saved.product.id}/image`, { method: "POST", body: formData });
        } catch (error) {
          imageError = error.message;
        }
      }
      setProductFormOpen(false);
      setProductForm(initialProductForm);
      setEditingProductId(null);
      setProductImageFile(null);
      await Promise.all([loadStaffProducts(), loadInventory(), refreshCatalog()]);
      setNotice(imageError
        ? `Producto guardado, pero no se pudo guardar la imagen: ${imageError}`
        : isEditing ? "Producto actualizado." : "Producto creado en la sede seleccionada.");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function previewStockImport(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setStockPreview(null);
    setStockImportError("");
    setStockFile(file ?? null);
    if (!file) return;
    if (!productBranchId) {
      setStockImportError("Selecciona una sede antes de revisar el archivo.");
      return;
    }

    setImportBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await api(`/staff/products/import/preview?branchId=${encodeURIComponent(productBranchId)}`, {
        method: "POST",
        body: formData,
      });
      setStockPreview(result);
    } catch (error) {
      setStockImportError(error.message);
    } finally {
      setImportBusy(false);
    }
  }

  async function confirmStockImport() {
    if (!stockFile || !stockPreview || stockPreview.branch.id !== productBranchId) return;
    const accepted = window.confirm(
      `Importar ${stockPreview.rows} filas en ${stockPreview.branch.name}?\n\n`
      + `Se crearán ${stockPreview.creates} productos y se actualizarán ${stockPreview.updates}. `
      + "El stock de esa sede será reemplazado por el archivo. Precio, nombre y unidad se actualizarán globalmente; el costo solo si viene informado. No se cambiará el stock de las otras sedes.",
    );
    if (!accepted) return;

    setImportBusy(true);
    setStockImportError("");
    try {
      const formData = new FormData();
      formData.append("file", stockFile);
      const result = await api(`/staff/products/import?branchId=${encodeURIComponent(productBranchId)}`, {
        method: "POST",
        body: formData,
      });
      setStockFile(null);
      setStockPreview(null);
      if (stockFileInput.current) stockFileInput.current.value = "";
      await Promise.all([loadStaffProducts(), loadInventory(), refreshCatalog()]);
      setNotice(`Importación completa en ${result.branch.name}: ${result.created} productos nuevos, ${result.updated} actualizados.`);
    } catch (error) {
      setStockImportError(error.message);
    } finally {
      setImportBusy(false);
    }
  }

  async function toggleProductStatus(product) {
    try {
      await api(`/staff/products/${product.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active: !product.active }),
      });
      await Promise.all([loadStaffProducts(), loadInventory(), refreshCatalog()]);
      setNotice(product.active ? "Producto deshabilitado en la tienda." : "Producto activado en la tienda.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function saveStock(row) {
    const key = `${row.product_id}:${row.branch_id}`;
    const quantity = Number(stockEdits[key] ?? row.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setNotice("La cantidad debe ser un número entero igual o mayor que cero.");
      return;
    }
    try {
      await api(`/staff/inventory/${row.product_id}/${row.branch_id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      });
      setStockEdits((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      await Promise.all([loadInventory(), refreshCatalog()]);
      setNotice("Inventario actualizado.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function submitOrder(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api("/orders", {
        method: "POST",
        body: JSON.stringify({
          ...checkout,
          items: cartItems.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        }),
      });
      setCart({});
      setCheckout(initialCheckout);
      setCheckoutOpen(false);
      setCartOpen(false);
      await refreshCatalog();
      setNotice(`¡Pedido recibido! Número de pedido: ${result.orderId.slice(0, 8).toUpperCase()}.`);
    } catch (error) {
      setNotice(error.message);
      await refreshCatalog();
    } finally {
      setBusy(false);
    }
  }

  function respondToChat(rawText) {
    const text = rawText.trim();
    if (!text) return;
    const normalized = text.toLocaleLowerCase("es");
    setMessages((current) => [...current, { from: "user", text }]);
    setChatInput("");

    let response;
    if (/(sede|tienda|direccion|dirección)/.test(normalized)) {
      response = branches.length
        ? `Tenemos estas sedes: ${branches.map((branch) => branch.name).join(", ")}. Al hacer el pedido puedes elegir recojo en una sede o delivery.`
        : "Puedes elegir recojo en sede o delivery al finalizar tu pedido.";
    } else if (/(pedido|pedir|comprar|carrito|agregar|agrega|quiero)/.test(normalized) && !products.some((product) => normalized.includes(product.name.toLocaleLowerCase("es")))) {
      setChatOpen(false);
      setCartOpen(true);
      response = "¡Claro! Abre el catálogo y agrega los productos que necesitas. Desde el carrito puedes elegir recojo o delivery y enviar el pedido.";
    } else {
      const match = products.find((product) =>
        normalized.includes(product.name.toLocaleLowerCase("es"))
        || normalized.includes(product.brand.toLocaleLowerCase("es")),
      );
      if (match) {
        const stockDetails = branches.map((branch) => `${branch.name}: ${match.stock_by_branch[branch.id] || 0}`).join(" · ");
        const wantsOrder = /(pedido|pedir|comprar|agregar|agrega|quiero)/.test(normalized);
        if (wantsOrder && match.stockTotal > 0) {
          setCart((current) => ({ ...current, [match.id]: Math.min((current[match.id] || 0) + 1, match.stockTotal) }));
          response = `${match.name} se agregó a tu carrito. Cuesta ${money.format(match.price)}. ${stockDetails}. Abre el carrito para completar tu pedido.`;
        } else {
          response = `${match.name}: ${match.description} Marca ${match.brand}; ${money.format(match.price)}. ${stockDetails}.`;
        }
      } else {
        response = "Puedo ayudarte a consultar productos, marcas, precios y existencias. También puedes escribir el nombre de un producto o abrir el carrito para terminar tu pedido.";
      }
    }
    setMessages((current) => [...current, { from: "bot", text: response }]);
  }

  const inventoryRows = useMemo(() => inventory.filter((row) => {
    const matchesBranch = inventoryBranch === "all" || row.branch_id === inventoryBranch;
    const matchesSearch = `${row.name} ${row.brand}`.toLocaleLowerCase("es").includes(inventorySearch.trim().toLocaleLowerCase("es"));
    return matchesBranch && matchesSearch;
  }), [inventory, inventoryBranch, inventorySearch]);
  const canEditInventory = inventoryBranch !== "all";
  const visibleStaffProducts = useMemo(() => staffProducts.filter((product) =>
    `${product.sku ?? ""} ${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase("es").includes(productSearch.trim().toLocaleLowerCase("es")),
  ), [staffProducts, productSearch]);
  const visibleStaffOrders = useMemo(() => staffOrders.filter((order) => {
    const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;
    const searchable = [
      order.id,
      order.customer_name,
      order.customer_phone,
      order.customer_email ?? "",
      order.delivery_district ?? "",
      ...order.items.map((item) => item.name),
    ].join(" ").toLocaleLowerCase("es");
    const matchesSearch = searchable.includes(orderSearch.trim().toLocaleLowerCase("es"));
    return matchesStatus && matchesSearch;
  }), [staffOrders, orderSearch, orderStatusFilter]);

  if (loadError) {
    return <main className="load-error"><h1>No pudimos cargar la tienda</h1><p>{loadError}</p><button className="button primary" onClick={() => window.location.reload()}>Volver a intentar</button></main>;
  }

  return (
    <div className={`app-shell${darkMode ? " dark-theme" : ""}`}>
      <div className="announcement"><span>TODO PARA UN HOGAR IMPECABLE</span><span>Recojo en sede o delivery · Tú eliges</span></div>
      <header className="site-header">
        <button className="brand" onClick={() => setPage("shop")} aria-label="El Príncipe, inicio">
          <span className="brand-crown">♛</span><span className="brand-name">el príncipe<small>HOGAR & LIMPIEZA</small></span>
        </button>
        {page === "shop" && <label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="¿Qué necesitas para tu hogar?" aria-label="Buscar productos" /></label>}
        <div className="header-actions">
          {account ? <span className="account-name">Hola, {account.name.split(" ")[0]}</span> : <button className="text-button" onClick={() => openAuth("customer", "login")}>Ingresar</button>}
          {account && <button className="text-button logout-button" onClick={signOut}>Salir</button>}
          <button className="theme-toggle" onClick={() => setDarkMode((current) => !current)} aria-label={darkMode ? "Cambiar a tema claro" : "Cambiar a tema oscuro"} aria-pressed={darkMode}>{darkMode ? "☀" : "☾"}</button>
          <button className="staff-link" onClick={openStaff}>Administración</button>
          {page === "shop" && <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${cartCount} productos`}>🛒<span>Carrito</span><b>{cartCount}</b></button>}
        </div>
      </header>

      {page === "shop" ? (
        <main>
          <section className="hero">
            <div className="hero-copy"><span className="eyebrow">TU HOGAR, EN BUENAS MANOS</span><h1>Un hogar limpio<br />se siente <em>distinto.</em></h1><p>Encuentra tus esenciales de limpieza y hogar favoritos. Lo que buscas, más cerca de ti.</p><button className="button primary" onClick={() => document.querySelector("#catalogo")?.scrollIntoView({ behavior: "smooth" })}>Descubrir productos <span>→</span></button><div className="hero-trust">✓ Inventario compartido en nuestras {branches.length || 3} sedes</div></div>
            <div className="hero-illustration" aria-hidden="true"><div className="hero-orb" /><div className="hero-product hero-bottle"><span>PRÍNCIPE</span><small>FRESCURA PARA TU HOGAR</small></div><div className="hero-product hero-spray"><span>HOGAR+</span></div><span className="hero-sparkle">✳</span></div>
          </section>
          <section className="benefit-row"><article><span>⌂</span><div><strong>Compra sin complicaciones</strong><small>Haz tu pedido en pocos pasos</small></div></article><article><span>◎</span><div><strong>3 sedes, un solo catálogo</strong><small>Más productos para elegir</small></div></article><article><span>✦</span><div><strong>¿Tienes dudas?</strong><small>Estamos aquí para ayudarte</small></div></article></section>
          <section className="catalog" id="catalogo">
            <div className="section-heading"><div><span className="eyebrow">CUIDAMOS CADA RINCÓN</span><h2>Lo esencial para tu hogar<span>.</span></h2></div><span className="result-count">{loading ? "Cargando catálogo…" : `${filteredProducts.length} productos`}</span></div>
            <div className="filters">
              <label>Marca<select value={brand} onChange={(event) => setBrand(event.target.value)}><option value="all">Todas las marcas</option>{brands.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Stock visible en<select value={branchView} onChange={(event) => setBranchView(event.target.value)}><option value="all">Todas las sedes</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
              <label>Ordenar<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Destacados</option><option value="price-asc">Precio: menor a mayor</option><option value="price-desc">Precio: mayor a menor</option></select></label>
              <div className="view-toggle" role="group" aria-label="Vista de productos"><button className={viewMode === "grid" ? "active" : ""} type="button" onClick={() => setViewMode("grid")} aria-label="Ver productos en cuadrícula" aria-pressed={viewMode === "grid"}>▦</button><button className={viewMode === "list" ? "active" : ""} type="button" onClick={() => setViewMode("list")} aria-label="Ver productos en lista" aria-pressed={viewMode === "list"}>☰</button></div>
            </div>
            {loading ? <div className="empty-results">Cargando productos…</div> : filteredProducts.length ? <div className={`product-grid${viewMode === "list" ? " list-view" : ""}`}>
              {filteredProducts.map((product) => {
                const stock = availableStock(product);
                return <article className={`product-card${stock === 0 ? " out-of-stock" : ""}`} key={product.id}>
                  <div className="product-art" style={{ "--product-color": product.color }}>{product.image_url ? <img className="product-image" src={product.image_url} alt={product.name} /> : <span className="product-symbol">{product.category === "Cocina" ? "✦" : product.category === "Baño" ? "◈" : "✧"}</span>}{product.tag && <span className="product-tag">{product.tag}</span>}</div>
                  <div className="product-content"><span className="product-brand">{product.brand}</span><h3>{product.name}</h3><p className="product-description">{product.description}</p><div className="product-meta"><strong>{money.format(product.price)}</strong><span className={stock ? "stock-label" : "stock-label sold-out"}>{stock ? `${stock} disponibles` : "Agotado"}</span></div><div className="product-actions"><button className="add-button" onClick={() => addToCart(product)} disabled={stock === 0} aria-label={stock === 0 ? `${product.name} agotado` : `Agregar ${product.name} al carrito`}>🛒 <span>Agregar</span></button><button className="details-button" onClick={() => { setChatOpen(true); respondToChat(product.name); }} aria-label={`Consultar ${product.name}`}>＋</button></div></div>
                </article>;
              })}
            </div> : <div className="empty-results"><strong>No encontramos productos</strong><p>Prueba otra búsqueda o marca.</p></div>}
          </section>
          <section className="branch-note"><span>✳</span><p><strong>Un catálogo, tres tiendas.</strong> Consulta productos de todas nuestras sedes y elige recojo o delivery al hacer tu pedido.</p></section>
        </main>
      ) : (
        <main className="staff-page">
          <div className="staff-toolbar"><button className="text-button" onClick={() => setPage("shop")}>← Volver a la tienda</button><span className="staff-badge">● ADMINISTRACIÓN</span></div>
          {account?.role === "employee" ? <>
            <div className="staff-tabs" role="tablist" aria-label="Administración de tienda">
              <button type="button" role="tab" aria-selected={staffTab === "orders"} className={staffTab === "orders" ? "active" : ""} onClick={() => setStaffTab("orders")}>Pedidos · CRM ({staffOrders.length})</button>
              <button type="button" role="tab" aria-selected={staffTab === "inventory"} className={staffTab === "inventory" ? "active" : ""} onClick={() => setStaffTab("inventory")}>Inventario por sede</button>
              <button type="button" role="tab" aria-selected={staffTab === "products"} className={staffTab === "products" ? "active" : ""} onClick={() => setStaffTab("products")}>Productos ({staffProducts.length})</button>
            </div>
            {staffTab === "orders" ? <>
              <div className="staff-heading"><div><span className="eyebrow">RELACIÓN CON CLIENTES</span><h1>Pedidos de clientes<span>.</span></h1><p>Consulta los productos solicitados, datos de contacto y estado de cada pedido.</p></div><button className="save-button" onClick={loadStaffOrders}>Actualizar pedidos</button></div>
              <div className="crm-summary">
                <article><span>Pedidos recientes</span><strong>{staffOrders.length}</strong></article>
                <article><span>Pendientes recientes</span><strong>{staffOrders.filter((order) => order.status === "pending").length}</strong></article>
                <article><span>En preparación</span><strong>{staffOrders.filter((order) => order.status === "preparing").length}</strong></article>
                <article><span>Completados recientes</span><strong>{staffOrders.filter((order) => order.status === "completed").length}</strong></article>
              </div>
              <div className="inventory-card">
                <div className="inventory-tools crm-tools">
                  <strong>{visibleStaffOrders.length} pedidos mostrados · últimos 200</strong>
                  <div><select aria-label="Filtrar pedidos por estado" value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}><option value="all">Todos los estados</option>{Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><input value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Buscar cliente, teléfono o producto" aria-label="Buscar pedidos" /></div>
                </div>
                <div className="crm-orders">
                  {visibleStaffOrders.map((order) => {
                    const editedStatus = orderStatusEdits[order.id] ?? order.status;
                    const createdAt = new Date(order.created_at);
                    return <article className="crm-order" key={order.id}>
                      <div className="crm-order-heading">
                        <div><span className="eyebrow">PEDIDO #{order.id.slice(0, 8).toUpperCase()}</span><strong>{createdAt.toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })}</strong></div>
                        <span className={`product-status ${order.status === "completed" ? "enabled" : order.status === "cancelled" ? "disabled" : "pending"}`}>{orderStatusLabels[order.status] ?? order.status}</span>
                      </div>
                      <div className="crm-order-columns">
                        <section><h3>Cliente</h3><strong>{order.customer_name}</strong><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>{order.customer_email && <a href={`mailto:${order.customer_email}`}>{order.customer_email}</a>}</section>
                        <section><h3>Entrega</h3><strong>{order.fulfillment === "pickup" ? "Recojo en sede" : "Delivery"}</strong>{order.fulfillment === "pickup" ? <span>{order.pickup_branch_name}</span> : <><span>{order.delivery_address}, {order.delivery_district}</span>{order.delivery_reference && <small>Referencia: {order.delivery_reference}</small>}</>}</section>
                        <section className="crm-order-total"><h3>Total</h3><strong>{money.format(order.total)}</strong></section>
                      </div>
                      <div className="crm-order-items"><h3>Productos solicitados</h3><ul>{order.items.map((item) => <li key={`${order.id}-${item.productId}`}><span>{item.quantity} × {item.name}</span><strong>{money.format(item.quantity * item.unitPrice)}</strong>{item.allocations.length > 0 && <small>{item.allocations.map((allocation) => `${allocation.branchName}: ${allocation.quantity}`).join(" · ")}</small>}</li>)}</ul></div>
                      <div className="crm-order-actions"><label>Estado<select value={editedStatus} disabled={order.status === "completed" || order.status === "cancelled"} onChange={(event) => setOrderStatusEdits((current) => ({ ...current, [order.id]: event.target.value }))}>{Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button className="save-button" disabled={editedStatus === order.status || orderStatusBusy === order.id || order.status === "completed" || order.status === "cancelled"} onClick={() => saveOrderStatus(order)}>{orderStatusBusy === order.id ? "Guardando…" : "Actualizar estado"}</button></div>
                    </article>;
                  })}
                  {!visibleStaffOrders.length && <div className="empty-results"><strong>No encontramos pedidos</strong><p>Prueba cambiar el filtro o la búsqueda.</p></div>}
                </div>
              </div>
            </> : staffTab === "inventory" ? <>
              <div className="staff-heading"><div><span className="eyebrow">GESTIÓN DE SUCURSALES</span><h1>Inventario de tienda<span>.</span></h1><p>{canEditInventory ? "Actualiza las existencias de esta sede. Los cambios se reflejan en el catálogo." : "La vista general es de solo lectura. Selecciona una sede para editar sus existencias."}</p></div><label>Sede de inventario<select value={inventoryBranch} onChange={(event) => setInventoryBranch(event.target.value)}><option value="all">Vista general · 3 sedes</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label></div>
              <div className="inventory-card"><div className="inventory-tools"><strong>{inventoryRows.length} registros de inventario</strong><input value={inventorySearch} onChange={(event) => setInventorySearch(event.target.value)} placeholder="Buscar producto o marca" aria-label="Buscar inventario" /></div><div className="table-scroll"><table><thead><tr><th>PRODUCTO</th><th>MARCA</th><th>SEDE</th><th>PRECIO</th><th>UNIDADES</th><th>ACCIÓN</th></tr></thead><tbody>
                {inventoryRows.map((row) => { const key = `${row.product_id}:${row.branch_id}`; const dirty = stockEdits[key] !== undefined; return <tr key={key}><td><strong>{row.name}</strong></td><td>{row.brand}</td><td>{row.branch_name}</td><td>{money.format(Number(row.price))}</td><td><input className="stock-input" type="number" min="0" max="1000000" step="1" value={canEditInventory ? stockEdits[key] ?? row.quantity : row.quantity} disabled={!canEditInventory} onChange={(event) => setStockEdits((current) => ({ ...current, [key]: event.target.value }))} aria-label={`Unidades de ${row.name} en ${row.branch_name}`} /></td><td><button className="save-button" disabled={!canEditInventory || !dirty} onClick={() => saveStock(row)}>Guardar</button></td></tr>; })}
              </tbody></table></div></div>
            </> : staffTab === "products" ? <>
              <div className="staff-heading product-management-heading"><div><span className="eyebrow">CATÁLOGO DE LA TIENDA</span><h1>Administrar productos<span>.</span></h1><p>Edita el catálogo y administra existencias por sede.</p></div><button className="button primary" onClick={() => openProductForm()}>＋ Agregar producto</button></div>
              <section className="stock-transfer">
                <div className="stock-transfer-heading"><div><strong>Importar o exportar inventario</strong><p>Elige una sede: la importación reemplaza solo sus existencias. Los datos del producto y el precio se actualizan para el catálogo general.</p></div><label>Sede<select value={productBranchId} onChange={(event) => { setProductBranchId(event.target.value); setStockFile(null); setStockPreview(null); setStockImportError(""); }}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label></div>
                <div className="stock-transfer-actions">
                  <a className="save-button" href="/api/staff/products/template" download="plantilla-stock.xlsx">Descargar ejemplo Excel</a>
                  <a className="save-button" href={productBranchId ? `/api/staff/products/export?branchId=${encodeURIComponent(productBranchId)}` : undefined} aria-disabled={!productBranchId} download>Exportar sede</a>
                  <label className="file-picker">Elegir archivo .xlsx<input ref={stockFileInput} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={previewStockImport} disabled={!productBranchId || importBusy} /></label>
                  {importBusy && <span className="import-progress">{stockPreview ? "Importando…" : "Revisando archivo…"}</span>}
                </div>
                {stockFile && <p className="selected-file">Archivo: {stockFile.name}</p>}
                {stockImportError && <p className="import-error" role="alert">{stockImportError}</p>}
                {stockPreview && <div className="import-preview">
                  <div className="import-preview-heading"><strong>Vista previa · {stockPreview.branch.name}</strong><span>{stockPreview.rows} filas · {stockPreview.creates} nuevos · {stockPreview.updates} existentes</span></div>
                  <p>Se reemplazará el stock de esta sede. En los productos existentes se actualizarán nombre, unidad y precio; el costo solo si viene informado. Las demás sedes conservarán su stock.</p>
                  <div className="table-scroll"><table><thead><tr><th>CÓDIGO</th><th>PRODUCTO</th><th>STOCK ACTUAL</th><th>STOCK DEL ARCHIVO</th></tr></thead><tbody>{stockPreview.preview.map((row) => <tr key={row.sku}><td>{row.sku}</td><td>{row.name}</td><td>{row.currentStock ?? "Nuevo"}</td><td>{row.importedStock}</td></tr>)}</tbody></table></div>
                  {stockPreview.previewTruncated && <small>Mostrando las primeras 10 filas.</small>}
                  <button className="button primary" type="button" onClick={confirmStockImport} disabled={importBusy}>Confirmar importación</button>
                </div>}
                <details className="stock-format"><summary>Ver formato requerido y ejemplo</summary><p>La primera hoja debe incluir estas columnas (el orden puede variar). La columna index es opcional; el código identifica el producto.</p><div className="table-scroll"><table><thead><tr>{["index (opcional)", "CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"].map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody><tr><td>1</td><td>COD-001</td><td>UND</td><td>Ejemplo de producto</td><td>5.50</td><td>8.90</td><td>20</td></tr><tr><td>2</td><td>COD-002</td><td>LITRO</td><td>Otro producto</td><td></td><td>12.00</td><td>0</td></tr></tbody></table></div></details>
              </section>
              <div className="inventory-card"><div className="inventory-tools"><strong>{visibleStaffProducts.length} productos</strong><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar por código, nombre, marca o categoría" aria-label="Buscar productos" /></div><div className="table-scroll"><table><thead><tr><th>PRODUCTO / CÓDIGO</th><th>MARCA</th><th>CATEGORÍA</th><th>PRECIO</th><th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>
                {visibleStaffProducts.map((product) => <tr key={product.id}><td><div className="staff-product-cell">{product.image_url ? <img src={product.image_url} alt="" /> : <span aria-hidden="true">✧</span>}<div><small>{product.sku || "Sin código"}</small><strong>{product.name}</strong></div></div></td><td>{product.brand}</td><td>{product.category}</td><td>{money.format(product.price)}</td><td><span className={`product-status ${product.active ? "enabled" : "disabled"}`}>{product.active ? "Activo" : "Retirado"}</span></td><td className="product-row-actions"><button className="save-button" onClick={() => openProductForm(product)}>Editar</button><button className={product.active ? "disable-button" : "save-button"} onClick={() => toggleProductStatus(product)}>{product.active ? "Retirar de tienda" : "Publicar"}</button></td></tr>)}
              </tbody></table></div></div>
            </> : null}
            {productFormOpen && <div className="overlay modal-overlay"><form className="modal product-modal" onSubmit={submitProduct}><button type="button" className="close-button modal-x" onClick={() => setProductFormOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">CATÁLOGO DE LA TIENDA</span><h2>{editingProductId ? "Editar producto" : "Agregar producto"}<span>.</span></h2><p>{editingProductId ? "Los cambios se verán en el catálogo del cliente; las existencias no se modificarán." : "El producto se creará en la sede y con el stock inicial que indiques."}</p>
              <label>Código del producto<input required maxLength="80" value={productForm.sku} onChange={(event) => setProductForm({ ...productForm, sku: event.target.value })} /></label>
              <label>Unidad de medida<input required maxLength="20" value={productForm.unit} onChange={(event) => setProductForm({ ...productForm, unit: event.target.value })} placeholder="UND, LITRO, KG…" /></label>
              <label>Nombre<input required minLength="2" maxLength="100" value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} /></label>
              <label>Marca<input required minLength="2" maxLength="60" value={productForm.brand} onChange={(event) => setProductForm({ ...productForm, brand: event.target.value })} /></label>
              <label>Categoría<select required value={productForm.category} onChange={(event) => setProductForm({ ...productForm, category: event.target.value })}>{["Limpieza", "Cocina", "Baño", "Organización", "Cuidado del hogar"].map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Costo (S/, opcional)<input type="number" min="0" max="999999.99" step="0.01" value={productForm.cost} onChange={(event) => setProductForm({ ...productForm, cost: event.target.value })} /></label>
              <label>Precio (S/)<input required type="number" min="0" max="999999.99" step="0.01" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></label>
              <label>Descripción<textarea maxLength="500" rows="3" value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></label>
              <label>Etiqueta (opcional)<input maxLength="40" value={productForm.tag} onChange={(event) => setProductForm({ ...productForm, tag: event.target.value })} placeholder="Ej. NUEVO" /></label>
              <label>Color del producto<input type="color" value={productForm.color} onChange={(event) => setProductForm({ ...productForm, color: event.target.value })} /></label>
              {editingProductId ? <p className="image-current">{productForm.image_url ? "Este producto ya tiene una imagen. Elige otra para reemplazarla." : "Puedes agregar una imagen para mostrar el producto en la tienda."}</p> : <><label>Sede del inventario<select required value={productBranchId} onChange={(event) => setProductBranchId(event.target.value)}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Stock inicial<input required type="number" min="0" max="10000000" step="1" value={productForm.initialStock} onChange={(event) => setProductForm({ ...productForm, initialStock: event.target.value })} /></label></>}
              <label>Imagen (JPG, PNG o WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProductImageFile(event.target.files?.[0] ?? null)} /></label>
              {productImageFile && <small className="selected-file">Imagen seleccionada: {productImageFile.name}</small>}
              <div className="product-form-actions"><button type="button" className="text-button" onClick={() => setProductFormOpen(false)}>Cancelar</button><button className="button primary" disabled={busy}>{busy ? "Guardando…" : editingProductId ? "Guardar cambios" : "Crear producto"}</button></div>
            </form></div>}
          </> : <div className="staff-locked"><span>♛</span><h1>Acceso para el personal</h1><p>Inicia sesión para consultar y actualizar el inventario de las sedes.</p><button className="button primary" onClick={() => openAuth("employee")}>Iniciar sesión de personal</button></div>}
        </main>
      )}

      <footer className="site-footer"><span className="brand-name">el príncipe<small>HOGAR & LIMPIEZA</small></span><span>Hecho para que tu hogar se sienta bien.</span><span>© {new Date().getFullYear()} El Príncipe</span></footer>

      {cartOpen && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}><aside className="side-panel cart-panel" aria-label="Tu carrito"><div className="panel-heading"><div><span className="eyebrow">TU COMPRA</span><h2>Mi carrito ({cartCount})</h2></div><button className="close-button" onClick={() => setCartOpen(false)} aria-label="Cerrar carrito">×</button></div>
        {cartItems.length ? <><div className="cart-lines">{cartItems.map(({ product, quantity }) => <article className="cart-line" key={product.id}><div className="cart-product-icon">✧</div><div className="cart-line-info"><strong>{product.name}</strong><small>{money.format(product.price)} · {product.stockTotal} disponibles</small><div className="quantity-control"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Quitar una unidad de ${product.name}`}>−</button><span>{quantity}</span><button onClick={() => changeQuantity(product.id, 1)} disabled={quantity >= product.stockTotal} aria-label={`Agregar una unidad de ${product.name}`}>+</button></div></div><strong>{money.format(product.price * quantity)}</strong></article>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{money.format(cartTotal)}</strong></div><p>El costo del delivery se confirma al coordinar el pedido.</p><button className="button primary full-width" onClick={() => { setCheckout((current) => ({ ...current, name: current.name || (account?.role === "customer" ? account.name : "") })); setCheckoutOpen(true); }}>Continuar con mi pedido →</button></div></> : <div className="empty-cart"><span>🛒</span><strong>Tu carrito está esperando</strong><p>Agrega tus productos favoritos y los verás aquí.</p><button className="button primary" onClick={() => setCartOpen(false)}>Ver productos</button></div>}</aside></div>}

      {checkoutOpen && <div className="overlay modal-overlay"><form className="modal checkout-modal" onSubmit={submitOrder}><button type="button" className="close-button modal-x" onClick={() => setCheckoutOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">UN ÚLTIMO PASO</span><h2>Prepara tu pedido<span>.</span></h2><p>Déjanos tus datos y te contactaremos para coordinarlo.</p><label>Tu nombre<input required minLength="2" maxLength="70" value={checkout.name} onChange={(event) => setCheckout({ ...checkout, name: event.target.value })} autoComplete="name" /></label><label>Teléfono o WhatsApp<input required minLength="7" maxLength="24" type="tel" value={checkout.phone} onChange={(event) => setCheckout({ ...checkout, phone: event.target.value })} autoComplete="tel" /></label><label>Forma de entrega<select value={checkout.fulfillment} onChange={(event) => setCheckout({ ...checkout, fulfillment: event.target.value })}><option value="pickup">Recojo en sede</option><option value="delivery">Delivery a domicilio</option></select></label>{checkout.fulfillment === "pickup" ? <label>¿Dónde quieres recogerlo?<select required value={checkout.branchId} onChange={(event) => setCheckout({ ...checkout, branchId: event.target.value })}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label> : <><label>Dirección de entrega<input required minLength="5" maxLength="120" value={checkout.address} onChange={(event) => setCheckout({ ...checkout, address: event.target.value })} autoComplete="street-address" /></label><label>Distrito o zona<input required minLength="2" maxLength="70" value={checkout.district} onChange={(event) => setCheckout({ ...checkout, district: event.target.value })} /></label><label>Referencia (opcional)<input maxLength="120" value={checkout.reference} onChange={(event) => setCheckout({ ...checkout, reference: event.target.value })} /></label><small>La cobertura y el costo del delivery se confirmarán al coordinar tu pedido.</small></>}<div className="order-total"><span>Total estimado</span><strong>{money.format(cartTotal)}</strong></div><button className="button primary full-width" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud de pedido →"}</button><small>Este prototipo no procesa pagos.</small></form></div>}

      {authOpen && <div className="overlay modal-overlay"><form className="modal auth-modal" onSubmit={submitAuth}><button type="button" className="close-button modal-x" onClick={() => setAuthOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">{authMode === "customer" ? "TU CUENTA" : "ACCESO DE PERSONAL"}</span><h2>{authMode === "customer" ? customerAuthAction === "register" ? "Crear cuenta" : "Bienvenido de nuevo" : "Iniciar sesión"}<span>.</span></h2><p>{authMode === "customer" ? "El registro es opcional; también puedes comprar como invitado." : "El personal de tienda debe iniciar sesión para gestionar inventario."}</p>{authMode === "customer" && customerAuthAction === "register" && <label>Nombre<input required minLength="2" maxLength="70" value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" /></label>}<label>Correo electrónico<input required type="email" maxLength="254" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" /></label><label>Contraseña<input required type="password" minLength="12" maxLength="72" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "customer" && customerAuthAction === "register" ? "new-password" : "current-password"} /><small>Usa al menos 12 caracteres.</small></label><button className="button primary full-width" disabled={busy}>{busy ? "Un momento…" : authMode === "customer" && customerAuthAction === "register" ? "Crear cuenta" : "Entrar"}</button>{authMode === "customer" && <button type="button" className="text-button modal-switch" onClick={() => { setCustomerAuthAction((current) => current === "register" ? "login" : "register"); setAuthPassword(""); }}>{customerAuthAction === "register" ? "¿Ya tienes cuenta? Inicia sesión" : "¿Aún no tienes cuenta? Regístrate"}</button>}{authMode === "customer" && <button type="button" className="text-button modal-switch" onClick={() => openAuth("employee")}>¿Eres parte del personal? Inicia sesión</button>}</form></div>}

      {chatOpen && <section className="chat-panel" aria-label="Asistente de El Príncipe"><div className="chat-header"><span className="chat-avatar">♛</span><div><strong>Asistente Príncipe</strong><small>Te ayudamos a comprar</small></div><button onClick={() => setChatOpen(false)} aria-label="Cerrar chat">×</button></div><div className="chat-messages" aria-live="polite">{messages.map((message, index) => <p className={`chat-message ${message.from}`} key={`${index}-${message.text}`}>{message.text}</p>)}<div className="quick-replies"><button onClick={() => respondToChat("¿Qué productos tienen?")}>Ver productos</button><button onClick={() => respondToChat("¿En qué sedes atienden?")}>Consultar sedes</button><button onClick={() => { setChatOpen(false); setCartOpen(true); }}>Hacer un pedido</button></div></div><form className="chat-form" onSubmit={(event) => { event.preventDefault(); respondToChat(chatInput); }}><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Pregunta por un producto…" aria-label="Escribe tu mensaje" /><button aria-label="Enviar mensaje">↑</button></form></section>}
      {!chatOpen && <button className="chat-launcher" onClick={() => setChatOpen(true)} aria-label="Abrir chat de ayuda"><span>✳</span>¿Te ayudamos?</button>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}

export default App;
