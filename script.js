(function () {
  'use strict';

  // Mount ScrollCraft engine
  var sc = window.ScrollCraft ? window.ScrollCraft.mount(document.body) : null;
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Footer year
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Mobile navigation toggle
  var navToggle = document.getElementById('nav-toggle');
  var siteNav = document.getElementById('site-nav');
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      var open = siteNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    siteNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        siteNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Skills tier filter
  var filterBtns = document.querySelectorAll('[data-skill-filter]');
  var skillChips = document.querySelectorAll('.skill-chip');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-skill-filter');
      filterBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      skillChips.forEach(function (chip) {
        if (mode === 'all') {
          chip.removeAttribute('data-dim');
        } else {
          var tier = chip.getAttribute('data-tier');
          chip.setAttribute('data-dim', tier === mode ? 'false' : 'true');
        }
      });
    });
  });

  // Learning Journey phase controller (responds to both click and scroll --sc-p)
  var journeySection = document.getElementById('journey');
  var journeyPanel = document.getElementById('journey-panel');
  var stepBtns = document.querySelectorAll('.journey-step-btn');
  var phasePanels = document.querySelectorAll('[data-phase-panel]');
  var manualOverride = false;
  var activePhase = 0;

  function setJourneyPhase(idx, meterVal) {
    if (journeyPanel) {
      var m = typeof meterVal === 'number' ? meterVal.toFixed(2) : (idx === 0 ? '0.15' : idx === 1 ? '0.50' : '0.90');
      journeyPanel.setAttribute('data-sc-verify-state', 'phase:' + idx + ',meter:' + m);
    }
    if (idx === activePhase && phasePanels[idx] && !phasePanels[idx].hidden) return;
    activePhase = idx;
    stepBtns.forEach(function (btn, i) {
      var on = i === idx;
      btn.setAttribute('data-active', on ? 'true' : 'false');
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    phasePanels.forEach(function (panel, i) {
      panel.hidden = i !== idx;
    });
  }

  stepBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var idx = parseInt(btn.getAttribute('data-phase'), 10) || 0;
      manualOverride = true;
      setJourneyPhase(idx);
    });
  });

  // Active section tracking + Signature Move QA Trace updates
  var chapters = Array.prototype.slice.call(document.querySelectorAll('section[data-chapter]'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-nav__link, .nav-cta'));
  var folioEl = document.getElementById('chapter-folio');
  var traceLabel = document.getElementById('trace-label');
  var tracePips = Array.prototype.slice.call(document.querySelectorAll('#trace-pips .trace-pip'));
  var visitedSet = new Set([0]);

  function updateChapterState() {
    var midY = window.innerHeight * 0.42;
    var activeIdx = 0;

    for (var i = 0; i < chapters.length; i++) {
      var rect = chapters[i].getBoundingClientRect();
      if (rect.top <= midY) activeIdx = i;
    }

    visitedSet.add(activeIdx);
    var activeSection = chapters[activeIdx];
    var label = activeSection ? activeSection.getAttribute('data-chapter') : 'Ch. 01 · Identity';
    var id = activeSection ? activeSection.id : 'home';

    if (folioEl) folioEl.textContent = label;
    if (traceLabel) {
      traceLabel.textContent = window.innerWidth <= 640
        ? label + ' (' + visitedSet.size + '/' + chapters.length + ')'
        : 'QA Trace: ' + label + ' (' + visitedSet.size + '/' + chapters.length + ' verified)';
    }

    tracePips.forEach(function (pip, i) {
      if (i === activeIdx) pip.setAttribute('data-state', 'active');
      else if (visitedSet.has(i)) pip.setAttribute('data-state', 'passed');
      else pip.setAttribute('data-state', 'pending');
    });

    navLinks.forEach(function (a) {
      var target = a.getAttribute('data-nav');
      if (target === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });

    // Sync Learning Journey phase with --sc-p on desktop pinned stage when motion is enabled
    if (journeySection) {
      var jr = journeySection.getBoundingClientRect();
      if (jr.bottom < 0 || jr.top > window.innerHeight) {
        manualOverride = false;
      } else if (!manualOverride && !reduceMQ.matches && window.innerWidth > 860) {
        var pVal = parseFloat(journeySection.style.getPropertyValue('--sc-p')) || 0;
        var phase = pVal < 0.34 ? 0 : pVal < 0.68 ? 1 : 2;
        setJourneyPhase(phase, pVal);
      }
    }
  }

  var scrollScheduled = false;
  window.addEventListener('scroll', function () {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(function () {
      updateChapterState();
      scrollScheduled = false;
    });
  }, { passive: true });
  updateChapterState();

  // Signature Move: Real DOM QA Audit Drawer
  var drawer = document.getElementById('qa-drawer');
  var openDrawerBtn = document.getElementById('open-qa-drawer');
  var closeDrawerBtn = document.getElementById('close-qa-drawer');
  var checkList = document.getElementById('qa-check-list');

  function runLiveAudit() {
    if (!checkList) return;
    var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
    var missingAlt = imgs.filter(function (img) { return !img.hasAttribute('alt'); }).length;
    var brokenImgs = imgs.filter(function (img) { return img.complete && img.naturalWidth === 0; }).length;
    var h1Count = document.querySelectorAll('h1').length;
    var extLinks = Array.prototype.slice.call(document.querySelectorAll('a[target="_blank"]'));
    var unsafeLinks = extLinks.filter(function (a) {
      var rel = (a.getAttribute('rel') || '').toLowerCase();
      return rel.indexOf('noopener') === -1;
    }).length;
    var overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    var reducedMotion = reduceMQ.matches;

    var checks = [
      { label: 'Single H1 Heading Hierarchy', status: h1Count === 1 ? 'PASS (1 H1)' : 'CHECK (' + h1Count + ')' },
      { label: 'Image Alt Attributes', status: missingAlt === 0 ? 'PASS (' + imgs.length + '/' + imgs.length + ')' : 'FAIL (' + missingAlt + ' missing)' },
      { label: 'Loaded Media Integrity', status: brokenImgs === 0 ? 'PASS (0 broken)' : 'FAIL (' + brokenImgs + ' broken)' },
      { label: 'External Link Security (rel=noopener)', status: unsafeLinks === 0 ? 'PASS (' + extLinks.length + ' links)' : 'WARN (' + unsafeLinks + ')' },
      { label: 'Horizontal Overflow Check', status: overflowPx === 0 ? 'PASS (0px)' : 'WARN (' + overflowPx + 'px)' },
      { label: 'ScrollCraft Engine Status', status: sc ? 'MOUNTED (' + sc.acts.length + ' acts)' : 'STATIC' },
      { label: 'Reduced Motion Preference', status: reducedMotion ? 'REDUCED' : 'STANDARD' },
      { label: 'Chapters Traversed This Session', status: visitedSet.size + ' / ' + chapters.length + ' VERIFIED' }
    ];

    checkList.innerHTML = checks.map(function (c) {
      return '<li class="qa-check-item"><span>' + c.label + '</span><code>' + c.status + '</code></li>';
    }).join('');
  }

  function openDrawer() {
    if (!drawer) return;
    runLiveAudit();
    drawer.hidden = false;
    if (closeDrawerBtn) closeDrawerBtn.focus();
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.hidden = true;
    if (openDrawerBtn) openDrawerBtn.focus();
  }

  if (openDrawerBtn) openDrawerBtn.addEventListener('click', openDrawer);
  if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) closeDrawer();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && !drawer.hidden) closeDrawer();
  });
})();
