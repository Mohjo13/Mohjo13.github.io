'use strict';

// #region Reduced motion
/* Videos stay paused on their poster/first frame with native controls,
   so the clips are still one click away. */
var prefersReducedMotion = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

(function initReducedMotionVideo() {
    if (!prefersReducedMotion) return;
    document.querySelectorAll('video').forEach(function (v) {
        v.autoplay = false;
        v.removeAttribute('autoplay');
        v.controls = true;
        v.pause();
    });
})();

// #endregion

// #region Scroll progress bar
(function initScrollBar() {
    var bar = document.getElementById('scrollBar');
    if (!bar) return;

    var total = 0;
    var ticking = false;

    function measure() {
        total = document.documentElement.scrollHeight - window.innerHeight;
    }

    function render() {
        ticking = false;
        var ratio = total > 0 ? window.scrollY / total : 0;
        bar.style.transform = 'scaleX(' + Math.min(ratio, 1) + ')';
    }

    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(render); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); render(); }, { passive: true });
    window.addEventListener('load', function () { measure(); render(); });
    measure();
    render();
})();

// #endregion

// #region Nav active state
(function initNav() {
    var links = Array.from(document.querySelectorAll('.nav-link[data-section]'));
    var sections = links.map(function (l) {
        return document.getElementById(l.dataset.section);
    }).filter(Boolean);
    var offsets = [];
    var ticking = false;

    function measure() {
        offsets = sections.map(function (s) { return s.offsetTop; });
    }

    function render() {
        ticking = false;
        var sy = window.scrollY + 120;
        var current = null;     // nothing active while on the hero
        for (var i = 0; i < sections.length; i++) {
            if (offsets[i] <= sy) current = sections[i];
        }
        links.forEach(function (l) {
            l.classList.toggle('active', l.dataset.section === (current && current.id));
        });
    }

    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(render); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); render(); }, { passive: true });
    window.addEventListener('load', measure);
    measure();
    render();
})();

// #endregion

// #region Mobile menu
(function initBurger() {
    var burger = document.getElementById('navBurger');
    var mobile = document.getElementById('navMobile');
    if (!burger || !mobile) return;

    burger.addEventListener('click', function () {
        var open = mobile.classList.toggle('open');
        burger.setAttribute('aria-expanded', open);
    });

    mobile.querySelectorAll('.nav-mobile-link').forEach(function (l) {
        l.addEventListener('click', function () {
            mobile.classList.remove('open');
            burger.setAttribute('aria-expanded', false);
        });
    });
})();

// #endregion

// #region Smooth anchor scroll
(function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
        link.addEventListener('click', function (e) {
            var target = document.querySelector(link.getAttribute('href'));
            if (!target) return;
            e.preventDefault();
            var navH = (document.getElementById('navbar') || {}).offsetHeight || 60;
            window.scrollTo({
                top: target.getBoundingClientRect().top + window.scrollY - navH,
                behavior: 'smooth'
            });
        });
    });
})();

// #endregion

// #region Scroll reveal
(function initReveal() {
    var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (e.isIntersecting) {
                e.target.classList.add('visible');
                obs.unobserve(e.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });

    document.querySelectorAll('.reveal').forEach(function (el) { obs.observe(el); });
})();

// #endregion

// #region Systems section
/* A clip can carry a muted overlay video (the phone controller) that follows it. */
function initOverlaySync(master) {
    var overlay = master.parentElement && master.parentElement.querySelector('.sys-overlay-video');
    if (!overlay || overlay.dataset.synced) return;
    overlay.dataset.synced = '1';
    loadVideo(overlay);
    overlay.pause();
    function follow() {
        if (Math.abs(overlay.currentTime - master.currentTime) > 0.25) overlay.currentTime = master.currentTime;
        if (!master.paused && overlay.paused) { var p = overlay.play(); if (p && p.catch) p.catch(function () {}); }
    }
    master.addEventListener('timeupdate', follow);
    master.addEventListener('seeked', follow);
    master.addEventListener('pause', function () { overlay.pause(); });
    master.addEventListener('play', follow);
}

/* Swaps data-src to src and starts playback. */
function loadVideo(el) {
    if (!el || !el.dataset || !el.dataset.src) return;
    var useAlt = el.dataset.srcAlt && el.canPlayType && !el.canPlayType('video/mp4; codecs="avc1.42E01E"');
    el.src = useAlt ? el.dataset.srcAlt : el.dataset.src;
    el.removeAttribute('data-src');
    el.removeAttribute('data-src-alt');
    if (el.tagName === 'VIDEO') {
        initOverlaySync(el);
        if (prefersReducedMotion) {
            el.preload = 'metadata';    // show the first frame, don't play
            el.load();
            return;
        }
        el.load();
        var p = el.play();
        if (p && p.catch) p.catch(function () {});
    }
}

(function initSysPreload() {
    var sys = document.getElementById('systems');
    if (!sys) return;
    var preloadObs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
            var group = document.querySelector('[data-project-panels]:not(.sys-hidden)');
            if (group) group.querySelectorAll('.lazy-gif[data-src]').forEach(loadVideo);
            preloadObs.disconnect();
        }
    }, { threshold: 0.15 });
    preloadObs.observe(sys);
})();

/* Project picker, tabs (click + arrow keys) and panel switching. */
(function initSystemsPicker() {
    var picker = document.querySelector('.sys-project-picker');
    if (!picker) return;

    var projectBtns = picker.querySelectorAll('.sys-project-btn');

    function switchProject(project) {
        // update picker buttons
        projectBtns.forEach(function (btn) {
            var on = btn.dataset.project === project;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        // show/hide tab rows, reset active tab to first
        document.querySelectorAll('[data-project-tabs]').forEach(function (el) {
            var on = el.dataset.projectTabs === project;
            el.classList.toggle('sys-hidden', !on);
            if (on) {
                el.querySelectorAll('.sys-tab').forEach(function (t, i) {
                    t.classList.toggle('active', i === 0);
                    t.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
                });
            }
        });

        // show/hide panel groups, reset active panel to first
        document.querySelectorAll('[data-project-panels]').forEach(function (el) {
            var on = el.dataset.projectPanels === project;
            el.classList.toggle('sys-hidden', !on);
            if (on) {
                el.querySelectorAll('.sys-panel').forEach(function (p, i) { p.classList.toggle('active', i === 0); });
                loadVideo(el.querySelector('.sys-panel.active .lazy-gif'));
            }
        });
    }

    projectBtns.forEach(function (btn) {
        btn.addEventListener('click', function () { switchProject(btn.dataset.project); });
    });

    // links elsewhere on the page (e.g. Projects) that jump here with a project picked
    document.querySelectorAll('[data-show-project]').forEach(function (link) {
        link.addEventListener('click', function () { switchProject(link.dataset.showProject); });
    });

    // wire tabs (click + arrow-key nav) inside each project tab group
    document.querySelectorAll('[data-project-tabs]').forEach(function (tabRow) {
        var tabs = Array.from(tabRow.querySelectorAll('.sys-tab'));

        function activate(tab) {
            var project = tabRow.dataset.projectTabs;
            var panelKey = tab.dataset.tab;

            tabs.forEach(function (t) {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');

            var panelGroup = document.querySelector('[data-project-panels="' + project + '"]');
            if (!panelGroup) return;
            panelGroup.querySelectorAll('.sys-panel').forEach(function (p) { p.classList.remove('active'); });
            var target = panelGroup.querySelector('[data-panel="' + panelKey + '"]');
            if (!target) return;
            target.classList.add('active');

            loadVideo(target.querySelector('.lazy-gif'));
        }

        tabs.forEach(function (tab, i) {
            tab.addEventListener('click', function () { activate(tab); });
            tab.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowRight') {
                    var next = tabs[(i + 1) % tabs.length];
                    next.focus(); activate(next);
                }
                if (e.key === 'ArrowLeft') {
                    var prev = tabs[(i - 1 + tabs.length) % tabs.length];
                    prev.focus(); activate(prev);
                }
            });
        });
    });
})();

// #endregion

// #region Attribute cards
/* Exactly one card is open. Desktop with real hover: hover/focus opens and
   inverts ("hot") a card, leaving the row resets to card 1. Touch/mobile: tap. */
(function initAttributeCards() {
    var root = document.querySelector('.attr-cards');
    if (!root) return;
    var cards = Array.prototype.slice.call(root.querySelectorAll('.attr-card'));
    // Accordion mode is decided by CSS container width, so read the rendered layout.
    var hover = window.matchMedia('(hover: hover)');
    var hoverMode = { get matches() { return hover.matches && getComputedStyle(root).flexDirection !== 'column'; } };

    function setState(openCard, hotCard) {
        cards.forEach(function (c) {
            var open = c === openCard;
            c.classList.toggle('is-open', open);
            c.classList.toggle('is-hot', c === hotCard);
            c.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    }

    function reset() { setState(cards[0], null); }

    // pointerenter doesn't bubble, so listen in the capture phase.
    root.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || !hoverMode.matches) return;
        if (e.target.classList && e.target.classList.contains('attr-card')) {
            setState(e.target, e.target);
        }
    }, true);

    root.addEventListener('focusin', function (e) {
        var card = e.target.closest('.attr-card');
        if (card) setState(card, hoverMode.matches ? card : null);
    });

    root.addEventListener('click', function (e) {
        var card = e.target.closest('.attr-card');
        if (card) setState(card, hoverMode.matches ? card : null);
    });

    root.addEventListener('mouseleave', function () {
        if (hoverMode.matches) reset();
    });

    root.addEventListener('focusout', function (e) {
        if (hoverMode.matches && !root.contains(e.relatedTarget) && !root.matches(':hover')) reset();
    });
})();

// #endregion

// #region Dev commentary toggle
/* One switch for the whole Systems section, so it stays on across
   projects and tabs. CSS shows .sys-commentary under #systems.is-commentary. */
(function initSysCommentary() {
    var section = document.getElementById('systems');
    var toggle = section && section.querySelector('.sys-commentary-toggle');
    if (!toggle) return;
    var state = toggle.querySelector('.sys-switch-state');

    toggle.addEventListener('click', function () {
        var on = toggle.getAttribute('aria-pressed') !== 'true';
        toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
        section.classList.toggle('is-commentary', on);
        if (state) state.textContent = on ? 'On' : 'Off';
    });
})();
// #endregion
