/* =====================================================================
   CÚSPIDES — Interacciones (vanilla JS)
   ---------------------------------------------------------------------
   1) Parallax del hero (dos capas) throttleado con requestAnimationFrame.
   2) Nosotros: reveal de color palabra por palabra mientras la sección
      queda fija (pinned/sticky).
   3) Preparación: scroll-jacking horizontal (las cards se desplazan en
      X según el avance del scroll vertical; la card 5 termina centrada).
   Todos los listeners de scroll van throttleados con rAF.
   ===================================================================== */

(function () {
  'use strict';

  // ¿Mobile? -> desactivamos los efectos pesados (los maneja el CSS).
  // Umbral alineado al esquema de style.css/common.css: MOBILE ≤768px
  // inclusive (antes ≤767px — 768px pasó a ser mobile/hamburguesa) /
  // DESKTOP puro ≥1025px, con fixes puntuales propios en 769-1024px que
  // no dependen de este flag (ver initPrep()).
  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Helper de clamp numérico
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));


  /* ===================================================================
     1) PARALLAX DEL HERO
     ---------------------------------------------------------------------
     Antes había un `isHeroMobile` calculado UNA sola vez al cargar la
     página, que servía para decidir si enganchar el scroll listener. El
     problema: eso no sirve para un resize en vivo (ej. al arrastrar el
     panel de dispositivo de las devtools) -si la página cargaba en
     desktop, el listener quedaba "pegado" en modo desktop y le seguía
     escribiendo transform inline a .hero__layer--back, .hero__layer--front
     y .cta aunque el viewport ya hubiera cruzado a mobile (donde esos
     elementos deben quedar fijos, controlados por CSS) -eso "rompía"
     visualmente el fondo/CTA al achicar/agrandar-.
     Por eso ahora se usa un MediaQueryList propio con 'change', que sí
     dispara en cada cruce del breakpoint sin recargar la página. */
  function initParallax() {
    const layers = Array.from(document.querySelectorAll('.hero [data-parallax]'));
    const hero = document.querySelector('.hero');
    if (!hero || layers.length === 0) return;

    // Mismo umbral de mobile (768px inclusive) que isMobile.
    const mqHeroMobile = window.matchMedia('(max-width: 768px)');
    let ticking = false;

    function update() {
      // En mobile el hero va fijo (mismas imágenes que desktop,
      // .hero__img--back/--front, pero posicionadas por CSS en un canvas
      // propio): no tocar el transform, que en ese modo lo controla el CSS
      // (position/left/top, ver style.css). De 768px hacia arriba usa el
      // parallax normal de escritorio, sin ningún tratamiento intermedio.
      if (mqHeroMobile.matches) {
        ticking = false;
        return;
      }

      const scrollY = window.scrollY;
      const heroBottom = hero.offsetTop + hero.offsetHeight;

      // Solo animamos mientras el hero está (parcialmente) en pantalla
      if (scrollY < heroBottom) {
        layers.forEach((layer) => {
          const speed = parseFloat(layer.dataset.parallax) || 0;
          const y = scrollY * speed;
          // El botón comparte la MISMA fijación que frentehero (misma
          // velocidad), pero mantiene su centrado horizontal (-50%, -50%).
          if (layer.dataset.center === '1') {
            layer.style.transform = 'translate3d(-50%, calc(-50% + ' + y + 'px), 0)';
          } else {
            // La capa de fondo se mueve más lento; la frontal, más.
            layer.style.transform = 'translate3d(0,' + y + 'px,0)';
          }
        });
      }
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }

    // Al cruzar el breakpoint en vivo: si se entra a mobile, limpia
    // cualquier transform inline que haya quedado del modo desktop (para
    // que el CSS -position:absolute/left/top- vuelva a mandar sin
    // pelearse con un translate3d viejo); si se vuelve a desktop, recalcula
    // ya mismo en vez de esperar al próximo scroll. No depende de leer
    // e.matches: así sirve tanto para el 'change' del MediaQueryList como
    // para 'resize' (se engancha a los dos porque, según el navegador,
    // alguno de los dos puede no disparar en ciertos casos de resize).
    function reconcileMode() {
      if (mqHeroMobile.matches) {
        layers.forEach((layer) => { layer.style.transform = ''; });
      } else {
        update();
      }
    }

    let resizeTicking = false;
    function onResize() {
      if (!resizeTicking) {
        window.requestAnimationFrame(() => { reconcileMode(); resizeTicking = false; });
        resizeTicking = true;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    if (typeof mqHeroMobile.addEventListener === 'function') {
      mqHeroMobile.addEventListener('change', reconcileMode);
    } else if (typeof mqHeroMobile.addListener === 'function') {
      mqHeroMobile.addListener(reconcileMode); // Safari viejo
    }
    update();
  }


  /* ===================================================================
     2) NOSOTROS — reveal de color palabra por palabra (pinned)
     =================================================================== */
  function initNosotros() {
    const section = document.querySelector('.nosotros');
    const track = document.querySelector('.nosotros__track');
    const words = Array.from(document.querySelectorAll('#nosotrosText .word'));
    if (!section || !track || words.length === 0) return;

    // En mobile el CSS ya deja el texto en su color final
    if (isMobile) return;

    let ticking = false;

    function update() {
      // Progreso (0..1) del scroll dentro del tramo "pinneado"
      const rect = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      // distancia recorrida desde que el track toca el top
      const scrolled = clamp(-rect.top, 0, total);
      const progress = total > 0 ? scrolled / total : 0;

      // Cantidad de palabras "reveladas" según el avance.
      // Usamos un poco menos del recorrido total para que termine antes
      // de despinear (el texto queda completo con algo de margen).
      const revealCount = Math.round(progress * words.length * 1.15);

      words.forEach((word, i) => {
        if (i < revealCount) {
          // La línea de acento termina en naranja; el resto en oscuro.
          word.style.color = word.classList.contains('word--accent')
            ? getComputedStyle(document.documentElement).getPropertyValue('--color-accent')
            : getComputedStyle(document.documentElement).getPropertyValue('--color-dark');
        } else {
          word.style.color = ''; // vuelve al gris de transición (CSS)
        }
      });

      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    update();
  }


  /* ===================================================================
     DATOS — animación "scramble" de cada cifra, REPETIBLE cada vez que
     la sección entra en viewport (antes corría una sola vez con un flag
     `played`). Usa rAF con timestamps (no setInterval): cada dígito
     parpadea con valores aleatorios y se va "fijando" de izquierda a
     derecha a medida que avanza el progreso (easeOutCubic), hasta
     mostrar el valor final exacto. Un token por elemento invalida el
     loop de rAF anterior si la animación se reinicia antes de terminar
     (reingreso rápido a la sección).
     =================================================================== */
  function initDatosCountUp() {
    const nums = Array.from(document.querySelectorAll('.dato__num'));
    if (nums.length === 0) return;

    const DURATION = 1500; // ms
    const SCRAMBLE_INTERVAL = 45; // ms entre refrescos de dígitos aleatorios
    const tokens = new WeakMap();

    function randomDigit() {
      return String(Math.floor(Math.random() * 10));
    }

    function setScrambled(el, len, suffix) {
      el.textContent = Array.from({ length: len }, randomDigit).join('') + suffix;
    }

    function animate(el) {
      const target = parseInt(el.dataset.target, 10) || 0;
      const suffix = el.dataset.suffix || '';
      const finalDigits = String(target);
      const len = finalDigits.length;

      const myToken = (tokens.get(el) || 0) + 1;
      tokens.set(el, myToken);

      // Red de seguridad ante fuentes sin tabular-nums (ver .dato__num en
      // style.css): se ancla el ancho de la caja al valor FINAL antes de
      // arrancar el scramble, así los dígitos random de ancho de glifo
      // distinto no empujan a los .dato__bracket/.datos__divider vecinos.
      el.textContent = finalDigits + suffix;
      el.style.minWidth = el.getBoundingClientRect().width + 'px';
      setScrambled(el, len, suffix);

      const chars = Array.from({ length: len }, randomDigit);
      const start = performance.now();
      let lastScramble = 0;

      function step(now) {
        if (tokens.get(el) !== myToken) return; // se reinició/reseteó: abortar

        const progress = clamp((now - start) / DURATION, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
        const revealCount = Math.floor(eased * len);

        if (now - lastScramble >= SCRAMBLE_INTERVAL) {
          lastScramble = now;
          for (let i = revealCount; i < len; i++) chars[i] = randomDigit();
        }
        for (let i = 0; i < revealCount; i++) chars[i] = finalDigits[i];

        el.textContent = chars.join('') + suffix;

        if (progress < 1) {
          window.requestAnimationFrame(step);
        } else {
          el.textContent = finalDigits + suffix; // valor final exacto
        }
      }

      window.requestAnimationFrame(step);
    }

    // Al salir de la sección: invalida el loop en curso y vuelve al estado
    // "scrambleado" (pre-animación), listo para reproducirse de nuevo.
    function reset(el) {
      tokens.set(el, (tokens.get(el) || 0) + 1);
      const target = parseInt(el.dataset.target, 10) || 0;
      setScrambled(el, String(target).length, el.dataset.suffix || '');
    }

    if (reduceMotion || !('IntersectionObserver' in window)) {
      nums.forEach(function (el) {
        el.textContent = (parseInt(el.dataset.target, 10) || 0) + (el.dataset.suffix || '');
      });
      return;
    }

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animate(entry.target);
        } else {
          reset(entry.target);
        }
      });
    }, { threshold: 0.4 });

    nums.forEach(function (el) { io.observe(el); });
  }


  /* ===================================================================
     3) PREPARACIÓN — scroll-jacking horizontal
     =================================================================== */
  function initPrep() {
    const track = document.getElementById('prepTrack');
    const cardsEl = document.getElementById('prepCards');
    const cards = Array.from(document.querySelectorAll('#prepCards .card'));
    if (!track || !cardsEl || cards.length === 0) return;

    // En mobile pasa a scroll horizontal manual (CSS, ver .prep__sticky
    // en style.css); no calculamos nada. De 768px hacia arriba corre el
    // scroll-jacking con JS normal de escritorio (ya no existe un rango
    // "tablet" intermedio con su propio tratamiento).
    if (isMobile) return;

    // Conectores animados entre cards (uno por cada transición)
    const CYAN = '#8DAFC3';
    const GRAY = '#D9D9D9';
    const connectors = Array.from(document.querySelectorAll('#prepCards .connector')).map(function (el) {
      return {
        l: el.querySelector('.connector__sq--l'),
        r: el.querySelector('.connector__sq--r'),
        fill: el.querySelector('.connector__fill')
      };
    });
    const segs = cards.length - 1; // tramos = nº de conectores

    let ticking = false;
    let step = 0;          // ancho de bloque + conector
    let totalDistance = 0; // distancia horizontal a recorrer

    // Calcula medidas y la altura artificial del track
    function measure() {
      const first = cards[0];
      const second = cards[1];
      const cardWidth = first.getBoundingClientRect().width;

      // step = distancia entre el inicio de una card y la siguiente
      if (second) {
        step = second.offsetLeft - first.offsetLeft;
      } else {
        step = cardWidth;
      }

      // Distancia total = (ancho_bloque + gap) × (cantidad − 1)
      totalDistance = step * (cards.length - 1);

      // Centramos la PRIMERA card al inicio: padding-left tal que su
      // centro quede en el centro del viewport.
      const padLeft = (window.innerWidth - cardWidth) / 2;
      cardsEl.style.paddingLeft = padLeft + 'px';

      // Altura artificial: 1 viewport (para el pin) + la distancia que
      // necesitamos "consumir" para recorrer todas las cards.
      const trackHeight = window.innerHeight + totalDistance;
      track.style.setProperty('--track-h', trackHeight + 'px');
    }

    function update() {
      const rect = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      const scrolled = clamp(-rect.top, 0, total);
      const progress = total > 0 ? scrolled / total : 0;

      // Movimiento 1:1: al avanzar, cada card sucesiva queda centrada.
      // En progress=1, la card 5 queda centrada (no pegada al borde).
      const x = -(progress * totalDistance);
      cardsEl.style.transform = 'translate3d(' + x + 'px,0,0)';

      // Conectores: cada uno se llena mientras se pasa de una card a la
      // siguiente (mismo progreso del scroll-jacking).
      for (let c = 0; c < connectors.length; c++) {
        const cn = connectors[c];
        if (!cn.fill) continue;
        const frac = clamp(progress * segs - c, 0, 1);
        cn.fill.style.width = (frac * 100) + '%';
        // Cuadrado de origen: celeste apenas empieza este tramo
        if (cn.l) cn.l.style.backgroundColor = (progress * segs >= c) ? CYAN : GRAY;
        // Cuadrado de destino: celeste al completar el llenado
        if (cn.r) cn.r.style.backgroundColor = (frac >= 1) ? CYAN : GRAY;
      }

      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }

    function onResize() {
      measure();
      update();
    }

    // Recalcula cuando las fuentes terminan de cargar (cambian anchos)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(onResize);
    }

    measure();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
  }


  /* ===================================================================
     PREPARACIÓN — flechas de navegación SOLO mobile (ver .prep__nav en
     style.css, display:none fuera de max-width:599px). No reemplazan el
     scroll táctil nativo con scroll-snap que ya usa .prep__sticky ahí
     (ver el bloque mobile de initPrep() más arriba, que se desentiende
     por completo del carrusel en ese rango) — solo lo CONTROLAN
     además: cada click desplaza el scroll nativo a la card
     anterior/siguiente vía scrollIntoView() (respeta el
     scroll-snap-align:center que ya tiene .card), y un listener de
     scroll mantiene sincronizado cuál es el "índice actual" para el
     estado disabled de los bordes -mismo swipe de siempre, más un
     control alternativo con flechas-.
     Mismo componente que "Algunos resultados" (initExperiencias() más
     abajo) y "Testimonios" (detalle.html): acá .exp__arrow:disabled se
     reutiliza para los extremos de la lista (primer/último ítem) en
     vez de "mientras dura una transición" -esta sección no tiene, es
     scroll nativo sin animación propia que bloquear-, pero es la MISMA
     regla CSS, sin crear ningún estado nuevo. */
  function initPrepMobileNav() {
    const sticky = document.querySelector('.prep__sticky');
    const cards = Array.from(document.querySelectorAll('#prepCards .card'));
    const prevBtn = document.getElementById('prepPrev');
    const nextBtn = document.getElementById('prepNext');
    if (!sticky || cards.length === 0 || !prevBtn || !nextBtn) return;

    const N = cards.length;
    let index = 0;
    let ticking = false;

    function updateDisabled() {
      prevBtn.disabled = index <= 0;
      nextBtn.disabled = index >= N - 1;
    }

    function go(dir) {
      index = clamp(index + dir, 0, N - 1);
      cards[index].scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest'
      });
      updateDisabled();
    }

    // Sincroniza el índice con el swipe táctil (scroll nativo, sin
    // tocarlo): la card cuyo centro queda más cerca del centro del
    // contenedor visible es la "actual", igual criterio que usa el
    // navegador para decidir dónde hace snap.
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        const stickyRect = sticky.getBoundingClientRect();
        const center = stickyRect.left + stickyRect.width / 2;
        let closest = 0;
        let minDist = Infinity;
        cards.forEach(function (card, i) {
          const r = card.getBoundingClientRect();
          const dist = Math.abs((r.left + r.width / 2) - center);
          if (dist < minDist) { minDist = dist; closest = i; }
        });
        index = closest;
        updateDisabled();
        ticking = false;
      });
    }

    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    sticky.addEventListener('scroll', onScroll, { passive: true });

    updateDisabled();
  }


  /* ===================================================================
     HEADER — transparente sobre el hero, crema sobre el resto
     =================================================================== */
  function initHeader() {
    const header = document.querySelector('.header');
    const hero = document.querySelector('.hero');
    if (!header || !hero) return;

    let ticking = false;

    function update() {
      // Sólida cuando el hero ya casi salió de pantalla bajo la barra
      const threshold = hero.offsetHeight - header.offsetHeight - 10;
      header.classList.toggle('header--solid', window.scrollY > threshold);
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    update();
  }


  /* Nota: el toggle del menú hamburguesa mobile (initMobileMenu) vive en
     common.js — es idéntico en ambas páginas. */


  /* ===================================================================
     ALGUNOS RESULTADOS — carrusel manual con flechas: 1 imagen visible a
     la vez, con su texto de ubicación (imagen y texto cambian juntos).
     Crossfade al cambiar de foto: fade-out (opacity 1->0, ~300ms, ver
     transition en .resultados__img/.resultados__cap), recién ahí se
     reemplaza src/alt/texto, y fade-in de vuelta. Las flechas quedan
     deshabilitadas (.exp__arrow:disabled) mientras dura la transición
     para que un click repetido no la interrumpa a mitad de camino.
     =================================================================== */
  function initExperiencias() {
    const img = document.getElementById('resultadosImg');
    const cap = document.getElementById('resultadosCap');
    if (!img || !cap) return;

    const RESULTADOS = [
      { src: 'assets/fotoaconcagua.png', alt: 'Cumbre del Cerro Aconcagua', cap: '| Cerro Aconcagua, Mendoza; 6,981m SNM' },
      { src: 'assets/fotofitzroy.png',   alt: 'Monte Fitz Roy',             cap: '| Monte Fitz Roy, Santa Cruz; 3,405m SNM' },
      { src: 'assets/fototupungato.png', alt: 'Volcán Tupungato',           cap: '| Volcán Tupungato, Mendoza; 6,570m SNM' },
      { src: 'assets/fototorre.png',     alt: 'Cerro Torre',                cap: '| Cerro Torre, Santa Cruz; 3,128m SNM' },
      { src: 'assets/fototronador.png',  alt: 'Cerro Tronador',             cap: '| Cerro Tronador, Río Negro; 3,491m SNM' }
    ];
    const N = RESULTADOS.length;
    const FADE_MS = 300;
    // Reveal del dato de coordenadas/altitud: MISMO mecanismo, palabra
    // por palabra agrupada en líneas reales, que usan el testimonio Y
    // el nombre+edad de "Testimonios" en detalle.html (buildLines() +
    // revealLines() dentro de initTestimonios(), ver ese archivo) — acá
    // portado tal cual (mismas constantes/mismo algoritmo), no la
    // versión simplificada de un solo bloque de antes. Reemplaza al
    // crossfade de opacity que .cap compartía antes con .img; la imagen
    // sigue con SU propio fade (FADE_MS), sin tocar.
    const STAGGER_MS = 80;   // igual que STAGGER_MS en detalle.js
    const DURATION_MS = 600; // igual que DURATION_MS en detalle.js — debe coincidir con .resultados__cap-line-inner en style.css
    let index = 0;
    let animating = false;

    const prevBtn = document.getElementById('expPrev');
    const nextBtn = document.getElementById('expNext');

    function setSwapped() {
      const item = RESULTADOS[index];
      img.src = item.src;
      img.alt = item.alt;
      cap.textContent = item.cap;
    }

    // Copia 1:1 de buildLines() (detalle.js, initTestimonios): separa el
    // texto en palabras (<span> por palabra), las deja caer en flujo
    // normal dentro de "container" para que el navegador las reparta en
    // líneas reales, agrupa esos spans por su offsetTop (misma línea =
    // mismo offsetTop) y reconstruye el contenido como una lista de
    // líneas clippeadas (.resultados__cap-line > .resultados__cap-line-
    // inner). Sin la lógica de comilla de cierre de los testimonios
    // -este texto no la tiene-, el resto es idéntico.
    function buildCapLines(container, text) {
      container.textContent = '';
      const words = text.split(' ');

      const wordEls = words.map(function (word, i) {
        const span = document.createElement('span');
        span.textContent = word;
        container.appendChild(span);
        if (i < words.length - 1) container.appendChild(document.createTextNode(' '));
        return span;
      });

      const lines = [];
      let currentTop = null;
      wordEls.forEach(function (span) {
        const top = span.offsetTop;
        if (currentTop === null || Math.abs(top - currentTop) > 1) {
          lines.push([]);
          currentTop = top;
        }
        lines[lines.length - 1].push(span);
      });

      container.textContent = '';
      return lines.map(function (lineWords) {
        const clip = document.createElement('span');
        clip.className = 'resultados__cap-line';
        const inner = document.createElement('span');
        inner.className = 'resultados__cap-line-inner';
        lineWords.forEach(function (span, i) {
          inner.appendChild(span);
          if (i < lineWords.length - 1) inner.appendChild(document.createTextNode(' '));
        });
        clip.appendChild(inner);
        container.appendChild(clip);
        return inner;
      });
    }

    // Copia 1:1 de revealLines() (detalle.js): escalona cada línea por
    // STAGGER_MS vía transition-delay, fuerza reflow para que el
    // navegador registre el estado sin revelar antes de disparar la
    // transición, y agrega ".is-revealed" en el próximo frame.
    function revealCapLines(lineInners) {
      lineInners.forEach(function (inner, i) {
        inner.style.transitionDelay = (i * STAGGER_MS) + 'ms';
      });
      if (lineInners[0]) void lineInners[0].offsetHeight;
      window.requestAnimationFrame(function () {
        lineInners.forEach(function (inner) { inner.classList.add('is-revealed'); });
      });
    }

    // Construye + revela, y devuelve cuánto tarda en terminar la línea
    // más lenta -mismo cálculo que "quoteTotal"/"authorTotal" en
    // render() (detalle.js)-, para saber cuánto mantener los botones
    // deshabilitados.
    function setCapAnimated(text) {
      const lines = buildCapLines(cap, text);
      revealCapLines(lines);
      return (lines.length - 1) * STAGGER_MS + DURATION_MS;
    }

    function setButtonsDisabled(disabled) {
      if (prevBtn) prevBtn.disabled = disabled;
      if (nextBtn) nextBtn.disabled = disabled;
    }

    function go(dir) {
      if (animating) return; // ignora clicks repetidos durante la transición
      index = (index + dir + N) % N;

      if (reduceMotion) {
        setSwapped();
        return;
      }

      animating = true;
      setButtonsDisabled(true);

      let swapped = false;
      function onFadeOutEnd(e) {
        if (e && e.propertyName !== 'opacity') return;
        if (swapped) return;
        swapped = true;
        img.removeEventListener('transitionend', onFadeOutEnd);

        const item = RESULTADOS[index];
        img.src = item.src;
        img.alt = item.alt;
        const capTotalMs = setCapAnimated(item.cap);

        // Fade-in de la imagen: fuerza reflow para que el navegador
        // registre opacity:0 antes de volver a opacity:1, si no, no hay
        // transición que animar.
        void img.offsetWidth;
        img.style.opacity = '1';

        window.setTimeout(function () {
          animating = false;
          setButtonsDisabled(false);
        }, Math.max(FADE_MS, capTotalMs));
      }

      img.addEventListener('transitionend', onFadeOutEnd);
      // Red de seguridad: si transitionend no llega a dispararse (ej. el
      // elemento no era visible), igual se completa el swap.
      window.setTimeout(onFadeOutEnd, FADE_MS + 100);

      img.style.opacity = '0';
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { go(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(1); });
  }


  /* ===================================================================
     PREGUNTAS — acordeón (varias preguntas pueden estar abiertas a la vez)
     =================================================================== */
  function initPreguntas() {
    const items = Array.from(document.querySelectorAll('.pregunta'));
    if (items.length === 0) return;

    items.forEach(function (item) {
      const header = item.querySelector('.pregunta__header');
      const wrap = item.querySelector('.pregunta__answer-wrap');
      if (!header || !wrap) return;

      header.addEventListener('click', function () {
        const isOpen = item.classList.contains('is-open');
        if (isOpen) {
          wrap.style.maxHeight = '0px';
        } else {
          wrap.style.maxHeight = wrap.scrollHeight + 'px';
        }
        item.classList.toggle('is-open', !isOpen);
        header.setAttribute('aria-expanded', String(!isOpen));
      });
    });

    // Recalcula el alto de las respuestas abiertas si cambia el ancho
    // (el texto puede reacomodarse en más/menos líneas).
    window.addEventListener('resize', function () {
      items.forEach(function (item) {
        if (!item.classList.contains('is-open')) return;
        const wrap = item.querySelector('.pregunta__answer-wrap');
        if (wrap) wrap.style.maxHeight = wrap.scrollHeight + 'px';
      });
    });
  }


  /* ===================================================================
     FRASE — aparición sutil de la cita, REPETIBLE cada vez que la
     sección entra/sale del viewport (antes quedaba fija con unobserve
     tras la primera vez).
     =================================================================== */
  function initFrase() {
    const section = document.querySelector('.frase');
    if (!section) return;

    // Sin movimiento o sin IntersectionObserver: mostrar directo.
    if (reduceMotion || !('IntersectionObserver' in window)) {
      section.classList.add('is-in');
      return;
    }

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        section.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { threshold: 0.35 });

    io.observe(section);
  }


  /* ===================================================================
     CURSOS — reveal escalonado, REPETIBLE cada vez que la sección entra/
     sale del viewport (mismo patrón que initFrase(): IntersectionObserver
     puro + toggle de clase .is-in, sin timeout ciego). La card destacada
     aparece primero, las laterales un instante después (el delay lo da
     el CSS, ver .cursos__grid.is-in en style.css).
     =================================================================== */
  function initCursosReveal() {
    const grid = document.querySelector('.cursos__grid');
    if (!grid) return;

    // Sin movimiento o sin IntersectionObserver: mostrar directo.
    if (reduceMotion || !('IntersectionObserver' in window)) {
      grid.classList.add('is-in');
      return;
    }

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        grid.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { threshold: 0.3 });

    io.observe(grid);
  }


  /* ===================================================================
     CURSOS — puntitos indicadores del carrusel mobile (ver .cursos__dots
     en index.html/style.css). Genera dinámicamente un <span
     class="cursos__dot"> por cada .curso REAL que haya (no hardcodeado a
     3), y togglea .is-active en el que corresponde a la card más
     centrada del viewport visible del carrusel a medida que se
     scrollea — throttleado con requestAnimationFrame, mismo patrón que
     usan initParallax()/initNosotros()/initPrep() en este archivo. Solo
     tiene efecto en mobile (el carrusel con scroll-snap solo existe
     ahí); usa una MediaQueryList propia -mismo patrón que el
     `mqHeroMobile` de initParallax()- para no quedar "pegado" a un modo
     si el viewport cruza el breakpoint en vivo sin recargar.
     =================================================================== */
  function initCursosDots() {
    const grid = document.querySelector('.cursos__grid');
    const dotsWrap = document.getElementById('cursosDots');
    const cards = Array.from(document.querySelectorAll('.cursos__grid .curso'));
    if (!grid || !dotsWrap || cards.length === 0) return;

    // Un punto por card real — el <div> arranca vacío en el HTML a propósito.
    dotsWrap.innerHTML = '';
    const dots = cards.map(function () {
      const dot = document.createElement('span');
      dot.className = 'cursos__dot';
      dotsWrap.appendChild(dot);
      return dot;
    });

    const mqMobile = window.matchMedia('(max-width: 768px)');
    let ticking = false;
    let activeIndex = -1;

    function setActive(index) {
      if (index === activeIndex) return;
      if (dots[activeIndex]) dots[activeIndex].classList.remove('is-active');
      if (dots[index]) dots[index].classList.add('is-active');
      activeIndex = index;
    }

    function update() {
      ticking = false;
      if (!mqMobile.matches) return;

      // Card más centrada respecto del centro del VIEWPORT VISIBLE del
      // carrusel (no del documento completo), por si .cursos__grid no
      // ocupa el ancho entero de la ventana.
      const gridRect = grid.getBoundingClientRect();
      const gridCenter = gridRect.left + gridRect.width / 2;

      let closestIndex = 0;
      let closestDistance = Infinity;
      cards.forEach(function (card, i) {
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.left + rect.width / 2;
        const distance = Math.abs(cardCenter - gridCenter);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = i;
        }
      });
      setActive(closestIndex);
    }

    function onScroll() {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    }

    grid.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    update(); // estado inicial: primera card activa al cargar (scrollLeft:0)
  }


  /* ===================================================================
     CURSOS — altura de la card 3 ("Guía Profesional de Montaña") igualada
     a la card 1 ("Formación Técnica en Alpinismo") por MEDICIÓN REAL del
     DOM, no por un número fijo en CSS (mismo criterio que initCronograma()
     en detalle.js: "medir el DOM real en vez de hardcodear una proporción").
     Motivo: la única diferencia de alto entre ambas cards es cuántas
     líneas ocupa su bajada (.curso__desc, sin cantidad de líneas forzada,
     a diferencia del título) — y el texto de la card 1 cae justo en el
     límite entre 2 y 3 líneas según el ancho/hinting exacto con el que
     renderice el navegador, así que un min-height fijo en CSS (ensayado
     antes) queda bien para UN estado puntual y se desincroniza apenas
     card 1 cambia de línea. Midiendo en vivo, quedan siempre idénticas
     sin importar cuántas líneas use la bajada de cada una. Solo aplica
     en desktop/tablet (donde las 3 cards están en fila, una al lado de
     la otra) — en mobile, .cursos__grid es un carrusel horizontal con
     scroll-snap y cada card tiene su propio alto natural (flex:0 0 88vw;
     height:auto en style.css), no hay fila que igualar.
     =================================================================== */
  function initCursosEqualHeight() {
    const first = document.querySelector('.cursos__grid .curso:nth-child(1)');
    const third = document.querySelector('.cursos__grid .curso:nth-child(3)');
    if (!first || !third) return;

    const mqMobile = window.matchMedia('(max-width: 768px)');

    function sync() {
      if (mqMobile.matches) {
        // Carrusel mobile: cada card conserva su alto natural.
        third.style.height = '';
        return;
      }
      // Se resetea antes de medir: si quedó una altura forzada de una
      // medición previa, no debe influir en la medición de la card 1
      // (que de todos modos es independiente de la card 3, pero así la
      // función queda correcta también si en el futuro se reusara para
      // un par de cards que sí pudieran influirse entre sí).
      third.style.height = '';
      const targetHeight = first.getBoundingClientRect().height;
      third.style.height = targetHeight + 'px';
    }

    sync();

    // Los tamaños de fuente reales (Fustat) recién están garantizados
    // después de document.fonts.ready -antes, el navegador mide con la
    // fuente de fallback, que puede wrapear la bajada a otra cantidad de
    // líneas- así que se vuelve a sincronizar apenas terminan de cargar,
    // igual que hace preloader.js para el criterio de "página lista".
    if (window.document && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sync);
    }

    // Recalcula ante cualquier cambio de ancho (debounced, mismo patrón
    // que el resize de initCronograma() en detalle.js) y ante un cruce
    // en vivo del breakpoint mobile (mismo motivo que mqHeroMobile en
    // initParallax(): resize y el "change" del MediaQueryList no siempre
    // disparan juntos de forma confiable en todos los navegadores).
    let resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(sync, 200);
    });
    mqMobile.addEventListener('change', sync);
  }


  /* ===================================================================
     ESCUELA DE GUÍAS — cascada de aparición de los 3 .escuela__item al
     entrar en viewport, REPETIBLE (mismo patrón que initFrase()/
     initCursosReveal(): IntersectionObserver + toggle de clase .is-in,
     el delay incremental entre ítems lo da el CSS vía :nth-child, ver
     .escuela__items.is-in en style.css).
     =================================================================== */
  function initEscuelaReveal() {
    const items = document.querySelector('.escuela__items');
    if (!items) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.classList.add('is-in');
      return;
    }

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        items.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { threshold: 0.3 });

    io.observe(items);
  }


  /* ===================================================================
     CTA — fallback de scroll suave hacia "Nosotros"
     =================================================================== */
  function initCta() {
    const cta = document.querySelector('.cta');
    const target = document.getElementById('nosotros');
    if (!cta || !target) return;
    cta.addEventListener('click', function () {
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }


  /* ===================================================================
     CTA FINAL — reveal sutil, REPETIBLE cada vez que la sección entra/
     sale del viewport (mismo patrón que initFrase()/initCursosReveal();
     se eliminó el setTimeout(reveal, 4000) ciego que había antes como
     "red de seguridad" — con IntersectionObserver + check() inicial ya
     no hace falta, y ese timer entraba en conflicto con poder repetir
     la animación en cada reingreso) + scroll a "Cursos".
     =================================================================== */
  function initCtaFinal() {
    const section = document.querySelector('.cta-final');
    const btn = document.getElementById('ctaFinalBtn');
    const target = document.getElementById('cursos');
    if (!section) return;

    if (btn && target) {
      btn.addEventListener('click', function () {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }

    if (reduceMotion || !('IntersectionObserver' in window)) {
      section.classList.add('is-in');
      return;
    }

    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        section.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { threshold: 0.35 });

    io.observe(section);
  }


  /* Espera a que el preloader termine, SIN tocar preloader.js: ese script
     no expone ningún evento propio, así que se observa el efecto
     colateral que ya produce -unlockPage() saca ".is-loading" de <body>
     recién en el onComplete de la animación de salida, ver preloader.js-,
     el mismo instante en que cualquier otra animación "post-preload" del
     hero debería arrancar. Si la clase ya no está (preloader ausente, ya
     terminó, o corrida sin preloader.js), ejecuta enseguida en vez de
     esperar un evento que nunca llegaría. Copia 1:1 de la misma función
     en detalle.js (ahí ya resuelve este mismo problema para su propio
     scramble del hero) — script.js y detalle.js son IIFEs separadas sin
     scope compartido, así que se porta tal cual en vez de compartirla. */
  function whenPreloaderDone(callback) {
    if (!document.body.classList.contains('is-loading')) {
      callback();
      return;
    }
    const mo = new MutationObserver(function () {
      if (!document.body.classList.contains('is-loading')) {
        mo.disconnect();
        callback();
      }
    });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }


  /* ===================================================================
     GRID-MARKER SCRAMBLE — etiquetas de los marcadores de coordenadas/
     altitud entre corchetes ([ 32°39′12″S ], [ ALT. 6961 M ], etc.) en
     Hero/Nosotros/Preparación/Frase/Preguntas/Escuela. Adaptado de
     initScrambleTags() en detalle.js: al entrar en viewport
     (IntersectionObserver, mismo patrón que initFrase()/initCtaFinal()),
     el texto final se revela caracter por caracter de izquierda a
     derecha, mientras el resto todavía no revelado cicla por caracteres
     al azar (efecto typewriter "glitcheado"). Los espacios nunca se
     sortean (si no, el texto "tiembla" de ancho innecesariamente).
     REPETIBLE: antes hacía io.unobserve() tras la primera vez, así que
     solo se veía una vez por carga de página. Ahora, al salir de
     viewport, el texto vuelve a su estado scrambleado (pre-animación) y
     se re-scramblea por completo cada vez que se reingresa. Para poder
     repetir la animación hace falta conocer el texto FINAL real incluso
     después de haberlo scrambleado una vez (el textContent en pantalla
     deja de ser el final apenas arranca el loop) — por eso se captura una
     sola vez en un WeakMap al iniciar, junto con el ancho de la caja
     anclado al texto final (mismo fix que .dato__num en
     initDatosCountUp(), para que la fuente no-monoespaciada no empuje al
     elemento vecino frame a frame). Un token por elemento invalida el
     loop de rAF anterior si la animación se reinicia antes de terminar.
     El armado del IntersectionObserver espera a whenPreloaderDone(): los
     2 marcadores del Hero ya están 100% visibles desde el primer frame
     (threshold:0.6 se cumple de inmediato), así que sin esto el scramble
     arrancaba y terminaba (dura 1.8s) mientras el preloader todavía
     tapaba la pantalla (mínimo 1000ms visible) — el usuario solo veía el
     texto ya resuelto al revelarse la página, mismo bug ya resuelto antes
     para el hero de detalle.html, acá con el mismo mecanismo. Los 2
     marcadores de Frase no se ven afectados por este cambio: están más
     abajo en la página, así que su entrada al viewport (y por lo tanto
     su scramble) sigue disparando recién cuando el usuario scrollea hasta
     ahí, mucho después de que el preloader ya terminó, con o sin este
     delay adicional de unos pocos cientos de ms en el armado del
     observer. */
  function initScrambleTags() {
    const CHARS = '01[]{}#%&*-=/\\?<>';
    const DURATION = 1800; // ms
    const SCRAMBLE_INTERVAL = 70; // ms entre refrescos de caracteres aleatorios

    const tags = Array.from(document.querySelectorAll('[data-scramble]'));
    if (tags.length === 0) return;

    function randomChar() {
      return CHARS[Math.floor(Math.random() * CHARS.length)];
    }

    const finals = new WeakMap();
    const tokens = new WeakMap();

    tags.forEach(function (el) {
      finals.set(el, el.textContent);
      el.style.minWidth = el.getBoundingClientRect().width + 'px';
    });

    function setScrambled(el) {
      const final = finals.get(el);
      el.textContent = Array.from({ length: final.length }, function (_, i) {
        return final[i] === ' ' ? ' ' : randomChar();
      }).join('');
    }

    function scramble(el) {
      const final = finals.get(el);
      const len = final.length;

      const myToken = (tokens.get(el) || 0) + 1;
      tokens.set(el, myToken);

      const chars = Array.from({ length: len }, function (_, i) {
        return final[i] === ' ' ? ' ' : randomChar();
      });
      let start = null;
      let lastScramble = 0;

      function step(ts) {
        if (tokens.get(el) !== myToken) return; // se reinició/reseteó: abortar
        if (start === null) start = ts;
        const progress = Math.min((ts - start) / DURATION, 1);
        const revealCount = Math.floor(progress * len);

        if (ts - lastScramble >= SCRAMBLE_INTERVAL) {
          lastScramble = ts;
          for (let i = revealCount; i < len; i++) {
            if (final[i] !== ' ') chars[i] = randomChar();
          }
        }
        for (let i = 0; i < revealCount; i++) chars[i] = final[i];

        el.textContent = chars.join('');

        if (progress < 1) {
          window.requestAnimationFrame(step);
        } else {
          el.textContent = final; // valor final exacto, sin residuo de scramble
        }
      }

      window.requestAnimationFrame(step);
    }

    // Al salir de viewport: invalida el loop en curso y vuelve al estado
    // scrambleado, listo para reproducirse de nuevo la próxima vez que entre.
    function reset(el) {
      tokens.set(el, (tokens.get(el) || 0) + 1);
      setScrambled(el);
    }

    // Sin movimiento o sin IntersectionObserver: dejar el texto final directo
    // (ya está en el DOM tal cual, nunca se tocó).
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    whenPreloaderDone(function () {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            scramble(entry.target);
          } else {
            reset(entry.target);
          }
        });
      }, { threshold: 0.6 });

      tags.forEach(function (el) { io.observe(el); });
    });
  }


  /* ===================================================================
     INIT
     =================================================================== */
  function init() {
    initParallax();
    initScrambleTags();
    initNosotros();
    initDatosCountUp();
    initPrep();
    initPrepMobileNav();
    initCursosReveal();
    initCursosDots();
    initCursosEqualHeight();
    initExperiencias();
    initPreguntas();
    initEscuelaReveal();
    initFrase();
    initHeader();
    initCta();
    initCtaFinal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
