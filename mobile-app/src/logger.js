// Logger utility to prevent sensitive data leakage in production
export const log = (...args) => {
    if (__DEV__) {
        console.log(...args);
    }
};

export const warn = (...args) => {
    if (__DEV__) {
        console.warn(...args);
    }
};

export const error = (...args) => {
    if (__DEV__) {
        console.error(...args);
    }
};
