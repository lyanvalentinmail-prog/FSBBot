// FSBBot - Main JavaScript

document.addEventListener('DOMContentLoaded', () => {
  // Loader
  const loader = document.querySelector('.loader');
  if (loader) {
    setTimeout(() => loader.classList.add('hidden'), 300);
  }

  // Navbar scroll effect
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 50);
    });
  }

  // Mobile nav
  const mobileBtn = document.querySelector('.nav-mobile');
  const navLinks = document.querySelector('.nav-links');
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
      if (!navLinks.contains(e.target) && !mobileBtn.contains(e.target)) {
        navLinks.classList.remove('open');
      }
    });
  }

  // FAQ Accordion
  document.querySelectorAll('.faq-question').forEach(q => {
    q.addEventListener('click', () => {
      const item = q.parentElement;
      const wasActive = item.classList.contains('active');
      document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('active'));
      if (!wasActive) item.classList.add('active');
    });
  });

  // Update nav auth state
  updateAuthNav();

  // Load real data based on page
  const path = window.location.pathname;

  if (path === '/' || path === '/index.html') {
    // Homepage: load real stats and groups
    DataManager.renderStats();
    DataManager.renderGroups(8);
  }

  if (path === '/menu.html' || path === '/menu') {
    // Menu page: load real commands
    DataManager.renderMenuPage();
    initMenuFilters();
  }

  if (path === '/grupo.html' || path === '/grupo') {
    // All groups page
    DataManager.renderAllGroups();
  }

  // Copy command on click
  document.addEventListener('click', (e) => {
    const menuItem = e.target.closest('.menu-box-item');
    if (menuItem) {
      const cmd = menuItem.querySelector('.cmd-name');
      if (cmd) {
        const text = cmd.textContent.trim();
        navigator.clipboard.writeText(text).then(() => {
          const original = menuItem.style.background;
          menuItem.style.background = 'rgba(0,245,212,0.15)';
          setTimeout(() => { menuItem.style.background = original; }, 500);
          // Show toast
          showToast('Comando copiado: ' + text);
        }).catch(() => {});
      }
    }
  });

  // Intersection Observer for animations
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.feature-card, .step, .group-card, .menu-box').forEach(el => {
    observer.observe(el);
  });

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
});

// ========== AUTH NAVIGATION ==========
function updateAuthNav() {
  const isAuthenticated = api.isAuthenticated();
  const authLink = document.getElementById('nav-auth-link');
  const dashboardLink = document.getElementById('nav-dashboard-link');

  if (authLink) {
    if (isAuthenticated) {
      authLink.textContent = 'Mi Panel';
      authLink.href = '/dashboard.html';
    } else {
      authLink.textContent = 'Crear mi bot';
      authLink.href = '/registro.html';
    }
  }

  if (dashboardLink) {
    dashboardLink.style.display = isAuthenticated ? '' : 'none';
  }
}

// ========== MENU FILTERS ==========
function initMenuFilters() {
  const catBtns = document.querySelectorAll('.menu-cat-btn');
  const menuBoxes = document.querySelectorAll('.menu-section');

  if (catBtns.length === 0) return;

  catBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.category;
      catBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      menuBoxes.forEach(section => {
        if (cat === 'all' || section.dataset.category === cat) {
          section.style.display = '';
        } else {
          section.style.display = 'none';
        }
      });
    });
  });
}

// ========== TOAST NOTIFICATIONS ==========
function showToast(message, type = 'info', duration = 3000) {
  // Remove existing toasts
  document.querySelectorAll('.toast').forEach(t => t.remove());

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.cssText = `
    position: fixed; bottom: 24px; right: 24px; z-index: 10000;
    background: var(--bg-card); border: 1px solid var(--border);
    border-left: 4px solid ${type === 'error' ? 'var(--danger)' : type === 'success' ? 'var(--success)' : 'var(--accent)'};
    padding: 14px 20px; border-radius: 8px; color: var(--text-primary);
    font-size: 0.9rem; max-width: 360px; box-shadow: var(--shadow);
    animation: slideIn 0.3s ease;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Add toast animation
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
`;
document.head.appendChild(style);

// ========== AUTO-REFRESH STATS ==========
function startStatsRefresh(interval = 30000) {
  setInterval(() => {
    const path = window.location.pathname;
    if (path === '/' || path === '/index.html' || path === '/dashboard.html') {
      DataManager.renderStats();
    }
  }, interval);
}

// Start auto-refresh on relevant pages
if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
  startStatsRefresh(60000); // Refresh every 60s on homepage
}
