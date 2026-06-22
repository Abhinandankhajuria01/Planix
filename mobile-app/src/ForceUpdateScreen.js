import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Image, SafeAreaView } from 'react-native';
import { useThemeContext, lightTheme } from './ThemeContext';

export default function ForceUpdateScreen({ latestVersion }) {
    // For critical blocking screens, it's often safer to force a specific theme 
    // to ensure text readability if the user's system theme is inconsistent.
    const theme = lightTheme; 
    const styles = getStyles(theme);

    const handleUpdate = () => {
        // In a real production app, you would link to your App Store / Play Store URL here.
        // For now, we'll use a placeholder or generic link.
        Linking.openURL('https://planix.com/download');
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <Image 
                    source={require('../assets/logo.png')} 
                    style={styles.logo} 
                    resizeMode="contain"
                />
                
                <View style={styles.card}>
                    <Text style={styles.title}>Update Required</Text>
                    <Text style={styles.message}>
                        You are using an older version of Planix. We've introduced critical security and sync improvements in version {latestVersion || ''} that require you to update before continuing.
                    </Text>
                    
                    <Text style={styles.subMessage}>
                        Please visit the App Store or Google Play Store to download the latest version.
                    </Text>

                    <TouchableOpacity style={styles.button} onPress={handleUpdate}>
                        <Text style={styles.buttonText}>Update Now</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    logo: {
        width: 250,
        height: 100,
        marginBottom: 40,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 24,
        padding: 30,
        width: '100%',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 5,
        borderWidth: 1,
        borderColor: theme.border,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.danger,
        marginBottom: 16,
        textAlign: 'center',
    },
    message: {
        fontSize: 16,
        color: theme.text,
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 16,
    },
    subMessage: {
        fontSize: 14,
        color: theme.textSecondary,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 30,
    },
    button: {
        backgroundColor: theme.primary,
        paddingVertical: 16,
        paddingHorizontal: 32,
        borderRadius: 16,
        width: '100%',
        alignItems: 'center',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    }
});
