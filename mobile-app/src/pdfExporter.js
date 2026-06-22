import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { Alert } from 'react-native';
import { log, error } from './logger';

/**
 * Generates and exports a PDF from an HTML string using Expo print & sharing.
 * @param {string} htmlString - The HTML template contents.
 * @param {string} filename - Desired name for the file.
 * @param {string} option - 'download', 'share', or 'email'.
 */
export const exportPdf = async (htmlString, filename, option) => {
    try {
        const cleanFilename = filename.replace(/[^a-zA-Z0-9]/g, '_');
        
        // Render HTML to a temporary PDF file
        const { uri } = await Print.printToFileAsync({
            html: htmlString
        });

        // Copy the temporary PDF to a permanent file with the proper name in the document directory
        const customUri = `${FileSystem.documentDirectory}${cleanFilename}.pdf`;
        await FileSystem.copyAsync({
            from: uri,
            to: customUri
        });

        // Verify sharing is supported
        const isSharingAvailable = await Sharing.isAvailableAsync();
        if (!isSharingAvailable) {
            Alert.alert("Export Error", "Sharing services are not available on this device.");
            return;
        }

        // Share the generated PDF
        await Sharing.shareAsync(customUri, {
            mimeType: 'application/pdf',
            dialogTitle: `${option === 'email' ? 'Email' : option === 'download' ? 'Save' : 'Share'} ${filename}`,
            UTI: 'com.adobe.pdf'
        });
        
        // Securely delete the temporary files after sharing to prevent lingering sensitive data
        await FileSystem.deleteAsync(uri, { idempotent: true });
        await FileSystem.deleteAsync(customUri, { idempotent: true });
        
    } catch (err) {
        error("PDF Export Error:", err);
        Alert.alert("PDF Export Failed", err.message || "An unexpected error occurred.");
    }
};
