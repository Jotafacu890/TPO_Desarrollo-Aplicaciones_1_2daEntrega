import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  Image,
  StatusBar,
  Platform,
} from 'react-native';
import {
  validateProduct,
  calculateValuation,
  getLowStockAlerts,
  filterProducts,
} from './src/utils/inventoryHelpers';
import {
  getLocalProducts,
  saveLocalProduct,
  deleteLocalProduct,
  syncLocalDatabase,
} from './src/services/dbService';

// Importar fotos reales del equipo
const fotoCalderon = require('./assets/integrantes/calderon_santiago.png');
const fotoGomez = require('./assets/integrantes/gomez_moreno.png');
const fotoMoran = require('./assets/integrantes/moran_facundo.png');
const fotoRuzak = require('./assets/integrantes/ruzak_tomas.png');
const fotoSanchez = require('./assets/integrantes/sanchez_facundo.png');

// URL del backend:
// - http://localhost:5000/products sirve para desarrollo en entorno web (browser).
// - http://10.0.2.2:5000/products sirve para emulador Android de Android Studio.
// - http://<TU_IP_LOCAL>:5000/products sirve para probar en un celular físico con Expo Go (ambos dispositivos en la misma red Wi-Fi).
const BACKEND_URL = 'http://localhost:5000/products';

export default function App() {
  // Navegación básica por pestañas ('crud' | 'about')
  const [activeTab, setActiveTab] = useState('crud');

  // Estado de datos
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');

  // Estado del formulario modal (Creación / Edición)
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Campos del formulario
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Tecnología');
  const [formPrice, setFormPrice] = useState('');
  const [formStock, setFormStock] = useState('');

  // Carga inicial de datos
  useEffect(() => {
    loadData();
  }, []);

  // Función principal de carga de datos (Offline-first)
  const loadData = async () => {
    setLoading(true);
    try {
      // Intentar conectar con el Backend mediante HTTP (JSON)
      const response = await fetch(BACKEND_URL, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (response.ok) {
        const data = await response.json();
        setProducts(data);
        setIsOffline(false);
        // Guardar copia en base de datos local (SQLite o fallback AsyncStorage)
        await syncLocalDatabase(data);
      } else {
        throw new Error('Respuesta de red no satisfactoria');
      }
    } catch (error) {
      console.log('Backend desconectado, cargando base de datos local...');
      setIsOffline(true);
      // Fallback a base de datos local (SQLite o fallback AsyncStorage)
      const localData = await getLocalProducts();
      if (localData && localData.length > 0) {
        setProducts(localData);
      } else {
        // Cargar datos por defecto para arrancar si no hay internet ni cache
        const seedData = [
          { id: '1', name: 'MacBook Pro M3', description: 'Laptop Apple M3, 16GB RAM, 512GB SSD. (Local DB)', category: 'Tecnología', price: 2499, stock: 12 },
          { id: '2', name: 'Teclado Keychron K2', description: 'Teclado mecánico inalámbrico 75%. (Local DB)', category: 'Periféricos', price: 110, stock: 25 },
        ];
        setProducts(seedData);
        await syncLocalDatabase(seedData);
      }
    } finally {
      setLoading(false);
    }
  };

  // Guardar datos en el backend (u offline en local DB)
  const handleSaveProduct = async () => {
    // Validaciones
    const validation = validateProduct({ name: formName, price: formPrice, stock: formStock });
    if (!validation.isValid) {
      showAlert('Error', validation.error);
      return;
    }
    const priceNum = parseFloat(formPrice);
    const stockNum = parseInt(formStock);

    const payload = {
      name: formName.trim(),
      description: formDescription.trim(),
      category: formCategory,
      price: priceNum,
      stock: stockNum
    };

    setLoading(true);
    try {
      if (isOffline) {
        // --- MODO OFFLINE: Guardado directo en base de datos local (SQLite) ---
        const targetId = isEditing ? editingId : Date.now().toString();
        const savedProduct = { id: targetId, ...payload };
        
        await saveLocalProduct(savedProduct);
        
        // Recargar productos desde SQLite
        const updatedList = await getLocalProducts();
        setProducts(updatedList);
        
        setModalVisible(false);
        resetForm();
        showAlert('Modo Local', 'Guardado localmente en la base de datos SQLite (Servidor desconectado).');
      } else {
        // --- MODO ONLINE: Comunicación HTTP JSON con Backend ---
        const url = isEditing ? `${BACKEND_URL}/${editingId}` : BACKEND_URL;
        const method = isEditing ? 'PUT' : 'POST';

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          const savedData = await response.json();
          
          // Guardar copia localmente
          await saveLocalProduct(savedData);
          
          // Recargar productos desde la base de datos local
          const updatedList = await getLocalProducts();
          setProducts(updatedList);
          
          setModalVisible(false);
          resetForm();
          showAlert('Éxito', isEditing ? 'Producto actualizado correctamente.' : 'Producto agregado con éxito.');
        } else {
          throw new Error('Error al conectar con la API');
        }
      }
    } catch (error) {
      console.error(error);
      showAlert('Error de conexión', 'No se pudo guardar en el servidor. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  // Eliminar producto (D en CRUD)
  const handleDeleteProduct = async (id) => {
    const performDelete = async () => {
      setLoading(true);
      try {
        if (isOffline) {
          // MODO OFFLINE: Borrado de base de datos local (SQLite)
          await deleteLocalProduct(id);
          const updatedList = await getLocalProducts();
          setProducts(updatedList);
          showAlert('Modo Local', 'Eliminado localmente de la base de datos SQLite.');
        } else {
          // MODO ONLINE: Petición HTTP DELETE al backend
          const response = await fetch(`${BACKEND_URL}/${id}`, { method: 'DELETE' });
          if (response.ok) {
            await deleteLocalProduct(id);
            const updatedList = await getLocalProducts();
            setProducts(updatedList);
            showAlert('Éxito', 'Producto eliminado correctamente.');
          } else {
            throw new Error('Error al eliminar');
          }
        }
      } catch (error) {
        console.error(error);
        showAlert('Error', 'No se pudo eliminar el producto del servidor.');
      } finally {
        setLoading(false);
      }
    };

    // Confirmación nativa en celulares, confirm directa en web
    if (Platform.OS === 'web') {
      if (window.confirm('¿Estás seguro de que deseas eliminar este producto?')) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Confirmar eliminación',
        '¿Estás seguro de que deseas eliminar este producto?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Eliminar', style: 'destructive', onPress: performDelete }
        ]
      );
    }
  };

  // Abrir formulario para Edición (U en CRUD)
  const openEditModal = (product) => {
    setIsEditing(true);
    setEditingId(product.id);
    setFormName(product.name);
    setFormDescription(product.description);
    setFormCategory(product.category);
    setFormPrice(product.price.toString());
    setFormStock(product.stock.toString());
    setModalVisible(true);
  };

  // Abrir formulario para Alta (C en CRUD)
  const openCreateModal = () => {
    setIsEditing(false);
    resetForm();
    setModalVisible(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormName('');
    setFormDescription('');
    setFormCategory('Tecnología');
    setFormPrice('');
    setFormStock('');
  };

  const showAlert = (title, message) => {
    if (Platform.OS === 'web') {
      alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // Cálculos rápidos de estadísticas para el MVP
  const totalProducts = products.length;
  const totalStockValuation = calculateValuation(products);
  const lowStockCount = getLowStockAlerts(products, 5).length;

  // Filtrado de productos en base a búsqueda y categoría
  const filteredProducts = filterProducts(products, searchQuery, selectedCategory);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f111a" />
      
      {/* Frosted Glass Header */}
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Text style={styles.logoIcon}>📦</Text>
          <Text style={styles.headerTitle}>Gestor<Text style={styles.headerTitleAccent}>Stock</Text></Text>
        </View>
        
        {/* Sync / Connection Indicator */}
        <TouchableOpacity style={[styles.statusBadge, isOffline ? styles.statusOffline : styles.statusOnline]} onPress={loadData}>
          <Text style={styles.statusDot}>{isOffline ? '⚠️' : '🟢'}</Text>
          <Text style={styles.statusText}>{isOffline ? 'Modo Local' : 'Online'}</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      {loading && products.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loadingText}>Sincronizando inventario...</Text>
        </View>
      ) : activeTab === 'crud' ? (
        // ---------------- PANTALLA 1: CRUD ----------------
        <ScrollView style={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          {/* Tarjeta de Estadísticas Rápidas (MVP Visual Wow) */}
          <View style={styles.statsCard}>
            <View style={styles.statColumn}>
              <Text style={styles.statLabel}>Productos</Text>
              <Text style={styles.statValue}>{totalProducts}</Text>
            </View>
            <View style={[styles.statColumn, styles.statBorder]}>
              <Text style={styles.statLabel}>Valor Stock</Text>
              <Text style={styles.statValue}>${totalStockValuation.toLocaleString()}</Text>
            </View>
            <View style={styles.statColumn}>
              <Text style={styles.statLabel}>Stock Bajo</Text>
              <Text style={[styles.statValue, lowStockCount > 0 ? styles.alertText : null]}>
                {lowStockCount}
              </Text>
            </View>
          </View>

          {/* Buscador e Interfaz de Filtros */}
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar productos..."
              placeholderTextColor="#64748b"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Text style={styles.clearSearchIcon}>✖</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Selector de Categorías Rápido */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoriesScroll}>
            {['Todos', 'Tecnología', 'Periféricos', 'Pantallas', 'Oficina', 'Otros'].map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryBtn, selectedCategory === cat ? styles.categoryBtnActive : null]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.categoryBtnText, selectedCategory === cat ? styles.categoryBtnTextActive : null]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Botón Flotante / Destacado para Crear Producto */}
          <TouchableOpacity style={styles.createButton} onPress={openCreateModal}>
            <Text style={styles.createButtonIcon}>➕</Text>
            <Text style={styles.createButtonText}>Agregar Nuevo Producto</Text>
          </TouchableOpacity>

          {/* Listado de Productos */}
          <Text style={styles.sectionTitle}>Listado de Inventario</Text>
          
          {filteredProducts.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📦</Text>
              <Text style={styles.emptyText}>No se encontraron productos.</Text>
            </View>
          ) : (
            filteredProducts.map((item) => (
              <View key={item.id} style={styles.productCard}>
                <View style={styles.productHeader}>
                  <View>
                    <Text style={styles.productName}>{item.name}</Text>
                    <Text style={styles.productCategory}>{item.category}</Text>
                  </View>
                  <Text style={styles.productPrice}>${item.price.toLocaleString()}</Text>
                </View>
                
                <Text style={styles.productDesc} numberOfLines={2}>{item.description}</Text>
                
                <View style={styles.productFooter}>
                  <View style={styles.stockBadgeContainer}>
                    <Text style={styles.stockLabel}>Stock:</Text>
                    <View style={[
                      styles.stockBadge, 
                      item.stock === 0 ? styles.stockEmpty : item.stock < 5 ? styles.stockLow : styles.stockNormal
                    ]}>
                      <Text style={styles.stockText}>
                        {item.stock} unidades
                      </Text>
                    </View>
                  </View>
                  
                  {/* Acciones de Modificación y Eliminación (CRUD) */}
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity style={styles.actionBtnEdit} onPress={() => openEditModal(item)}>
                      <Text style={styles.actionBtnText}>✏️ Editar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtnDelete} onPress={() => handleDeleteProduct(item.id)}>
                      <Text style={styles.actionBtnText}>🗑️ Borrar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
          <View style={styles.footerSpacing} />
        </ScrollView>
      ) : (
        // ---------------- PANTALLA 2: ACERCA DE ----------------
        <ScrollView style={styles.scrollContent}>
          <Text style={styles.aboutMainTitle}>Equipo 5</Text>

          {/* Ficha Santiago Calderon */}
          <View style={styles.memberCard}>
            <Image source={fotoCalderon} style={styles.memberAvatar} />
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>CALDERON SANTIAGO TOMAS</Text>
              <Text style={styles.memberRole}>Integración y pruebas</Text>
            </View>
          </View>

          {/* Ficha Laureano Gomez */}
          <View style={styles.memberCard}>
            <Image source={fotoGomez} style={styles.memberAvatar} />
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>GOMEZ MORENO LAUREANO</Text>
              <Text style={styles.memberRole}>Base de datos</Text>
            </View>
          </View>

          {/* Ficha Facundo Moran */}
          <View style={styles.memberCard}>
            <Image source={fotoMoran} style={styles.memberAvatar} />
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>MORAN FACUNDO</Text>
              <Text style={styles.memberRole}>Interfaz y navegación</Text>
            </View>
          </View>

          {/* Ficha Tomas Ruzak */}
          <View style={styles.memberCard}>
            <Image source={fotoRuzak} style={styles.memberAvatar} />
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>RUZAK TOMAS EZEQUIEL</Text>
              <Text style={styles.memberRole}>Testing y documentación</Text>
            </View>
          </View>

          {/* Ficha Facundo Sanchez */}
          <View style={styles.memberCard}>
            <Image source={fotoSanchez} style={styles.memberAvatar} />
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>SANCHEZ FACUNDO</Text>
              <Text style={styles.memberRole}>Backend y API</Text>
            </View>
          </View>
          
          <View style={styles.aboutDetailsCard}>
            <Text style={styles.detailsTitle}>Información de la Materia</Text>
            <Text style={styles.detailsText}><Text style={styles.textBold}>Materia:</Text> Desarrollo de Aplicaciones 1</Text>
            <Text style={styles.detailsText}><Text style={styles.textBold}>Año:</Text> 2026</Text>
          </View>
          
          <View style={styles.footerSpacing} />
        </ScrollView>
      )}

      {/* MODAL FORMULARIO DE ALTA Y EDICIÓN (Frosted Glass Style) */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {isEditing ? '✏️ Modificar Producto' : '➕ Alta de Producto'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.closeModalBtn}>✖</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalFormScroll}>
              <Text style={styles.inputLabel}>Nombre del Producto *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Mouse Gamer Inalámbrico"
                placeholderTextColor="#64748b"
                value={formName}
                onChangeText={setFormName}
              />

              <Text style={styles.inputLabel}>Descripción</Text>
              <TextInput
                style={[styles.input, styles.inputArea]}
                placeholder="Descripción o especificaciones técnicas del producto..."
                placeholderTextColor="#64748b"
                multiline={true}
                numberOfLines={3}
                value={formDescription}
                onChangeText={setFormDescription}
              />

              <Text style={styles.inputLabel}>Categoría</Text>
              <View style={styles.pickerAlternative}>
                {['Tecnología', 'Periféricos', 'Pantallas', 'Oficina', 'Otros'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.formCatBtn, formCategory === cat ? styles.formCatBtnActive : null]}
                    onPress={() => setFormCategory(cat)}
                  >
                    <Text style={[styles.formCatBtnText, formCategory === cat ? styles.formCatBtnTextActive : null]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.formRow}>
                <View style={styles.formCol}>
                  <Text style={styles.inputLabel}>Precio ($) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. 120"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                    value={formPrice}
                    onChangeText={setFormPrice}
                  />
                </View>
                <View style={styles.formCol}>
                  <Text style={styles.inputLabel}>Stock (Unids) *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. 10"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                    value={formStock}
                    onChangeText={setFormStock}
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProduct}>
                <Text style={styles.saveBtnText}>💾 Guardar Cambios</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* CUSTOM MENU TABS (Navegación del Sistema) */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'crud' ? styles.tabButtonActive : null]}
          onPress={() => setActiveTab('crud')}
        >
          <Text style={styles.tabIcon}>📦</Text>
          <Text style={[styles.tabText, activeTab === 'crud' ? styles.tabTextActive : null]}>Inventario</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'about' ? styles.tabButtonActive : null]}
          onPress={() => setActiveTab('about')}
        >
          <Text style={styles.tabIcon}>👥</Text>
          <Text style={[styles.tabText, activeTab === 'about' ? styles.tabTextActive : null]}>Acerca de</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// Estilos Premium - Obsidian Aurora Theme (Dark Mode)
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1e293b', // Soft Slate background (lighter dark)
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    backgroundColor: '#0f172a',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoIcon: {
    fontSize: 22,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerTitleAccent: {
    color: '#10b981', // Aurora Green
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusOnline: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusOffline: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  statusDot: {
    fontSize: 10,
    marginRight: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#94a3b8',
    fontSize: 14,
  },
  scrollContent: {
    flex: 1,
    padding: 16,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#334155',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#475569',
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#334155',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  alertText: {
    color: '#ef4444',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  clearSearchIcon: {
    fontSize: 16,
    color: '#94a3b8',
    paddingHorizontal: 6,
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
  },
  categoriesScroll: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  categoryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#334155',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#475569',
  },
  categoryBtnActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  categoryBtnText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryBtnTextActive: {
    color: '#ffffff',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    borderRadius: 12,
    height: 50,
    marginBottom: 24,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  createButtonIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  createButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
    opacity: 0.5,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
  },
  productCard: {
    backgroundColor: '#334155',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#475569',
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  productCategory: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '600',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  productDesc: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 12,
  },
  stockBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockLabel: {
    color: '#64748b',
    fontSize: 12,
    marginRight: 6,
  },
  stockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  stockNormal: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  stockLow: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  stockEmpty: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  stockText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  actionsContainer: {
    flexDirection: 'row',
  },
  actionBtnEdit: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 6,
  },
  actionBtnDelete: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  // Acerca de Styles
  aboutMainTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  aboutSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    paddingHorizontal: 10,
    marginBottom: 24,
    lineHeight: 20,
  },
  memberCard: {
    flexDirection: 'row',
    backgroundColor: '#334155',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#475569',
  },
  memberAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#475569',
    marginRight: 16,
    borderWidth: 2,
    borderColor: '#10b981',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  memberRole: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 6,
  },
  memberDesc: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
  },
  aboutDetailsCard: {
    backgroundColor: '#334155',
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  detailsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingBottom: 6,
  },
  detailsText: {
    color: '#94a3b8',
    fontSize: 13,
    marginBottom: 6,
  },
  textBold: {
    fontWeight: 'bold',
    color: '#cbd5e1',
  },
  footerSpacing: {
    height: 100,
  },
  // Tabs Navigation styles
  tabsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: '#0f172a',
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingBottom: Platform.OS === 'ios' ? 15 : 0,
  },
  tabButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabButtonActive: {
    borderTopWidth: 2,
    borderTopColor: '#10b981',
  },
  tabIcon: {
    fontSize: 20,
  },
  tabText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  tabTextActive: {
    color: '#10b981',
    fontWeight: '600',
  },
  // Modal Form Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeModalBtn: {
    fontSize: 16,
    color: '#94a3b8',
    padding: 4,
  },
  modalFormScroll: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#334155',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    color: '#ffffff',
    fontSize: 15,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#475569',
  },
  inputArea: {
    height: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  pickerAlternative: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  formCatBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#334155',
    marginRight: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#475569',
  },
  formCatBtnActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  formCatBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  formCatBtnTextActive: {
    color: '#ffffff',
  },
  formRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  formCol: {
    flex: 0.48,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    borderRadius: 12,
    height: 48,
    marginTop: 10,
  },
  saveBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
