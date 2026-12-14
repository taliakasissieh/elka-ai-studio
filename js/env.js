/* ELKA AI — runtime environment. The Windows package replaces this file with { mode: 'local', api: '/api' }. */
window.ELKA = window.ELKA || {};
window.ELKA.ENV = { mode: 'artifact', api: '' };

// Public Worker origin only. Leave blank until the account owner deploys it.
const elkaWorker = '';
if (/^https:\/\/elka-conversation\.[a-z0-9-]+\.workers\.dev$/.test(elkaWorker)) {
  Object.assign(window.ELKA.ENV,{conversation:elkaWorker+'/api',streaming:false});
}
