/* Erick Cardoso · Portfólio — Google Tag Manager, Google Analytics 4 e Microsoft Clarity
 *
 * Como ativar: preencha os IDs abaixo (vazio = desligado).
 *  - GTM:     tagmanager.google.com → ID do contêiner (GTM-XXXXXXX). O GA4 é configurado DENTRO do GTM.
 *  - GA4:     só use se NÃO estiver usando o GTM (ID da métrica, G-XXXXXXXXXX). Usar os dois duplica os dados.
 *  - Clarity: clarity.microsoft.com → Settings → Overview → "Project ID"
 *             (não crie a tag do Clarity também no GTM, senão conta em dobro)
 *
 * Os scripts só carregam depois que a página termina de abrir (não pesam no carregamento)
 * e respeitam o "Não rastrear" (Do Not Track) do navegador.
 */
(function () {
  'use strict';

  var CONFIG = {
    gtm: 'GTM-W8PNP997',
    ga4: '',             // deixe vazio: o GA4 roda pelo GTM
    clarity: 'zlkgbl2mmf',
  };

  var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (dnt || isLocal || (!CONFIG.gtm && !CONFIG.ga4 && !CONFIG.clarity)) {
    window.track = function () {};
    return;
  }

  function loadScript(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  window.dataLayer = window.dataLayer || [];

  function init() {
    if (CONFIG.gtm) {
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CONFIG.gtm));
    }
    if (CONFIG.ga4) {
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', CONFIG.ga4, { anonymize_ip: true });
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.ga4));
    }
    if (CONFIG.clarity) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      loadScript('https://www.clarity.ms/tag/' + encodeURIComponent(CONFIG.clarity));
    }
  }

  // eventos: window.track('nome', { ... }) vai para o dataLayer (gatilhos do GTM), GA4 direto e Clarity
  window.track = function (name, params) {
    var data = { event: name };
    Object.keys(params || {}).forEach(function (k) { data[k] = params[k]; });
    window.dataLayer.push(data);
    if (window.gtag) window.gtag('event', name, params || {});
    if (window.clarity) window.clarity('event', name);
  };

  // cliques automáticos: elementos com data-track e links externos
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-track], a[href^="http"], a[href^="mailto:"]');
    if (!el) return;
    var name = el.getAttribute('data-track');
    if (!name) name = el.href && el.href.indexOf('mailto:') === 0 ? 'email_click' : 'outbound_click';
    window.track(name, {
      link_url: el.href || undefined,
      link_text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 80),
    });
  }, true);

  var start = function () {
    if ('requestIdleCallback' in window) window.requestIdleCallback(init, { timeout: 3000 });
    else setTimeout(init, 1500);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
