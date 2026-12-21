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
const mainChatChoices = [
  { label: "Ver productos", option: { type: "catalog" } },
  { label: "Consultar sedes", option: { type: "branches" } },
  { label: "Abrir carrito", option: { type: "open_cart" } },
  { label: "Hablar con personal", option: { type: "staff" } },
];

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

function readChatVisitorKey() {
  const stored = localStorage.getItem("elprincipe.chatVisitorKey");
  if (stored && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored)) {
    return stored;
  }
  const key = crypto.randomUUID();
  localStorage.setItem("elprincipe.chatVisitorKey", key);
  return key;
}

function appendUniqueMessages(current, incoming) {
  const known = new Set(current.map((message) => String(message.id)));
  return [...current, ...incoming.filter((message) => !known.has(String(message.id)))];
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
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [viewMode, setViewMode] = useState(() => localStorage.getItem("elprincipe.view") === "list" ? "list" : "grid");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("elprincipe.theme") === "dark");
  const [page, setPage] = useState("shop");
  const [inventory, setInventory] = useState([]);
  const [staffProducts, setStaffProducts] = useState([]);
  const [productImageFilter, setProductImageFilter] = useState("all");
  const [staffTab, setStaffTab] = useState("orders");
  const [staffOrders, setStaffOrders] = useState([]);
  const [staffConversations, setStaffConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [staffChatMessages, setStaffChatMessages] = useState([]);
  const [staffChatReply, setStaffChatReply] = useState("");
  const [staffChatBusy, setStaffChatBusy] = useState(false);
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
  const [checkoutAfterAuth, setCheckoutAfterAuth] = useState(false);
  const [checkout, setCheckout] = useState(initialCheckout);
  const [authOpen, setAuthOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [authMode, setAuthMode] = useState("customer");
  const [customerAuthAction, setCustomerAuthAction] = useState("register");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatChoices, setChatChoices] = useState(mainChatChoices);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatVisitorKey] = useState(readChatVisitorKey);
  const [messages, setMessages] = useState([]);
  const chatMessagesRef = useRef(null);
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
      .then(([, sessionResult]) => {
        setAccount(sessionResult.account);
      })
      .catch((error) => setLoadError(error.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const googleLinkResult = url.searchParams.get("googleLink");
    const notices = {
      linked: "Tu cuenta de Google quedó vinculada.",
      "already-linked": "Esta cuenta ya tiene una cuenta de Google vinculada.",
      conflict: "Esa cuenta de Google ya está vinculada a otra cuenta de El Príncipe.",
      cancelled: "Cancelaste la vinculación con Google.",
      invalid: "La solicitud de vinculación expiró o no es válida. Inténtalo nuevamente.",
      unavailable: "La vinculación con Google aún no está configurada.",
      failed: "No se pudo verificar tu cuenta de Google. Inténtalo nuevamente.",
    };
    if (googleLinkResult) {
      setNotice(notices[googleLinkResult] ?? "No se pudo completar la vinculación con Google.");
      url.searchParams.delete("googleLink");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!chatOpen || page !== "shop") return undefined;
    let active = true;
    const loadMessages = async () => {
      try {
        const after = messages.length ? messages[messages.length - 1].id : "0";
        const result = await api(`/chat/${chatVisitorKey}/messages?after=${encodeURIComponent(after)}`);
        if (!active || !result.messages.length) return;
        setMessages((current) => appendUniqueMessages(current, result.messages));
      } catch (error) {
        if (active) setNotice(error.message);
      }
    };
    loadMessages();
    const timer = window.setInterval(loadMessages, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [chatOpen, chatVisitorKey, page, messages]);

  useEffect(() => {
    if (chatMessagesRef.current) chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
  }, [messages, chatOpen]);

  useEffect(() => {
    if (page !== "staff" || staffTab !== "chats" || account?.role !== "employee") return undefined;
    let active = true;
    const refreshConversations = async () => {
      try {
        const result = await api("/staff/chats");
        if (!active) return;
        setStaffConversations(result.conversations);
        setActiveConversationId((current) => current || result.conversations[0]?.id || "");
      } catch (error) {
        if (active) setNotice(error.message);
      }
    };
    refreshConversations();
    const timer = window.setInterval(refreshConversations, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [page, staffTab, account?.role]);

  useEffect(() => {
    if (page !== "staff" || staffTab !== "chats" || account?.role !== "employee" || !activeConversationId) return undefined;
    let active = true;
    const loadMessages = async () => {
      try {
        const result = await api(`/staff/chats/${activeConversationId}/messages`);
        if (!active) return;
        setStaffChatMessages((current) => appendUniqueMessages(current, result.messages));
      } catch (error) {
        if (active) setNotice(error.message);
      }
    };
    loadMessages();
    const timer = window.setInterval(loadMessages, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [page, staffTab, account, activeConversationId]);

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

  useEffect(() => {
    if (!selectedProductId) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedProductId(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedProductId]);

  const brands = useMemo(() => [...new Set(products.map((product) => product.brand))].sort((a, b) => a.localeCompare(b, "es")), [products]);
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    const result = products.filter((product) => {
      const matchesSearch = !query || `${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase("es").includes(query);
      const matchesBrand = brand === "all" || product.brand === brand;
      const matchesBranch = branchView === "all" || !product.branch_id || product.branch_id === branchView;
      return matchesSearch && matchesBrand && matchesBranch;
    });
    if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result.sort((a, b) => b.price - a.price);
    return result;
  }, [products, search, brand, branchView, sort]);

  const cartItems = useMemo(
    () => Object.entries(cart)
      .map(([productId, quantity]) => ({ product: products.find((item) => item.id === productId), quantity }))
      .filter((item) => item.product && Number.isInteger(item.quantity) && item.quantity > 0),
    [cart, products],
  );
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const selectedProduct = products.find((product) => product.id === selectedProductId) ?? null;
  const selectedProductStock = selectedProduct ? availableStock(selectedProduct) : 0;
  const activeStaffConversation = staffConversations.find((conversation) => conversation.id === activeConversationId) ?? null;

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

  function continueToCheckout() {
    if (account?.role === "customer") {
      setCheckout((current) => ({ ...current, name: current.name || account.name }));
      setCheckoutOpen(true);
      return;
    }
    setCheckoutAfterAuth(true);
    openAuth("customer", "register");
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
      if (checkoutAfterAuth && result.account.role === "customer") {
        setCheckoutAfterAuth(false);
        setCartOpen(false);
        setCheckoutOpen(true);
        setCheckout((current) => ({ ...current, name: current.name || result.account.name }));
      } else {
        if (checkoutAfterAuth) setCheckoutAfterAuth(false);
        setNotice(result.account.role === "employee" ? "Sesión de personal iniciada." : "Tu cuenta está lista.");
      }
      if (result.account.role === "employee" && page === "staff") {
        await Promise.all([loadInventory(), loadStaffProducts(), loadStaffOrders(), loadStaffChats()]);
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
      setAccountSettingsOpen(false);
      setNotice("Cerraste sesión.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function openStaff() {
    setPage("staff");
    if (account?.role === "employee") {
      await Promise.all([loadInventory(), loadStaffProducts(), loadStaffOrders(), loadStaffChats()]);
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

  async function loadStaffChats() {
    try {
      const result = await api("/staff/chats");
      setStaffConversations(result.conversations);
      setActiveConversationId((current) => current || result.conversations[0]?.id || "");
    } catch (error) {
      if (error.message.includes("Inicia sesión")) openAuth("employee");
      else setNotice(error.message);
    }
  }

  async function selectStaffConversation(conversationId) {
    setActiveConversationId(conversationId);
    setStaffChatMessages([]);
    try {
      const result = await api(`/staff/chats/${conversationId}/messages`);
      setStaffChatMessages(result.messages);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function sendStaffChatReply(event) {
    event.preventDefault();
    const text = staffChatReply.trim();
    if (!text || !activeConversationId) return;
    setStaffChatBusy(true);
    try {
      const result = await api(`/staff/chats/${activeConversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      setStaffChatMessages((current) => appendUniqueMessages(current, [result.message]));
      setStaffChatReply("");
      await loadStaffChats();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setStaffChatBusy(false);
    }
  }

  async function updateChatStatus(conversation, status) {
    try {
      const result = await api(`/staff/chats/${conversation.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setStaffConversations((current) => current.map((item) =>
        item.id === conversation.id ? { ...item, status: result.conversation.status } : item,
      ));
      setNotice(status === "resolved" ? "Conversación marcada como atendida." : "Estado de conversación actualizado.");
    } catch (error) {
      setNotice(error.message);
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
      + "Los productos quedarán registrados para esa sede y se actualizará el stock de las filas incluidas. Los productos que no estén en el archivo y las otras sedes no se modificarán.",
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
    if (account?.role !== "customer") {
      setCheckoutOpen(false);
      setCheckoutAfterAuth(true);
      openAuth("customer", "register");
      return;
    }
    setBusy(true);
    try {
      if (checkout.fulfillment === "pickup" && cartItems.some(({ product }) =>
        product.branch_id && product.branch_id !== checkout.branchId,
      )) {
        throw new Error("Algunos productos pertenecen a otra sede. Selecciona la sede indicada en el catálogo o cambia a delivery.");
      }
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

  async function selectChatOption(option) {
    if (chatBusy) return;
    setChatBusy(true);
    try {
      const result = await api(`/chat/${chatVisitorKey}/messages`, {
        method: "POST",
        body: JSON.stringify({ option }),
      });
      setMessages((current) => appendUniqueMessages(current, result.messages));
      setChatChoices(result.choices?.length ? result.choices : mainChatChoices);
      if (result.action?.type === "add_to_cart") {
        const product = products.find((item) => item.id === result.action.productId);
        if (product) {
          setCart((current) => ({
            ...current,
            [product.id]: Math.min((current[product.id] || 0) + result.action.quantity, product.stockTotal, 99),
          }));
          setNotice(`${product.name} se agregó al carrito.`);
        }
      } else if (result.action?.type === "open_cart") {
        setChatOpen(false);
        setCartOpen(true);
      } else if (result.action?.type === "browse_catalog") {
        document.querySelector("#catalogo")?.scrollIntoView({ behavior: "smooth" });
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      setChatBusy(false);
    }
  }

  const inventoryRows = useMemo(() => inventory.filter((row) => {
    const matchesBranch = inventoryBranch === "all" || row.branch_id === inventoryBranch;
    const matchesSearch = `${row.name} ${row.brand}`.toLocaleLowerCase("es").includes(inventorySearch.trim().toLocaleLowerCase("es"));
    return matchesBranch && matchesSearch;
  }), [inventory, inventoryBranch, inventorySearch]);
  const canEditInventory = inventoryBranch !== "all";
  const productsWithoutImage = staffProducts.filter((product) => !product.image_url);
  const visibleStaffProducts = useMemo(() => staffProducts.filter((product) =>
    (productImageFilter === "all" || !product.image_url)
      && `${product.sku ?? ""} ${product.name} ${product.brand} ${product.category} ${product.branch_name ?? ""}`.toLocaleLowerCase("es").includes(productSearch.trim().toLocaleLowerCase("es")),
  ), [staffProducts, productSearch, productImageFilter]);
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
          {account ? <><span className="account-name">Hola, {account.name.split(" ")[0]}</span><button className="text-button" onClick={() => setAccountSettingsOpen(true)}>Mi cuenta</button></> : <button className="text-button" onClick={() => openAuth("customer", "login")}>Ingresar</button>}
          {account && <button className="text-button logout-button" onClick={signOut}>Salir</button>}
          <button className="theme-toggle" onClick={() => setDarkMode((current) => !current)} aria-label={darkMode ? "Cambiar a tema claro" : "Cambiar a tema oscuro"} aria-pressed={darkMode}>{darkMode ? "☀" : "☾"}</button>
          <button className="staff-link" onClick={openStaff}>Administración</button>
          {page === "shop" && <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${cartCount} productos`}>🛒<span>Carrito</span><b>{cartCount}</b></button>}
        </div>
      </header>

      {page === "shop" ? (
        <main>
          <section className="hero">
            <div className="hero-copy"><span className="eyebrow">TU HOGAR, EN BUENAS MANOS</span><h1>Un hogar limpio<br />se siente <em>distinto.</em></h1><p>Encuentra tus esenciales de limpieza y hogar favoritos. Lo que buscas, más cerca de ti.</p><button className="button primary" onClick={() => document.querySelector("#catalogo")?.scrollIntoView({ behavior: "smooth" })}>Descubrir productos <span>→</span></button><div className="hero-trust">✓ Inventario identificado por sede en nuestras {branches.length || 3} tiendas</div></div>
            <div className="hero-illustration" aria-hidden="true"><div className="hero-orb" /><div className="hero-product hero-bottle"><span>PRÍNCIPE</span><small>FRESCURA PARA TU HOGAR</small></div><div className="hero-product hero-spray"><span>HOGAR+</span></div><span className="hero-sparkle">✳</span></div>
          </section>
          <section className="benefit-row"><article><span>⌂</span><div><strong>Compra sin complicaciones</strong><small>Haz tu pedido en pocos pasos</small></div></article><article><span>◎</span><div><strong>3 sedes, un solo catálogo</strong><small>Stock identificado por tienda</small></div></article><article><span>✦</span><div><strong>¿Tienes dudas?</strong><small>Estamos aquí para ayudarte</small></div></article></section>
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
                  <button className="product-art" type="button" style={{ "--product-color": product.color }} onClick={() => setSelectedProductId(product.id)} aria-label={`Ver detalles de ${product.name}`}>{product.image_url ? <img className="product-image" src={product.image_url} alt="" /> : <span className="product-symbol">{product.category === "Cocina" ? "✦" : product.category === "Baño" ? "◈" : "✧"}</span>}{product.tag && <span className="product-tag">{product.tag}</span>}</button>
                  <div className="product-content"><span className="product-brand">{product.brand}</span>{product.branch_name && <small className="product-branch-label">Sede {product.branch_name}</small>}<h3><button className="product-title-button" type="button" onClick={() => setSelectedProductId(product.id)}>{product.name}</button></h3><p className="product-description">{product.description}</p><div className="product-meta"><strong>{money.format(product.price)}</strong><span className={stock ? "stock-label" : "stock-label sold-out"}>{stock ? `${stock} disponibles` : "Agotado"}</span></div><div className="product-actions"><button className="add-button" onClick={() => addToCart(product)} disabled={stock === 0} aria-label={stock === 0 ? `${product.name} agotado` : `Agregar ${product.name} al carrito`}>🛒 <span>Agregar</span></button><button className="details-button" onClick={() => setSelectedProductId(product.id)} aria-label={`Ver detalles de ${product.name}`}>＋</button></div></div>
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
              <button type="button" role="tab" aria-selected={staffTab === "chats"} className={staffTab === "chats" ? "active" : ""} onClick={() => { setStaffTab("chats"); loadStaffChats(); }}>Conversaciones ({staffConversations.filter((conversation) => conversation.status === "needs_staff").length})</button>
              <button type="button" role="tab" aria-selected={staffTab === "inventory"} className={staffTab === "inventory" ? "active" : ""} onClick={() => setStaffTab("inventory")}>Inventario por sede</button>
              <button type="button" role="tab" aria-selected={staffTab === "products"} className={staffTab === "products" ? "active" : ""} onClick={() => setStaffTab("products")}>Productos ({staffProducts.length})</button>
            </div>
            {staffTab === "chats" ? <>
              <div className="staff-heading"><div><span className="eyebrow">ATENCIÓN AL CLIENTE</span><h1>Conversaciones<span>.</span></h1><p>Consulta los mensajes del chatbot y responde directamente desde el panel.</p></div><button className="save-button" onClick={loadStaffChats}>Actualizar conversaciones</button></div>
              <div className="staff-chat-layout">
                <aside className="staff-chat-list" aria-label="Lista de conversaciones">
                  {staffConversations.map((conversation) => (
                    <button className={`staff-chat-preview${conversation.id === activeConversationId ? " active" : ""}`} key={conversation.id} onClick={() => selectStaffConversation(conversation.id)}>
                      <span className="staff-chat-preview-top"><strong>{conversation.customer_name}</strong><small>{conversation.status === "needs_staff" ? "Requiere atención" : conversation.status === "resolved" ? "Atendida" : "Abierta"}</small></span>
                      <span className="staff-chat-preview-message">{conversation.last_message}</span>
                      <span className="staff-chat-preview-date">{new Date(conversation.updated_at).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })}</span>
                    </button>
                  ))}
                  {!staffConversations.length && <div className="empty-results">Aún no hay conversaciones.</div>}
                </aside>
                <section className="staff-chat-thread" aria-label="Mensajes de la conversación">
                  {activeStaffConversation ? <>
                    <div className="staff-chat-thread-heading">
                      <div><strong>{activeStaffConversation.customer_name}</strong>{activeStaffConversation.customer_email && <small>{activeStaffConversation.customer_email}</small>}</div>
                      <button className="save-button" onClick={() => updateChatStatus(activeStaffConversation, activeStaffConversation.status === "resolved" ? "open" : "resolved")}>{activeStaffConversation.status === "resolved" ? "Reabrir" : "Marcar atendida"}</button>
                    </div>
                    <div className="staff-chat-messages">
                      {staffChatMessages.map((message) => <article className={`staff-chat-message ${message.sender}`} key={message.id}><strong>{message.sender === "customer" ? activeStaffConversation.customer_name : message.sender === "staff" ? "Personal" : "Asistente"}</strong><p>{message.body}</p><small>{new Date(message.created_at).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })}</small></article>)}
                      {!staffChatMessages.length && <div className="empty-results">Cargando mensajes…</div>}
                    </div>
                    <form className="staff-chat-reply" onSubmit={sendStaffChatReply}>
                      <input value={staffChatReply} onChange={(event) => setStaffChatReply(event.target.value)} maxLength={2000} placeholder="Escribe una respuesta para el cliente…" aria-label="Respuesta del personal" />
                      <button className="button primary" disabled={staffChatBusy || !staffChatReply.trim()}>{staffChatBusy ? "Enviando…" : "Responder"}</button>
                    </form>
                  </> : <div className="empty-results">Selecciona una conversación para ver los mensajes.</div>}
                </section>
              </div>
            </> : staffTab === "orders" ? <>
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
                <div className="stock-transfer-heading"><div><strong>Importar o exportar inventario</strong><p>Elige una sede para cargar o exportar únicamente sus productos y existencias. El mismo código puede registrarse en distintas sedes.</p></div><label>Sede<select value={productBranchId} onChange={(event) => { setProductBranchId(event.target.value); setStockFile(null); setStockPreview(null); setStockImportError(""); }}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label></div>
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
                  <p>Se actualizarán o crearán productos vinculados a esta sede y se establecerá el stock indicado en cada fila. Los productos omitidos y las demás sedes no se modificarán; el mismo código puede existir como producto independiente en otra sede.</p>
                  <div className="table-scroll"><table><thead><tr><th>CÓDIGO</th><th>PRODUCTO</th><th>STOCK ACTUAL</th><th>STOCK DEL ARCHIVO</th></tr></thead><tbody>{stockPreview.preview.map((row) => <tr key={row.sku}><td>{row.sku}</td><td>{row.name}</td><td>{row.currentStock ?? "Nuevo"}</td><td>{row.importedStock}</td></tr>)}</tbody></table></div>
                  {stockPreview.previewTruncated && <small>Mostrando las primeras 10 filas.</small>}
                  <button className="button primary" type="button" onClick={confirmStockImport} disabled={importBusy}>Confirmar importación</button>
                </div>}
                <details className="stock-format"><summary>Ver formato requerido y ejemplo</summary><p>La primera hoja debe incluir estas columnas (el orden puede variar). La columna index es opcional; el código identifica el producto dentro de la sede seleccionada.</p><div className="table-scroll"><table><thead><tr>{["index (opcional)", "CODIGO", "UNIDAD_MEDIDA", "NOMBRE_PRODUCTO", "COSTO_INC_IGV", "PRECIO_VENTA", "STOCK"].map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody><tr><td>1</td><td>COD-001</td><td>UND</td><td>Ejemplo de producto</td><td>5.50</td><td>8.90</td><td>20</td></tr><tr><td>2</td><td>COD-002</td><td>LITRO</td><td>Otro producto</td><td></td><td>12.00</td><td>0</td></tr></tbody></table></div></details>
              </section>
              <div className="product-image-filters" role="group" aria-label="Filtrar productos">
                <button type="button" className={productImageFilter === "all" ? "active" : ""} aria-pressed={productImageFilter === "all"} onClick={() => setProductImageFilter("all")}>Todos ({staffProducts.length})</button>
                <button type="button" className={productImageFilter === "missing" ? "active" : ""} aria-pressed={productImageFilter === "missing"} onClick={() => setProductImageFilter("missing")}>Sin imagen ({productsWithoutImage.length})</button>
              </div>
              <div className="inventory-card"><div className="inventory-tools"><strong>{visibleStaffProducts.length} productos</strong><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar por código, nombre, marca o categoría" aria-label="Buscar productos" /></div><div className="table-scroll"><table><thead><tr><th>PRODUCTO / CÓDIGO</th><th>SEDE</th><th>MARCA</th><th>CATEGORÍA</th><th>PRECIO</th><th>ESTADO</th><th>ACCIONES</th></tr></thead><tbody>
                {visibleStaffProducts.map((product) => <tr key={product.id}><td><div className="staff-product-cell">{product.image_url ? <img src={product.image_url} alt="" /> : <span aria-hidden="true">✧</span>}<div><small>{product.sku || "Sin código"}</small><strong>{product.name}</strong></div></div></td><td>{product.branch_name ?? "Compartido"}</td><td>{product.brand}</td><td>{product.category}</td><td>{money.format(product.price)}</td><td><span className={`product-status ${product.active ? "enabled" : "disabled"}`}>{product.active ? "Visible" : "Oculto"}</span></td><td className="product-row-actions"><button className="save-button" onClick={() => openProductForm(product)}>Editar</button><button className={product.active ? "disable-button" : "save-button"} onClick={() => toggleProductStatus(product)}>{product.active ? "Ocultar a clientes" : product.image_url ? "Mostrar a clientes" : "Mostrar sin imagen"}</button></td></tr>)}
                {!visibleStaffProducts.length && <tr><td colSpan="7"><div className="empty-results">No hay productos en este filtro.</div></td></tr>}
              </tbody></table></div></div>
            </> : null}
            {productFormOpen && <div className="overlay modal-overlay"><form className="modal product-modal" onSubmit={submitProduct}><button type="button" className="close-button modal-x" onClick={() => setProductFormOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">CATÁLOGO DE LA TIENDA</span><h2>{editingProductId ? "Editar producto" : "Agregar producto"}<span>.</span></h2><p>{editingProductId ? "Los cambios se verán en el catálogo del cliente; las existencias no se modificarán." : "El producto se creará en la sede y quedará oculto hasta que decidas publicarlo. Si no tiene imagen, aparecerá en el filtro «Sin imagen»."}</p>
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
              {editingProductId ? <><p className="image-current">Sede de este producto: {staffProducts.find((product) => product.id === editingProductId)?.branch_name ?? "Compartido"}.</p><p className="image-current">{productForm.image_url ? "Este producto ya tiene una imagen. Elige otra para reemplazarla." : "Puedes agregar una imagen; controla su visibilidad desde «Sin imagen»."}</p></> : <><label>Sede del inventario<select required value={productBranchId} onChange={(event) => setProductBranchId(event.target.value)}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Stock inicial<input required type="number" min="0" max="10000000" step="1" value={productForm.initialStock} onChange={(event) => setProductForm({ ...productForm, initialStock: event.target.value })} /></label></>}
              <label>Imagen (JPG, PNG o WebP)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProductImageFile(event.target.files?.[0] ?? null)} /></label>
              {productImageFile && <small className="selected-file">Imagen seleccionada: {productImageFile.name}</small>}
              <div className="product-form-actions"><button type="button" className="text-button" onClick={() => setProductFormOpen(false)}>Cancelar</button><button className="button primary" disabled={busy}>{busy ? "Guardando…" : editingProductId ? "Guardar cambios" : "Crear producto"}</button></div>
            </form></div>}
          </> : <div className="staff-locked"><span>♛</span><h1>Acceso para el personal</h1><p>Inicia sesión para consultar y actualizar el inventario de las sedes.</p><button className="button primary" onClick={() => openAuth("employee")}>Iniciar sesión de personal</button></div>}
        </main>
      )}

      <footer className="site-footer"><span className="brand-name">el príncipe<small>HOGAR & LIMPIEZA</small></span><span>Hecho para que tu hogar se sienta bien.</span><span>© {new Date().getFullYear()} El Príncipe</span></footer>

      {selectedProduct && <div className="overlay modal-overlay product-detail-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProductId(null); }}>
        <section className="modal product-detail-modal" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
          <button type="button" className="close-button product-detail-close" onClick={() => setSelectedProductId(null)} aria-label="Cerrar detalles">×</button>
          <div className="product-detail-art">{selectedProduct.image_url ? <img src={selectedProduct.image_url} alt={selectedProduct.name} /> : <span className="product-symbol" style={{ "--product-color": selectedProduct.color }}>{selectedProduct.category === "Cocina" ? "✦" : selectedProduct.category === "Baño" ? "◈" : "✧"}</span>}</div>
          <div className="product-detail-copy">
            <span className="eyebrow">{selectedProduct.brand} · {selectedProduct.category}</span>
            <h2 id="product-detail-title">{selectedProduct.name}</h2>
            {selectedProduct.tag && <span className="product-tag detail-product-tag">{selectedProduct.tag}</span>}
            <p>{selectedProduct.description || "Consulta con nosotros si necesitas más información sobre este producto."}</p>
            <div className="product-detail-purchase">
              <strong className="product-detail-price">{money.format(selectedProduct.price)}</strong>
              <span className={`product-detail-stock${selectedProductStock ? "" : " sold-out"}`}>{selectedProductStock ? `${selectedProductStock} disponibles${branchView !== "all" ? " en esta vista" : ""}` : "Agotado"}</span>
              <button className="button primary full-width product-detail-add" type="button" disabled={selectedProductStock === 0} onClick={() => { addToCart(selectedProduct); setSelectedProductId(null); }}>🛒 Agregar al carrito</button>
            </div>
          </div>
        </section>
      </div>}

      {cartOpen && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}><aside className="side-panel cart-panel" aria-label="Tu carrito"><div className="panel-heading"><div><span className="eyebrow">TU COMPRA</span><h2>Mi carrito ({cartCount})</h2></div><button className="close-button" onClick={() => setCartOpen(false)} aria-label="Cerrar carrito">×</button></div>
        {cartItems.length ? <><div className="cart-lines">{cartItems.map(({ product, quantity }) => <article className="cart-line" key={product.id}><div className="cart-product-icon">✧</div><div className="cart-line-info"><strong>{product.name}</strong><small>{money.format(product.price)} · {product.stockTotal} disponibles</small><div className="quantity-control"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Quitar una unidad de ${product.name}`}>−</button><span>{quantity}</span><button onClick={() => changeQuantity(product.id, 1)} disabled={quantity >= product.stockTotal} aria-label={`Agregar una unidad de ${product.name}`}>+</button></div></div><strong>{money.format(product.price * quantity)}</strong></article>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{money.format(cartTotal)}</strong></div><p>El costo del delivery se confirma al coordinar el pedido.</p><button className="button primary full-width" onClick={continueToCheckout}>Continuar con mi pedido →</button>{account?.role !== "customer" && <small>Necesitas registrarte o iniciar sesión para continuar.</small>}</div></> : <div className="empty-cart"><span>🛒</span><strong>Tu carrito está esperando</strong><p>Agrega tus productos favoritos y los verás aquí.</p><button className="button primary" onClick={() => setCartOpen(false)}>Ver productos</button></div>}</aside></div>}

      {checkoutOpen && <div className="overlay modal-overlay"><form className="modal checkout-modal" onSubmit={submitOrder}><button type="button" className="close-button modal-x" onClick={() => setCheckoutOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">UN ÚLTIMO PASO</span><h2>Prepara tu pedido<span>.</span></h2><p>Déjanos tus datos y te contactaremos para coordinarlo.</p><label>Tu nombre<input required minLength="2" maxLength="70" value={checkout.name} onChange={(event) => setCheckout({ ...checkout, name: event.target.value })} autoComplete="name" /></label><label>Teléfono de contacto<input required minLength="7" maxLength="24" type="tel" value={checkout.phone} onChange={(event) => setCheckout({ ...checkout, phone: event.target.value })} autoComplete="tel" /></label><label>Forma de entrega<select value={checkout.fulfillment} onChange={(event) => setCheckout({ ...checkout, fulfillment: event.target.value })}><option value="pickup">Recojo en sede</option><option value="delivery">Delivery a domicilio</option></select></label>{checkout.fulfillment === "pickup" ? <label>¿Dónde quieres recogerlo?<select required value={checkout.branchId} onChange={(event) => setCheckout({ ...checkout, branchId: event.target.value })}><option value="">Selecciona una sede</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label> : <><label>Dirección de entrega<input required minLength="5" maxLength="120" value={checkout.address} onChange={(event) => setCheckout({ ...checkout, address: event.target.value })} autoComplete="street-address" /></label><label>Distrito o zona<input required minLength="2" maxLength="70" value={checkout.district} onChange={(event) => setCheckout({ ...checkout, district: event.target.value })} /></label><label>Referencia (opcional)<input maxLength="120" value={checkout.reference} onChange={(event) => setCheckout({ ...checkout, reference: event.target.value })} /></label><small>La cobertura y el costo del delivery se confirmarán al coordinar tu pedido.</small></>}<div className="order-total"><span>Total estimado</span><strong>{money.format(cartTotal)}</strong></div><button className="button primary full-width" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud de pedido →"}</button><small>Este prototipo no procesa pagos.</small></form></div>}
      {accountSettingsOpen && account && <div className="overlay modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setAccountSettingsOpen(false); }}><section className="modal account-settings-modal" role="dialog" aria-modal="true" aria-labelledby="account-settings-title"><button type="button" className="close-button modal-x" onClick={() => setAccountSettingsOpen(false)} aria-label="Cerrar">×</button><span className="eyebrow">CONFIGURACIÓN DE CUENTA</span><h2 id="account-settings-title">Mi cuenta<span>.</span></h2><p>{account.name}<br />{account.email}</p><div className="google-link-status"><strong>Cuenta de Google</strong><span className={`product-status ${account.googleLinked ? "enabled" : "disabled"}`}>{account.googleLinked ? "Vinculada" : "No vinculada"}</span></div>{!account.googleLinked && <a className="button primary full-width google-link-button" href="/api/auth/google/link">Vincular con Google</a>}<small>La cuenta de Google se vincula únicamente a esta cuenta después de verificar tu sesión. No se combinan cuentas por coincidencia de correo.</small></section></div>}
      {authOpen && <div className="overlay modal-overlay"><form className="modal auth-modal" onSubmit={submitAuth}><button type="button" className="close-button modal-x" onClick={() => { setAuthOpen(false); setCheckoutAfterAuth(false); }} aria-label="Cerrar">×</button><span className="eyebrow">{authMode === "customer" ? "TU CUENTA" : "ACCESO DE PERSONAL"}</span><h2>{authMode === "customer" ? customerAuthAction === "register" ? "Crear cuenta" : "Bienvenido de nuevo" : "Iniciar sesión"}<span>.</span></h2><p>{authMode === "customer" ? "Regístrate o inicia sesión con una cuenta de cliente para realizar tu pedido." : "El personal de tienda debe iniciar sesión para gestionar inventario."}</p>{authMode === "customer" && customerAuthAction === "register" && <label>Nombre<input required minLength="2" maxLength="70" value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" /></label>}<label>Correo electrónico<input required type="email" maxLength="254" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" /></label><label>Contraseña<input required type="password" minLength="12" maxLength="72" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "customer" && customerAuthAction === "register" ? "new-password" : "current-password"} /><small>Usa al menos 12 caracteres.</small></label><button className="button primary full-width" disabled={busy}>{busy ? "Un momento…" : authMode === "customer" && customerAuthAction === "register" ? "Crear cuenta" : "Entrar"}</button>{authMode === "customer" && <button type="button" className="text-button modal-switch" onClick={() => { setCustomerAuthAction((current) => current === "register" ? "login" : "register"); setAuthPassword(""); }}>{customerAuthAction === "register" ? "¿Ya tienes cuenta? Inicia sesión" : "¿Aún no tienes cuenta? Regístrate"}</button>}{authMode === "customer" && <button type="button" className="text-button modal-switch" onClick={() => openAuth("employee")}>¿Eres parte del personal? Inicia sesión</button>}</form></div>}

      {page === "shop" && chatOpen && <section className="chat-panel" aria-label="Asistente de El Príncipe">
        <div className="chat-header"><span className="chat-avatar">♛</span><div><strong>Asistente Príncipe</strong><small>Chatbot de la tienda</small></div><button onClick={() => setChatOpen(false)} aria-label="Cerrar chat">×</button></div>
        <div className="chat-messages" ref={chatMessagesRef} aria-live="polite">
          {messages.length
            ? messages.map((message) => <p className={`chat-message ${message.sender === "customer" ? "user" : message.sender}`} key={message.id}>{message.body}</p>)
            : <p className="chat-message bot">¡Hola! Elige una opción para consultar productos, sedes o tu carrito.</p>}
          {chatBusy && <p className="chat-message bot">Un momento…</p>}
          <div className="chat-options" aria-label="Opciones del chatbot">
            {chatChoices.map((choice, index) => <button key={`${choice.label}-${index}`} onClick={() => selectChatOption(choice.option)} disabled={chatBusy}>{choice.label}</button>)}
          </div>
        </div>
      </section>}
      {page === "shop" && !chatOpen && <button className="chat-launcher" onClick={() => { setChatChoices(mainChatChoices); setChatOpen(true); }} aria-label="Abrir chat de ayuda"><span>✳</span>¿Te ayudamos?</button>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}

export default App;
