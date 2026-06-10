import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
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
import HomeScreen from './src/HomeScreen';
import CalendarScreen from './src/CalendarScreen';
import TasksScreen from './src/TasksScreen';
import ProjectDetailScreen from './src/ProjectDetailScreen';
import ProjectFormScreen from './src/ProjectFormScreen';
import MemberProfileScreen from './src/MemberProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const PlanixTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#FFFFFF',
    card: '#F0F4F8',
    text: '#1E272E',
    border: '#E0E6ED',
    primary: '#0D325E',
  },
};

function CustomTabBar({ state, descriptors, navigation }) {
  return (
    <View style={navStyles.tabBarContainer}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = route.name;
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
        if (route.name === 'Calendar') iconName = 'calendar-outline';

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={onPress}
            style={[navStyles.tabItem, isFocused ? navStyles.tabItemFocused : null]}
          >
            <Ionicons name={iconName} size={24} color={isFocused ? '#FFFFFF' : '#7A8B99'} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={props => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: '#1E272E',
        animation: 'shift',
      }}
    >
      <Tab.Screen name="Projects" component={HomeScreen} />
      <Tab.Screen name="Important" component={TasksScreen} />
      <Tab.Screen name="Calendar" component={CalendarScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [initialRoute, setInitialRoute] = React.useState('Login');

  React.useEffect(() => {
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

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0D325E" />
      </View>
    );
  }

  return (
    <NavigationContainer theme={PlanixTheme}>
      <Stack.Navigator 
        initialRouteName={initialRoute}
        screenOptions={{
          animation: 'slide_from_right',
          headerStyle: { backgroundColor: '#F0F4F8' },
          headerTintColor: '#0D325E',
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: '#FFFFFF' }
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

const navStyles = StyleSheet.create({
  tabBarContainer: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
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
  },
  tabItemFocused: {
    backgroundColor: '#0D325E',
  }
});
