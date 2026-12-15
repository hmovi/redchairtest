/* Red Chair Marketing cookie consent. Consent Mode v2, default deny, no scripts load before a choice. */
(function () {
  'use strict';
  var KEY = 'sp_consent', VERSION = 1, MAX_AGE = 1000 * 60 * 60 * 24 * 180; // 6 months
  var GTM = 'GTM-NVVXX296';
  var mem = null;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  // 1. Default: everything denied (applies before any Google tag can run).
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'denied', functionality_storage: 'denied', personalization_storage: 'denied',
    security_storage: 'granted', wait_for_update: 500
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', false);

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var c = raw ? JSON.parse(raw) : mem;
      if (!c || c.v !== VERSION || (Date.now() - c.ts) > MAX_AGE) return null;
      return c;
    } catch (e) { return mem && mem.v === VERSION ? mem : null; }
  }
  function write(c) {
    mem = c;
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
  }

  var state = read();
  function has(cat) { return !!(state && state[cat]); }

  var gtmLoaded = false;
  function loadGTM() {
    if (gtmLoaded) return; gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM;
    document.head.appendChild(s);
  }
  function deleteAnalyticsCookies() {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (p) {
      var n = p.split('=')[0].trim();
      if (/^(_ga|_gid|_gat|_gcl_)/.test(n)) {
        ['', ';domain=' + host, ';domain=.' + host].forEach(function (d) {
          document.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d;
        });
      }
    });
  }
  function apply(prev) {
    var a = has('analytics');
    gtag('consent', 'update', {
      analytics_storage: a ? 'granted' : 'denied',
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    if (a) loadGTM();
    var lost = prev && ((prev.analytics && !a) || (prev.thirdparty && !has('thirdparty')));
    if (!has('analytics')) deleteAnalyticsCookies();
    return !!lost;
  }

  function set(c) {
    var prev = state;
    state = { v: VERSION, ts: Date.now(), analytics: !!c.analytics, thirdparty: !!c.thirdparty };
    write(state);
    var needsReload = apply(prev);
    hideBanner(); closeModal();
    try { window.dispatchEvent(new CustomEvent('sp-consent', { detail: state })); } catch (e) {}
    if (needsReload) location.reload();
  }

  window.SPConsent = {
    has: has,
    open: function (msg) { openModal(msg); },
    grant: function (cat) { var c = { analytics: has('analytics'), thirdparty: has('thirdparty') }; c[cat] = true; set(c); }
  };

  if (state) apply(null);

  /* ---------- UI ---------- */
  var banner, modal, lastFocus;
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

  function buildBanner() {
    banner = el(
      '<section class="ck-banner" role="region" aria-label="Cookie consent" hidden>' +
      '<div class="ck-text"><b>Your privacy choices</b>' +
      '<p>We use essential storage to run this site. With your permission we also use analytics, and load live previews of other websites we have built. Nothing optional loads until you choose. See our <a href="/cookies">Cookie policy</a>.</p></div>' +
      '<div class="ck-actions"><button type="button" class="ck-btn" data-ck="reject">Reject all</button>' +
      '<button type="button" class="ck-btn" data-ck="customise">Customise</button>' +
      '<button type="button" class="ck-btn" data-ck="accept">Accept all</button></div></section>');
    document.body.appendChild(banner);
    banner.addEventListener('click', function (e) {
      var a = e.target.closest('[data-ck]'); if (!a) return;
      var k = a.getAttribute('data-ck');
      if (k === 'accept') set({ analytics: true, thirdparty: true });
      else if (k === 'reject') set({ analytics: false, thirdparty: false });
      else openModal();
    });
  }
  function showBanner() { if (!banner) buildBanner(); banner.hidden = false; }
  function hideBanner() { if (banner) banner.hidden = true; }

  function buildModal() {
    modal = el(
      '<div class="ck-overlay" hidden><div class="ck-modal" role="dialog" aria-modal="true" aria-labelledby="ck-title" tabindex="-1">' +
      '<button type="button" class="ck-x" data-ck="close" aria-label="Close">×</button>' +
      '<h2 id="ck-title">Cookie settings</h2>' +
      '<p class="ck-note" id="ck-note" hidden></p>' +
      '<p class="ck-intro">Choose which optional features you allow. You can change this at any time from the footer. Learn more in our <a href="/cookies">Cookie policy</a>.</p>' +
      '<div class="ck-row"><div><b>Strictly necessary</b><p>Keeps the site working and remembers your choice here. Always on.</p></div><label class="ck-sw"><input type="checkbox" checked disabled><span></span></label></div>' +
      '<div class="ck-row"><div><b>Analytics</b><p>Google Tag Manager and Google Analytics help us understand how the site is used. We do not use advertising or marketing cookies.</p></div><label class="ck-sw"><input type="checkbox" id="ck-an"><span></span><i class="ck-sr">Analytics</i></label></div>' +
      '<div class="ck-row"><div><b>Third-party features</b><p>Live previews of other websites (CTLS, TectoStack, Soliton Power and the R&amp;R Club) in the Live websites section. These load another website in a frame.</p></div><label class="ck-sw"><input type="checkbox" id="ck-tp"><span></span><i class="ck-sr">Third-party features</i></label></div>' +
      '<div class="ck-actions"><button type="button" class="ck-btn" data-ck="reject">Reject all</button><button type="button" class="ck-btn" data-ck="save">Save choices</button><button type="button" class="ck-btn" data-ck="accept">Accept all</button></div>' +
      '</div></div>');
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) return closeModal();
      var a = e.target.closest('[data-ck]'); if (!a) return;
      var k = a.getAttribute('data-ck');
      if (k === 'accept') set({ analytics: true, thirdparty: true });
      else if (k === 'reject') set({ analytics: false, thirdparty: false });
      else if (k === 'save') set({ analytics: document.getElementById('ck-an').checked, thirdparty: document.getElementById('ck-tp').checked });
      else if (k === 'close') closeModal();
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') return closeModal();
      if (e.key !== 'Tab') return;
      var f = modal.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href]');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  function openModal(msg) {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    document.getElementById('ck-an').checked = has('analytics');
    document.getElementById('ck-tp').checked = has('thirdparty');
    var n = document.getElementById('ck-note');
    n.hidden = !msg; n.textContent = msg || '';
    modal.hidden = false;
    document.documentElement.classList.add('ck-lock');
    modal.firstChild.focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.documentElement.classList.remove('ck-lock');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function init() {
    document.addEventListener('click', function (e) {
      var o = e.target.closest('[data-cookie-open]');
      if (o) { e.preventDefault(); openModal(); }
    });
    if (!state) showBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
