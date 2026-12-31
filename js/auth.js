/* =========================================================================
   TNH Lab Hub — Autenticazione e controllo permessi (ruoli)
   Gestisce la chiave personale in localStorage e lo stato utente corrente.
   Ruoli supportati: viewer | member | admin
   ========================================================================= */

(function () {
  "use strict";

  let currentUser = null;

  function getToken() {
    return localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN) || "";
  }

  function saveSession(token, user) {
    localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, token);
    localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
    currentUser = user;
  }

  function clearSession() {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
    localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
    currentUser = null;
  }

  /**
   * Esegue il login verificando il token tramite API (mock o Apps Script).
   */
  async function loginWithToken(rawToken) {
    const token = String(rawToken || "").trim();
    if (!token) {
      throw new Error("Inserisci una chiave di accesso personale.");
    }
    const result = await API.login(token);
    if (!result || !result.user) {
      throw new Error("Risposta di autenticazione non valida.");
    }
    saveSession(token, result.user);
    return result.user;
  }

  /**
   * Ripristina la sessione se in localStorage è presente una chiave ancora valida.
   */
  async function restoreSession() {
    const token = getToken();
    if (!token) return null;

    try {
      const result = await API.login(token);
      if (result && result.user) {
        saveSession(token, result.user);
        return result.user;
      }
      clearSession();
      return null;
    } catch (err) {
      console.warn("Sessione precedente non più valida:", err.message);
      clearSession();
      return null;
    }
  }

  function logout() {
    clearSession();
  }

  function getUser() {
    return currentUser;
  }

  function getRole() {
    return currentUser ? currentUser.ruolo : null;
  }

  function hasRole(allowedRoles) {
    const role = getRole();
    if (!role) return false;
    return allowedRoles.includes(role);
  }

  /* ----------------------- Helper permessi per UI ----------------------- */
  const Permissions = {
    isAdmin: () => hasRole(["admin"]),
    isMember: () => hasRole(["member"]),
    isViewer: () => hasRole(["viewer"]),
    canAddLipid: () => hasRole(["member", "admin"]),
    canAdjustStock: () => hasRole(["member", "admin"]),
    canMarkVialOpened: () => hasRole(["member", "admin"]),
    canImportCsv: () => hasRole(["member", "admin"]),
    canEditRow: () => hasRole(["admin"]),
    canDeleteRow: () => hasRole(["admin"]),
    canCreateBooking: () => hasRole(["member", "admin"]),
    canViewLogs: () => hasRole(["admin"])
  };

  window.Auth = {
    getToken,
    getUser,
    getRole,
    hasRole,
    loginWithToken,
    restoreSession,
    logout,
    can: Permissions
  };
})();
