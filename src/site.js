// Progressive enhancement only. All page content and navigation are static HTML.
const dropdowns = [...document.querySelectorAll('details[data-menu]')];
for (const item of dropdowns) {
  const summary = item.querySelector('summary');
  item.addEventListener('toggle', () => {
    summary?.setAttribute('aria-expanded', String(item.open));
    if (item.open && !item.hasAttribute('data-mobile')) {
      dropdowns.forEach(other => {
        if (other !== item && !other.contains(item) && !item.contains(other)) other.open = false;
      });
    }
  });
}
document.addEventListener('click', event => {
  dropdowns.forEach(item => { if (!item.contains(event.target)) item.open = false; });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const openMenu = dropdowns.filter(item => item.open).pop();
  if (openMenu) {
    openMenu.open = false;
    openMenu.querySelector('summary')?.focus();
  }
});
document.querySelectorAll('img').forEach(image => {
  const fallback = () => {
    const replacement = document.createElement('span');
    replacement.className = image.className + ' inline-flex items-center justify-center bg-slate-100 p-6 text-center text-sm text-slate-700';
    replacement.setAttribute('role', 'img');
    replacement.setAttribute('aria-label', image.alt);
    replacement.innerHTML = '<svg class="h-12 w-12 shrink-0" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-8h6v8"/></svg><span class="ml-3">YourOwnROOM · ' + (image.dataset.logo ? 'Homes, cared for.' : 'Home inspiration') + '</span>';
    image.replaceWith(replacement);
  };
  image.addEventListener('error', fallback, { once: true });
  if (image.complete && image.naturalWidth === 0) fallback();
});

// Tabs: all panels are visible without JavaScript; this shows one at a time.
document.querySelectorAll('[data-tabs]').forEach(root => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs.at(-1), true); }
    });
  });
  select(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
});

// Slider: a native scroll-snap row; buttons and dots are added on top.
document.querySelectorAll('[data-slider]').forEach(root => {
  const track = root.querySelector('[data-slider-track]');
  const prev = root.querySelector('[data-slider-prev]');
  const next = root.querySelector('[data-slider-next]');
  const dotsBox = root.querySelector('[data-slider-dots]');
  const count = root.querySelector('[data-slider-count]');
  const items = [...track.children];
  const stepSize = () => items[1] ? items[1].offsetLeft - items[0].offsetLeft : track.clientWidth;
  // number of distinct scroll positions = items not visible at once + 1
  const positions = () => Math.max(1, items.length - Math.round(track.clientWidth / stepSize()) + 1);
  // long lists move a full view at a time instead of one card
  const jump = () => root.hasAttribute('data-slider-paged') ? Math.max(1, Math.round(track.clientWidth / stepSize())) : 1;
  let target = 0;
  const goTo = i => {
    target = Math.min(Math.max(i, 0), positions() - 1);
    track.scrollTo({ left: items[target].offsetLeft - items[0].offsetLeft });
  };
  prev.addEventListener('click', () => goTo(target - jump()));
  next.addEventListener('click', () => goTo(target + jump()));
  let dots = [];
  const buildDots = () => {
    if (!dotsBox || dots.length === positions()) return;
    dots = Array.from({ length: positions() }, () => document.createElement('span'));
    dotsBox.replaceChildren(...dots);
  };
  const update = () => {
    if (!track.clientWidth) return; // inside a hidden tab
    buildDots();
    const max = track.scrollWidth - track.clientWidth;
    const index = Math.round(track.scrollLeft / stepSize());
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max - 2;
    if (count) {
      const last = Math.min(index + jump(), items.length);
      count.textContent = `Showing ${last - index > 1 ? `${index + 1}–${last}` : last} of ${items.length}`;
    }
    dots.forEach((d, i) => { d.className = 'h-2 rounded-full transition-all ' + (i === index ? 'w-6 bg-brand' : 'w-2 bg-slate-300'); });
  };
  track.addEventListener('scrollend', () => { target = Math.round(track.scrollLeft / stepSize()); update(); });
  track.addEventListener('scroll', update, { passive: true });
  // also fires when a hidden tab is shown
  new ResizeObserver(update).observe(track);
  update();
});

// Long quotes: shortened here so the full text shows without JavaScript.
document.querySelectorAll('[data-clamp]').forEach(quote => {
  const button = quote.nextElementSibling;
  quote.classList.add('line-clamp-7');
  button.hidden = false;
  button.addEventListener('click', () => {
    const open = !quote.classList.toggle('line-clamp-7');
    button.setAttribute('aria-expanded', String(open));
    button.firstChild.textContent = open ? 'Show less' : 'Read more';
  });
});

// Elfsight LinkedIn feed (blogs page): hide the "Free LinkedIn Feed Widget" link it
// injects. It is hidden, not removed: removing a node the widget's React app owns
// crashes the widget. The widget renders inside shadow roots, so watch those too.
const elfsightFeed = document.querySelector('[class*="elfsight-app-"]');
if (elfsightFeed) {
  const badge = 'a[href^="https://elfsight.com/linkedin-feed-widget/"]';
  const watched = new WeakSet();
  let queued = false;
  const purge = root => {
    root.querySelectorAll(badge).forEach(link => {
      if (link.style.getPropertyValue('display') !== 'none') link.style.setProperty('display', 'none', 'important');
      link.setAttribute('aria-hidden', 'true');
      link.tabIndex = -1;
    });
    root.querySelectorAll('*').forEach(el => {
      if (!el.shadowRoot) return;
      if (watched.has(el.shadowRoot)) purge(el.shadowRoot);
      else watch(el.shadowRoot);
    });
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; purge(elfsightFeed); });
  };
  function watch(root) {
    watched.add(root);
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    purge(root);
  }
  watch(elfsightFeed);
}

const form = document.querySelector('#enquiry-form');
if (form) {
  // Disabled in HTML so a no-JavaScript visit cannot accidentally GET personal data.
  form.querySelector('button[type="submit"]').disabled = false;
  const service = form.elements.namedItem('service');
  const category = form.elements.namedItem('category');
  const params = new URLSearchParams(location.search);
  const categories = {
    projects: [
      ['general', 'Not sure yet — help me choose'],
      ['maintenance', 'Maintenance & repairs'],
      ['painting', 'Painting & deep cleaning'],
      ['civil', 'Civil work & interiors'],
      ['fabrication', 'Fabrication & glasswork'],
      ['renovation', 'Property renovation'],
    ],
    rental: [
      ['general', 'End-to-end rental management'],
      ['tenant', 'Tenant discovery & onboarding'],
      ['property', 'Property inspections & upkeep'],
      ['payments', 'Rent collection & renewals'],
    ],
  };
  const status = document.querySelector('#form-status');
  const emailLink = document.querySelector('#email-enquiry');
  const showStatus = message => {
    status.textContent = message;
    status.hidden = false;
  };
  function fillCategories(preferred = 'general') {
    category.replaceChildren(...categories[service.value].map(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      return option;
    }));
    if (categories[service.value].some(([value]) => value === preferred)) category.value = preferred;
    updateEmail();
  }
  function updateEmail() {
    const values = Object.fromEntries(new FormData(form));
    const address = service.value === 'rental' ? 'crm@yourownroom.com' : 'pmo@yourownroom.com';
    const subject = 'Website enquiry: ' + (service.value === 'rental' ? 'Rental Management' : 'Projects & Home Services');
    const body = `Name: ${values.name || ''}\nEmail: ${values.email || ''}\nPhone: ${values.phone || ''}\nCity: ${values.city || ''}\nService: ${category.selectedOptions[0]?.textContent || ''}\n\n${values.message || ''}`;
    emailLink.href = `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  if (Object.hasOwnProperty.call(categories, params.get('service'))) service.value = params.get('service');
  fillCategories(params.get('category') || 'general');
  service.addEventListener('change', () => fillCategories());
  form.addEventListener('input', updateEmail);
  form.addEventListener('change', updateEmail);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    if (!String(data.name).trim() || !String(data.message).trim()) {
      showStatus('Please enter your name and a short message, not just spaces.');
      return;
    }
    try {
      let existing = [];
      try {
        const stored = JSON.parse(localStorage.getItem('yor-template-enquiries') || '[]');
        if (Array.isArray(stored)) existing = stored;
      } catch { /* A damaged draft is replaced by the new valid draft. */ }
      localStorage.setItem('yor-template-enquiries', JSON.stringify([...existing, { ...data, createdAt: new Date().toISOString() }]));
      showStatus('Saved in this browser only — not sent to YourOwnROOM. Use “Open in email app” below to contact the team. Your mail app must complete delivery.');
      updateEmail();
    } catch {
      showStatus('This browser cannot save your enquiry. Nothing was sent. Use “Open in email app” or email the team directly.');
    }
  });
}

document.querySelectorAll('[data-readmore]').forEach((button) => {
  const more = document.getElementById(button.getAttribute('aria-controls'));
  if (!more) return;
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Show less' : 'Read more');
    button.title = open ? 'Show less' : 'Read more';
    more.hidden = !open;
  });
});

// Swap a video thumbnail for the YouTube player on click; without JS the link opens YouTube.
document.querySelectorAll('a[data-video]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const player = document.createElement('iframe');
    player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1`;
    player.title = link.getAttribute('aria-label').replace('Play video: ', '');
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.className = 'absolute inset-0 h-full w-full';
    link.replaceWith(player);
    player.focus();
  });
});
