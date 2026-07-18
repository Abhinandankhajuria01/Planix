import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, StyleSheet, LayoutAnimation, ActivityIndicator, AppState, Alert, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { jwtDecode } from "jwt-decode";
import { log } from './src/logger';
import * as Sentry from '@sentry/react-native';
import * as Device from 'expo-device';
import appJson from './app.json';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN || '',
  enableInExpoDevelopment: true,
  debug: __DEV__, // Only show Sentry debug logs during development
  tracesSampleRate: 1.0,
  enableUserInteractionTracing: true,
});

// Import Screens
import LoginScreen from './src/LoginScreen';
import SignupScreen from './src/SignupScreen';
import ForgotPasswordScreen from './src/ForgotPasswordScreen';
import ForceUpdateScreen from './src/ForceUpdateScreen';
import { setCurrentUserToken, setOnSessionExpired, API_URL } from './src/api';
import { initSyncManager } from './src/SyncManager';
import { CurrencyProvider } from './src/CurrencyContext';
import { LanguageProvider } from './src/LanguageContext';
import { ThemeProvider, useThemeContext } from './src/ThemeContext';
import HomeScreen from './src/HomeScreen';
import SettingsScreen from './src/SettingsScreen';
import TasksScreen from './src/TasksScreen';
import ProjectDetailScreen from './src/ProjectDetailScreen';
import ProjectFormScreen from './src/ProjectFormScreen';
import MemberProfileScreen from './src/MemberProfileScreen';
import PrivacyPolicyScreen from './src/PrivacyPolicyScreen';
import TermsOfServiceScreen from './src/TermsOfServiceScreen';
import EstimationsScreen from './src/EstimationsScreen';
import NewEstimationScreen from './src/NewEstimationScreen';
import EstimationResultScreen from './src/EstimationResultScreen';
import TeamScreen from './src/TeamScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
export const navigationRef = createNavigationContainerRef();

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
        if (route.name === 'Tasks') iconName = 'checkmark-done-outline';
        if (route.name === 'Team') iconName = 'people-outline';
        if (route.name === 'Estimations') iconName = 'calculator-outline';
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
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="Team" component={TeamScreen} />
      <Tab.Screen name="Estimations" component={EstimationsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AppContent() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [initialRoute, setInitialRoute] = React.useState('Login');
  const [isUpdateRequired, setIsUpdateRequired] = React.useState(false);
  const [latestVersion, setLatestVersion] = React.useState('');
  const [appState, setAppState] = React.useState(AppState.currentState);
  const { theme, isDarkMode } = useThemeContext();

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      setAppState(nextAppState);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  React.useEffect(() => {
    initSyncManager();

    setOnSessionExpired(() => {
      if (navigationRef.isReady()) {
        navigationRef.reset({ index: 0, routes: [{ name: 'Login' }] });
      }
    });

    const checkSecurityAndVersion = async () => {
      try {
        if (Device.isRootedExperimentalAsync) {
          const isRooted = await Device.isRootedExperimentalAsync();
          if (isRooted) {
            Alert.alert("Security Warning", "This device appears to be rooted or jailbroken. For your security, please be careful.");
          }
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const response = await fetch(`${API_URL}/version`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (response.ok) {
          const data = await response.json();
          const currentParts = appJson.expo.version.split('.').map(Number);
          const requiredParts = data.minimum_required_version.split('.').map(Number);
          
          let isTooOld = false;
          for (let i = 0; i < 3; i++) {
            if (currentParts[i] < requiredParts[i]) {
              isTooOld = true; break;
            } else if (currentParts[i] > requiredParts[i]) {
              break;
            }
          }
          if (isTooOld) {
            setLatestVersion(data.latest_version);
            setIsUpdateRequired(true);
            setIsLoading(false);
            return false;
          }
        }
      } catch (err) {
        log("[App] Error checking version/security", err);
      }
      return true;
    };

    const bootCheck = async () => {
      const securityPassed = await checkSecurityAndVersion();
      if (!securityPassed) return;

      try {
        const token = await SecureStore.getItemAsync('userToken');
        if (token) {
          const decoded = jwtDecode(token);
          const currentTime = Date.now() / 1000;
          if (decoded.exp && decoded.exp < currentTime) {
            log('[App] Token expired. Clearing session.');
            await SecureStore.deleteItemAsync('userToken');
            setInitialRoute('Login');
          } else {
            setCurrentUserToken(token);
            setInitialRoute('Main');
          }
        }
      } catch (e) {
        log('[App] Error validating token', e);
      } finally {
        setIsLoading(false);
      }
    };
    bootCheck();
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

  if (isUpdateRequired) {
    return <ForceUpdateScreen latestVersion={latestVersion} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer ref={navigationRef} theme={PlanixTheme}>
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
        <Stack.Screen
          name="PrivacyPolicy"
          component={PrivacyPolicyScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="TermsOfService"
          component={TermsOfServiceScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="NewEstimation"
          component={NewEstimationScreen}
          options={{ title: 'New Estimation', headerStyle: { backgroundColor: theme.background }, headerTintColor: theme.text }}
        />
        <Stack.Screen
          name="EstimationResult"
          component={EstimationResultScreen}
          options={{ title: 'AI Estimate Details', headerStyle: { backgroundColor: theme.background }, headerTintColor: theme.text }}
        />
      </Stack.Navigator>
    </NavigationContainer>
    {appState !== 'active' && (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center', zIndex: 9999 }]}>
        <Image source={require('./assets/logo.png')} style={{ width: 250, height: 100 }} resizeMode="contain" />
      </View>
    )}
  </View>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <CurrencyProvider>
          <AppContent />
        </CurrencyProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default Sentry.wrap(App);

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
