import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Alert, LayoutAnimation, Animated } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { getProjects, deleteProject } from './api';

export default function HomeScreen({ navigation }) {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const isFocused = useIsFocused();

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
                        item.status === 'Active' && { color: '#2ECC71' },
                        item.status === 'Planned' && { color: '#F1C40F' },
                        item.status === 'Completed' && { color: '#1E272E' },
                        item.status === 'Terminated' && { color: '#E74C3C' }
                    ]}>{item.status}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                    <TouchableOpacity onPress={() => navigation.navigate('ProjectForm', { project: item })} style={[styles.actionBtn, { paddingBottom: 8 }]}>
                        <Text style={styles.actionText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.actionBtn}>
                        <Text style={[styles.actionText, { color: '#E74C3C' }]}>Delete</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <View style={styles.topRow}>
                <Text style={styles.header}>All Projects</Text>
                <TouchableOpacity onPress={async () => {
                    await AsyncStorage.removeItem('userToken');
                    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
                }}>
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>
            {loading ? (
                <ActivityIndicator size="large" color="#0D325E" />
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

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        padding: 16,
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1E272E',
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        marginTop: 10,
    },
    logoutText: {
        color: '#E74C3C',
        fontSize: 16,
        fontWeight: '600',
    },
    emptyText: {
        color: '#7A8B99',
        textAlign: 'center',
        marginTop: 40,
        fontSize: 16,
    },
    card: {
        backgroundColor: '#F0F4F8',
        borderRadius: 20,
        padding: 20,
        marginBottom: 16,
        borderWidth: 0,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1E272E',
        marginBottom: 8,
    },
    cardStatus: {
        color: '#0D325E',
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
        color: '#0D325E',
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
        backgroundColor: '#0D325E',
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
    }
});
