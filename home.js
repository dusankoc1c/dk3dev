document.addEventListener('DOMContentLoaded', function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* prevod dinamičkih poruka (lang.js); bez njega vraća ključ */
  function t(key) { return window.dk3 ? window.dk3.t(key) : key; }

  /* ================================================================
     ULAZNE ANIMACIJE

     Ovo se pokreće PRVO i odvojeno je od ostatka: ako neki kasniji blok
     pukne, sadržaj mora da ostane vidljiv. Skrivanje uopšte ne postoji u
     CSS-u dok JS ne doda `.js-anim` na <html> — bez toga se ništa ne krije.
     ================================================================ */
  (function initReveals() {
    var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!revealEls.length) return;

    function showAll() {
      document.documentElement.classList.remove('js-anim');
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    }

    if (!('IntersectionObserver' in window) || reduceMotion) {
      showAll();
      return;
    }

    try {
      revealEls.forEach(function (el) {
        var parent = el.parentNode;
        if (!parent) return;
        var sibs = Array.prototype.filter.call(parent.children, function (c) {
          return c.hasAttribute && c.hasAttribute('data-reveal');
        });
        var idx = sibs.indexOf(el);
        el.style.setProperty('--i', String(idx < 0 ? 0 : Math.min(idx, 6)));
      });

      /* tek sada se uključuje skrivanje */
      document.documentElement.classList.add('js-anim');

      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        });
      }, { threshold: 0.01, rootMargin: '0px 0px -5% 0px' });

      revealEls.forEach(function (el) { io.observe(el); });

      /* Sigurnosna mreža: sve što je već u kadru ili iznad njega mora da
         bude prikazano, bez obzira na to da li je posmatrač okinuo.
         Visoki elementi (pravougaonik pune visine sekcije, redovi
         projekata) su najčešći razlog da prag nikad ne bude dostignut. */
      function sweep() {
        var vh = window.innerHeight || document.documentElement.clientHeight;
        revealEls.forEach(function (el) {
          if (el.classList.contains('is-in')) return;
          var r = el.getBoundingClientRect();
          if (r.top < vh * 0.98 && r.bottom > 0) {
            el.classList.add('is-in');
            io.unobserve(el);
          }
        });
      }

      window.addEventListener('load', sweep);
      window.addEventListener('resize', sweep);
      var sweepQueued = false;
      window.addEventListener('scroll', function () {
        if (sweepQueued) return;
        sweepQueued = true;
        requestAnimationFrame(function () { sweepQueued = false; sweep(); });
      }, { passive: true });

      setTimeout(sweep, 400);
      setTimeout(sweep, 1500);
    } catch (err) {
      /* bilo šta neočekivano — radije sve vidljivo nego pola sajta prazno */
      showAll();
    }
  })();

  /* ================================================================
     ZAJEDNIČKA TEKSTURA (intro + sekcija sa monitorom)

     Svaka kockica je svoj element sa nasumičnom svetlinom — zato mreža
     ne izgleda kao odštampan raster. Ciljana ćelija je 44px (ranije 80),
     uz granicu broja elemenata da DOM ostane razuman na 4600px visine.

     Pri skrolu se NE diraju sve kockice nego samo redovi oko trake i
     oni koji su prošli put bili upaljeni.
     ================================================================ */
  try {
    var field = document.getElementById('gridField');
    var textured = document.querySelector('.textured');
    var bgLayer = document.querySelector('.textured__bg');
    var beamLine = document.getElementById('beamLine');
    var introEl = document.querySelector('.intro');

    if (field && textured) {
      var CELL = 44;
      var MAX_CELLS = 3200;

      var cols = 0, rows = 0;
      var rowsOfCells = [];
      var litRange = null;

      function syncMaskBoundary() {
        if (!bgLayer || !introEl) return;
        bgLayer.style.setProperty('--intro-h', introEl.offsetHeight + 'px');
      }

      function buildField() {
        syncMaskBoundary();

        var w = field.clientWidth;
        var h = field.clientHeight;
        if (!w || !h) return;

        var cell = CELL;
        var c = Math.max(4, Math.round(w / cell));
        var r = Math.max(4, Math.round(h / cell));

        while (c * r > MAX_CELLS) {
          cell += 4;
          c = Math.max(4, Math.round(w / cell));
          r = Math.max(4, Math.round(h / cell));
        }

        if (c === cols && r === rows) return;
        cols = c; rows = r;

        field.innerHTML = '';
        field.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
        field.style.gridAutoRows = '1fr';
        rowsOfCells = [];
        for (var i = 0; i < rows; i++) rowsOfCells.push([]);

        var frag = document.createDocumentFragment();
        for (var k = 0; k < cols * rows; k++) {
          var el = document.createElement('span');
          el.style.opacity = (0.055 + Math.random() * 0.08).toFixed(3);
          el.__base = el.style.opacity;
          /* poneka kockica je prigušenija — sitna nepravilnost u tonu */
          if (Math.random() < 0.16) el.style.background = 'var(--muted)';
          frag.appendChild(el);
          rowsOfCells[Math.floor(k / cols)].push(el);
        }
        field.appendChild(frag);
        litRange = null;
      }

      function resetRow(r) {
        var arr = rowsOfCells[r];
        if (!arr) return;
        for (var i = 0; i < arr.length; i++) {
          arr[i].style.opacity = arr[i].__base;
          arr[i].style.transform = '';
        }
      }

      function paintRow(r, strength) {
        var arr = rowsOfCells[r];
        if (!arr) return;
        for (var i = 0; i < arr.length; i++) {
          arr[i].style.opacity = (0.08 + strength * 0.8).toFixed(3);
          arr[i].style.transform = strength > 0.7 ? 'scale(1.1)' : '';
        }
      }

      var SPAN = 5;

      function updateField() {
        if (!rows) return;

        var rect = textured.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight;
        var total = rect.height + vh;
        var p = (vh - rect.top) / total;
        if (p < 0) p = 0;
        if (p > 1) p = 1;

        var inView = rect.top < vh && rect.bottom > 0;
        if (beamLine) {
          beamLine.classList.toggle('is-on', inView);
          beamLine.style.setProperty('--beam-y', (p * rect.height).toFixed(1) + 'px');
        }
        if (!inView) return;

        var scanRow = p * (rows - 1);
        var from = Math.max(0, Math.floor(scanRow) - SPAN);
        var to = Math.min(rows - 1, Math.ceil(scanRow) + SPAN);

        if (litRange) {
          for (var r0 = litRange[0]; r0 <= litRange[1]; r0++) {
            if (r0 < from || r0 > to) resetRow(r0);
          }
        }

        for (var r = from; r <= to; r++) {
          var d = Math.abs(r - scanRow);
          paintRow(r, Math.max(0, 1 - d / (SPAN + 1)));
        }
        litRange = [from, to];
      }

      /* ---- bullet stavke pale svoju traku, samo u delu mreže koji
         pokriva intro sekciju ---- */
      var specItems = Array.prototype.slice.call(document.querySelectorAll('[data-cube]'));
      var litBand = null;

      function clearBand() {
        if (!litBand) return;
        for (var r = litBand[0]; r <= litBand[1]; r++) {
          var arr = rowsOfCells[r] || [];
          for (var i = 0; i < arr.length; i++) {
            arr[i].classList.remove('is-lit');
            arr[i].style.transitionDelay = '';
          }
        }
        litBand = null;
      }

      specItems.forEach(function (item, ix) {
        item.addEventListener('mouseenter', function () {
          if (reduceMotion || !rows || !introEl) return;
          clearBand();

          var introRows = Math.max(4, Math.round(
            (introEl.offsetHeight / textured.offsetHeight) * rows
          ));
          var per = introRows / specItems.length;
          var from = Math.floor(ix * per);
          var to = Math.min(rows - 1, Math.floor((ix + 1) * per) - 1);
          var mid = (from + to) / 2;

          for (var r = from; r <= to; r++) {
            var arr = rowsOfCells[r] || [];
            for (var i = 0; i < arr.length; i++) {
              arr[i].style.transitionDelay = Math.round(Math.abs(r - mid) * 40) + 'ms';
              arr[i].classList.add('is-lit');
            }
          }
          litBand = [from, to];
        });

        item.addEventListener('mouseleave', clearBand);
      });

      var fieldQueued = false;
      window.addEventListener('scroll', function () {
        if (fieldQueued) return;
        fieldQueued = true;
        requestAnimationFrame(function () { fieldQueued = false; updateField(); });
      }, { passive: true });

      var rebuildTimer;
      window.addEventListener('resize', function () {
        clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(function () { buildField(); updateField(); }, 200);
      });

      buildField();
      updateField();
      window.addEventListener('load', function () { buildField(); updateField(); });
    }
  } catch (err) {
    if (window.console) console.error('[dk3] tekstura:', err);
  }

  /* ================================================================
     UVEĆAN PRIKAZ SLIKE
     Klik na ekran monitora ili telefona otvara sliku preko cele
     stranice. Overlay se pravi jednom i ponovo koristi — ne pravi se
     novi element za svaku sliku.
     ================================================================ */
  try {
    var zoomTargets = Array.prototype.slice.call(document.querySelectorAll('[data-zoom]'));

    if (zoomTargets.length) {
      var box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML =
        '<button class="lightbox__close" type="button">' + t('lightbox.close') + '</button>' +
        '<img class="lightbox__img" alt="">' +
        '<div class="lightbox__caption"></div>';
      document.body.appendChild(box);

      var boxImg = box.querySelector('.lightbox__img');
      var boxCap = box.querySelector('.lightbox__caption');
      var lastFocus = null;

      function openZoom(src, alt) {
        lastFocus = document.activeElement;
        boxImg.src = src;
        boxImg.alt = alt || '';
        boxCap.textContent = alt || '';
        box.classList.add('is-open');
        box.setAttribute('aria-hidden', 'false');
        /* zaključaj skrol iza overlaya */
        document.body.style.overflow = 'hidden';
        box.querySelector('.lightbox__close').focus();
      }

      function closeZoom() {
        box.classList.remove('is-open');
        box.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }

      zoomTargets.forEach(function (el) {
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');

        el.addEventListener('click', function () {
          openZoom(el.getAttribute('data-zoom'), el.getAttribute('data-zoom-alt'));
        });

        /* isto i tastaturom */
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openZoom(el.getAttribute('data-zoom'), el.getAttribute('data-zoom-alt'));
          }
        });
      });

      /* klik bilo gde van same slike zatvara */
      box.addEventListener('click', function (e) {
        if (e.target === boxImg) return;
        closeZoom();
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && box.classList.contains('is-open')) closeZoom();
      });
    }
  } catch (err) {
    if (window.console) console.error('[dk3] uvecanje slike:', err);
  }

  /* ================================================================
     ČESTA PITANJA — akordeon

     Visina se postavlja u PIKSELIMA jer se `height: auto` ne može
     animirati. Meri se stvarna visina sadržaja, pa je trajanje isto bez
     obzira koliko je odgovor dugačak (za razliku od `max-height` trika).
     ================================================================ */
  try {
    var faqItems = Array.prototype.slice.call(document.querySelectorAll('.faq__item'));

    if (faqItems.length) {

      function closeItem(item) {
        var panel = item.querySelector('.faq__a');
        var btn = item.querySelector('.faq__q');
        if (!panel || !btn) return;
        /* iz trenutne visine u nulu — bez ovog koraka prelaz preskoči */
        panel.style.height = panel.scrollHeight + 'px';
        void panel.offsetHeight;
        panel.style.height = '0px';
        item.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }

      function openItem(item) {
        var panel = item.querySelector('.faq__a');
        var btn = item.querySelector('.faq__q');
        if (!panel || !btn) return;
        panel.style.height = panel.scrollHeight + 'px';
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');

        /* posle animacije pusti visinu da prati sadržaj — inače bi
           prelom teksta pri promeni širine ostao odsečen */
        window.setTimeout(function () {
          if (item.classList.contains('is-open')) panel.style.height = 'auto';
        }, 520);
      }

      faqItems.forEach(function (item) {
        var btn = item.querySelector('.faq__q');
        if (!btn) return;

        btn.addEventListener('click', function () {
          var wasOpen = item.classList.contains('is-open');

          /* samo jedno pitanje otvoreno — inače lista skače gore-dole */
          faqItems.forEach(function (other) {
            if (other !== item && other.classList.contains('is-open')) closeItem(other);
          });

          if (wasOpen) closeItem(item);
          else openItem(item);
        });
      });

      var faqResizeTimer;
      window.addEventListener('resize', function () {
        clearTimeout(faqResizeTimer);
        faqResizeTimer = setTimeout(function () {
          faqItems.forEach(function (item) {
            if (!item.classList.contains('is-open')) return;
            var panel = item.querySelector('.faq__a');
            if (panel) panel.style.height = 'auto';
          });
        }, 200);
      });
    }
  } catch (err) {
    if (window.console) console.error('[dk3] faq:', err);
  }

  /* ================================================================
     TOPBAR — sklanja se pri skrolu naniže, vraća pri skrolu naviše
     ================================================================ */
  (function initTopbar() {
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var lastY = window.pageYOffset;
    var queued = false;

    function update() {
      queued = false;
      var y = window.pageYOffset;
      var dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      bar.classList.toggle('is-away', dy > 0 && y > 160);
      lastY = y;
    }

    window.addEventListener('scroll', function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }, { passive: true });
  })();


  /* ================================================================
     PROJEKTI — slaganje kartica
     Kartice su `position: sticky` (CSS). Ovde se samo računa koliko je
     svaka prekrivena sledećom i upisuje u `--shrink` (0..1): kartica se
     blago smanji i potamni dok je preko nje ulazi naredna.
     ================================================================ */
  (function initCardStack() {
    var list = document.getElementById('projectStack');
    if (!list || reduceMotion) return;

    var cards = Array.prototype.slice.call(list.querySelectorAll('.pcard'));
    if (cards.length < 2) return;

    var queued = false;

    /* Slaganje radi samo ako cela kartica staje u visinu ekrana (kad je
       zalepljena, ne sme da joj bude odsečeno dno). Ako ne staje, svaka
       kartica se otkriva pri ulasku u kadar. */
    function chooseMode() {
      var cs = getComputedStyle(list);
      var top = parseFloat(cs.getPropertyValue('--stack-top')) || 78;
      var step = parseFloat(cs.getPropertyValue('--stack-step')) || 14;
      var tallest = 0;
      cards.forEach(function (c) { tallest = Math.max(tallest, c.offsetHeight); });
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var fits = top + (cards.length - 1) * step + tallest + 12 <= vh;

      list.classList.toggle('is-stack', fits);
      list.classList.toggle('is-flow', !fits);
      return fits;
    }

    function update() {
      queued = false;

      if (!chooseMode()) {
        cards.forEach(function (c) { c.style.removeProperty('--shrink'); });
        return;
      }

      for (var i = 0; i < cards.length - 1; i++) {
        var r = cards[i].getBoundingClientRect();
        var next = cards[i + 1].getBoundingClientRect();
        var stuckTop = parseFloat(getComputedStyle(cards[i]).top) || 0;

        /* dok je kartica još ispod svoje lepljive pozicije, nema šta da se računa */
        if (r.top > stuckTop + 2) {
          cards[i].style.setProperty('--shrink', '0');
          continue;
        }

        var p = 1 - (next.top - stuckTop) / r.height;
        if (p < 0) p = 0;
        if (p > 1) p = 1;
        cards[i].style.setProperty('--shrink', p.toFixed(3));
      }
    }

    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }

    /* otkrivanje kartica u "flow" načinu */
    if ('IntersectionObserver' in window) {
      var cardIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('is-in'); cardIO.unobserve(e.target); }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      cards.forEach(function (c) { cardIO.observe(c); });
    } else {
      cards.forEach(function (c) { c.classList.add('is-in'); });
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    update();
  })();

  /* ================================================================
     KONTAKT FORMA (EmailJS)

     >>> OVDE UNESI SVOJE PODATKE IZ EMAILJS PANELA <<<
     Template mora da koristi ove promenljive:
       {{from_name}} {{from_email}} {{phone}} {{inquiry_type}} {{message}}
     ================================================================ */
  var EMAILJS = {
    publicKey: 'TVOJ_PUBLIC_KEY',
    serviceId: 'TVOJ_SERVICE_ID',
    templateId: 'TVOJ_TEMPLATE_ID'
  };

  try {
    var form = document.getElementById('contactForm');
    var statusEl = document.getElementById('formStatus');
    var doneEl = document.getElementById('formDone');
    var submitBtn = document.getElementById('formSubmit');
    var resetBtn = document.getElementById('formReset');

    if (form && statusEl) {
      var configured =
        EMAILJS.publicKey.indexOf('TVOJ_') !== 0 &&
        EMAILJS.serviceId.indexOf('TVOJ_') !== 0 &&
        EMAILJS.templateId.indexOf('TVOJ_') !== 0;

      if (window.emailjs && configured) {
        window.emailjs.init({ publicKey: EMAILJS.publicKey });
      }

      function fieldOf(input) { return input.closest ? input.closest('.field') : null; }

      function setErr(input, msg) {
        var wrap = fieldOf(input);
        if (!wrap) return;
        var out = wrap.querySelector('.field__err');
        if (msg) {
          wrap.classList.add('has-err');
          if (out) out.textContent = msg;
          input.setAttribute('aria-invalid', 'true');
        } else {
          wrap.classList.remove('has-err');
          if (out) out.textContent = '';
          input.removeAttribute('aria-invalid');
        }
      }

      var nameEl = form.querySelector('#f-name');
      var mailEl = form.querySelector('#f-email');
      var telEl = form.querySelector('#f-phone');
      var msgEl = form.querySelector('#f-msg');
      var trapEl = form.querySelector('#f-site');

      function validate() {
        var ok = true;
        var firstBad = null;

        function fail(el, msg) {
          setErr(el, msg);
          if (!firstBad) firstBad = el;
          ok = false;
        }

        if (!nameEl.value.trim() || nameEl.value.trim().length < 2) {
          fail(nameEl, t('err.name'));
        } else setErr(nameEl, '');

        /* namerno labava provera: dovoljno da uhvati očiglednu grešku,
           a da ne odbija ispravne adrese neuobičajenog oblika */
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mailEl.value.trim())) {
          fail(mailEl, t('err.email'));
        } else setErr(mailEl, '');

        /* telefon nije obavezan, ali ako je upisan mora da liči na broj */
        var tel = telEl.value.trim();
        if (tel && !/^[+\d][\d\s\-()/]{5,}$/.test(tel)) {
          fail(telEl, t('err.phone'));
        } else setErr(telEl, '');

        if (msgEl.value.trim().length < 10) {
          fail(msgEl, t('err.msg'));
        } else setErr(msgEl, '');

        if (firstBad) firstBad.focus();
        return ok;
      }

      function say(msg, bad) {
        statusEl.textContent = msg;
        statusEl.classList.toggle('is-bad', !!bad);
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        /* bot je popunio skriveno polje — pravimo se da je sve prošlo */
        if (trapEl && trapEl.value) { return; }

        if (!validate()) {
          say(t('status.fix'), true);
          return;
        }

        if (!window.emailjs || !configured) {
          say(t('status.notConnected'), true);
          if (window.console) {
            console.warn('[dk3] EmailJS nije podešen — popuni EMAILJS objekat u home.js');
          }
          return;
        }

        form.classList.add('is-sending');
        submitBtn.querySelector('span').textContent = t('form.sending');
        say(t('form.sendingStatus'));

        var checked = form.querySelector('input[name="inquiry_type"]:checked');

        window.emailjs.send(EMAILJS.serviceId, EMAILJS.templateId, {
          from_name: nameEl.value.trim(),
          from_email: mailEl.value.trim(),
          phone: telEl.value.trim() || '—',
          inquiry_type: checked ? checked.value : 'Upit',
          message: msgEl.value.trim()
        }).then(function () {
          form.hidden = true;
          if (doneEl) doneEl.hidden = false;
          say('');
        }).catch(function (err) {
          form.classList.remove('is-sending');
          submitBtn.querySelector('span').textContent = t('form.send');
          say(t('status.failed'), true);
          if (window.console) console.error('[dk3] EmailJS:', err);
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          form.reset();
          form.classList.remove('is-sending');
          submitBtn.querySelector('span').textContent = t('form.send');
          form.hidden = false;
          if (doneEl) doneEl.hidden = true;
          say('');
          nameEl.focus();
        });
      }
    }
  } catch (err) {
    if (window.console) console.error('[dk3] kontakt forma:', err);
  }

  /* ================================================================
     BROJKE (NišEvents) — odbrojavanje kad uđu u kadar, mek ease-out.
     ================================================================ */
  (function initCounters() {
    var nums = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
    if (!nums.length) return;

    function format(v) {
      var loc = window.dk3 && window.dk3.lang() === 'en' ? 'en-US' : 'sr-RS';
      return Math.round(v).toLocaleString(loc);
    }

    function runCount(el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      var duration = 1800;

      if (reduceMotion) { el.textContent = format(target) + suffix; el.__done = true; return; }

      var start = null;
      function frame(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / duration);
        var eased = 1 - Math.pow(1 - p, 4);
        el.textContent = format(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(frame);
        else el.__done = true;
      }
      requestAnimationFrame(frame);
    }

    if ('IntersectionObserver' in window) {
      var countIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { runCount(e.target); countIO.unobserve(e.target); }
        });
      }, { threshold: 0.5 });
      nums.forEach(function (el) { countIO.observe(el); });
    } else {
      nums.forEach(runCount);
    }
  })();

  /* ================================================================
     OFFERINGS — monitor sa programima
     Native CSS sticky drži monitor; ovde se samo računa koji je
     program aktivan na osnovu skrola. Prelaz radi CSS.
     ================================================================ */
  (function initOfferings() {
    var spacer = document.querySelector('.offerings__spacer');
    var programs = Array.prototype.slice.call(document.querySelectorAll('.offerings .program'));
    var segs = Array.prototype.slice.call(document.querySelectorAll('.monitor__bar i'));
    var screenEl = document.querySelector('.offerings .monitor__screen');
    var flashEl = document.querySelector('.offerings .monitor__flash');

    if (!spacer || programs.length === 0) return;

    var n = programs.length;
    var currentIdx = -1;

    function setActive(idx, withEffect) {
      if (idx < 0) idx = 0;
      if (idx > n - 1) idx = n - 1;
      if (idx === currentIdx) return;

      var isFirstRun = currentIdx === -1;
      currentIdx = idx;

      programs.forEach(function (p, ix) { p.classList.toggle('active', ix === idx); });
      segs.forEach(function (sg, ix) {
        sg.classList.toggle('is-active', ix === idx);
        sg.classList.toggle('is-done', ix < idx);
      });

      if (withEffect && !isFirstRun && !reduceMotion) {
        if (screenEl) {
          screenEl.classList.remove('is-refreshing');
          void screenEl.offsetWidth;
          screenEl.classList.add('is-refreshing');
        }
        if (flashEl) {
          flashEl.classList.remove('is-firing');
          void flashEl.offsetWidth;
          flashEl.classList.add('is-firing');
        }
      }
    }

    function currentIndexFromScroll() {
      var rect = spacer.getBoundingClientRect();
      var viewportH = window.innerHeight || document.documentElement.clientHeight;
      var scrollable = rect.height - viewportH;
      if (scrollable <= 0) return 0;

      var progress = (-rect.top) / scrollable;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1;

      var idx = Math.floor(progress * n);
      if (idx > n - 1) idx = n - 1;
      return idx;
    }

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        setActive(currentIndexFromScroll(), true);
        ticking = false;
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('orientationchange', function () { setTimeout(onScroll, 300); });

    setActive(currentIndexFromScroll(), false);
  })();

  /* ================================================================
     PROMENA JEZIKA — ono što lang.js ne može samo da prevede
     ================================================================ */
  document.addEventListener('dk3:lang', function () {
    var closeBtn = document.querySelector('.lightbox__close');
    if (closeBtn) closeBtn.textContent = t('lightbox.close');

    /* poruke o greškama bi ostale na starom jeziku — brišu se */
    Array.prototype.forEach.call(document.querySelectorAll('.field.has-err'), function (f) {
      f.classList.remove('has-err');
      var out = f.querySelector('.field__err');
      if (out) out.textContent = '';
    });
    var st = document.getElementById('formStatus');
    if (st) { st.textContent = ''; st.classList.remove('is-bad'); }

    /* brojke se ponovo formatiraju (90.000 / 90,000) */
    Array.prototype.forEach.call(document.querySelectorAll('[data-count]'), function (el) {
      if (!el.__done) return;
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var loc = window.dk3 && window.dk3.lang() === 'en' ? 'en-US' : 'sr-RS';
      el.textContent = Math.round(target).toLocaleString(loc) + (el.getAttribute('data-suffix') || '');
    });
  });

});
