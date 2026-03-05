/**
 * script.js – Meera Industries Product Page
 * ===========================================
 * Handles three main features:
 *  1. Sticky Header  – slides in after the hero fold is scrolled past
 *  2. Hero Carousel  – slide navigation + thumbnail sync + zoom preview
 *  3. Applications Carousel – horizontal card scrolling with arrows
 *  4. Mobile Nav  – hamburger toggle
 *  5. Contact Form – basic validation + feedback message
 */

'use strict';

/* ─────────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────────── */

/**
 * Clamp a number between min and max (inclusive).
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
const clamp = (val, min, max) => Math.min(Math.max(val, min), max);


/* ─────────────────────────────────────────────────────────────────
   1. STICKY HEADER
   ─ Listen for scroll events.
   ─ When the user has scrolled past the hero fold (window.innerHeight),
     add the `.header--visible` class which triggers the CSS slide-down.
   ─ Remove the class when scrolling back to the top.
───────────────────────────────────────────────────────────────── */
(function initStickyHeader() {
  const header    = document.getElementById('stickyHeader');
  const hamburger = document.getElementById('hamburger');
  const mobileNav = document.getElementById('mobileNav');

  if (!header) return;

  let lastScrollY = 0;      // Track previous scroll position

  /**
   * Called on every scroll event (throttled via requestAnimationFrame).
   * Shows/hides the header based on whether the user has passed the fold.
   */
  function onScroll() {
    const scrollY = window.scrollY;

    // Show header after scrolling past the viewport height (= first fold)
    if (scrollY > window.innerHeight * 0.6) {
      header.classList.add('header--visible');
    } else {
      header.classList.remove('header--visible');
      // Also close mobile nav when header hides
      closeMobileNav();
    }

    lastScrollY = scrollY;
  }

  // Use passive listener for better scroll performance
  window.addEventListener('scroll', onScroll, { passive: true });


  /* ── Mobile hamburger toggle ── */
  function closeMobileNav() {
    mobileNav.classList.remove('is-open');
    hamburger.classList.remove('is-open');
    hamburger.setAttribute('aria-expanded', 'false');
  }

  hamburger.addEventListener('click', () => {
    const isOpen = mobileNav.classList.toggle('is-open');
    hamburger.classList.toggle('is-open', isOpen);
    hamburger.setAttribute('aria-expanded', String(isOpen));
  });

  // Close mobile nav when a link is clicked
  mobileNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileNav);
  });
})();


/* ─────────────────────────────────────────────────────────────────
   2. HERO IMAGE CAROUSEL
   ─ Slide navigation (prev/next buttons + thumbnail clicks)
   ─ Thumbnail generation from the slides
   ─ Zoom preview: on mousemove over a slide, display a magnified
     version in a floating panel positioned to the right
───────────────────────────────────────────────────────────────── */
(function initHeroCarousel() {
  const track     = document.getElementById('carouselTrack');
  const prevBtn   = document.getElementById('prevBtn');
  const nextBtn   = document.getElementById('nextBtn');
  const thumbStrip = document.getElementById('thumbStrip');
  const zoomPreview = document.getElementById('zoomPreview');

  if (!track) return;

  const slides     = Array.from(track.querySelectorAll('.carousel__slide'));
  const totalSlides = slides.length;
  let currentIndex = 0;      // Currently visible slide index

  /* ──────────────────────────────
     2a. THUMBNAIL GENERATION
     Create a thumbnail button for each slide by cloning the slide's
     image src and appending to the thumb strip.
  ────────────────────────────── */
  slides.forEach((slide, i) => {
    const img = slide.querySelector('.carousel__img');

    // Create thumb element
    const thumb = document.createElement('button');
    thumb.className = 'carousel__thumb' + (i === 0 ? ' is-active' : '');
    thumb.setAttribute('role', 'tab');
    thumb.setAttribute('aria-label', `Go to slide ${i + 1}`);
    thumb.setAttribute('aria-selected', String(i === 0));
    thumb.dataset.index = i;

    // Clone the image into the thumbnail
    const thumbImg = document.createElement('img');
    thumbImg.src = img.src;
    thumbImg.alt = '';
    thumbImg.setAttribute('aria-hidden', 'true');
    thumb.appendChild(thumbImg);

    // Navigate to slide on click
    thumb.addEventListener('click', () => goToSlide(i));

    thumbStrip.appendChild(thumb);
  });


  /* ──────────────────────────────
     2b. SLIDE NAVIGATION
     Updates the carousel track's CSS transform to show the target slide.
  ────────────────────────────── */
  function goToSlide(index) {
    // Clamp index within bounds
    currentIndex = clamp(index, 0, totalSlides - 1);

    // Translate the track: move left by (currentIndex × 100%)
    track.style.transform = `translateX(-${currentIndex * 100}%)`;

    // Sync thumbnails: mark the active one
    thumbStrip.querySelectorAll('.carousel__thumb').forEach((thumb, i) => {
      const isActive = i === currentIndex;
      thumb.classList.toggle('is-active', isActive);
      thumb.setAttribute('aria-selected', String(isActive));
    });

    // Keep active thumb visible in the scroll strip
    const activThumb = thumbStrip.children[currentIndex];
    if (activThumb) {
      activThumb.scrollIntoView({ inline: 'nearest', behavior: 'smooth' });
    }
  }

  // Arrow button handlers
  prevBtn.addEventListener('click', () => goToSlide(currentIndex - 1));
  nextBtn.addEventListener('click', () => goToSlide(currentIndex + 1));

  // Keyboard navigation on the carousel container
  document.getElementById('mainCarousel').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft')  goToSlide(currentIndex - 1);
    if (e.key === 'ArrowRight') goToSlide(currentIndex + 1);
  });

  // Touch / swipe support
  let touchStartX = 0;
  track.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });

  track.addEventListener('touchend', (e) => {
    const deltaX = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(deltaX) > 40) {
      // Swipe left → next; swipe right → prev
      goToSlide(deltaX > 0 ? currentIndex + 1 : currentIndex - 1);
    }
  }, { passive: true });


  /* ──────────────────────────────
     2c. ZOOM PREVIEW ON HOVER
     When the mouse moves over a slide:
       1. Position a circular "lens" div at the cursor
       2. Show a larger zoom-preview panel beside the carousel
       3. Update the zoom panel's background-position to mirror
          the exact spot under the cursor (like a magnifying glass)
  ────────────────────────────── */
  const ZOOM_FACTOR = 2.5;   // How much to magnify (2.5× = 250%)

  /**
   * Attach zoom listeners to a single slide element.
   * @param {HTMLElement} slide
   */
  function attachZoom(slide) {
    const img  = slide.querySelector('.carousel__img');
    const lens = slide.querySelector('.zoom-lens');

    // On mouse enter – show the lens and the zoom panel
    slide.addEventListener('mouseenter', () => {
      // Only activate zoom for the currently visible slide
      if (slides.indexOf(slide) !== currentIndex) return;

      lens.classList.add('is-active');
      zoomPreview.classList.add('is-active');

      // Set the zoom panel's background image to match this slide's image
      zoomPreview.style.backgroundImage = `url('${img.src}')`;
    });

    // On mouse leave – hide both lens and zoom panel
    slide.addEventListener('mouseleave', () => {
      lens.classList.remove('is-active');
      zoomPreview.classList.remove('is-active');
    });

    // On mouse move – reposition the lens and update background-position
    slide.addEventListener('mousemove', (e) => {
      if (slides.indexOf(slide) !== currentIndex) return;

      const rect = slide.getBoundingClientRect();

      // Mouse position relative to the slide (0–1 range)
      const relX = (e.clientX - rect.left) / rect.width;
      const relY = (e.clientY - rect.top)  / rect.height;

      // Lens position: centred on the cursor
      const lensW = lens.offsetWidth;
      const lensH = lens.offsetHeight;
      const lensX = relX * rect.width;
      const lensY = relY * rect.height;

      lens.style.left = `${lensX}px`;
      lens.style.top  = `${lensY}px`;

      // Zoom preview background-size = zoom_factor × 100%
      const bgSize = ZOOM_FACTOR * 100;
      zoomPreview.style.backgroundSize = `${bgSize}% ${bgSize}%`;

      /*
       * Calculate background-position so that the zoomed view is centred
       * on the same relative point as the cursor.
       *
       * Formula: pos = relPos * (bgSize - 100)
       * This maps the 0→1 cursor range to the bg offset that keeps the
       * correct region centred in the preview window.
       */
      const bgX = relX * (bgSize - 100);
      const bgY = relY * (bgSize - 100);
      zoomPreview.style.backgroundPosition = `${bgX}% ${bgY}%`;
    });
  }

  // Attach zoom to every slide
  slides.forEach(attachZoom);

  // Also attach zoom to newly revealed slides (already done above)
  // and ensure zoom panel stays hidden if carousel button is clicked
  [prevBtn, nextBtn].forEach(btn => {
    btn.addEventListener('click', () => {
      zoomPreview.classList.remove('is-active');
      document.querySelectorAll('.zoom-lens').forEach(l => l.classList.remove('is-active'));
    });
  });
})();


/* ─────────────────────────────────────────────────────────────────
   3. APPLICATIONS CAROUSEL
   ─ Horizontal scrolling of application cards via translateX
   ─ Each click on prev/next moves one card-width + gap
   ─ Mouse-drag support for desktop
───────────────────────────────────────────────────────────────── */
(function initAppCarousel() {
  const track   = document.getElementById('appTrack');
  const prevBtn = document.getElementById('appPrev');
  const nextBtn = document.getElementById('appNext');

  if (!track) return;

  const cards      = Array.from(track.querySelectorAll('.app-card'));
  const CARD_GAP   = 24;      // Must match CSS gap (--space-lg = 24px)
  let currentOffset = 0;      // How far the track has been shifted (px)

  /**
   * Compute the total scrollable distance:
   * (total cards width + gaps) minus the visible container width.
   */
  function getMaxOffset() {
    const containerW = track.parentElement.offsetWidth;
    const cardW      = cards[0] ? cards[0].offsetWidth : 340;
    const totalW     = cards.length * (cardW + CARD_GAP) - CARD_GAP;
    return Math.max(0, totalW - containerW);
  }

  /**
   * Animate the track to the target offset (clamped to valid range).
   * @param {number} offset – desired translateX value (positive = scroll right)
   */
  function scrollTo(offset) {
    currentOffset = clamp(offset, 0, getMaxOffset());
    track.style.transform = `translateX(-${currentOffset}px)`;
  }

  // Scroll by one card width per click
  function stepSize() {
    return (cards[0] ? cards[0].offsetWidth : 340) + CARD_GAP;
  }

  prevBtn.addEventListener('click', () => scrollTo(currentOffset - stepSize()));
  nextBtn.addEventListener('click', () => scrollTo(currentOffset + stepSize()));

  /* ── Mouse drag / swipe support ── */
  let isDragging    = false;
  let dragStartX    = 0;
  let dragStartOffset = 0;

  track.addEventListener('mousedown', (e) => {
    isDragging       = true;
    dragStartX       = e.clientX;
    dragStartOffset  = currentOffset;
    track.style.transition = 'none';   // Disable smooth during drag
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const delta = dragStartX - e.clientX;
    scrollTo(dragStartOffset + delta);
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    track.style.transition = '';       // Re-enable smooth transition
  });

  /* ── Touch swipe ── */
  let touchStart = 0;
  let touchOffset = 0;

  track.addEventListener('touchstart', (e) => {
    touchStart  = e.touches[0].clientX;
    touchOffset = currentOffset;
  }, { passive: true });

  track.addEventListener('touchmove', (e) => {
    const delta = touchStart - e.touches[0].clientX;
    scrollTo(touchOffset + delta);
  }, { passive: true });

  // Re-calculate on resize (card widths may change)
  window.addEventListener('resize', () => {
    currentOffset = clamp(currentOffset, 0, getMaxOffset());
    track.style.transform = `translateX(-${currentOffset}px)`;
  });
})();


/* ─────────────────────────────────────────────────────────────────
   4. APPLICATION CARD IMAGE ZOOM
   (CSS handles the scale on :hover – no extra JS needed)
   But we enhance the zoom by adding a subtle brightness lift.
───────────────────────────────────────────────────────────────── */
// (Handled entirely by CSS `.app-card:hover .app-card__img { transform: scale(1.1) }`)


/* ─────────────────────────────────────────────────────────────────
   5. CONTACT FORM – VALIDATION & SUBMISSION FEEDBACK
   Simple client-side validation; in production, replace the
   setTimeout block with a real fetch() API call.
───────────────────────────────────────────────────────────────── */

/**
 * handleQuoteSubmit – called by the "Request Custom Quote" button's onclick.
 * Validates all fields; shows success or error messages inline.
 */
function handleQuoteSubmit() {
  const nameEl    = document.getElementById('fullName');
  const companyEl = document.getElementById('companyName');
  const emailEl   = document.getElementById('emailAddress');
  const phoneEl   = document.getElementById('phoneNumber');
  const feedback  = document.getElementById('contactFeedback');
  const submitBtn = document.getElementById('submitQuoteBtn');

  // Collect values (trimmed)
  const name    = nameEl.value.trim();
  const company = companyEl.value.trim();
  const email   = emailEl.value.trim();
  const phone   = phoneEl.value.trim();

  // Simple email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ── Validate ── */
  if (!name) {
    showError(nameEl, feedback, 'Please enter your full name.');
    return;
  }
  if (!company) {
    showError(companyEl, feedback, 'Please enter your company name.');
    return;
  }
  if (!email || !emailRegex.test(email)) {
    showError(emailEl, feedback, 'Please enter a valid email address.');
    return;
  }
  if (!phone || phone.length < 7) {
    showError(phoneEl, feedback, 'Please enter a valid phone number.');
    return;
  }

  /* ── All valid: simulate submission ── */
  submitBtn.disabled    = true;
  submitBtn.textContent = 'Sending…';
  feedback.textContent  = '';
  feedback.className    = 'contact__feedback';

  // Simulate async API call (replace with real fetch in production)
  setTimeout(() => {
    submitBtn.disabled    = false;
    submitBtn.textContent = 'Request Custom Quote';

    // Show success message
    feedback.textContent = '✓ Thank you! Our team will contact you within 24 hours.';
    feedback.className   = 'contact__feedback success';

    // Clear the form fields
    [nameEl, companyEl, emailEl, phoneEl].forEach(el => (el.value = ''));
  }, 1500);
}

/**
 * Show an error state on an input and display a message in the feedback element.
 * @param {HTMLElement} inputEl  – The input that failed validation
 * @param {HTMLElement} feedbackEl – The paragraph to receive the message
 * @param {string}      message    – Human-readable error text
 */
function handleQuoteSubmit_showError(inputEl, feedbackEl, message) {
  // Focus the offending field
  inputEl.focus();
  inputEl.style.borderColor = '#dc2626';

  feedbackEl.textContent = message;
  feedbackEl.className   = 'contact__feedback error';

  // Reset red border after user starts typing
  inputEl.addEventListener('input', function resetBorder() {
    inputEl.style.borderColor = '';
    feedbackEl.textContent = '';
    feedbackEl.className = 'contact__feedback';
    inputEl.removeEventListener('input', resetBorder);
  });
}

// Alias so it can be called cleanly from inside the function scope
function showError(inputEl, feedbackEl, message) {
  inputEl.focus();
  inputEl.style.borderColor = '#dc2626';
  feedbackEl.textContent = message;
  feedbackEl.className = 'contact__feedback error';
  inputEl.addEventListener('input', function resetBorder() {
    inputEl.style.borderColor = '';
    feedbackEl.textContent = '';
    feedbackEl.className = 'contact__feedback';
    inputEl.removeEventListener('input', resetBorder);
  });
}


/* ─────────────────────────────────────────────────────────────────
   6. SMOOTH ANCHOR NAVIGATION GUARD
   Prevents clicking a header nav link while the mobile nav is open
   from also triggering the scroll before the nav closes.
───────────────────────────────────────────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const targetId = link.getAttribute('href').slice(1);
    const target   = document.getElementById(targetId);
    if (!target) return;

    // Let the mobile nav close first, then scroll
    e.preventDefault();
    setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  });
});


/* ─────────────────────────────────────────────────────────────────
   7. INTERSECTION OBSERVER – FADE-IN ANIMATION
   Adds `.is-visible` to sections as they enter the viewport,
   triggering a subtle CSS fade + translate-up animation.
───────────────────────────────────────────────────────────────── */
(function initFadeIn() {
  // Add a base style for the animation
  const style = document.createElement('style');
  style.textContent = `
    .fade-in-section {
      opacity: 0;
      transform: translateY(28px);
      transition: opacity 0.55s ease, transform 0.55s ease;
    }
    .fade-in-section.is-visible {
      opacity: 1;
      transform: translateY(0);
    }
  `;
  document.head.appendChild(style);

  // Observe main content sections
  const sections = document.querySelectorAll('#hero, #tech-specs, #applications, #contact');
  sections.forEach(sec => sec.classList.add('fade-in-section'));

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);  // Only animate once
        }
      });
    },
    { threshold: 0.1 }   // Trigger when 10% of section is visible
  );

  sections.forEach(sec => observer.observe(sec));
})();
