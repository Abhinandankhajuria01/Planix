import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { getTasks } from './api';

export default function CalendarScreen() {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const isFocused = useIsFocused();

    useEffect(() => {
        if (isFocused) {
            loadTasks();
        }
    }, [isFocused]);

    const loadTasks = async () => {
        try {
            const data = await getTasks();
            setTasks(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const renderTask = ({ item }) => (
        <View style={styles.card}>
            <Text style={styles.date}>{item.date}</Text>
            <Text style={styles.desc}>{item.desc}</Text>
            <Text style={styles.project}>Project ID: {item.project_id}</Text>
        </View>
    );

    return (
        <View style={styles.container}>
            <Text style={styles.header}>Upcoming Tasks</Text>
            {loading ? (
                <ActivityIndicator size="large" color="#0D325E" />
            ) : tasks.length === 0 ? (
                <Text style={styles.emptyText}>No upcoming tasks scheduled.</Text>
            ) : (
                <FlatList
                    data={tasks}
                    keyExtractor={item => item.id}
                    renderItem={renderTask}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}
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
        marginBottom: 20,
        marginTop: 10,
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
        borderLeftWidth: 6,
        borderLeftColor: '#0D325E',
    },
    date: {
        color: '#0D325E',
        fontSize: 14,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    desc: {
        fontSize: 16,
        color: '#1E272E',
        marginBottom: 8,
    },
    project: {
        color: '#7A8B99',
        fontSize: 12,
    }
});
