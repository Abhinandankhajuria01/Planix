import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Image, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { resetPassword, sendOtp } from './api';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext, lightTheme } from './ThemeContext';

export default function ForgotPasswordScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const theme = lightTheme; // Force light mode for forgot password screen
    const styles = getStyles(theme);

    const handleSendOtp = async () => {
        try {
            if (!email) {
                Alert.alert('Error', 'Please enter your email first');
                return;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email.trim())) {
                Alert.alert('Error', 'Please enter a valid email address');
                return;
            }
            await sendOtp(email, 'reset');
            setOtpSent(true);
            Alert.alert('OTP Sent', 'Check your email for the OTP code.');
        } catch (err) {
            Alert.alert('Error', err.message);
        }
    };

    const handleReset = async () => {
        try {
            if (!email || !otp || !newPassword) {
                Alert.alert('Error', 'Please fill all fields');
                return;
            }
            if (newPassword.length < 8) {
                Alert.alert('Error', 'Password must be at least 8 characters');
                return;
            }
            if (newPassword.length > 128) {
                Alert.alert('Error', 'Password must be at most 128 characters');
                return;
            }
            await resetPassword(email, otp, newPassword);
            Alert.alert('Success', 'Your password has been reset successfully.', [
                { text: 'OK', onPress: () => navigation.goBack() }
            ]);
        } catch (err) {
            Alert.alert('Reset Failed', err.message);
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
                        <Text style={styles.label}>Account Email</Text>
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
                                <TouchableOpacity style={styles.button} onPress={handleSendOtp}>
                                    <Text style={styles.buttonText}>Send OTP</Text>
                                </TouchableOpacity>

                                <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
                                    <Text style={styles.linkText}>Back to Log In</Text>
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

                                <Text style={styles.label}>New Password</Text>
                                <TextInput 
                                    style={styles.input} 
                                    value={newPassword}
                                    onChangeText={setNewPassword}
                                    secureTextEntry
                                    placeholderTextColor={theme.textSecondary}
                                />
                                
                                <TouchableOpacity style={styles.button} onPress={handleReset}>
                                    <Text style={styles.buttonText}>Update Password</Text>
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
