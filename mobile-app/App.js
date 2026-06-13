import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, StyleSheet, LayoutAnimation, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import Screens
import LoginScreen from './src/LoginScreen';
import SignupScreen from './src/SignupScreen';
import ForgotPasswordScreen from './src/ForgotPasswordScreen';
import { setCurrentUserToken } from './src/api';
import { initSyncManager } from './src/SyncManager';
import { CurrencyProvider } from './src/CurrencyContext';
import { ThemeProvider, useThemeContext } from './src/ThemeContext';
import HomeScreen from './src/HomeScreen';
import SettingsScreen from './src/SettingsScreen';
import TasksScreen from './src/TasksScreen';
import ProjectDetailScreen from './src/ProjectDetailScreen';
import ProjectFormScreen from './src/ProjectFormScreen';
import MemberProfileScreen from './src/MemberProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function CustomTabBar({ state, descriptors, navigation }) {
  const { theme } = useThemeContext();
  
  return (
    <View style={[navStyles.tabBarContainer, { backgroundColor: theme.tabBar }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

        const onPress = () => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        let iconName;
        if (route.name === 'Projects') iconName = 'folder-outline';
        if (route.name === 'Important') iconName = 'alert-circle-outline';
        if (route.name === 'Settings') iconName = 'settings-outline';

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={onPress}
            style={[
              navStyles.tabItem, 
              isFocused ? { backgroundColor: theme.tabBarActiveBg } : null
            ]}
          >
            <Ionicons 
              name={iconName} 
              size={24} 
              color={isFocused ? theme.tabBarActive : theme.tabBarInactive} 
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function MainTabs() {
  const { theme } = useThemeContext();
  return (
    <Tab.Navigator
      tabBar={props => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
      }}
    >
      <Tab.Screen name="Projects" component={HomeScreen} />
      <Tab.Screen name="Important" component={TasksScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AppContent() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [initialRoute, setInitialRoute] = React.useState('Login');
  const { theme, isDarkMode } = useThemeContext();

  React.useEffect(() => {
    initSyncManager();
    const checkToken = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        if (token) {
          setCurrentUserToken(token);
          setInitialRoute('Main');
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    checkToken();
  }, []);

  const PlanixTheme = {
    ...(isDarkMode ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDarkMode ? DarkTheme.colors : DefaultTheme.colors),
      background: theme.background,
      card: theme.card,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
    },
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={PlanixTheme}>
      <Stack.Navigator 
      initialRouteName={initialRoute}
      screenOptions={{
        animation: 'slide_from_right',
        headerStyle: { backgroundColor: theme.card },
        headerTintColor: theme.primary,
        headerTitleStyle: { fontWeight: 'bold' },
        contentStyle: { backgroundColor: theme.background }
      }}
    >
      <Stack.Screen 
        name="Login" 
        component={LoginScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="Signup" 
        component={SignupScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="ForgotPassword" 
        component={ForgotPasswordScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="Main" 
        component={MainTabs} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="ProjectDetail" 
        component={ProjectDetailScreen} 
        options={({ route }) => ({ title: route.params?.project?.title || 'Project Details' })}
      />
      <Stack.Screen 
        name="ProjectForm" 
        component={ProjectFormScreen} 
        options={{ presentation: 'modal', headerShown: false }}
      />
      <Stack.Screen 
        name="MemberProfile" 
        component={MemberProfileScreen} 
        options={({ route }) => ({ title: route.params?.member?.name || 'Member Profile' })}
      />
    </Stack.Navigator>
  </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <CurrencyProvider>
        <AppContent />
      </CurrencyProvider>
    </ThemeProvider>
  );
}

const navStyles = StyleSheet.create({
  tabBarContainer: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    borderRadius: 30,
    height: 60,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    paddingHorizontal: 10,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    width: 46,
    borderRadius: 23,
  }
});
