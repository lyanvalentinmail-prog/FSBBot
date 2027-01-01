// FSBBot - Main JavaScript

document.addEventListener('DOMContentLoaded', () => {
  // Loader
  const loader = document.querySelector('.loader');
  if (loader) {
    setTimeout(() => loader.classList.add('hidden'), 500);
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

  // Menu category filter
  const catBtns = document.querySelectorAll('.menu-cat-btn');
  const menuBoxes = document.querySelectorAll('.menu-section');
  if (catBtns.length > 0) {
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

  // Copy command on click
  document.querySelectorAll('.menu-box-item').forEach(item => {
    item.addEventListener('click', () => {
      const cmd = item.querySelector('.cmd-name');
      if (cmd) {
        const text = '.' + cmd.textContent.trim();
        navigator.clipboard.writeText(text).then(() => {
          const original = item.style.background;
          item.style.background = 'rgba(0,245,212,0.15)';
          setTimeout(() => { item.style.background = original; }, 500);
        });
      }
    });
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

  // Subbot counter animation
  const counter = document.querySelector('.subbot-counter');
  if (counter) {
    const target = parseInt(counter.dataset.target) || 220;
    let current = 0;
    const step = Math.ceil(target / 60);
    const interval = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(interval); }
      counter.textContent = current;
    }, 30);
  }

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
