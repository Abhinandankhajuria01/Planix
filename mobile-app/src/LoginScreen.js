import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform, Animated, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { login, setCurrentUserToken } from './api';
import { LinearGradient } from 'expo-linear-gradient';

export default function LoginScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleLogin = async () => {
        try {
            const result = await login(email, password);
            if (result.token) {
                setCurrentUserToken(result.token);
                await AsyncStorage.setItem('userToken', result.token);
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            }
        } catch (err) {
            Alert.alert('Login Failed', err.message);
        }
    };

    return (
        <LinearGradient
            colors={['#F5F8FC', '#E1E9F5', '#CDDBED']}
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
                    />
                    
                    <Text style={styles.label}>Password</Text>
                    <TextInput 
                        style={styles.input} 
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                    />
                    
                    <TouchableOpacity style={styles.button} onPress={handleLogin}>
                        <Text style={styles.buttonText}>Log In</Text>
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

const styles = StyleSheet.create({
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
        backgroundColor: '#0D325E',
        opacity: 0.05,
    },
    vectorCircleBottomLeft: {
        position: 'absolute',
        bottom: -50,
        left: -100,
        width: 250,
        height: 250,
        borderRadius: 125,
        backgroundColor: '#4A90E2',
        opacity: 0.08,
    },
    vectorDot: {
        position: 'absolute',
        top: 150,
        left: 40,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#0D325E',
        opacity: 0.1,
    },
    logo: {
        width: 380,
        height: 190,
        alignSelf: 'center',
        marginBottom: 5,
        marginTop: -50,
    },
    card: {
        backgroundColor: '#F0F4F8',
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
        color: '#7A8B99',
        fontSize: 14,
        marginBottom: 8,
        fontWeight: '500',
    },
    input: {
        backgroundColor: '#FFFFFF',
        color: '#1E272E',
        borderRadius: 16,
        padding: 14,
        fontSize: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#E0E6ED',
    },
    button: {
        backgroundColor: '#0D325E',
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    linksContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
    },
    linkText: {
        color: '#0D325E',
        fontSize: 14,
        fontWeight: '600',
    }
});
