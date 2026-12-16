import bcrypt from "bcryptjs";
import { pool } from "./db.js";

export const branches = [
  { id: "centro", name: "Centro" },
  { id: "norte", name: "Norte" },
  { id: "sur", name: "Sur" },
];

export const products = [
  { id: "multiusos", name: "Limpiador multiusos cítrico", description: "Limpia distintas superficies del hogar y deja un fresco aroma cítrico.", brand: "Brisa", category: "Limpieza", price: 12.90, tag: "MÁS ELEGIDO", color: "#55a9ce", stock: [14, 8, 5] },
  { id: "lavaloza", name: "Lavaloza concentrado", description: "Ayuda a remover la grasa de platos y utensilios con una pequeña cantidad.", brand: "Limpiox", category: "Cocina", price: 8.90, tag: "FAVORITO", color: "#87b8ce", stock: [5, 12, 9] },
  { id: "desinfectante", name: "Desinfectante floral", description: "Desinfecta superficies y aporta un agradable aroma floral a tus espacios.", brand: "Príncipe", category: "Limpieza", price: 15.40, tag: "AROMA FRESCO", color: "#d0ad66", stock: [7, 4, 11] },
  { id: "esponjas", name: "Esponjas multiuso x 3", description: "Paquete de tres esponjas prácticas para lavar vajilla y limpiar la cocina.", brand: "Casa Clara", category: "Cocina", price: 4.90, tag: "PACK AHORRO", color: "#d6bb71", stock: [18, 13, 7] },
  { id: "atomizador", name: "Limpiavidrios con atomizador", description: "Formato con atomizador para aplicar fácilmente sobre ventanas y espejos.", brand: "Brisa", category: "Limpieza", price: 11.20, tag: "", color: "#86a7a4", stock: [3, 0, 6] },
  { id: "detergente", name: "Detergente para ropa 1 L", description: "Detergente líquido de un litro para el lavado cotidiano de tus prendas.", brand: "Hogar+", category: "Cuidado del hogar", price: 18.70, tag: "RENDIDOR", color: "#d3a174", stock: [9, 6, 10] },
  { id: "ambientador", name: "Ambientador para el hogar", description: "Perfuma tus ambientes y ayuda a mantener una sensación fresca en casa.", brand: "Casa Clara", category: "Cuidado del hogar", price: 9.90, tag: "", color: "#c6929a", stock: [6, 7, 2] },
  { id: "organizador", name: "Canasta organizadora", description: "Canasta versátil para ordenar artículos del baño, cocina o lavandería.", brand: "Hogar+", category: "Organización", price: 22.90, tag: "NUEVO", color: "#79b6cc", stock: [4, 3, 5] },
  { id: "bano", name: "Limpiador para baño", description: "Producto de limpieza para ayudar a remover suciedad de las superficies del baño.", brand: "Limpiox", category: "Baño", price: 13.90, tag: "", color: "#82a3b0", stock: [0, 5, 8] },
  { id: "papel-higienico", name: "Papel higiénico", description: "Papel higiénico para el uso diario en el baño de tu hogar.", brand: "Genial", category: "Baño", price: 40.50, tag: "", color: "#37b9ed", stock: [0, 5, 8] },
  { id: "suavizante", name: "Suavizante de telas lavanda", description: "Suavizante para tus prendas con delicado aroma a lavanda.", brand: "Brisa", category: "Cuidado del hogar", price: 14.50, tag: "AROMA DURADERO", color: "#a594b8", stock: [11, 9, 4] },
  { id: "cloro", name: "Blanqueador desinfectante 1 L", description: "Blanqueador de un litro para las tareas de limpieza y desinfección del hogar.", brand: "Limpiox", category: "Limpieza", price: 7.50, tag: "ESENCIAL", color: "#7aa8b8", stock: [20, 15, 12] },
  { id: "bolsas-basura", name: "Bolsas de basura resistentes x 20", description: "Paquete de veinte bolsas resistentes para desechar residuos domésticos.", brand: "Casa Clara", category: "Cocina", price: 6.80, tag: "PACK AHORRO", color: "#7f8c8d", stock: [16, 10, 14] },
  { id: "desengrasante", name: "Desengrasante de cocina extremo", description: "Ayuda a eliminar grasa adherida en superficies de la cocina.", brand: "Limpiox", category: "Cocina", price: 13.20, tag: "MÁS ELEGIDO", color: "#d99b66", stock: [8, 11, 5] },
  { id: "panos-microfibra", name: "Paños de microfibra x 4", description: "Juego de cuatro paños reutilizables para limpiar y secar distintas superficies.", brand: "Hogar+", category: "Limpieza", price: 10.90, tag: "", color: "#88b3a8", stock: [12, 6, 9] },
  { id: "jabon-manos", name: "Jabón líquido para manos avena", description: "Jabón líquido para el lavado diario de manos con aroma a avena.", brand: "Brisa", category: "Baño", price: 9.50, tag: "SUAVE", color: "#d4b886", stock: [15, 14, 10] },
  { id: "servilletas", name: "Servilletas de papel x 100", description: "Paquete de cien servilletas de papel para acompañar tus comidas.", brand: "Genial", category: "Cocina", price: 5.40, tag: "", color: "#e0c999", stock: [25, 18, 22] },
  { id: "quitamanchas", name: "Quitamanchas en polvo 500 g", description: "Presentación de 500 g para ayudar a tratar manchas en las prendas.", brand: "Príncipe", category: "Cuidado del hogar", price: 16.90, tag: "RENDIDOR", color: "#c98a9e", stock: [4, 8, 3] },
  { id: "pastilla-inodoro", name: "Pastilla adhesiva para inodoro", description: "Pastilla adhesiva para mantener el inodoro fresco entre limpiezas.", brand: "Príncipe", category: "Baño", price: 6.20, tag: "NUEVO", color: "#6cb2c9", stock: [9, 0, 11] },
  { id: "limpiapisos", name: "Limpiador de pisos madera", description: "Limpiador para el mantenimiento cotidiano de pisos de madera.", brand: "Hogar+", category: "Limpieza", price: 14.80, tag: "", color: "#b58963", stock: [7, 5, 6] },
  { id: "cajas-apilables", name: "Set cajas organizadoras x 2", description: "Dos cajas apilables para organizar y aprovechar mejor tus espacios.", brand: "Hogar+", category: "Organización", price: 28.50, tag: "FAVORITO", color: "#95a882", stock: [3, 4, 2] },
  { id: "guantes", name: "Guantes de látex talla M", description: "Guantes talla mediana para proteger tus manos durante la limpieza.", brand: "Casa Clara", category: "Limpieza", price: 5.90, tag: "", color: "#d6a278", stock: [19, 12, 8] },
  { id: "papel-toalla", name: "Papel toalla absorbente x 2", description: "Paquete de dos rollos de papel toalla para absorber derrames y secar superficies.", brand: "Genial", category: "Cocina", price: 8.20, tag: "MÁS ELEGIDO", color: "#4ba3c8", stock: [14, 16, 11] },
  { id: "difusor-varitas", name: "Difusor aromático vainilla", description: "Difusor con varitas para perfumar tus ambientes con aroma a vainilla.", brand: "Casa Clara", category: "Cuidado del hogar", price: 19.90, tag: "NUEVO", color: "#cfa57e", stock: [5, 2, 7] },
  { id: "escobilla-bano", name: "Escobilla sanitaria con base", description: "Escobilla con base para la limpieza y el orden del área del inodoro.", brand: "Hogar+", category: "Baño", price: 17.50, tag: "", color: "#8d9ea6", stock: [6, 8, 4] },
];

export async function seedDatabase() {
  for (const branch of branches) {
    await pool.query(
      "INSERT INTO branches (id, name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name",
      [branch.id, branch.name],
    );
  }

  for (const product of products) {
    await pool.query(
      `INSERT INTO products (id, sku, unit, name, description, brand, category, price, tag, color)
       VALUES ($1, $2, 'NIU', $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET sku = COALESCE(products.sku, EXCLUDED.sku),
         name = EXCLUDED.name, description = EXCLUDED.description,
         brand = EXCLUDED.brand, category = EXCLUDED.category, price = EXCLUDED.price,
         tag = EXCLUDED.tag, color = EXCLUDED.color`,
      [`${product.id}`, `WEB-${product.id}`, product.name, product.description, product.brand, product.category, product.price, product.tag, product.color],
    );
    for (let index = 0; index < branches.length; index += 1) {
      await pool.query(
        "INSERT INTO inventory (product_id, branch_id, quantity) VALUES ($1, $2, $3) ON CONFLICT (product_id, branch_id) DO NOTHING",
        [product.id, branches[index].id, product.stock[index]],
      );
    }
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 12 || ADMIN_PASSWORD.startsWith("replace-")) {
      throw new Error("Configura ADMIN_PASSWORD con una clave propia de al menos 12 caracteres.");
    }
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await pool.query(
      `INSERT INTO accounts (name, email, password_hash, role)
       VALUES ('Administrador', lower($1), $2, 'employee')
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_EMAIL, passwordHash],
    );
  } else {
    console.warn("No se creó la cuenta inicial: configura ADMIN_EMAIL y ADMIN_PASSWORD.");
  }
}

//
//
//

//
//
//

