import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform, Animated, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { login, setCurrentUserToken } from './api';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext, lightTheme } from './ThemeContext';

export default function LoginScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const theme = lightTheme; // Force light mode for login screen
    const styles = getStyles(theme);

    const handleLogin = async () => {
        if (isLoading) return; // Prevent double submission
        if (!email.trim() || !password) {
            Alert.alert('Error', 'Please enter email and password');
            return;
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
            Alert.alert('Error', 'Please enter a valid email address');
            return;
        }
        setIsLoading(true);
        try {
            const result = await login(email, password);
            if (result.token) {
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            }
        } catch (err) {
            Alert.alert('Login Failed', err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <LinearGradient
            colors={[theme.gradientStart, theme.gradientMid, theme.gradientEnd]}
            style={styles.container}
        >
            <KeyboardAvoidingView 
                style={{ flex: 1, justifyContent: 'center' }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                {/* Decorative Vector Shapes in Background */}
                <View style={styles.vectorCircleTopRight} />
                <View style={styles.vectorCircleBottomLeft} />
                <View style={styles.vectorDot} />

                <Image 
                    source={require('../assets/logo.png')} 
                    style={styles.logo} 
                    resizeMode="contain"
                />
                <View style={styles.card}>
                    <Text style={styles.label}>Email</Text>
                    <TextInput 
                        style={styles.input} 
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholderTextColor={theme.textSecondary}
                    />
                    
                    <Text style={styles.label}>Password</Text>
                    <TextInput 
                        style={styles.input} 
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholderTextColor={theme.textSecondary}
                    />
                    
                    <TouchableOpacity 
                        style={[styles.button, isLoading && { opacity: 0.6 }]} 
                        onPress={handleLogin}
                        disabled={isLoading}
                    >
                        <Text style={styles.buttonText}>{isLoading ? 'Logging in...' : 'Log In'}</Text>
                    </TouchableOpacity>

                    <View style={styles.linksContainer}>
                        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
                            <Text style={styles.linkText}>Forgot Password?</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
                            <Text style={styles.linkText}>Create Account</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
        overflow: 'hidden', // to keep vectors from spilling
    },
    vectorCircleTopRight: {
        position: 'absolute',
        top: -100,
        right: -80,
        width: 300,
        height: 300,
        borderRadius: 150,
        backgroundColor: theme.primary,
        opacity: 0.05,
    },
    vectorCircleBottomLeft: {
        position: 'absolute',
        bottom: -50,
        left: -100,
        width: 250,
        height: 250,
        borderRadius: 125,
        backgroundColor: theme.primary,
        opacity: 0.08,
    },
    vectorDot: {
        position: 'absolute',
        top: 150,
        left: 40,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: theme.primary,
        opacity: 0.1,
    },
    logo: {
        width: 300,
        height: 150,
        alignSelf: 'center',
        marginBottom: 20,
        marginTop: -30,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 2,
        borderWidth: 0,
    },
    label: {
        color: theme.textSecondary,
        fontSize: 14,
        marginBottom: 8,
        fontWeight: '500',
    },
    input: {
        backgroundColor: theme.inputBackground,
        color: theme.text,
        borderRadius: 16,
        padding: 14,
        fontSize: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: theme.border,
    },
    button: {
        backgroundColor: theme.primary,
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#FFFFFF', // Always white on primary button
        fontSize: 16,
        fontWeight: 'bold',
    },
    linksContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
    },
    linkText: {
        color: theme.primary,
        fontSize: 14,
        fontWeight: '600',
    }
});
