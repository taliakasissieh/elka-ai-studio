/* Isolated V14/V15 public relay. Set only after an eligible adult ELKA
   administrator has verified/provisioned the separate free Worker.
   No key, access code, session secret, URL parameter or device override here. */
(() => {
  'use strict';
  window.ELKA = window.ELKA || {};
  const deployedRelay = ''; // Exact verified HTTPS Worker origin; blank = guided mode.
  const origin = deployedRelay.trim().replace(/\/$/, '');
  const isolatedOrigin = /^https:\/\/elka-gemini-v(?:14|15)\.[a-z0-9-]+\.workers\.dev$/;
  window.ELKA.AI_CONFIG = Object.freeze({
    relay: isolatedOrigin.test(origin) ? origin : '',
    provider: 'gemini',
    publicSessions: true,
    isolated: true,
  });
})();
