document.addEventListener('DOMContentLoaded', function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
     HERO — naslov po slovima
     Ista logika kao kocka u intro sekciji: računa se udaljenost
     kursora od svakog slova i po tome se postavlja `--v` (0..1),
     a CSS iz te vrednosti izvodi pomeraj i hromatski razmak.
     ================================================================ */
  (function initHero() {
    var reduceMotionHero = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var heroEl = document.querySelector('.hero');
    var bootBox = document.getElementById('bootBox');
    var heroTitle = document.getElementById('heroTitle');
    var lines = bootBox ? Array.prototype.slice.call(bootBox.querySelectorAll('.line')) : [];

    /* --- razbij tekst na slova, svako u svoj <span class="ltr"> --- */
    function splitLetters(el) {
      if (!el) return [];
      var text = el.textContent;
      el.textContent = '';
      var out = [];
      for (var i = 0; i < text.length; i++) {
        var s = document.createElement('span');
        s.className = 'ltr';
        s.textContent = text[i];
        s.setAttribute('data-final', text[i]);
        el.appendChild(s);
        out.push(s);
      }
      return out;
    }

    var splitTargets = Array.prototype.slice.call(document.querySelectorAll('[data-split]'));
    var letters = [];
    splitTargets.forEach(function (t) {
      letters = letters.concat(splitLetters(t));
    });

    /* --- scramble: sada radi nad slovima, ne nad celim tekstom --- */
    function scrambleGroup(group, duration) {
      var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*';
      var revealAt = group.map(function (_, i) {
        return Math.random() * 0.5 + (i / group.length) * 0.6;
      });
      var maxT = Math.max.apply(null, revealAt.concat([0.001]));
      var start = null;

      function frame(ts) {
        if (!start) start = ts;
        var p = (ts - start) / duration;
        group.forEach(function (el, i) {
          var fin = el.getAttribute('data-final');
          if (fin === ' ') { el.textContent = ' '; return; }
          el.textContent = (p >= revealAt[i] / maxT)
            ? fin
            : chars[Math.floor(Math.random() * chars.length)];
        });
        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          group.forEach(function (el) { el.textContent = el.getAttribute('data-final'); });
        }
      }
      requestAnimationFrame(frame);
    }

    function finishBoot() {
      if (heroEl) heroEl.classList.add('is-booted');
      if (reduceMotionHero) return;

      var g1 = splitTargets[0] ? Array.prototype.slice.call(splitTargets[0].querySelectorAll('.ltr')) : [];
      var g2 = splitTargets[1] ? Array.prototype.slice.call(splitTargets[1].querySelectorAll('.ltr')) : [];
      if (g1.length) scrambleGroup(g1, 620);
      if (g2.length) setTimeout(function () { scrambleGroup(g2, 820); }, 140);

      setTimeout(cacheRects, 1100);
    }

    if (reduceMotionHero || !bootBox) {
      finishBoot();
    } else {
      var i = 0;
      (function showNext() {
        if (i >= lines.length) { setTimeout(finishBoot, 320); return; }
        lines[i].style.opacity = '1';
        i++;
        setTimeout(showNext, 240);
      })();
    }

    /* ================================================================
       Blizina kursora — isti princip kao mreža u kocki.
       Pozicije slova se KEŠIRAJU (getBoundingClientRect po slovu na
       svaki mousemove bi non-stop terao browser da preračunava layout).
       ================================================================ */
    var rects = [];
    function cacheRects() {
      rects = letters.map(function (el) {
        var r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    }

    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    if (heroTitle && !reduceMotionHero) {
      cacheRects();

      var cacheQueued = false;
      function queueCache() {
        if (cacheQueued) return;
        cacheQueued = true;
        requestAnimationFrame(function () { cacheQueued = false; cacheRects(); });
      }
      window.addEventListener('resize', queueCache);
      window.addEventListener('scroll', queueCache, { passive: true });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(cacheRects);
      }

      var moveQueued = false;
      /* domet dejstva u pikselima — skalira se sa veličinom naslova */
      function radius() {
        return Math.max(120, heroTitle.getBoundingClientRect().height * 0.9);
      }

      heroEl.addEventListener('mousemove', function (e) {
        if (!finePointer.matches || moveQueued) return;
        moveQueued = true;
        var mx = e.clientX, my = e.clientY;
        requestAnimationFrame(function () {
          moveQueued = false;
          var R = radius();
          for (var k = 0; k < letters.length; k++) {
            var r = rects[k];
            if (!r) continue;
            var d = Math.sqrt(Math.pow(r.x - mx, 2) + Math.pow(r.y - my, 2));
            var v = Math.max(0, 1 - d / R);
            /* blaga kriva: efekat je jak samo sasvim blizu */
            v = v * v;
            letters[k].style.setProperty('--v', v.toFixed(3));
          }
        });
      });

      heroEl.addEventListener('mouseleave', function () {
        letters.forEach(function (el) { el.style.setProperty('--v', '0'); });
      });

      /* da li je kursor trenutno u hero sekciji */
      var pointerInside = false;
      heroEl.addEventListener('mouseenter', function () { pointerInside = true; });
      heroEl.addEventListener('mouseleave', function () { pointerInside = false; });

      /* povremeno jedno nasumično slovo zatreperi samo od sebe —
         da naslov ne bude potpuno mrtav dok se miš ne pomeri.
         Preskače se dok je kursor unutra, da se ne bije sa hoverom. */
      (function idleFlicker() {
        setTimeout(function () {
          if (letters.length && !pointerInside) {
            var el = letters[Math.floor(Math.random() * letters.length)];
            el.style.setProperty('--v', '.75');
            setTimeout(function () { el.style.setProperty('--v', '0'); }, 160);
          }
          idleFlicker();
        }, 2600 + Math.random() * 3600);
      })();
    }
  })();

  /* ================================================================
     POLJE TERMINA U HEROU
     Reči su tačke na sferi. Sfera se polako okreće oko Y ose, a mi
     računamo perspektivnu projekciju: ono što je "napred" je veće i
     svetlije, ono "pozadi" sitnije i tamnije. Tekst se NE rotira —
     rotira se raspored, pa reči ostaju čitljive.
     ================================================================ */
  (function initHeroField() {
    var field = document.getElementById('heroField');
    if (!field) return;

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* is-key = termin koji sme da bude istaknut */
    var WORDS = [
      { t: 'nisevents.com', key: true },
      { t: 'full stack', key: true },
      { t: 'SEO', key: true },
      { t: 'frontend', key: true },
      { t: 'backend', key: true },
      { t: 'dk3development.com', key: true },
      { t: 'Spring Boot' }, { t: 'React' }, { t: 'ASP.NET' },
      { t: 'JavaFX' }, { t: 'PostgreSQL' }, { t: 'REST API' },
      { t: 'Supabase' }, { t: 'MySQL' }, { t: 'Java' },
      { t: 'C#' }, { t: 'JavaScript' }, { t: 'Docker' },
      { t: 'admin panel' }, { t: 'responsive' }, { t: 'UI / UX' },
      { t: 'landing page' }, { t: 'hosting' }, { t: 'Git' },
      { t: 'optimizacija' }, { t: 'konverzije' }, { t: 'baza podataka' },
      { t: 'deployment' }, { t: 'web aplikacije' }, { t: 'desktop' },
      { t: 'analitika' }, { t: 'brzina učitavanja' }
    ];

    var items = [];

    /* Fibonačijeva spirala — ravnomeran raspored po sferi, bez
       nagomilavanja oko polova koje daje naivni random. */
    var N = WORDS.length;
    var golden = Math.PI * (3 - Math.sqrt(5));

    for (var i = 0; i < N; i++) {
      var el = document.createElement('span');
      el.textContent = WORDS[i].t;
      if (WORDS[i].key) el.className = 'is-key';
      field.appendChild(el);

      var y = 1 - (i / (N - 1)) * 2;          /* -1 .. 1 */
      var radiusAtY = Math.sqrt(1 - y * y);
      var theta = golden * i;

      items.push({
        el: el,
        y: y,
        r: radiusAtY,
        theta: theta,
        key: !!WORDS[i].key
      });
    }

    var angle = 0;
    var speed = 0.00022;      /* radijana po milisekundi — jedan krug ~8 min */
    var pointerBias = 0;      /* kursor blago ubrzava/usporava okretanje */
    var running = true;
    var last = null;

    function layout(ts) {
      if (!running) { last = ts; requestAnimationFrame(layout); return; }
      if (last === null) last = ts;
      var dt = Math.min(ts - last, 64);   /* kap na 64ms da tab-switch ne skoči */
      last = ts;

      if (!reduced) angle += dt * speed * (1 + pointerBias);

      var box = field.getBoundingClientRect();
      var R = box.width * 0.42;
      var cx = box.width / 2;
      var cy = box.height / 2;
      var persp = R * 2.6;
      /* z ide od -R (napred) do +R (pozadi), pa skala ide od 1 do minScale */
      var minScale = persp / (persp + 2 * R);
      var scaleSpan = 1 - minScale;

      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var a = it.theta + angle;

        var x3 = it.r * Math.cos(a) * R;
        var z3 = it.r * Math.sin(a) * R;
        var y3 = it.y * R;

        /* perspektiva: bliže = veće */
        var scale = persp / (persp + z3 + R);
        var x = cx + x3 * scale;
        var y = cy + y3 * scale * 0.92;

        /* dubina 0..1 (1 = najbliže posmatraču) */
        var depth = scaleSpan > 0 ? (scale - minScale) / scaleSpan : 1;
        if (depth < 0) depth = 0;
        if (depth > 1) depth = 1;

        var op = 0.10 + depth * (it.key ? 0.85 : 0.55);

        it.el.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) ' +
          'translate(-50%,-50%) scale(' + (0.72 + depth * 0.5).toFixed(3) + ')';
        it.el.style.opacity = op.toFixed(3);
      }

      requestAnimationFrame(layout);
    }
    requestAnimationFrame(layout);

    /* pauza kad hero nije u kadru — nema smisla trošiti bateriju */
    var heroSection = document.querySelector('.hero');
    if (heroSection && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { running = e.isIntersecting; });
      }, { threshold: 0.02 }).observe(heroSection);
    }

    /* kursor menja brzinu okretanja: levo usporava, desno ubrzava */
    if (heroSection && !reduced) {
      heroSection.addEventListener('mousemove', function (e) {
        var r = heroSection.getBoundingClientRect();
        if (!r.width) return;
        pointerBias = ((e.clientX - r.left) / r.width - 0.5) * 2.4;
      });
      heroSection.addEventListener('mouseleave', function () { pointerBias = 0; });
    }
  })();

  /* ---------- live clock ---------- */
  var clockEl = document.getElementById('clock');
  function tick() {
    if (!clockEl) return;
    var d = new Date();
    clockEl.textContent =
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  tick();
  setInterval(tick, 15000);

  /* ================================================================
     KOCKA — mreža koja reaguje na kursor
     Ćelije blizu kursora se pale, udaljene tamne. Dok se prelazi
     mišem gasi se nasumično treperenje (CSS klasa is-interacting),
     da bi se video trag kroz mrežu.
     ================================================================ */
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
     RAZBACANE KOCKICE (sekcija "O meni")
     Tačke se uzorkuju UNIFORMNO po trouglu — vrh na polovini visine uz
     levu ivicu, osnovica je desna ivica. Zbog nasumičnog rasporeda
     ivica se rasipa umesto da bude oštra linija kao kod clip-path-a.
     ================================================================ */
  try {
    var scatter = document.getElementById('aboutScatter');
    var aboutSection = document.querySelector('.about');

    if (scatter && aboutSection) {
      var COUNT = 240;
      var pieces = [];

      /* Temena u normalizovanim koordinatama (0..1):
         A = vrh (levo, na pola visine), B = gore desno, C = dole desno */
      var A = { x: 0.02, y: 0.5 };
      var B = { x: 1.0, y: 0.0 };
      var C = { x: 1.0, y: 1.0 };

      var frag = document.createDocumentFragment();

      for (var i = 0; i < COUNT; i++) {
        /* uniformno uzorkovanje trougla: ako r1+r2 > 1, presavij nazad —
           bez toga se tačke gomilaju uz jednu stranicu */
        var r1 = Math.random(), r2 = Math.random();
        if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }

        var x = A.x + r1 * (B.x - A.x) + r2 * (C.x - A.x);
        var y = A.y + r1 * (B.y - A.y) + r2 * (C.y - A.y);

        var size = 4 + Math.random() * Math.random() * 14;   /* više sitnih nego krupnih */

        var el = document.createElement('span');
        el.style.left = (x * 100).toFixed(2) + '%';
        el.style.top = (y * 100).toFixed(2) + '%';
        el.style.width = size.toFixed(1) + 'px';
        el.style.height = size.toFixed(1) + 'px';
        el.style.opacity = (0.05 + Math.random() * 0.14).toFixed(3);
        el.__base = el.style.opacity;
        if (Math.random() < 0.12) el.className = 'is-accent';

        frag.appendChild(el);
        pieces.push({ el: el, y: y });
      }

      scatter.appendChild(frag);

      if (!reduceMotion) {
        var scatterQueued = false;

        var updateScatter = function () {
          var rect = aboutSection.getBoundingClientRect();
          var vh = window.innerHeight || document.documentElement.clientHeight;
          var total = rect.height + vh;
          var p = (vh - rect.top) / total;
          if (p < 0) p = 0;
          if (p > 1) p = 1;

          if (rect.top > vh || rect.bottom < 0) return;

          for (var i = 0; i < pieces.length; i++) {
            var pc = pieces[i];
            var d = Math.abs(pc.y - p);
            var v = Math.max(0, 1 - d / 0.18);
            if (v > 0.05) {
              pc.el.style.opacity = (0.05 + v * 0.75).toFixed(3);
              pc.el.style.transform = v > 0.6 ? 'scale(1.35)' : 'scale(1)';
            } else if (pc.el.style.transform) {
              pc.el.style.opacity = pc.el.__base;
              pc.el.style.transform = '';
            }
          }
        };

        window.addEventListener('scroll', function () {
          if (scatterQueued) return;
          scatterQueued = true;
          requestAnimationFrame(function () { scatterQueued = false; updateScatter(); });
        }, { passive: true });

        window.addEventListener('resize', updateScatter);
        updateScatter();
      }
    }
  } catch (err) {
    if (window.console) console.error('[dk3] o-meni kockice:', err);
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
        '<button class="lightbox__close" type="button" aria-label="Zatvori">✕</button>' +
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
     KARTICE OBJAVA — nagib prema kursoru
     Reakcija je vezana za pointer i ide odmah, bez čekanja na kraj
     pokreta. Pozicija kursora se prevodi u -1..1 i CSS iz toga računa
     ugao, pa se kartica naginje ka prstu/mišu.
     ================================================================ */
  try {
    var deck = document.getElementById('postsDeck');
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    if (deck && !reduceMotion) {
      var cards = Array.prototype.slice.call(deck.querySelectorAll('.post'));

      cards.forEach(function (card) {
        var queued = false;

        card.addEventListener('mousemove', function (e) {
          if (!finePointer.matches || queued) return;
          queued = true;
          requestAnimationFrame(function () {
            queued = false;
            var r = card.getBoundingClientRect();
            if (!r.width || !r.height) return;
            card.style.setProperty('--mx', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
            card.style.setProperty('--my', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
          });
        });

        card.addEventListener('mouseleave', function () {
          card.style.setProperty('--mx', '0');
          card.style.setProperty('--my', '0');
        });
      });
    }
  } catch (err) {
    if (window.console) console.error('[dk3] objave:', err);
  }

  /* ================================================================
     POZADINA SEKCIJE SA OBJAVAMA
     Kockice se razbacuju po celoj sekciji (za razliku od portreta, gde
     su ograničene na trougao) i pale se u pojasu oko trenutne pozicije
     skrola — isti princip kao u sekciji "O meni".
     ================================================================ */
  try {
    var postsSection = document.querySelector('.posts');

    if (postsSection && !postsSection.querySelector('.posts__scatter')) {
      var pWrap = document.createElement('div');
      pWrap.className = 'posts__scatter';
      pWrap.setAttribute('aria-hidden', 'true');

      var P_COUNT = 200;
      var pPieces = [];
      var pFrag = document.createDocumentFragment();

      for (var pi = 0; pi < P_COUNT; pi++) {
        var py = Math.random();

        /* kvadrat slučajnog broja gura raspodelu ka sitnijim kockicama */
        var psize = 3 + Math.random() * Math.random() * 13;

        var pel = document.createElement('span');
        pel.style.left = (Math.random() * 100).toFixed(2) + '%';
        pel.style.top = (py * 100).toFixed(2) + '%';
        pel.style.width = psize.toFixed(1) + 'px';
        pel.style.height = psize.toFixed(1) + 'px';
        pel.style.opacity = (0.04 + Math.random() * 0.1).toFixed(3);
        pel.__base = pel.style.opacity;
        if (Math.random() < 0.1) pel.className = 'is-accent';

        pFrag.appendChild(pel);
        pPieces.push({ el: pel, y: py });
      }

      pWrap.appendChild(pFrag);
      postsSection.insertBefore(pWrap, postsSection.firstChild);

      if (!reduceMotion) {
        var pQueued = false;

        var updatePosts = function () {
          var rect = postsSection.getBoundingClientRect();
          var vh = window.innerHeight || document.documentElement.clientHeight;
          if (rect.top > vh || rect.bottom < 0) return;

          var prog = (vh - rect.top) / (rect.height + vh);
          if (prog < 0) prog = 0;
          if (prog > 1) prog = 1;

          for (var i = 0; i < pPieces.length; i++) {
            var pc = pPieces[i];
            var d = Math.abs(pc.y - prog);
            var v = Math.max(0, 1 - d / 0.2);
            if (v > 0.05) {
              pc.el.style.opacity = (0.04 + v * 0.62).toFixed(3);
              pc.el.style.transform = v > 0.6 ? 'scale(1.3)' : 'scale(1)';
            } else if (pc.el.style.transform) {
              pc.el.style.opacity = pc.el.__base;
              pc.el.style.transform = '';
            }
          }
        };

        window.addEventListener('scroll', function () {
          if (pQueued) return;
          pQueued = true;
          requestAnimationFrame(function () { pQueued = false; updatePosts(); });
        }, { passive: true });

        window.addEventListener('resize', updatePosts);
        updatePosts();
      }
    }
  } catch (err) {
    if (window.console) console.error('[dk3] pozadina objava:', err);
  }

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
          fail(nameEl, 'Upiši ime i prezime.');
        } else setErr(nameEl, '');

        /* namerno labava provera: dovoljno da uhvati očiglednu grešku,
           a da ne odbija ispravne adrese neuobičajenog oblika */
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mailEl.value.trim())) {
          fail(mailEl, 'Proveri email adresu.');
        } else setErr(mailEl, '');

        /* telefon nije obavezan, ali ako je upisan mora da liči na broj */
        var tel = telEl.value.trim();
        if (tel && !/^[+\d][\d\s\-()/]{5,}$/.test(tel)) {
          fail(telEl, 'Proveri broj telefona.');
        } else setErr(telEl, '');

        if (msgEl.value.trim().length < 10) {
          fail(msgEl, 'Napiši bar rečenicu-dve o tome šta ti treba.');
        } else setErr(msgEl, '');

        if (firstBad) firstBad.focus();
        return ok;
      }

      /* ---- signal levo prati popunjenost forme ----
         `--fill` (0..1) pojačava prstenove, sjaj jezgra i brzinu tačaka,
         pa grafika ima veze sa onim što korisnik radi. */
      var signalEl = document.getElementById('signal');
      var signalVal = document.getElementById('signalValue');
      var orbitEl = document.getElementById('signalOrbit');

      /* ---- kuglice se okrenu za jedan korak pri svakom prelasku u
         novo polje. Ugao se SABIRA, pa okretanje uvek ide u smeru
         kazaljke — i kad se korisnik vraća unazad kroz formu. ---- */
      var turn = 0;
      var lastField = null;

      function stepOrbit(el) {
        if (!orbitEl || el === lastField) return;
        lastField = el;
        turn += 60;
        orbitEl.style.setProperty('--turn', turn + 'deg');
      }

      /* focusin hvata i tastaturu i klik, i pali se odmah — ne čeka se
         napuštanje polja da bi se videla reakcija */
      form.addEventListener('focusin', function (e) {
        var t = e.target;
        if (!t || t.id === 'f-site') return;
        if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') stepOrbit(t);
      });

      function updateSignal() {
        if (!signalEl) return;

        var parts = [
          nameEl.value.trim().length >= 2,
          /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mailEl.value.trim()),
          msgEl.value.trim().length >= 10
        ];
        var done = parts.filter(Boolean).length;
        var fill = done / parts.length;

        signalEl.style.setProperty('--fill', fill.toFixed(2));

        if (signalVal) {
          if (done === 0) signalVal.textContent = 'čekam unos';
          else if (done < parts.length) signalVal.textContent = 'unos ' + done + '/' + parts.length;
          else signalVal.textContent = 'spremno za slanje';
        }
      }

      /* greška nestaje čim korisnik krene da ispravlja */
      [nameEl, mailEl, telEl, msgEl].forEach(function (el) {
        el.addEventListener('input', function () {
          if (fieldOf(el) && fieldOf(el).classList.contains('has-err')) setErr(el, '');
          updateSignal();
        });
      });

      updateSignal();

      function say(msg, bad) {
        statusEl.textContent = msg;
        statusEl.classList.toggle('is-bad', !!bad);
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        /* bot je popunio skriveno polje — pravimo se da je sve prošlo */
        if (trapEl && trapEl.value) { return; }

        if (!validate()) {
          say('Popravi označena polja pa pokušaj ponovo.', true);
          return;
        }

        if (!window.emailjs || !configured) {
          say('Forma još nije povezana sa nalogom. Piši direktno na kontakt@dk3development.com.', true);
          if (window.console) {
            console.warn('[dk3] EmailJS nije podešen — popuni EMAILJS objekat u home.js');
          }
          return;
        }

        form.classList.add('is-sending');
        submitBtn.querySelector('span').textContent = 'Šaljem…';
        say('Šaljem poruku…');
        if (signalVal) signalVal.textContent = 'slanje u toku';

        var checked = form.querySelector('input[name="inquiry_type"]:checked');

        window.emailjs.send(EMAILJS.serviceId, EMAILJS.templateId, {
          from_name: nameEl.value.trim(),
          from_email: mailEl.value.trim(),
          phone: telEl.value.trim() || '—',
          inquiry_type: checked ? checked.value : 'Upitnik',
          message: msgEl.value.trim()
        }).then(function () {
          form.hidden = true;
          if (doneEl) doneEl.hidden = false;
          say('');
          if (signalEl) signalEl.classList.add('is-sent');
          if (signalVal) signalVal.textContent = 'poslato';
        }).catch(function (err) {
          form.classList.remove('is-sending');
          submitBtn.querySelector('span').textContent = 'Pošalji poruku';
          say('Slanje nije uspelo. Pokušaj ponovo ili piši na kontakt@dk3development.com.', true);
          if (signalVal) signalVal.textContent = 'greška pri slanju';
          if (window.console) console.error('[dk3] EmailJS:', err);
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          form.reset();
          form.classList.remove('is-sending');
          submitBtn.querySelector('span').textContent = 'Pošalji poruku';
          form.hidden = false;
          if (doneEl) doneEl.hidden = true;
          say('');
          if (signalEl) signalEl.classList.remove('is-sent');
          lastField = null;
          updateSignal();
          nameEl.focus();
        });
      }
    }
  } catch (err) {
    if (window.console) console.error('[dk3] kontakt forma:', err);
  }

  /* ================================================================
     BROJKE (NišEvents case study) — odbrojavanje kad uđu u kadar.
     Poslednjih par frejmova cifre "trepere" pre nego što se slegnu,
     da ne izgleda kao obična linearna animacija.
     ================================================================ */
  (function initCounters() {
    var nums = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
    if (!nums.length) return;

    function format(v) {
      return Math.round(v).toLocaleString('sr-RS');
    }

    function runCount(el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      var duration = 1600;

      if (reduceMotion) {
        el.textContent = format(target) + suffix;
        return;
      }

      var start = null;
      function frame(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / duration);
        /* ease-out: brzo krene, mekano stane */
        var eased = 1 - Math.pow(1 - p, 3);

        if (p < 0.88) {
          /* pre kraja ubaci malo šuma da cifre poskakuju */
          var noise = (Math.random() - 0.5) * target * 0.04 * (1 - eased);
          el.textContent = format(Math.max(0, target * eased + noise)) + suffix;
          requestAnimationFrame(frame);
        } else if (p < 1) {
          el.textContent = format(target * eased) + suffix;
          requestAnimationFrame(frame);
        } else {
          el.textContent = format(target) + suffix;
        }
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
    var keys = Array.prototype.slice.call(document.querySelectorAll('.f-key'));
    var progressEl = document.getElementById('progress');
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
      keys.forEach(function (k, ix) { k.classList.toggle('is-active', ix === idx); });
      if (progressEl) {
        progressEl.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
      }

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

    /* ---- suptilan tilt: monitor se blago okreće ka kursoru ---- */
    var monitorEl = document.querySelector('.offerings .monitor');
    var pinEl = document.querySelector('.offerings__pin');
    var desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 761px)');

    if (monitorEl && pinEl && !reduceMotion) {
      var BASE_X = 5, BASE_Y = -9, RANGE = 5;
      var tiltQueued = false;

      function resetTilt() { monitorEl.style.transform = ''; }

      pinEl.addEventListener('mousemove', function (e) {
        if (!desktopPointer.matches || tiltQueued) return;
        tiltQueued = true;
        requestAnimationFrame(function () {
          tiltQueued = false;
          var rect = pinEl.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          var dx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          var dy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          monitorEl.style.transform =
            'perspective(1100px) rotateX(' + (BASE_X - dy * RANGE).toFixed(2) +
            'deg) rotateY(' + (BASE_Y + dx * RANGE).toFixed(2) + 'deg)';
        });
      });

      pinEl.addEventListener('mouseleave', resetTilt);

      if (desktopPointer.addEventListener) {
        desktopPointer.addEventListener('change', function (ev) {
          if (!ev.matches) resetTilt();
        });
      }
    }

    keys.forEach(function (key, ix) {
      key.addEventListener('click', function () {
        var rect = spacer.getBoundingClientRect();
        var viewportH = window.innerHeight || document.documentElement.clientHeight;
        var scrollable = rect.height - viewportH;
        if (scrollable <= 0) return;
        var spacerTop = rect.top + window.pageYOffset;
        window.scrollTo({
          top: spacerTop + scrollable * ((ix + 0.5) / n),
          behavior: reduceMotion ? 'auto' : 'smooth'
        });
      });
    });
  })();
});