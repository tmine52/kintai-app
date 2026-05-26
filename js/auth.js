const Auth = (() => {
  const KEY = 'kintai_session';

  function save(sessionData) {
    localStorage.setItem(KEY, JSON.stringify(sessionData));
  }

  function get() {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch { return null; }
  }

  function clear() {
    localStorage.removeItem(KEY);
  }

  function isLoggedIn() {
    return !!get();
  }

  function getToken() {
    const s = get();
    return s ? s.token : null;
  }

  function getRole() {
    const s = get();
    return s ? s.role : null;
  }

  function getName() {
    const s = get();
    return s ? s.name : '';
  }

  return { save, get, clear, isLoggedIn, getToken, getRole, getName };
})();
