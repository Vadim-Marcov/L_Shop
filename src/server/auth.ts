import { Response } from 'express';

/**
 * Название cookie-файла для хранения сессии пользователя.
 *
 * @type {string}
 */
export const SESSION_COOKIE_NAME = 'session_id';

/**
 * Устанавливает безопасную cookie сессии для пользователя.
 * Cookie доступна только через HTTP (не доступна из JavaScript),
 * имеет время жизни 10 минут.
 *
 * @param {Response} res - Объект ответа Express.
 * @param {string} userId - Email пользователя для идентификации сессии.
 * @returns {void}
 */
export const setSafeCookie = (res: Response, userId: string) => {
    res.cookie(SESSION_COOKIE_NAME, userId, {
        httpOnly: true,
        secure: false,
        maxAge: 10 * 60 * 1000,
        sameSite: 'lax'
    });
};

/**
 * Очищает cookie сессии (выполняет выход пользователя).
 *
 * @param {Response} res - Объект ответа Express.
 * @returns {void}
 */
export const clearSafeCookie = (res: Response) => {
    res.clearCookie(SESSION_COOKIE_NAME);
};
