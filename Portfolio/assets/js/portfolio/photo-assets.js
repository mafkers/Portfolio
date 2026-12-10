(() => {
  'use strict';

  // Reveal animations move some photos in from outside the viewport. Warm the
  // complete group before it arrives so native lazy loading doesn't leave gaps.
  function warmImages(group) {
    if (!group || group.dataset.photosReady) return;
    group.dataset.photosReady = 'true';
    group.querySelectorAll('img').forEach((image) => {
      image.loading = 'eager';
      image.removeAttribute('fetchpriority');
      if (image.decode) image.decode().catch(() => {});
    });
  }

  function mountPhotoLoading() {
    const groups = document.querySelectorAll('section.photo-journal, section.featured-work, section.portfolio-is-callout-socials');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          warmImages(entry.target);
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '800px 0px' });
      groups.forEach((group) => observer.observe(group));
    } else {
      groups.forEach(warmImages);
    }

    const toggle = document.querySelector('[data-navigation-toggle]');
    const drawer = document.querySelector('[data-navigation-drawer]');
    if (toggle && drawer) {
      const warmMenu = () => warmImages(drawer);
      toggle.addEventListener('pointerenter', warmMenu, { once: true });
      toggle.addEventListener('focusin', warmMenu, { once: true });
      toggle.addEventListener('pointerdown', warmMenu, { once: true, passive: true });
      toggle.addEventListener('click', warmMenu, { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountPhotoLoading, { once: true });
  } else {
    mountPhotoLoading();
  }
})();
