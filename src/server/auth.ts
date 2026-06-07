import { Request, Response, NextFunction } from 'express';

/**
 * Название cookie-файла для хранения сессии пользователя.
 *
 * @type {string}
 */
export const SESSION_COOKIE_NAME = 'session_id';

/**
 * Название cookie-файла для хранения сессии админа.
 *
 * @type {string}
 */
export const ADMIN_COOKIE_NAME = 'admin_session';

/**
 * Логин и пароль администратора (захардкожены).
 *
 * @type {string}
 */
export const ADMIN_EMAIL = 'admin@admin';
export const ADMIN_PASSWORD = 'admin123';

/**
 * Время жизни сессии админа — 30 минут.
 *
 * @type {number}
 */
export const ADMIN_SESSION_TTL = 30 * 60 * 1000;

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
 * Устанавливает безопасную cookie сессии для админа.
 * Cookie доступна только через HTTP, имеет время жизни 30 минут.
 *
 * @param {Response} res - Объект ответа Express.
 * @returns {void}
 */
export const setAdminCookie = (res: Response) => {
    res.cookie(ADMIN_COOKIE_NAME, 'true', {
        httpOnly: true,
        secure: false,
        maxAge: ADMIN_SESSION_TTL,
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

/**
 * Очищает cookie сессии админа (выполняет выход админа).
 *
 * @param {Response} res - Объект ответа Express.
 * @returns {void}
 */
export const clearAdminCookie = (res: Response) => {
    res.clearCookie(ADMIN_COOKIE_NAME);
};

/**
 * Middleware для проверки, что запрос выполнен админом.
 * Если сессия админа отсутствует — возвращает 403.
 *
 * @param {Request} req - Объект запроса Express.
 * @param {Response} res - Объект ответа Express.
 * @param {NextFunction} next - Функция перехода к следующему middleware.
 * @returns {void}
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const adminSession = req.cookies[ADMIN_COOKIE_NAME];
    if (adminSession) {
        next();
    } else {
        res.status(403).json({ message: 'Доступ запрещён. Требуются права администратора.' });
    }
};
