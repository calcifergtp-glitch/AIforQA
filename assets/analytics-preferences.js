(() => {
  const key = 'aiforqa.analytics.v1';
  const id = 'G-H34JX0MFZ4';
  const disabled = 'ga-disable-' + id;
  const trackPage = document.currentScript.hasAttribute('data-analytics');
  const panel = document.createElement('section');
  panel.setAttribute('aria-label', 'Analytics preferences');
  panel.className = 'wrap analytics-preferences';
  panel.innerHTML = '<p>Optional analytics helps us understand which guides and tools are useful. <a href="/cookie-policy.html#analytics-preferences">Cookie policy</a></p><button class="btn ghost" type="button">Allow analytics</button> <button class="btn ghost" type="button">Decline analytics</button><p role="status"></p>';
  const [allow, decline] = panel.querySelectorAll('button');
  const status = panel.querySelector('[role="status"]');
  let tagLoaded = false;

  function readChoice() {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function clearAnalyticsCookies() {
    const paths = new Set(['/']);
    const parts = location.pathname.split('/').filter(Boolean);
    parts.pop();
    while (parts.length) {
      paths.add('/' + parts.join('/'));
      paths.add('/' + parts.join('/') + '/');
      parts.pop();
    }
    for (const pair of document.cookie.split(';')) {
      const name = pair.split('=')[0].trim();
      if (!/^_ga(?:_|$)/.test(name)) continue;
      for (const path of paths) {
        for (const domain of ['', location.hostname, 'aiforqa.org']) {
          document.cookie = name + '=; Max-Age=0; Path=' + path + (domain ? '; Domain=' + domain : '');
        }
      }
    }
  }

  function apply(choice) {
    const granted = choice === 'allowed';
    window[disabled] = !granted;
    if (!granted) {
      delete window.gtag;
      clearAnalyticsCookies();
      return;
    }
    if (!trackPage) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    if (tagLoaded) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    tagLoaded = true;
    window.gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(tag);
  }

  function choose(choice) {
    let saved = true;
    try {
      localStorage.setItem(key, choice);
    } catch {
      saved = false;
    }
    apply(choice);
    status.textContent = (choice === 'allowed' ? 'Analytics allowed.' : 'Analytics declined.') +
      (saved ? '' : ' Your browser could only apply this choice to this page.');
  }

  allow.addEventListener('click', () => choose('allowed'));
  decline.addEventListener('click', () => choose('declined'));
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readChoice());
  });

  const choice = readChoice();
  apply(choice);
  const settings = document.getElementById('analytics-preferences');
  if (settings) {
    settings.after(panel);
    status.textContent = choice === 'allowed' ? 'Analytics is currently allowed.' : 'Analytics is currently off.';
  } else if (trackPage) {
    if (!choice) {
      const main = document.querySelector('main');
      if (main) main.before(panel);
      else document.body.prepend(panel);
    }
    const link = document.createElement('a');
    link.href = '/cookie-policy.html#analytics-preferences';
    link.textContent = 'Analytics preferences';
    const footer = document.querySelector('footer');
    const linkWrap = document.createElement('p');
    linkWrap.className = 'wrap';
    linkWrap.append(link);
    if (footer) footer.append(linkWrap);
    else document.body.append(linkWrap);
  }
})();
