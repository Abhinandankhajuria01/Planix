/**
 * Centralized API configuration.
 */

const BASE_URL = __DEV__
    ? "http://192.168.1.7:8000"
    : "https://planix-backend1.onrender.com";

export default BASE_URL;
