import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CurrencyContext = createContext();

export const CURRENCIES = [
    { code: 'USD', symbol: '$', name: 'US Dollar' },
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'GBP', symbol: '£', name: 'British Pound' },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
];

export const CurrencyProvider = ({ children }) => {
    const [currency, setCurrency] = useState(CURRENCIES[0]);

    useEffect(() => {
        const loadCurrency = async () => {
            try {
                const savedCode = await AsyncStorage.getItem('@planix_currency');
                if (savedCode) {
                    const found = CURRENCIES.find(c => c.code === savedCode);
                    if (found) setCurrency(found);
                }
            } catch (e) {
                console.error('Failed to load currency', e);
            }
        };
        loadCurrency();
    }, []);

    const changeCurrency = async (currencyCode) => {
        const found = CURRENCIES.find(c => c.code === currencyCode);
        if (found) {
            setCurrency(found);
            try {
                await AsyncStorage.setItem('@planix_currency', found.code);
            } catch (e) {
                console.error('Failed to save currency', e);
            }
        }
    };

    return (
        <CurrencyContext.Provider value={{ currency, changeCurrency }}>
            {children}
        </CurrencyContext.Provider>
    );
};

export const useCurrency = () => useContext(CurrencyContext);
