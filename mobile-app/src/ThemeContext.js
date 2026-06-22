import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { log } from './logger';

export const lightTheme = {
  isDark: false,
  background: '#FFFFFF',
  card: '#F0F4F8',
  cardSecondary: '#F8FAFC',
  text: '#1E272E',
  textSecondary: '#7A8B99',
  border: '#E0E6ED',
  primary: '#0D325E',
  danger: '#E74C3C',
  success: '#38A169',
  warning: '#DD6B20',
  inputBackground: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarInactive: '#7A8B99',
  tabBarActive: '#FFFFFF',
  tabBarActiveBg: '#0D325E',
  overlay: 'rgba(0,0,0,0.5)',
  gradientStart: '#F5F8FC',
  gradientMid: '#E1E9F5',
  gradientEnd: '#CDDBED'
};

const darkTheme = {
  isDark: true,
  background: '#121212',
  card: '#1E1E1E',
  cardSecondary: '#2C2C2C',
  text: '#FFFFFF',
  textSecondary: '#A0AEC0',
  border: '#333333',
  primary: '#4A90E2', // Lighter blue for dark mode
  danger: '#FF6B6B',
  success: '#69F0AE',
  warning: '#FFA726',
  inputBackground: '#2C2C2C',
  tabBar: '#1E1E1E',
  tabBarInactive: '#A0AEC0',
  tabBarActive: '#121212',
  tabBarActiveBg: '#4A90E2',
  overlay: 'rgba(255,255,255,0.1)',
  gradientStart: '#0D1B2A',
  gradientMid: '#1B263B',
  gradientEnd: '#415A77'
};

const ThemeContext = createContext({
  theme: lightTheme,
  isDarkMode: false,
  themeMode: 'system',
  changeThemeMode: (mode) => {}
});

export const ThemeProvider = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState('system'); // 'system', 'light', 'dark'

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const storedTheme = await AsyncStorage.getItem('@theme_mode');
        if (storedTheme) {
          setThemeMode(storedTheme);
        }
      } catch (e) {
        log('Failed to load theme mode', e);
      }
    };
    loadTheme();
  }, []);

  const changeThemeMode = async (mode) => {
    setThemeMode(mode);
    try {
      await AsyncStorage.setItem('@theme_mode', mode);
    } catch (e) {
      log('Failed to save theme mode', e);
    }
  };

  const isDarkMode = themeMode === 'system' 
    ? systemColorScheme === 'dark' 
    : themeMode === 'dark';
    
  const theme = isDarkMode ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ theme, isDarkMode, themeMode, changeThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useThemeContext = () => useContext(ThemeContext);
