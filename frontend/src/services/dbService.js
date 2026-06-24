import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

let db = null;
const STORAGE_KEY = '@local_products_db';

// Inicializar SQLite solo si estamos corriendo en un dispositivo nativo (Android / iOS)
if (Platform.OS !== 'web') {
  try {
    const SQLite = require('expo-sqlite');
    // Abrir la base de datos de manera síncrona (Formato moderno SDK 51)
    db = SQLite.openDatabaseSync('inventory.db');
    
    // Crear tabla local con tipos SQL relacionales
    db.execSync(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT,
        price REAL,
        stock INTEGER
      );
    `);
    console.log('Base de datos local SQLite inicializada con éxito.');
  } catch (error) {
    console.error('Error al inicializar SQLite local:', error);
  }
}

/**
 * Obtener todos los productos (SELECT)
 */
export async function getLocalProducts() {
  if (Platform.OS === 'web' || !db) {
    // Fallback Web: AsyncStorage
    const localData = await AsyncStorage.getItem(STORAGE_KEY);
    return localData ? JSON.parse(localData) : [];
  } else {
    // SQLite Nativo: SELECT SQL
    try {
      const allRows = db.getAllSync('SELECT * FROM products');
      return allRows;
    } catch (error) {
      console.error('Error en SELECT SQL (SQLite):', error);
      return [];
    }
  }
}

/**
 * Guardar o actualizar un producto (INSERT / REPLACE)
 */
export async function saveLocalProduct(product) {
  if (Platform.OS === 'web' || !db) {
    // Fallback Web: AsyncStorage
    const products = await getLocalProducts();
    const existingIndex = products.findIndex(p => p.id === product.id);
    if (existingIndex > -1) {
      products[existingIndex] = product;
    } else {
      products.push(product);
    }
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    return product;
  } else {
    // SQLite Nativo: INSERT / REPLACE SQL
    try {
      db.runSync(
        `INSERT OR REPLACE INTO products (id, name, description, category, price, stock) 
         VALUES (?, ?, ?, ?, ?, ?);`,
        [
          product.id,
          product.name,
          product.description || '',
          product.category || 'General',
          Number(product.price),
          Number(product.stock)
        ]
      );
      return product;
    } catch (error) {
      console.error('Error en INSERT/REPLACE SQL (SQLite):', error);
      throw error;
    }
  }
}

/**
 * Eliminar un producto (DELETE)
 */
export async function deleteLocalProduct(id) {
  if (Platform.OS === 'web' || !db) {
    // Fallback Web: AsyncStorage
    const products = await getLocalProducts();
    const updated = products.filter(p => p.id !== id);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } else {
    // SQLite Nativo: DELETE SQL
    try {
      db.runSync('DELETE FROM products WHERE id = ?;', [id]);
    } catch (error) {
      console.error('Error en DELETE SQL (SQLite):', error);
      throw error;
    }
  }
}

/**
 * Sincronizar toda la base de datos local reemplazando los datos por los del Servidor API
 */
export async function syncLocalDatabase(productsArray) {
  if (Platform.OS === 'web' || !db) {
    // Fallback Web: AsyncStorage
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(productsArray));
  } else {
    // SQLite Nativo: Limpieza e Insert general
    try {
      db.execSync('DELETE FROM products;');
      for (const product of productsArray) {
        db.runSync(
          `INSERT INTO products (id, name, description, category, price, stock) 
           VALUES (?, ?, ?, ?, ?, ?);`,
          [
            product.id,
            product.name,
            product.description || '',
            product.category || 'General',
            Number(product.price),
            Number(product.stock)
          ]
        );
      }
      console.log('Sincronización con SQLite nativa exitosa.');
    } catch (error) {
      console.error('Error al sincronizar SQLite local:', error);
    }
  }
}
