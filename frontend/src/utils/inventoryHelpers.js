/**
 * Funciones de lógica de negocio para el Gestor de Inventario.
 * Estas funciones puras facilitan la realización de pruebas unitarias robustas.
 */

/**
 * Valida los datos de entrada para la creación o edición de un producto.
 * @param {object} product - Datos del producto { name, price, stock }
 * @returns {object} { isValid: boolean, error?: string }
 */
function validateProduct(product) {
  if (!product || !product.name || !product.name.trim()) {
    return { isValid: false, error: 'El nombre del producto es obligatorio.' };
  }

  const priceNum = parseFloat(product.price);
  if (isNaN(priceNum) || priceNum < 0) {
    return { isValid: false, error: 'El precio debe ser un número válido mayor o igual a 0.' };
  }

  const stockNum = parseInt(product.stock);
  if (isNaN(stockNum) || stockNum < 0) {
    return { isValid: false, error: 'El stock debe ser un número entero mayor o igual a 0.' };
  }

  return { isValid: true };
}

/**
 * Calcula el valor total monetario de todo el inventario (precio * stock).
 * @param {Array} products - Lista de productos
 * @returns {number} Valor total de stock
 */
function calculateValuation(products) {
  if (!Array.isArray(products)) return 0;
  return products.reduce((acc, p) => {
    const price = parseFloat(p.price) || 0;
    const stock = parseInt(p.stock) || 0;
    return acc + (price * stock);
  }, 0);
}

/**
 * Obtiene la lista de productos que están con stock por debajo del límite de alerta.
 * @param {Array} products - Lista de productos
 * @param {number} threshold - Límite de stock bajo (por defecto 5)
 * @returns {Array} Productos con stock bajo
 */
function getLowStockAlerts(products, threshold = 5) {
  if (!Array.isArray(products)) return [];
  return products.filter(p => {
    const stock = parseInt(p.stock);
    return !isNaN(stock) && stock < threshold;
  });
}

/**
 * Filtrar los productos de acuerdo al término de búsqueda y a la categoría seleccionada.
 * @param {Array} products - Lista de productos
 * @param {string} query - Término de búsqueda
 * @param {string} category - Categoría a filtrar ('Todos' para no filtrar)
 * @returns {Array} Productos filtrados
 */
function filterProducts(products, query = '', category = 'Todos') {
  if (!Array.isArray(products)) return [];
  
  const cleanQuery = query.toLowerCase().trim();
  
  return products.filter(product => {
    const name = product.name ? product.name.toLowerCase() : '';
    const desc = product.description ? product.description.toLowerCase() : '';
    
    const matchesSearch = name.includes(cleanQuery) || desc.includes(cleanQuery);
    const matchesCategory = category === 'Todos' || product.category === category;
    
    return matchesSearch && matchesCategory;
  });
}

module.exports = {
  validateProduct,
  calculateValuation,
  getLowStockAlerts,
  filterProducts
};
