const {
  validateProduct,
  calculateValuation,
  getLowStockAlerts,
  filterProducts,
} = require('../inventoryHelpers');

describe('Pruebas Unitarias del Gestor de Inventario - MVP', () => {

  // 1. Pruebas de Validación
  describe('Validación de Producto (validateProduct)', () => {
    test('Debe validar un producto correcto con datos válidos', () => {
      const product = { name: 'Mouse Inalámbrico', price: '45.50', stock: '10' };
      const result = validateProduct(product);
      expect(result.isValid).toBe(true);
    });

    test('Debe fallar si el nombre está vacío', () => {
      const product = { name: '   ', price: '10', stock: '5' };
      const result = validateProduct(product);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('El nombre del producto es obligatorio.');
    });

    test('Debe fallar si el precio es negativo', () => {
      const product = { name: 'Teclado', price: '-10.50', stock: '5' };
      const result = validateProduct(product);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('El precio debe ser un número válido mayor o igual a 0.');
    });

    test('Debe fallar si el stock es negativo o no entero', () => {
      const product = { name: 'Monitor', price: '150', stock: '-1' };
      const result = validateProduct(product);
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('El stock debe ser un número entero mayor o igual a 0.');
    });
  });

  // 2. Pruebas de Cálculo de Valoración
  describe('Cálculo de Valoración total del Stock (calculateValuation)', () => {
    test('Debe retornar 0 para una lista de productos vacía', () => {
      expect(calculateValuation([])).toBe(0);
    });

    test('Debe calcular la valoración correcta de la lista', () => {
      const list = [
        { price: 10, stock: 5 }, // 50
        { price: 100, stock: 2 }, // 200
        { price: 5, stock: 10 }  // 50
      ];
      expect(calculateValuation(list)).toBe(300);
    });

    test('Debe ser robusto ante precios o stocks inválidos', () => {
      const list = [
        { price: '10', stock: '5' },
        { price: null, stock: 10 },
        { price: 20, stock: undefined }
      ];
      expect(calculateValuation(list)).toBe(50); // Solo el primero es totalmente válido
    });
  });

  // 3. Pruebas de Alertas de Stock Bajo
  describe('Alertas de Stock Bajo (getLowStockAlerts)', () => {
    const list = [
      { name: 'A', stock: 10 },
      { name: 'B', stock: 3 },
      { name: 'C', stock: 0 },
      { name: 'D', stock: 5 }
    ];

    test('Debe filtrar productos con stock por debajo del límite por defecto (5)', () => {
      const alerts = getLowStockAlerts(list);
      expect(alerts).toHaveLength(2); // B (3) y C (0)
      expect(alerts.map(p => p.name)).toEqual(['B', 'C']);
    });

    test('Debe filtrar productos con un límite customizado', () => {
      const alerts = getLowStockAlerts(list, 6);
      expect(alerts).toHaveLength(3); // B (3), C (0) y D (5)
      expect(alerts.map(p => p.name)).toEqual(['B', 'C', 'D']);
    });
  });

  // 4. Pruebas de Búsqueda y Filtros
  describe('Búsqueda y Filtrado de Productos (filterProducts)', () => {
    const list = [
      { name: 'Auriculares Gamer', description: 'Auriculares con micrófono RGB', category: 'Periféricos' },
      { name: 'Mouse Inalámbrico', description: 'Mouse óptico ergonomico', category: 'Periféricos' },
      { name: 'MacBook Air', description: 'Laptop ultra delgada M2', category: 'Tecnología' },
      { name: 'Silla Oficina', description: 'Silla ergonomica negra', category: 'Oficina' }
    ];

    test('Debe retornar todos los productos si no hay filtros ni búsquedas', () => {
      const result = filterProducts(list, '', 'Todos');
      expect(result).toHaveLength(4);
    });

    test('Debe buscar por nombre sin importar mayúsculas', () => {
      const result = filterProducts(list, 'gamer');
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Auriculares Gamer');
    });

    test('Debe buscar en la descripción del producto', () => {
      const result = filterProducts(list, 'ergonom');
      expect(result).toHaveLength(2); // Mouse (ergonomico) y Silla (ergonomica)
    });

    test('Debe filtrar correctamente por categoría seleccionada', () => {
      const result = filterProducts(list, '', 'Periféricos');
      expect(result).toHaveLength(2);
      expect(result.map(p => p.name)).toEqual(['Auriculares Gamer', 'Mouse Inalámbrico']);
    });

    test('Debe combinar filtro de búsqueda y categoría', () => {
      const result = filterProducts(list, 'mouse', 'Periféricos');
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Mouse Inalámbrico');

      const noResult = filterProducts(list, 'mouse', 'Tecnología');
      expect(noResult).toHaveLength(0);
    });
  });
});
