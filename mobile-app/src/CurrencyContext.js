import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { error } from './logger';

const CurrencyContext = createContext();

export const getLocaleForCurrency = (code) => {
    const localeMap = {
        INR: 'en-IN',
        PKR: 'en-IN',
        BDT: 'en-IN',
        LKR: 'en-IN',
        NPR: 'en-IN',
        USD: 'en-US',
        EUR: 'de-DE',
        GBP: 'en-GB',
        AUD: 'en-AU',
        CAD: 'en-CA',
        JPY: 'ja-JP',
        CNY: 'zh-CN',
        CHF: 'de-CH',
        RUB: 'ru-RU',
        BRL: 'pt-BR',
        ZAR: 'en-ZA',
        MXN: 'es-MX',
        SGD: 'en-SG',
        HKD: 'en-HK',
        NZD: 'en-NZ',
        SEK: 'sv-SE',
        NOK: 'nb-NO',
        DKK: 'da-DK',
        TRY: 'tr-TR',
        KRW: 'ko-KR',
        IDR: 'id-ID',
        MYR: 'ms-MY',
        PHP: 'en-PH',
        THB: 'th-TH',
        VND: 'vi-VN',
        PLN: 'pl-PL',
        HUF: 'hu-HU',
        CZK: 'cs-CZ',
        ILS: 'he-IL',
        CLP: 'es-CL',
        COP: 'es-CO',
        ARS: 'es-AR',
        PEN: 'es-PE',
        SAR: 'ar-SA',
        AED: 'ar-AE',
        QAR: 'ar-QA',
        KWD: 'ar-KW',
        EGP: 'ar-EG',
        NGN: 'en-NG',
        KES: 'en-KE',
        GHS: 'en-GH',
        MAD: 'ar-MA',
        DZD: 'ar-DZ',
        TWD: 'zh-TW',
        RON: 'ro-RO'
    };
    return localeMap[code] || 'en-US';
};

const RAW_CURRENCIES = [
    { code: 'USD', symbol: '$', name: 'US Dollar' },
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'GBP', symbol: '£', name: 'British Pound' },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
    { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
    { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc' },
    { code: 'RUB', symbol: '₽', name: 'Russian Ruble' },
    { code: 'BRL', symbol: 'R$', name: 'Brazilian Real' },
    { code: 'ZAR', symbol: 'R', name: 'South African Rand' },
    { code: 'MXN', symbol: '$', name: 'Mexican Peso' },
    { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
    { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar' },
    { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar' },
    { code: 'SEK', symbol: 'kr', name: 'Swedish Krona' },
    { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone' },
    { code: 'DKK', symbol: 'kr', name: 'Danish Krone' },
    { code: 'TRY', symbol: '₺', name: 'Turkish Lira' },
    { code: 'KRW', symbol: '₩', name: 'South Korean Won' },
    { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah' },
    { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit' },
    { code: 'PHP', symbol: '₱', name: 'Philippine Peso' },
    { code: 'THB', symbol: '฿', name: 'Thai Baht' },
    { code: 'VND', symbol: '₫', name: 'Vietnamese Dong' },
    { code: 'PLN', symbol: 'zł', name: 'Polish Zloty' },
    { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint' },
    { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna' },
    { code: 'ILS', symbol: '₪', name: 'Israeli New Shekel' },
    { code: 'CLP', symbol: '$', name: 'Chilean Peso' },
    { code: 'COP', symbol: '$', name: 'Colombian Peso' },
    { code: 'ARS', symbol: '$', name: 'Argentine Peso' },
    { code: 'PEN', symbol: 'S/', name: 'Peruvian Sol' },
    { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal' },
    { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham' },
    { code: 'QAR', symbol: '﷼', name: 'Qatari Riyal' },
    { code: 'KWD', symbol: 'د.ك', name: 'Kuwaiti Dinar' },
    { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound' },
    { code: 'NGN', symbol: '₦', name: 'Nigerian Naira' },
    { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling' },
    { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi' },
    { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee' },
    { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka' },
    { code: 'LKR', symbol: 'Rs', name: 'Sri Lankan Rupee' },
    { code: 'NPR', symbol: 'रू', name: 'Nepalese Rupee' },
    { code: 'MAD', symbol: 'د.م.', name: 'Moroccan Dirham' },
    { code: 'DZD', symbol: 'د.ج', name: 'Algerian Dinar' },
    { code: 'TWD', symbol: 'NT$', name: 'New Taiwan Dollar' },
    { code: 'RON', symbol: 'lei', name: 'Romanian Leu' }
];

export const CURRENCIES = RAW_CURRENCIES.map(c => ({ ...c, locale: getLocaleForCurrency(c.code) }));

export const formatNumberWithLocale = (num, currencyOrCodeOrSymbol = 'USD') => {
    if (num === undefined || num === null || num === '') return '0';
    let n = typeof num === 'string' ? parseFloat(num.replace(/,/g, '')) : Number(num);
    if (isNaN(n)) return '0';
    
    let locale = 'en-US';
    if (typeof currencyOrCodeOrSymbol === 'object' && currencyOrCodeOrSymbol !== null) {
        locale = currencyOrCodeOrSymbol.locale || getLocaleForCurrency(currencyOrCodeOrSymbol.code);
    } else if (typeof currencyOrCodeOrSymbol === 'string') {
        if (currencyOrCodeOrSymbol.includes('-')) {
            locale = currencyOrCodeOrSymbol;
        } else if (currencyOrCodeOrSymbol === '₹' || currencyOrCodeOrSymbol === 'INR' || currencyOrCodeOrSymbol === 'Rs' || currencyOrCodeOrSymbol === 'रू') {
            locale = 'en-IN';
        } else if (currencyOrCodeOrSymbol.length === 3) {
            locale = getLocaleForCurrency(currencyOrCodeOrSymbol);
        } else {
            const found = CURRENCIES.find(c => c.symbol === currencyOrCodeOrSymbol);
            if (found) locale = getLocaleForCurrency(found.code);
        }
    }

    try {
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
    } catch (e) {
        try {
            return n.toLocaleString(locale, { maximumFractionDigits: 2 });
        } catch (err) {
            return n.toString();
        }
    }
};

export const formatCurrencyAmount = (num, currency) => {
    const sym = currency?.symbol || '$';
    return `${sym}${formatNumberWithLocale(num, currency)}`;
};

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
                error('Failed to load currency', e);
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
                error('Failed to save currency', e);
            }
        }
    };

    const formatAmount = (num) => formatCurrencyAmount(num, currency);
    const formatNumber = (num) => formatNumberWithLocale(num, currency);

    return (
        <CurrencyContext.Provider value={{ currency, changeCurrency, formatAmount, formatNumber }}>
            {children}
        </CurrencyContext.Provider>
    );
};

export const useCurrency = () => {
    const ctx = useContext(CurrencyContext);
    if (!ctx) {
        throw new Error('useCurrency must be used within a <CurrencyProvider>.');
    }
    return ctx;
};
