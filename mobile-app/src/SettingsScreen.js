import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from './ThemeContext';
import { useCurrency, CURRENCIES } from './CurrencyContext';
import { useLanguage, LANGUAGES } from './LanguageContext';
import { updateProfileName, updatePassword, setCurrentUserToken } from './api';
import { SYNC_QUEUE_KEY } from './SyncManager';
import { error } from './logger';

export default function SettingsScreen({ navigation }) {
    const { theme, isDarkMode, themeMode, changeThemeMode } = useThemeContext();
    const { currency, changeCurrency } = useCurrency();
    const { language, changeLanguage, t } = useLanguage();
    const styles = getStyles(theme);

    const [userEmail, setUserEmail] = useState('');
    const [userName, setUserName] = useState('');
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [langModalVisible, setLangModalVisible] = useState(false);
    const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
    
    // Modal states
    const [editName, setEditName] = useState('');
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const [langSearch, setLangSearch] = useState('');
    const [currencySearch, setCurrencySearch] = useState('');

    useEffect(() => {
        fetchUser();
    }, []);

    const fetchUser = async () => {
        try {
            const email = await SecureStore.getItemAsync('userEmail');
            const name = await AsyncStorage.getItem('userName');
            if (email) setUserEmail(email);
            if (name) setUserName(name);
        } catch (e) {
            error('[SettingsScreen] Failed to load user info', e);
        }
    };

    const handleLogout = () => {
        Alert.alert(t('Logout'), 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            { 
                text: t('Logout'), 
                style: 'destructive',
                onPress: async () => {
                    // Clear in-memory JWT so background tasks cannot fire after logout
                    setCurrentUserToken(null);
                    await SecureStore.deleteItemAsync('userToken');
                    await SecureStore.deleteItemAsync('userEmail');
                    await AsyncStorage.multiRemove(['userName', SYNC_QUEUE_KEY]);
                    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
                }
            }
        ]);
    };

    const handleOpenEditProfile = () => {
        setEditName(userName);
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setEditModalVisible(true);
    };

    const handleSaveProfile = async () => {
        setIsSaving(true);
        try {
            // Update Name
            if (editName.trim() && editName.trim() !== userName) {
                await updateProfileName(editName.trim());
                setUserName(editName.trim());
            }

            // Update Password
            if (oldPassword || newPassword || confirmPassword) {
                if (!oldPassword) throw new Error("Please enter your current password.");
                if (newPassword !== confirmPassword) throw new Error("New passwords do not match.");
                if (newPassword.length < 8) throw new Error("New password must be at least 8 characters.");
                if (newPassword.length > 128) throw new Error("New password is too long.");
                
                await updatePassword(oldPassword, newPassword);
                Alert.alert("Success", "Password updated successfully!");
            }

            setEditModalVisible(false);
        } catch (error) {
            Alert.alert('Error', error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const filteredLanguages = LANGUAGES.filter(l => 
        l.name.toLowerCase().includes(langSearch.toLowerCase()) || 
        l.nativeName.toLowerCase().includes(langSearch.toLowerCase())
    );

    const filteredCurrencies = CURRENCIES.filter(c => 
        c.name.toLowerCase().includes(currencySearch.toLowerCase()) ||
        c.code.toLowerCase().includes(currencySearch.toLowerCase())
    );

    return (
        <ScrollView style={styles.container}>
            <View style={styles.headerContainer}>
                <Text style={styles.header}>{t("Settings")}</Text>
            </View>

            {/* Profile Section */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Profile</Text>
                <TouchableOpacity onPress={handleOpenEditProfile} activeOpacity={0.7}>
                    <View style={styles.profileCard}>
                        <View style={styles.avatar}>
                            <Ionicons name="person" size={30} color={theme.primary} />
                        </View>
                        <View style={styles.profileInfo}>
                            <Text style={styles.profileName}>{userName || 'User'}</Text>
                            <Text style={styles.profileEmail}>{userEmail || 'Loading...'}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
                    </View>
                </TouchableOpacity>
            </View>

            {/* Theme Section */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Appearance</Text>
                <View style={styles.card}>
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => changeThemeMode('system')}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="phone-portrait-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>System Default</Text>
                        </View>
                        {themeMode === 'system' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                    </TouchableOpacity>
                    <View style={styles.divider} />
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => changeThemeMode('light')}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="sunny-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>{t("Light Mode")}</Text>
                        </View>
                        {themeMode === 'light' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                    </TouchableOpacity>
                    <View style={styles.divider} />
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => changeThemeMode('dark')}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="moon-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>{t("Dark Mode")}</Text>
                        </View>
                        {themeMode === 'dark' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                    </TouchableOpacity>
                </View>
            </View>

            {/* Language Section */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t("Language")}</Text>
                <View style={styles.card}>
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => setLangModalVisible(true)}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="globe-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>{language.nativeName} ({language.name})</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Currency Section */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t("Currency")}</Text>
                <View style={styles.card}>
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => setCurrencyModalVisible(true)}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="cash-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>{currency.symbol} - {currency.name}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Legal Section */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Legal</Text>
                <View style={styles.card}>
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => navigation.navigate('PrivacyPolicy')}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="shield-checkmark-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>Privacy Policy</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
                    </TouchableOpacity>
                    <View style={styles.divider} />
                    <TouchableOpacity 
                        style={styles.row}
                        onPress={() => navigation.navigate('TermsOfService')}
                    >
                        <View style={styles.rowLeft}>
                            <Ionicons name="document-text-outline" size={20} color={theme.text} style={styles.icon} />
                            <Text style={styles.rowText}>Terms of Service</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Account Actions */}
            <View style={styles.section}>
                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={20} color={theme.danger} style={{ marginRight: 8 }} />
                    <Text style={styles.logoutButtonText}>{t("Logout")}</Text>
                </TouchableOpacity>
            </View>
            
            <View style={{ height: 100 }} />

            {/* Edit Profile Modal */}
            <Modal visible={editModalVisible} animationType="slide" transparent={true}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Edit Profile</Text>
                            <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                                <Ionicons name="close" size={24} color={theme.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={styles.inputLabel}>Full Name</Text>
                            <TextInput
                                style={styles.input}
                                value={editName}
                                onChangeText={setEditName}
                                placeholder="Enter your name"
                                placeholderTextColor={theme.textSecondary}
                            />

                            <View style={styles.passwordSection}>
                                <Text style={styles.passwordSectionTitle}>Change Password</Text>
                                <Text style={styles.passwordDesc}>Leave blank if you don't want to change your password.</Text>
                                
                                <Text style={styles.inputLabel}>Current Password</Text>
                                <TextInput
                                    style={styles.input}
                                    value={oldPassword}
                                    onChangeText={setOldPassword}
                                    placeholder="••••••••"
                                    placeholderTextColor={theme.textSecondary}
                                    secureTextEntry
                                />

                                <Text style={styles.inputLabel}>New Password</Text>
                                <TextInput
                                    style={styles.input}
                                    value={newPassword}
                                    onChangeText={setNewPassword}
                                    placeholder="••••••••"
                                    placeholderTextColor={theme.textSecondary}
                                    secureTextEntry
                                />

                                <Text style={styles.inputLabel}>Confirm New Password</Text>
                                <TextInput
                                    style={styles.input}
                                    value={confirmPassword}
                                    onChangeText={setConfirmPassword}
                                    placeholder="••••••••"
                                    placeholderTextColor={theme.textSecondary}
                                    secureTextEntry
                                />
                            </View>

                            <TouchableOpacity 
                                style={styles.saveButton} 
                                onPress={handleSaveProfile}
                                disabled={isSaving}
                            >
                                <Text style={styles.saveButtonText}>
                                    {isSaving ? "Saving..." : "Save Changes"}
                                </Text>
                            </TouchableOpacity>
                            <View style={{ height: 40 }} />
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Language Modal */}
            <Modal visible={langModalVisible} animationType="slide" transparent={true}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("Select Language")}</Text>
                            <TouchableOpacity onPress={() => setLangModalVisible(false)}>
                                <Ionicons name="close" size={24} color={theme.text} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={18} color={theme.textSecondary} />
                            <TextInput 
                                style={styles.searchInput}
                                placeholder="Search..."
                                value={langSearch}
                                onChangeText={setLangSearch}
                            />
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {filteredLanguages.map((item, index) => (
                                <View key={item.code}>
                                    <TouchableOpacity 
                                        style={styles.row}
                                        onPress={() => {
                                            changeLanguage(item.code);
                                            setLangModalVisible(false);
                                        }}
                                    >
                                        <View style={styles.rowLeft}>
                                            <Text style={styles.rowText}>{item.nativeName} - {item.name}</Text>
                                        </View>
                                        {language.code === item.code && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                                    </TouchableOpacity>
                                    {index < filteredLanguages.length - 1 && <View style={styles.divider} />}
                                </View>
                            ))}
                            <View style={{ height: 40 }} />
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Currency Modal */}
            <Modal visible={currencyModalVisible} animationType="slide" transparent={true}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>{t("Select Currency")}</Text>
                            <TouchableOpacity onPress={() => setCurrencyModalVisible(false)}>
                                <Ionicons name="close" size={24} color={theme.text} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={18} color={theme.textSecondary} />
                            <TextInput 
                                style={styles.searchInput}
                                placeholder="Search..."
                                value={currencySearch}
                                onChangeText={setCurrencySearch}
                            />
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {filteredCurrencies.map((item, index) => (
                                <View key={item.code}>
                                    <TouchableOpacity 
                                        style={styles.row}
                                        onPress={() => {
                                            changeCurrency(item.code);
                                            setCurrencyModalVisible(false);
                                        }}
                                    >
                                        <View style={styles.rowLeft}>
                                            <Text style={styles.rowText}>{item.symbol} - {item.name}</Text>
                                        </View>
                                        {currency.code === item.code && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                                    </TouchableOpacity>
                                    {index < filteredCurrencies.length - 1 && <View style={styles.divider} />}
                                </View>
                            ))}
                            <View style={{ height: 40 }} />
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

        </ScrollView>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
    },
    headerContainer: {
        padding: 24,
        paddingTop: 60,
        paddingBottom: 20,
    },
    header: {
        fontSize: 32,
        fontWeight: 'bold',
        color: theme.text,
    },
    section: {
        marginBottom: 24,
        paddingHorizontal: 16,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: theme.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: 12,
        marginLeft: 8,
    },
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.card,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
    },
    avatar: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: theme.isDark ? 'rgba(74, 144, 226, 0.1)' : 'rgba(13, 50, 94, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    profileInfo: {
        flex: 1,
    },
    profileName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    profileEmail: {
        fontSize: 14,
        color: theme.textSecondary,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
        overflow: 'hidden',
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        backgroundColor: theme.card,
    },
    rowLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    icon: {
        marginRight: 12,
        width: 24,
        textAlign: 'center',
    },
    rowText: {
        fontSize: 16,
        color: theme.text,
    },
    divider: {
        height: 1,
        backgroundColor: theme.border,
        marginLeft: 52, // Align with text
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.isDark ? 'rgba(255, 107, 107, 0.1)' : 'rgba(231, 76, 60, 0.1)',
        padding: 16,
        borderRadius: 16,
        marginTop: 12,
    },
    logoutButtonText: {
        color: theme.danger,
        fontSize: 16,
        fontWeight: 'bold',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: theme.overlay,
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: theme.background,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 24,
        paddingBottom: 40,
        maxHeight: '90%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: theme.text,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.isDark ? '#333' : '#F5F5F5',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginBottom: 16,
    },
    searchInput: {
        flex: 1,
        marginLeft: 8,
        fontSize: 14,
        color: theme.text,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.textSecondary,
        marginBottom: 8,
    },
    input: {
        backgroundColor: theme.inputBackground,
        color: theme.text,
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        borderWidth: 1,
        borderColor: theme.border,
        marginBottom: 20,
    },
    passwordSection: {
        marginTop: 10,
        paddingTop: 20,
        borderTopWidth: 1,
        borderColor: theme.border,
    },
    passwordSectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 4,
    },
    passwordDesc: {
        fontSize: 14,
        color: theme.textSecondary,
        marginBottom: 20,
    },
    saveButton: {
        backgroundColor: theme.primary,
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        marginTop: 10,
    },
    saveButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    }
});
