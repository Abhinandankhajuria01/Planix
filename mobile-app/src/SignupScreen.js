import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Animated, Image, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signup, sendOtp, setCurrentUserToken } from './api';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext, lightTheme } from './ThemeContext';
import { Ionicons } from '@expo/vector-icons';

export default function SignupScreen({ navigation }) {
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [agreedToTerms, setAgreedToTerms] = useState(false);
    const theme = lightTheme; // Force light mode for signup screen
    const styles = getStyles(theme);

    const handleSendOtp = async () => {
        if (isLoading) return;
        try {
            if (!email) {
                Alert.alert('Error', 'Please enter your email first');
                return;
            }
            // Basic email format validation (fixes issue #14)
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.trim())) {
                Alert.alert('Error', 'Please enter a valid email address');
                return;
            }
            setIsLoading(true);
            await sendOtp(email, 'signup');
            setOtpSent(true);
            Alert.alert('OTP Sent', 'Check your email for the OTP code.');
        } catch (err) {
            Alert.alert('Error', err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSignup = async () => {
        if (isLoading) return;
        try {
            if (!agreedToTerms) {
                Alert.alert('Error', 'You must agree to the Terms of Service and Privacy Policy to register.');
                return;
            }
            if (!firstName || !lastName || !email || !password || !otp) {
                Alert.alert('Error', 'Please fill all fields including OTP');
                return;
            }
            // Password strength validation (fixes issue #15)
            if (password.length < 8) {
                Alert.alert('Error', 'Password must be at least 8 characters');
                return;
            }
            if (password.length > 128) {
                Alert.alert('Error', 'Password must be at most 128 characters');
                return;
            }
            setIsLoading(true);
            const fullName = `${firstName.trim()} ${lastName.trim()}`;
            const result = await signup(fullName, email, password, otp);
            if (result.token) {
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            }
        } catch (err) {
            Alert.alert('Signup Failed', err.message);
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
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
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
                            editable={!otpSent}
                            placeholderTextColor={theme.textSecondary}
                        />

                        {!otpSent ? (
                            <>
                                <TouchableOpacity 
                                    style={[styles.button, isLoading && { opacity: 0.6 }]} 
                                    onPress={handleSendOtp}
                                    disabled={isLoading}
                                >
                                    <Text style={styles.buttonText}>{isLoading ? 'Sending...' : 'Send OTP'}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
                                    <Text style={styles.linkText}>Already have an account? Log In</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <>
                                <Text style={styles.label}>OTP Code</Text>
                                <TextInput 
                                    style={styles.input} 
                                    value={otp}
                                    onChangeText={setOtp}
                                    keyboardType="number-pad"
                                    placeholderTextColor={theme.textSecondary}
                                />
                                
                                <Text style={styles.label}>First Name</Text>
                                <TextInput 
                                    style={styles.input} 
                                    value={firstName}
                                    onChangeText={setFirstName}
                                    placeholderTextColor={theme.textSecondary}
                                />

                                <Text style={styles.label}>Last Name</Text>
                                <TextInput 
                                    style={styles.input} 
                                    value={lastName}
                                    onChangeText={setLastName}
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
                                    style={styles.checkboxContainer} 
                                    onPress={() => setAgreedToTerms(!agreedToTerms)}
                                    activeOpacity={0.7}
                                >
                                    <View style={[styles.checkbox, agreedToTerms && styles.checkboxChecked]}>
                                        {agreedToTerms && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                                    </View>
                                    <Text style={styles.disclaimerText}>
                                        I agree to the{' '}
                                        <Text style={styles.disclaimerLink} onPress={() => navigation.navigate('TermsOfService')}>
                                            Terms of Service
                                        </Text>
                                        {' '}and{' '}
                                        <Text style={styles.disclaimerLink} onPress={() => navigation.navigate('PrivacyPolicy')}>
                                            Privacy Policy
                                        </Text>
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity 
                                    style={[styles.button, isLoading && { opacity: 0.6 }]} 
                                    onPress={handleSignup}
                                    disabled={isLoading}
                                >
                                    <Text style={styles.buttonText}>{isLoading ? 'Registering...' : 'Register'}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.linkButton} onPress={() => setOtpSent(false)}>
                                    <Text style={styles.linkText}>Change Email</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </ScrollView>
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
    },
    disclaimerText: {
        color: theme.textSecondary,
        fontSize: 12,
        lineHeight: 18,
        flex: 1,
    },
    disclaimerLink: {
        color: theme.primary,
        fontWeight: 'bold',
    },
    checkboxContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 15,
        marginBottom: 15,
        paddingHorizontal: 5,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: theme.primary,
        marginRight: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: theme.primary,
    }
});
