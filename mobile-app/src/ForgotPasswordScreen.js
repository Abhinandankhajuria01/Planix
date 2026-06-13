import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { resetPassword } from './api';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeContext } from './ThemeContext';

export default function ForgotPasswordScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

    const handleReset = async () => {
        try {
            if (!email || !newPassword) {
                Alert.alert('Error', 'Please fill all fields');
                return;
            }
            await resetPassword(email, newPassword);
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
                style={{ flex: 1, justifyContent: 'center' }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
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

                    <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
                        <Text style={styles.linkText}>Back to Log In</Text>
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
        width: 380,
        height: 190,
        alignSelf: 'center',
        marginBottom: 5,
        marginTop: -50,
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
