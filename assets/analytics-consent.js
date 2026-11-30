(() => {
  const measurementId = 'G-H34JX0MFZ4';
  let analyticsStarted = false;

  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];

  // Wait for Google's consent decision before loading the Analytics tag.
  window.googlefc.callbackQueue.push({
    CONSENT_MODE_DATA_READY: () => {
      const consent = window.googlefc;
      const status = consent.getGoogleConsentModeValues?.()?.analyticsStoragePurposeConsentStatus;
      const values = consent.ConsentModePurposeStatusEnum;
      if (analyticsStarted || !values || status == null ||
          (status !== values.CONSENT_MODE_PURPOSE_STATUS_GRANTED &&
           status !== values.CONSENT_MODE_PURPOSE_STATUS_NOT_APPLICABLE)) {
        return;
      }

      analyticsStarted = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', measurementId);

      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      document.head.append(tag);
    },
  });
})();
