import fs from 'fs/promises';
import path from 'path';

const DATA_PATH = path.join(__dirname, '../../data');

/**
 * @typedef {Object} DB
 * @property {function(string): Promise<any[]>} read - Чтение данных из JSON-файла.
 * @property {function(string, any): Promise<void>} write - Запись данных в JSON-файл.
 */

/**
 * Объект для работы с базой данных (JSON-файлы).
 * Предоставляет методы для чтения и записи данных.
 *
 * @type {DB}
 */
export const db = {
    /**
     * Чтение данных из JSON-файла.
     *
     * @async
     * @param {string} fileName - Имя файла без расширения.
     * @returns {Promise<any[]>} Данные из файла или пустой массив при ошибке.
     */
    async read(fileName: string) {
        try {
            const filePath = path.join(DATA_PATH, `${fileName}.json`);
            const data = await fs.readFile(filePath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            return [];
        }
    },

    /**
     * Запись данных в JSON-файл.
     *
     * @async
     * @param {string} fileName - Имя файла без расширения.
     * @param {any} data - Данные для записи.
     * @returns {Promise<void>}
     */
    async write(fileName: string, data: any) {
        const filePath = path.join(DATA_PATH, `${fileName}.json`);
        await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    }
};
