import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Animated, Image, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signup, setCurrentUserToken } from './api';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext, lightTheme } from './ThemeContext';

export default function SignupScreen({ navigation }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const theme = lightTheme; // Force light mode for signup screen
    const styles = getStyles(theme);

    const handleSignup = async () => {
        try {
            if (!name || !email || !password) {
                Alert.alert('Error', 'Please fill all fields');
                return;
            }
            const result = await signup(name, email, password);
            if (result.token) {
                setCurrentUserToken(result.token);
                await AsyncStorage.setItem('userToken', result.token);
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            }
        } catch (err) {
            Alert.alert('Signup Failed', err.message);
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
                <Image 
                    source={require('../assets/logo.png')} 
                    style={styles.logo} 
                    resizeMode="contain"
                />
                <View style={styles.card}>
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput 
                        style={styles.input} 
                        value={name}
                        onChangeText={setName}
                        placeholderTextColor={theme.textSecondary}
                    />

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
                    
                    <TouchableOpacity style={styles.button} onPress={handleSignup}>
                        <Text style={styles.buttonText}>Sign Up</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
                        <Text style={styles.linkText}>Already have an account? Log In</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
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
        color: '#FFFFFF', // Always white on primary
        fontSize: 16,
        fontWeight: 'bold',
    },
    linkButton: {
        marginTop: 20,
        alignItems: 'center',
    },
    linkText: {
        color: theme.primary,
        fontSize: 14,
        fontWeight: '600',
    }
});
