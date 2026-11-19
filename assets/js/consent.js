/* Cookie consent, and Google Analytics behind it.

   Nothing is loaded and no cookie is set until the visitor accepts: Spanish
   law (LSSI art. 22.2) requires consent before analytics cookies. The choice
   is kept in localStorage for a year and then asked again. Analytics runs
   only on the live domains, so local previews and Hosting preview channels
   never report a visit.

   Pages built from the layout carry the bar (#consent) and a "Cookie
   settings" link in the footer that reopens it. symptoms-infography.html has
   its own copy of the bar. A page without one still honours a choice made
   elsewhere on the site. */
(function () {
  // The web app "Home Web" in the symptoms-web Firebase project. Its reports
  // are in Firebase console -> Analytics and in Google Analytics.
  var GA_ID = 'G-5P7JK784E9';
  var LIVE_HOSTS = [
    'symptoms-app.com',
    'www.symptoms-app.com',
    'symptoms-web.web.app',
    'symptoms-web.firebaseapp.com'
  ];
  var KEY = 'symptoms-consent';
  // Raise to ask everyone again, e.g. when the cookie policy changes.
  var VERSION = 1;
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

  var bar = document.getElementById('consent');
  var opener = null;
  var loaded = false;

  function storedChoice() {
    try {
      var saved = JSON.parse(window.localStorage.getItem(KEY));
      if (
        saved &&
        saved.v === VERSION &&
        (saved.choice === 'granted' || saved.choice === 'denied') &&
        Date.now() - saved.at < MAX_AGE_MS
      ) {
        return saved.choice;
      }
    } catch (e) {}
    return null;
  }

  // If storage is blocked the bar simply asks again on the next page.
  function remember(choice) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ v: VERSION, choice: choice, at: Date.now() }));
    } catch (e) {}
  }

  function startAnalytics() {
    if (LIVE_HOSTS.indexOf(window.location.hostname) === -1) return;
    window['ga-disable-' + GA_ID] = false;
    if (loaded) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    // gtag.js reads the arguments object itself, so this must push `arguments`
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    // statistics only: every advertising signal is refused
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(tag);
  }

  // Withdrawal: stop sending, and delete the cookies Analytics set (_ga and
  // _ga_<id>). It writes them on the widest domain the browser allows, so
  // each parent of the current host is tried; the ones that do not apply are
  // ignored by the browser.
  function stopAnalytics() {
    window['ga-disable-' + GA_ID] = true;
    if (loaded) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    var labels = window.location.hostname.split('.');
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      document.cookie = name + '=; Max-Age=0; path=/';
      for (var i = 0; i < labels.length - 1; i++) {
        document.cookie = name + '=; Max-Age=0; path=/; domain=' + labels.slice(i).join('.');
      }
    });
  }

  function showBar(from) {
    if (!bar) return;
    opener = from || null;
    bar.hidden = false;
    // reopened on purpose: take the visitor to the choice, and back afterwards
    if (opener) bar.querySelector('button').focus();
  }

  function choose(choice) {
    remember(choice);
    bar.hidden = true;
    if (choice === 'granted') startAnalytics();
    else stopAnalytics();
    if (opener) {
      opener.focus();
      opener = null;
    }
  }

  if (bar) {
    bar.addEventListener('click', function (e) {
      var button = e.target.closest('[data-consent]');
      if (button) choose(button.getAttribute('data-consent'));
    });

    // "Cookie settings": each is also a link to the policy, which is where it
    // goes without JavaScript
    document.addEventListener('click', function (e) {
      var link = e.target.closest('[data-consent-open]');
      if (!link) return;
      e.preventDefault();
      showBar(link);
    });

    // controls that only work with this script, e.g. on the privacy page
    Array.prototype.forEach.call(document.querySelectorAll('[data-consent-control]'), function (node) {
      node.hidden = false;
    });
  }

  var choice = storedChoice();
  if (choice === 'granted') startAnalytics();
  else if (choice === null) showBar();
})();
