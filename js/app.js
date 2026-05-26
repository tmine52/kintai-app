const App = (() => {
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('screen-' + id);
    if (target) target.classList.add('active');
    window.scrollTo(0, 0);
  }

  function getWorkspaceId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id') || 's001';
  }

  async function init() {
    showScreen('loading');

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }

    try {
      await API.init(getWorkspaceId());
    } catch (e) {
      alert('設定エラー: ' + e.message);
      return;
    }

    if (Auth.isLoggedIn()) {
      if (Auth.getRole() === 'admin') {
        showScreen('admin-attendance');
        Admin.init();
      } else {
        showScreen('employee-home');
        Employee.init();
      }
    } else {
      showScreen('login');
      initLogin();
    }
  }

  function initLogin() {
    document.getElementById('btn-login').addEventListener('click', async () => {
      const empId = document.getElementById('login-employee-id').value.trim();
      const pin   = document.getElementById('login-pin').value.trim();
      const errEl = document.getElementById('login-error');
      errEl.textContent = '';

      if (!empId || !pin) { errEl.textContent = '社員IDとPINを入力してください'; return; }

      const btn = document.getElementById('btn-login');
      btn.disabled = true;
      btn.textContent = 'ログイン中...';

      const result = await API.login(empId, pin);
      btn.disabled = false;
      btn.textContent = 'ログイン';

      if (!result.success) {
        errEl.textContent = result.error;
        return;
      }

      Auth.save(result);

      if (result.role === 'admin') {
        showScreen('admin-attendance');
        Admin.init();
      } else {
        showScreen('employee-home');
        Employee.init();
      }
    });

    document.getElementById('login-pin').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-login').click();
    });
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('.nav-btn[data-screen]');
    if (!btn) return;
    const screen = btn.dataset.screen;
    showScreen(screen);

    const role = Auth.getRole();
    if (role === 'admin') Admin.onScreenChange(screen);
    else Employee.onScreenChange(screen);
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    Auth.clear();
    showScreen('login');
    initLogin();
  });
  document.getElementById('btn-admin-logout').addEventListener('click', () => {
    Auth.clear();
    showScreen('login');
    initLogin();
  });

  return { showScreen, init };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
