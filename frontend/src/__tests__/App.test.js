import React from 'react';
import { render } from '@testing-library/react-native';
import App from '../../App';

// Mockear dbService para evitar llamadas a SQLite nativo o AsyncStorage real
jest.mock('../services/dbService', () => ({
  getLocalProducts: jest.fn().mockResolvedValue([]),
  saveLocalProduct: jest.fn().mockResolvedValue({}),
  deleteLocalProduct: jest.fn().mockResolvedValue({}),
  syncLocalDatabase: jest.fn().mockResolvedValue([]),
}));

// Mockear AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mockear expo-sqlite para que no falle al importarse
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn().mockReturnValue({
    execSync: jest.fn(),
    getAllSync: jest.fn().mockReturnValue([]),
    runSync: jest.fn(),
  }),
}));

// Mockear fetch global para evitar llamadas reales de red
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  json: jest.fn().mockResolvedValue([]),
});

describe('Pruebas de UI de la Aplicación (App)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Debe renderizar el título GestorStock y las pestañas de navegación', async () => {
    const { findByText } = render(<App />);

    // Verificar el título principal "GestorStock"
    const titleText = await findByText(/Gestor/);
    expect(titleText).toBeTruthy();

    // Verificar que aparecen las pestañas de navegación "Inventario" y "Acerca de"
    const tabInventory = await findByText('Inventario');
    const tabAbout = await findByText('Acerca de');

    expect(tabInventory).toBeTruthy();
    expect(tabAbout).toBeTruthy();
  });
});
