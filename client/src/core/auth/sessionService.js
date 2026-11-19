const KEY = "medcoreAccessToken";
const USER_KEY = "medcoreUser";

export const getAccessToken = () => sessionStorage.getItem(KEY);
export const getSessionUser = () => {
  try {
    const user = JSON.parse(sessionStorage.getItem(USER_KEY));
    return user?.id && user?.role ? user : null;
  } catch { return null; }
};
export const setSession = ({ accessToken, user }) => {
  if (!accessToken || !user?.id || !user?.role) throw new Error("Invalid authentication response.");
  sessionStorage.setItem(KEY, accessToken);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
};
export const setAccessToken = (accessToken) => {
  if (!accessToken) throw new Error("Access token is required.");
  sessionStorage.setItem(KEY, accessToken);
};
export const clearSession = () => {
  sessionStorage.removeItem(KEY);
  sessionStorage.removeItem(USER_KEY);
};
