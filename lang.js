/* =====================================================================
   JEZIK (SR / EN)

   Srpski je podrazumevan i nalazi se direktno u HTML-u. Engleski prevod je
   pored svakog elementa, u atributu `data-en="..."`. Za atribute postoji
   `data-en-<ime>` (npr. data-en-alt, data-en-content).

   Prevod novog teksta: dodaj `data-en="English text"` na element.
   Dinamične poruke (forma) su u STR niže, a elementi sa `data-key`.
   ===================================================================== */
(function () {
  var STR = {
    sr: {
      'form.send': 'Pošaljite poruku',
      'form.sending': 'Šaljem…',
      'form.sendingStatus': 'Šaljem poruku…',
      'err.name': 'Unesite ime i prezime.',
      'err.email': 'Proverite email adresu.',
      'err.phone': 'Proverite broj telefona.',
      'err.msg': 'Napišite bar rečenicu-dve o tome šta vam treba.',
      'status.fix': 'Ispravite označena polja pa pokušajte ponovo.',
      'status.notConnected': 'Forma još nije povezana sa nalogom. Pišite direktno na kontakt@dk3development.com.',
      'status.failed': 'Slanje nije uspelo. Pokušajte ponovo ili pišite na kontakt@dk3development.com.',
      'lightbox.close': 'Zatvori',
      'title': 'DK3 Development — Softver koji radi'
    },
    en: {
      'form.send': 'Send message',
      'form.sending': 'Sending…',
      'form.sendingStatus': 'Sending your message…',
      'err.name': 'Please enter your full name.',
      'err.email': 'Please check your email address.',
      'err.phone': 'Please check your phone number.',
      'err.msg': 'Write a sentence or two about what you need.',
      'status.fix': 'Please fix the highlighted fields and try again.',
      'status.notConnected': 'The form is not connected yet. Write directly to kontakt@dk3development.com.',
      'status.failed': 'Sending failed. Please try again or write to kontakt@dk3development.com.',
      'lightbox.close': 'Close',
      'title': 'DK3 Development — Software that works'
    }
  };

  var ATTRS = ['alt', 'aria-label', 'data-zoom-alt', 'content', 'title'];
  var STORE = 'dk3-lang';
  var cur = 'sr';

  function t(key) {
    return (STR[cur] && STR[cur][key]) || STR.sr[key] || key;
  }

  function readSaved() {
    try {
      var q = /[?&]lang=(sr|en)\b/.exec(window.location.search);
      if (q) return q[1];
      var v = window.localStorage.getItem(STORE);
      if (v === 'sr' || v === 'en') return v;
    } catch (e) { /* privatni režim — ostaje srpski */ }
    return 'sr';
  }

  function save(lang) {
    try { window.localStorage.setItem(STORE, lang); } catch (e) { /* nije bitno */ }
  }

  function apply(lang, persist) {
    cur = lang === 'en' ? 'en' : 'sr';

    /* tekst (i unutrašnji HTML): srpski original se pamti pri prvom prevodu */
    var nodes = document.querySelectorAll('[data-en]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.__sr === undefined) el.__sr = el.innerHTML;
      el.innerHTML = cur === 'en' ? el.getAttribute('data-en') : el.__sr;
    }

    /* atributi */
    ATTRS.forEach(function (attr) {
      var key = 'data-en-' + attr;
      var els = document.querySelectorAll('[' + key + ']');
      for (var j = 0; j < els.length; j++) {
        var e = els[j];
        var store = '__sr_' + attr;
        if (e[store] === undefined) e[store] = e.getAttribute(attr);
        e.setAttribute(attr, cur === 'en' ? e.getAttribute(key) : e[store]);
      }
    });

    /* dinamičke poruke */
    var keyed = document.querySelectorAll('[data-key]');
    for (var k = 0; k < keyed.length; k++) keyed[k].textContent = t(keyed[k].getAttribute('data-key'));

    document.documentElement.setAttribute('lang', cur);
    document.title = t('title');

    var btns = document.querySelectorAll('[data-lang]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].setAttribute('aria-pressed', btns[b].getAttribute('data-lang') === cur ? 'true' : 'false');
    }

    if (persist) save(cur);
    document.dispatchEvent(new CustomEvent('dk3:lang', { detail: cur }));
  }

  window.dk3 = {
    t: t,
    lang: function () { return cur; },
    set: function (l) { apply(l, true); }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-lang]') : null;
    if (!b) return;
    var l = b.getAttribute('data-lang');
    if (l !== cur) apply(l, true);
  });

  var initial = readSaved();
  if (initial !== 'sr') apply(initial, false);
  else document.title = t('title');
})();
