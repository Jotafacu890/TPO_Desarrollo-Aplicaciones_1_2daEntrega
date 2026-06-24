const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const DB_PATH = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json());

// Log requests for visibility
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
  next();
});

// Helper: Read products from local JSON file DB
function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      // Seed default data if file doesn't exist
      const defaultProducts = [
        {
          id: "1",
          name: "MacBook Pro M3",
          description: "Laptop Apple M3, 16GB RAM, 512GB SSD. Color Gris Espacial.",
          category: "Tecnología",
          price: 2499,
          stock: 12
        },
        {
          id: "2",
          name: "Teclado Mecánico Keychron K2",
          description: "Teclado mecánico inalámbrico 75%, switches Gateron Brown, retroiluminación RGB.",
          category: "Periféricos",
          price: 110,
          stock: 25
        },
        {
          id: "3",
          name: "Monitor Dell UltraSharp 27\"",
          description: "Monitor 27 pulgadas IPS 4K UHD, hub USB-C, diseño ergonómico.",
          category: "Pantallas",
          price: 450,
          stock: 5
        }
      ];
      fs.writeFileSync(DB_PATH, JSON.stringify(defaultProducts, null, 2));
      return defaultProducts;
    }
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading database:", error);
    return [];
  }
}

// Helper: Write products to local JSON file DB
function writeDb(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error("Error writing to database:", error);
    return false;
  }
}

// REST API Endpoints

// 1. Get all products (R in CRUD)
app.get('/products', (req, res) => {
  const products = readDb();
  res.json(products);
});

// 2. Add new product (C in CRUD)
app.post('/products', (req, res) => {
  const { name, description, category, price, stock } = req.body;
  
  if (!name || price === undefined || stock === undefined) {
    return res.status(400).json({ error: 'Nombre, precio y stock son requeridos.' });
  }

  const products = readDb();
  const newProduct = {
    id: Date.now().toString(), // Simple string ID
    name,
    description: description || '',
    category: category || 'General',
    price: Number(price),
    stock: Number(stock)
  };

  products.push(newProduct);
  writeDb(products);
  
  res.status(201).json(newProduct);
});

// 3. Update existing product (U in CRUD)
app.put('/products/:id', (req, res) => {
  const { id } = req.params;
  const { name, description, category, price, stock } = req.body;

  const products = readDb();
  const index = products.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }

  const updatedProduct = {
    ...products[index],
    name: name !== undefined ? name : products[index].name,
    description: description !== undefined ? description : products[index].description,
    category: category !== undefined ? category : products[index].category,
    price: price !== undefined ? Number(price) : products[index].price,
    stock: stock !== undefined ? Number(stock) : products[index].stock
  };

  products[index] = updatedProduct;
  writeDb(products);

  res.json(updatedProduct);
});

// 4. Delete product (D in CRUD)
app.delete('/products/:id', (req, res) => {
  const { id } = req.params;
  const products = readDb();
  const index = products.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'Producto no encontrado.' });
  }

  const deletedProduct = products.splice(index, 1)[0];
  writeDb(products);

  res.json({ message: 'Producto eliminado con éxito.', product: deletedProduct });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

app.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(`  Backend REST API corriendo en http://localhost:${PORT}`);
  console.log(`  Base de datos local guardada en: ${DB_PATH}`);
  console.log(`===================================================`);
});
