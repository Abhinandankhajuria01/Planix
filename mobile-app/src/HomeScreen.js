import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert, LayoutAnimation, Animated, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getProjects, deleteProject } from './api';
import { useCurrency, CURRENCIES } from './CurrencyContext';
import { useThemeContext } from './ThemeContext';

export default function HomeScreen({ navigation }) {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const isFocused = useIsFocused();
    const { currency, changeCurrency } = useCurrency();
    const { theme } = useThemeContext();
    const styles = getStyles(theme);

    useEffect(() => {
        if (isFocused) {
            loadProjects();
        }
    }, [isFocused]);

    const loadProjects = async () => {
        try {
            const data = await getProjects();
            setProjects(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = (id) => {
        Alert.alert('Delete Project', 'Are you sure you want to delete this project?', [
            { text: 'Cancel', style: 'cancel' },
            { 
                text: 'Delete', 
                style: 'destructive',
                onPress: async () => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    await deleteProject(id);
                    loadProjects();
                }
            }
        ]);
    };

    const renderProject = ({ item, index }) => (
        <TouchableOpacity 
            style={styles.card} 
            onPress={() => navigation.navigate('ProjectDetail', { project: item })}
        >
            <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={[
                        styles.cardStatus,
                        item.status === 'Active' && { color: theme.success },
                        item.status === 'Planned' && { color: theme.warning },
                        item.status === 'Completed' && { color: theme.text },
                        item.status === 'Terminated' && { color: theme.danger }
                    ]}>{item.status}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                    <TouchableOpacity onPress={() => navigation.navigate('ProjectForm', { project: item })} style={[styles.actionBtn, { paddingBottom: 8 }]}>
                        <Text style={styles.actionText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.actionBtn}>
                        <Text style={[styles.actionText, { color: theme.danger }]}>Delete</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <View style={styles.topRow}>
                <Text style={styles.header}>All Projects</Text>
            </View>
            {loading ? (
                <ActivityIndicator size="large" color={theme.primary} />
            ) : projects.length === 0 ? (
                <Text style={styles.emptyText}>No projects yet.</Text>
            ) : (
                <FlatList
                    data={projects}
                    keyExtractor={item => item.id}
                    renderItem={renderProject}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}
            
            <TouchableOpacity 
                style={styles.fab} 
                onPress={() => navigation.navigate('ProjectForm')}
            >
                <Text style={styles.fabText}>+</Text>
            </TouchableOpacity>
        </View>
    );
}

const getStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.background,
        padding: 16,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: theme.text,
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        marginTop: 10,
    },
    logoutText: {
        color: theme.danger,
        fontSize: 16,
        fontWeight: '600',
    },
    emptyText: {
        color: theme.textSecondary,
        textAlign: 'center',
        marginTop: 40,
        fontSize: 16,
    },
    card: {
        backgroundColor: theme.card,
        borderRadius: 20,
        padding: 20,
        marginBottom: 16,
        borderWidth: 0,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.text,
        marginBottom: 8,
    },
    cardStatus: {
        color: theme.primary,
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 8,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    cardActions: {
        flexDirection: 'row',
    },
    actionBtn: {
        marginLeft: 12,
        padding: 4,
    },
    actionText: {
        color: theme.primary,
        fontSize: 14,
        fontWeight: '600',
    },
    fab: {
        position: 'absolute',
        bottom: 100,
        right: 24,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: theme.primary,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 5,
    },
    fabText: {
        fontSize: 32,
        color: '#FFFFFF',
        lineHeight: 34,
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
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.textSecondary,
        marginBottom: 12,
    },
    currencyOption: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 12,
        backgroundColor: theme.card,
        marginBottom: 8,
    },
    currencyOptionSelected: {
        backgroundColor: theme.cardSecondary,
        borderWidth: 1,
        borderColor: theme.primary,
    },
    currencyText: {
        fontSize: 16,
        color: theme.text,
    }
});
