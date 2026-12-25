import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

export function initLayout() {
  const lenis = new Lenis({
    autoRaf: true,
  });

  const hasPreloader = Boolean(document.querySelector('.preloader'));
  const seen = localStorage.getItem('preloader-seen');

  if (hasPreloader && !seen) {
    lenis.stop();
    window.addEventListener(
      'preloader:complete',
      () => {
        lenis.start();
      },
      { once: true }
    );
  } else {
    lenis.start();
  }

  // === ПЕРЕКЛЮЧЕНИЕ ТЕМЫ ===
  const root = document.documentElement;
  const savedTheme = localStorage.getItem('theme');

  if (savedTheme === 'light' || savedTheme === 'dark') {
    root.dataset.theme = savedTheme;
  }

  function toggleTheme(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const currentTheme = root.dataset.theme || 'dark';
    const nextTheme = currentTheme === 'light' ? 'dark' : 'light';

    root.dataset.theme = nextTheme;
    localStorage.setItem('theme', nextTheme);
  }

  function initThemeButtons() {
    const buttons = document.querySelectorAll('[data-theme-toggle]');

    buttons.forEach((btn) => {
      btn.removeEventListener('click', toggleTheme, true);
      btn.addEventListener('click', toggleTheme, true);
    });
  }

  document.addEventListener('astro:page-load', initThemeButtons);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeButtons);
  } else {
    initThemeButtons();
  }
}
