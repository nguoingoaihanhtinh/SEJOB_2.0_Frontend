export const BE_ENPOINT = "http://localhost:3000";
export const PUBLIC_ENPOINT = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, '');

// Google OAuth client id (same value as GOOGLE_CLIENT_ID in the BE). The school login button is hidden when unset.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

// Only accounts on this Google Workspace domain may use the one-click school login.
export const SCHOOL_EMAIL_DOMAIN = "gm.uit.edu.vn";

export const TOKEN = "auth_token";
export const AUTHENTICATED = "is_authenticated";
export const USER_ID = "user_id";
export const USER_NAME = "user_name";
export const USER_ROLE = "user_role";
export const USER_EMAIL = "user_email";
export const AUTH_USER = "auth_user";
