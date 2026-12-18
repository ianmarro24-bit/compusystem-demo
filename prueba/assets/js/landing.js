/* Compusystem · Landing de WhatsApp
   Detalles de uso: video del inicio, menú del teléfono, barra de WhatsApp,
   apariciones al bajar, sección activa en el menú, cinta de logos y botones de copiar.
   Sin JavaScript la página se lee completa. */
(function () {
  'use strict';

  window.__landing = true;

  // Si este archivo tardó más de 2.5 s, index.html ya quitó la marca «js»: se vuelve a poner,
  // porque sin ella el formulario por pasos queda escondido aunque sí funcione.
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hayIO = 'IntersectionObserver' in window;
  var cada = function (sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); };

  /* ---------- Video del inicio ----------
     Sin botón de pausa. Con movimiento reducido o ahorro de datos no se descarga:
     queda el póster. Se detiene solo cuando el inicio sale de pantalla. */
  var hero = document.querySelector('.hero');
  var video = document.querySelector('.hero__video');

  if (video) {
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var tocar = function () {
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    };
    var soloPoster = function () {
      video.pause();
      video.removeAttribute('autoplay');
      cada('.hero__video source', function (s) { s.remove(); });
      video.load();
    };

    if (reduce.matches || ahorro) {
      soloPoster();
    } else {
      tocar();
      if (hayIO && hero) {
        new IntersectionObserver(function (entradas) {
          entradas.forEach(function (e) {
            if (e.isIntersecting) { if (video.paused) tocar(); }
            else if (!video.paused) video.pause();
          });
        }, { threshold: 0.05 }).observe(hero);
      }
      if (reduce.addEventListener) reduce.addEventListener('change', function (e) { if (e.matches) soloPoster(); });
    }
  }

  /* ---------- Línea bajo el encabezado al bajar ---------- */
  var nav = document.getElementById('nav');
  if (nav) {
    var pendiente = false;
    var pintar = function () { pendiente = false; nav.classList.toggle('is-stuck', window.scrollY > 8); };
    window.addEventListener('scroll', function () {
      if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); }
    }, { passive: true });
    pintar();
  }

  /* ---------- Menú del teléfono ----------
     El botón de tres líneas abre un panel chico que baja del encabezado. No tapa la
     página ni la bloquea: se cierra al elegir una sección, al tocar fuera, con Escape o
     al salir de él con el teclado. */
  var toggle = document.querySelector('.nav__toggle');
  var menu = document.getElementById('menu');

  if (toggle && menu) {
    var cerrarTimer;
    var abierto = function () { return toggle.getAttribute('aria-expanded') === 'true'; };

    var abrir = function () {
      clearTimeout(cerrarTimer);
      menu.hidden = false;
      void menu.offsetWidth; // fuerza el estado inicial antes de animar
      menu.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Cerrar menú');
    };

    var cerrar = function (devolverFoco) {
      clearTimeout(cerrarTimer);
      menu.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menú');
      cerrarTimer = setTimeout(function () { menu.hidden = true; }, reduce.matches ? 0 : 260);
      if (devolverFoco) toggle.focus();
    };

    toggle.addEventListener('click', function () { if (abierto()) cerrar(false); else abrir(); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) cerrar(false); });

    document.addEventListener('pointerdown', function (e) {
      if (abierto() && !menu.contains(e.target) && !toggle.contains(e.target)) cerrar(false);
    });
    document.addEventListener('keydown', function (e) {
      if (abierto() && e.key === 'Escape') cerrar(true);
    });
    menu.addEventListener('focusout', function (e) {
      var a = e.relatedTarget;
      if (abierto() && a && a !== toggle && !menu.contains(a)) cerrar(false);
    });

    window.matchMedia('(min-width: 1040px)').addEventListener('change', function (e) {
      if (e.matches && abierto()) cerrar(false);
    });
  }

  /* ---------- Barra inferior de WhatsApp (teléfono) ----------
     Aparece cuando el botón del inicio sale de pantalla y se esconde
     mientras otro botón de WhatsApp (el del inicio o el del final) esté a la vista. */
  var barra = document.querySelector('.wabar');
  if (barra) {
    // Escondida, la barra no existe (display: none). Safari de iOS 26 tiñe su barra de abajo
    // con el color de lo que esté fijo junto al borde, aunque quede fuera de pantalla.
    var barraTimer;
    var ponBarra = function (si) {
      clearTimeout(barraTimer);
      if (si) {
        barra.classList.add('is-lista');
        void barra.offsetWidth; // para que la subida se anime
        barra.classList.add('is-on');
      } else {
        barra.classList.remove('is-on');
        barraTimer = setTimeout(function () { barra.classList.remove('is-lista'); }, reduce.matches ? 0 : 300);
      }
    };
    if (!hayIO) {
      ponBarra(true);
    } else {
      var visibles = 0;
      var vistos = new WeakMap();
      var ioBarra = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          var antes = vistos.get(e.target) || false;
          if (e.isIntersecting !== antes) { visibles += e.isIntersecting ? 1 : -1; vistos.set(e.target, e.isIntersecting); }
        });
        ponBarra(visibles === 0);
      }, { rootMargin: '0px 0px -64px 0px' });
      cada('main .btn--wa', function (b) { ioBarra.observe(b); });
      // con el formulario a la vista la barra estorba: ya se está en el contacto
      var formBarra = document.getElementById('form-empresa');
      if (formBarra) ioBarra.observe(formBarra);
    }
  }

  /* ---------- Apariciones al bajar ---------- */
  var porAparecer = document.querySelectorAll('[data-r]');
  if (!hayIO || reduce.matches) {
    Array.prototype.forEach.call(porAparecer, function (el) { el.classList.add('is-in'); });
  } else {
    var ioAparece = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        ioAparece.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    Array.prototype.forEach.call(porAparecer, function (el) { ioAparece.observe(el); });
  }

  /* ---------- Sección activa en el menú ---------- */
  if (hayIO) {
    var enlaces = {};
    cada('.nav__links a', function (a) { enlaces[a.getAttribute('href').slice(1)] = a; });
    // Secciones sin enlace propio que pertenecen a otra del menú
    var pertenece = { problema: 'soluciones', autoridad: 'soluciones', consecuencias: 'que-vendemos' };
    var marcar = function (id) {
      var destino = enlaces[id] ? id : pertenece[id];
      Object.keys(enlaces).forEach(function (k) {
        var on = k === destino;
        enlaces[k].classList.toggle('is-on', on);
        if (on) enlaces[k].setAttribute('aria-current', 'true'); else enlaces[k].removeAttribute('aria-current');
      });
    };
    var ioSeccion = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) { if (e.isIntersecting) marcar(e.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    cada('main > section[id]', function (s) { ioSeccion.observe(s); });
  }

  /* ---------- Problemas que abren su solución (teléfono y tableta) ----------
     Hasta 999 px cada problema abre debajo su solución, copiada de «Así lo resolvemos»
     (esa sección se oculta ahí, ver landing.css). El primero llega abierto para que se
     vea cómo funciona. En pantallas anchas la página se desliza hasta la solución, la deja
     al centro y la marca. Sin JavaScript el enlace salta a la sección. */
  var angosto = window.matchMedia('(max-width: 999px)');
  var encabezado = document.querySelector('header');
  var casos = [];

  cada('.pain[href^="#sol-"]', function (a) {
    var fix = document.getElementById(a.getAttribute('href').slice(1));
    if (!fix) return;
    var copia = function (sel, clase) {
      var de = fix.querySelector(sel);
      var p = document.createElement('p');
      p.className = clase;
      if (de) p.innerHTML = de.innerHTML;
      return p;
    };
    var sol = document.createElement('div');
    sol.className = 'pain__sol';
    sol.id = 'abre-' + fix.id;
    var dentro = document.createElement('div');
    dentro.className = 'pain__in';
    var caja = document.createElement('div');
    caja.className = 'pain__caja';
    caja.appendChild(copia('.fix__t', 'pain__t'));
    caja.appendChild(copia('.fix__d', 'pain__d'));
    caja.appendChild(copia('.fix__r', 'pain__r'));
    dentro.appendChild(caja);
    sol.appendChild(dentro);
    a.parentNode.appendChild(sol);
    casos.push({ a: a, li: a.parentNode, sol: sol, dentro: dentro, id: fix.id });
  });

  if (casos.length) {
    var ponCaso = function (c, abre, acomoda) {
      c.li.classList.toggle('is-open', abre);
      if (angosto.matches) c.a.setAttribute('aria-expanded', abre ? 'true' : 'false');
      if (!abre || !acomoda) return;
      // Si la cajita va a quedar tapada por abajo, la página baja lo justo para que se vea
      var r = c.li.getBoundingClientRect();
      var piso = barra && barra.classList.contains('is-on') ? barra.getBoundingClientRect().top : window.innerHeight;
      var falta = r.top + c.a.offsetHeight + c.dentro.scrollHeight - (piso - 12);
      var cabe = r.top - ((encabezado ? encabezado.getBoundingClientRect().bottom : 0) + 12);
      var dy = Math.min(falta, cabe);
      if (dy > 4) window.scrollBy({ top: dy, behavior: reduce.matches ? 'auto' : 'smooth' });
    };

    // En teléfono el enlace hace de botón; en pantallas anchas vuelve a ser un enlace
    var modoCasos = function () {
      casos.forEach(function (c) {
        if (angosto.matches) {
          c.a.setAttribute('role', 'button');
          c.a.setAttribute('aria-controls', c.sol.id);
          c.a.setAttribute('aria-expanded', c.li.classList.contains('is-open') ? 'true' : 'false');
        } else {
          c.a.removeAttribute('role');
          c.a.removeAttribute('aria-controls');
          c.a.removeAttribute('aria-expanded');
        }
      });
    };

    // Desliza la página hasta una altura, con arranque y frenado suaves. Si la persona mueve
    // la página a medio camino (rueda, dedo, teclado), se suelta y no pelea con ella.
    var deslizando = 0;
    var soltar = function () {};
    var deslizaA = function (destino, alLlegar) {
      cancelAnimationFrame(deslizando);
      soltar();
      var desde = window.pageYOffset;
      var tramo = destino - desde;
      if (reduce.matches || Math.abs(tramo) < 2) { window.scrollTo(0, destino); if (alLlegar) alLlegar(); return; }
      var dura = Math.max(520, Math.min(1100, 420 + Math.abs(tramo) * 0.45));
      var t0 = performance.now();
      var eventos = ['wheel', 'touchstart', 'keydown', 'mousedown'];
      // Rueda, dedo, ratón y teclas de desplazamiento sueltan la página donde va. Con otra
      // tecla (Tab, por ejemplo) el viaje termina de una vez, para que el teclado siga desde
      // el destino; un modificador solo (Shift, Ctrl…) no cambia nada.
      var MUEVEN = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar'];
      var SOLAS = ['Shift', 'Control', 'Alt', 'Meta'];
      var corta = function (e) {
        if (e && e.type === 'keydown') {
          if (SOLAS.indexOf(e.key) >= 0) return;
          if (MUEVEN.indexOf(e.key) < 0) {
            cancelAnimationFrame(deslizando);
            soltar();
            window.scrollTo(0, destino);
            if (alLlegar) alLlegar();
            return;
          }
        }
        cancelAnimationFrame(deslizando);
        soltar();
      };
      soltar = function () {
        eventos.forEach(function (ev) { window.removeEventListener(ev, corta); });
        soltar = function () {};
      };
      eventos.forEach(function (ev) { window.addEventListener(ev, corta, { passive: true }); });
      var paso = function (ahora) {
        var u = Math.min(1, (ahora - t0) / dura);
        var s = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        window.scrollTo(0, desde + tramo * s);
        if (u < 1) { deslizando = requestAnimationFrame(paso); return; }
        soltar();
        if (alLlegar) alLlegar();
      };
      deslizando = requestAnimationFrame(paso);
    };

    // Computadora: la solución elegida queda al centro de lo que se ve bajo el encabezado
    var irASolucion = function (c) {
      var fix = document.getElementById(c.id);
      if (!fix) return false;
      casos.forEach(function (o) {
        var f = document.getElementById(o.id);
        if (f) f.classList.toggle('is-aqui', o === c);
      });
      // la flecha baja y vuelve a entrar por arriba
      c.a.classList.remove('is-yendo');
      void c.a.offsetWidth;
      c.a.classList.add('is-yendo');
      var r = fix.getBoundingClientRect();
      var techo = encabezado ? encabezado.getBoundingClientRect().bottom : 0;
      var visible = window.innerHeight - techo;
      var destino = window.pageYOffset + r.top + r.height / 2 - (techo + visible / 2);
      // Si con bajar un poco menos el título de la sección se ve completo, se queda a la vista
      var titulo = document.getElementById('t-soluciones');
      if (titulo) {
        var conTitulo = window.pageYOffset + titulo.getBoundingClientRect().top - techo - 32;
        if (destino > conTitulo && destino - conTitulo <= visible * 0.18) destino = conTitulo;
      }
      var tope = document.documentElement.scrollHeight - window.innerHeight;
      deslizaA(Math.max(0, Math.min(tope, Math.round(destino))), function () {
        // el teclado sigue desde la solución, como con un enlace normal
        fix.setAttribute('tabindex', '-1');
        fix.focus({ preventScroll: true });
      });
      return true;
    };

    casos.forEach(function (c) {
      c.a.addEventListener('click', function (e) {
        if (!angosto.matches) {
          if (irASolucion(c)) e.preventDefault();
          return;
        }
        e.preventDefault();
        ponCaso(c, !c.li.classList.contains('is-open'), true);
      });
      c.a.addEventListener('animationend', function () { c.a.classList.remove('is-yendo'); });
      c.a.addEventListener('keydown', function (e) {
        if (angosto.matches && (e.key === ' ' || e.key === 'Spacebar')) { e.preventDefault(); c.a.click(); }
      });
    });

    // Llega abierto el primero, o el que pida la dirección (#sol-3)
    var pedido = casos.filter(function (c) { return location.hash === '#' + c.id; })[0];
    (pedido || casos[0]).li.classList.add('is-open');
    modoCasos();
    angosto.addEventListener('change', modoCasos);
    if (pedido && angosto.matches) requestAnimationFrame(function () { pedido.li.scrollIntoView(); });

    // «Soluciones» del menú: en teléfono las soluciones viven en la lista de problemas
    cada('a[href="#soluciones"]', function (a) {
      a.addEventListener('click', function (e) {
        if (!angosto.matches) return;
        e.preventDefault();
        if (typeof irASeccion === 'function') irASeccion('problema'); else location.hash = '#problema';
      });
    });
  }

  /* ---------- Cinta de logos: el que pasa bajo el cursor se levanta ----------
     La cinta no se detiene. Como los logos se mueven solos, :hover no se entera
     cuando uno entra o sale bajo un cursor quieto; por eso se pregunta en cada
     fotograma qué logo quedó debajo, solo mientras el cursor está sobre la cinta. */
  var fino = window.matchMedia('(hover: hover) and (pointer: fine)');
  // Hay dos cintas (clientes y marcas); cada una lleva su propio estado.
  cada('.cinta', function (cinta) {
    if (cinta && document.elementFromPoint) {
      var px = 0, py = 0, cuadro = 0, arriba = null;
      var soltar = function () {
        if (arriba) arriba.classList.remove('is-up');
        arriba = null;
      };
      var mirar = function () {
        var el = document.elementFromPoint(px, py);
        var li = el && el.closest ? el.closest('.cinta__pista li') : null;
        if (li !== arriba) {
          soltar();
          if (li) li.classList.add('is-up');
          arriba = li;
        }
        cuadro = requestAnimationFrame(mirar);
      };
      cinta.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !fino.matches || reduce.matches) return;
        px = e.clientX; py = e.clientY;
        if (!cuadro) cuadro = requestAnimationFrame(mirar);
      });
      cinta.addEventListener('pointerleave', function () {
        cancelAnimationFrame(cuadro);
        cuadro = 0;
        soltar();
      });

      // Los logos van en azul. Donde hay cursor se carga encima el original, que aparece a
      // color cuando el logo se levanta; en teléfono no se descarga.
      var conColor = function () {
        Array.prototype.forEach.call(cinta.querySelectorAll('.cinta__pista img[data-color]'), function (im) {
          var c = document.createElement('img');
          c.className = 'es-color';
          c.alt = '';
          c.setAttribute('aria-hidden', 'true');
          c.setAttribute('width', im.getAttribute('width'));
          c.setAttribute('height', im.getAttribute('height'));
          c.style.cssText = im.style.cssText;
          c.onload = function () { im.parentNode.classList.add('con-color'); };
          c.src = im.getAttribute('data-color');
          im.parentNode.appendChild(c);
        });
      };
      if (fino.matches) (window.requestIdleCallback || function (f) { setTimeout(f, 800); })(conColor);
    }

    /* ---------- Cinta de logos: avanza sola y se puede arrastrar ----------
       Con JavaScript la cinta no usa la animación de la hoja de estilos: se mueve cuadro a
       cuadro para poder empujarla. Se arrastra con el dedo o el cursor (o con dos dedos de
       lado en el trackpad), conserva el impulso al soltarla y poco a poco vuelve a su paso.
       Con movimiento reducido queda la lista quieta de la hoja de estilos. */
    if (cinta && !reduce.matches && cinta.setPointerCapture) (function () {
      var pistas = cinta.querySelectorAll('.cinta__pista');
      if (pistas.length !== 2) return;

      var VUELTA = 46;   // segundos por vuelta a paso normal
      var FRENO = 0.9;   // segundos en los que pierde casi todo el impulso
      var periodo = 0, pos = 0, vel = 0, paseo = 0, antes = 0, cuadro = 0, aLaVista = true;
      var agarre = null;

      var medir = function () {
        var hueco = parseFloat(getComputedStyle(cinta).columnGap) || 0;
        var nuevo = pistas[0].offsetWidth + hueco;
        if (!nuevo) return;
        if (periodo) pos *= nuevo / periodo;
        else vel = -nuevo / VUELTA;
        periodo = nuevo;
        paseo = -periodo / VUELTA;
      };
      var pintar = function () {
        var x = pos % periodo;
        if (x > 0) x -= periodo;
        var t = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
        pistas[0].style.transform = t;
        pistas[1].style.transform = t;
      };
      var pedir = function () {
        if (!cuadro && aLaVista && !document.hidden && periodo) cuadro = requestAnimationFrame(avanzar);
      };
      var avanzar = function (ahora) {
        cuadro = 0;
        var dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
        antes = ahora;
        if (!agarre || !agarre.activo) {
          vel += (paseo - vel) * (1 - Math.exp(-dt / FRENO));
          pos += vel * dt;
        }
        pintar();
        pedir();
      };
      var reanudar = function () { antes = performance.now(); pedir(); };

      var soltar = function (e) {
        if (!agarre || e.pointerId !== agarre.id) return;
        if (agarre.activo) {
          // si ya estaba quieta al soltarla, no lleva impulso
          vel = e.timeStamp - agarre.t > 90 ? 0 : Math.max(-4200, Math.min(4200, agarre.v));
          cinta.classList.remove('is-agarrada');
        }
        agarre = null;
      };
      cinta.addEventListener('pointerdown', function (e) {
        if (agarre || (e.pointerType === 'mouse' && e.button !== 0)) return;
        agarre = { id: e.pointerId, x0: e.clientX, pos0: pos, activo: false, x: e.clientX, t: e.timeStamp, v: 0 };
      });
      cinta.addEventListener('pointermove', function (e) {
        if (!agarre || e.pointerId !== agarre.id) return;
        if (!agarre.activo) {
          if (Math.abs(e.clientX - agarre.x0) < 6) return;
          agarre.activo = true; // empieza desde donde va, sin brinco
          agarre.x0 = agarre.x = e.clientX;
          agarre.pos0 = pos;
          agarre.t = e.timeStamp;
          try { cinta.setPointerCapture(e.pointerId); } catch (err) {}
          cinta.classList.add('is-agarrada');
          return;
        }
        pos = agarre.pos0 + (e.clientX - agarre.x0);
        var dt = e.timeStamp - agarre.t;
        if (dt > 0) {
          agarre.v += ((e.clientX - agarre.x) / dt * 1000 - agarre.v) * Math.min(1, dt / 50);
          agarre.x = e.clientX;
          agarre.t = e.timeStamp;
        }
      });
      cinta.addEventListener('pointerup', soltar);
      cinta.addEventListener('pointercancel', soltar);
      cinta.addEventListener('dragstart', function (e) { e.preventDefault(); });
      // dos dedos de lado en el trackpad; la rueda normal sigue bajando la página
      cinta.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        pos -= e.deltaX * (e.deltaMode === 1 ? 16 : 1);
      }, { passive: false });

      if (hayIO) {
        new IntersectionObserver(function (entradas) {
          aLaVista = entradas[entradas.length - 1].isIntersecting;
          if (aLaVista) reanudar();
        }, { rootMargin: '80px 0px' }).observe(cinta);
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reanudar(); });
      window.addEventListener('resize', medir);

      cinta.classList.add('es-viva');
      medir();
      reanudar();
      if (!window.__cinta) window.__cinta = { estado: function () { return { pos: Math.round(pos), vel: Math.round(vel), paseo: Math.round(paseo), periodo: Math.round(periodo) }; } };
    })();
  });

  /* ---------- Formulario de empresa, por pasos ----------
     Cuatro pasos: qué necesitas, empleados (opcional), empresa y ciudad (opcionales) y correo. Se ve uno
     a la vez. No manda nada a un servidor: al final arma el mensaje y abre WhatsApp con el
     texto ya escrito. Si a un paso le falta algo, lo dice y no avanza. */
  var WA = 'https://wa.me/526862141824?text=';
  var form = document.getElementById('form-empresa');
  if (form) {
    var pasos = Array.prototype.slice.call(form.querySelectorAll('.paso'));
    var avisoForm = document.getElementById('form-aviso');
    var listo = document.getElementById('form-listo');
    var cuenta = document.getElementById('form-cuenta');
    var marcas = Array.prototype.slice.call(form.querySelectorAll('.form__pasos li'));
    var atras = form.querySelector('.form__atras');
    var omitir = form.querySelector('.form__omitir');
    var sig = form.querySelector('.form__sig');
    var sigTexto = sig.querySelector('span');
    var sigIcono = sig.querySelector('.ico');
    var otro = form.querySelector('input[name="necesita"][value="Otro"]');
    var cajaOtro = form.querySelector('.paso__otro');
    var actual = 0;
    var SIN_DATO = 'Prefiero no decirlo';

    var marcados = function (nombre) {
      return Array.prototype.map.call(form.querySelectorAll('input[name="' + nombre + '"]:checked'), function (c) { return c.value; });
    };
    var valor = function (nombre) { return form.elements[nombre].value.trim(); };
    var esCorreo = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };

    // Devuelve qué le falta al paso (texto y a dónde llevar el cursor), o null si está completo.
    var falta = function (paso) {
      var cual = paso.getAttribute('data-paso');
      if (cual === 'necesita') {
        if (!marcados('necesita').length) return { texto: 'Elige al menos una opción.', foco: paso.querySelector('input'), grupo: true };
        if (otro.checked && !valor('otro')) return { texto: 'Escribe qué buscas.', foco: form.elements.otro };
      } else if (cual === 'correo') {
        if (!esCorreo(valor('correo'))) return { texto: 'Escribe un correo válido.', foco: form.elements.correo };
      }
      return null;
    };

    var limpia = function () {
      avisoForm.hidden = true;
      listo.hidden = true;
      pasos.forEach(function (p) { p.classList.remove('is-mal'); });
      Array.prototype.forEach.call(form.querySelectorAll('.is-mal'), function (c) { c.classList.remove('is-mal'); c.removeAttribute('aria-invalid'); });
    };

    // dir: 1 avanza, -1 regresa, 0 es el arranque (sin animación ni mover el foco)
    var muestra = function (i, dir) {
      actual = i;
      limpia();
      pasos.forEach(function (p, k) {
        p.hidden = k !== i;
        p.classList.remove('is-entra', 'is-vuelve');
      });
      var paso = pasos[i];
      var ultimo = i === pasos.length - 1;
      cuenta.textContent = 'Paso ' + (i + 1) + ' de ' + pasos.length;
      marcas.forEach(function (m, k) {
        m.classList.toggle('is-hecho', k < i);
        m.classList.toggle('is-aqui', k === i);
      });
      atras.hidden = i === 0;
      // empleados y empresa son opcionales: los dos llevan «Prefiero no decirlo»
      omitir.hidden = ['empleados', 'empresa'].indexOf(paso.getAttribute('data-paso')) < 0;
      sigTexto.textContent = ultimo ? 'Enviar por WhatsApp' : 'Siguiente';
      if (ultimo) sigIcono.removeAttribute('hidden'); else sigIcono.setAttribute('hidden', '');
      if (!dir) return;
      void paso.offsetWidth;
      paso.classList.add(dir > 0 ? 'is-entra' : 'is-vuelve');
      // El foco va a la pregunta, no al campo, para no abrir el teclado antes de tiempo
      var pregunta = paso.querySelector('legend');
      if (pregunta) pregunta.focus({ preventScroll: true });
      var cab = document.querySelector('header');
      var techo = cab ? cab.getBoundingClientRect().bottom : 0;
      // Si el paso nuevo no cabe a la vista, la página se acomoda para que empiece bajo el encabezado
      var caja = form.getBoundingClientRect();
      if (caja.top < techo + 12 || caja.bottom > window.innerHeight - 12) {
        window.scrollBy({ top: caja.top - techo - 16, behavior: reduce.matches ? 'auto' : 'smooth' });
      }
    };

    var envia = function () {
      var necesita = marcados('necesita').map(function (v) { return v === 'Otro' ? 'Otro: ' + valor('otro') : v; });
      var texto = [
        'Hola, vi su página y quiero cotizar.',
        'Necesito: ' + necesita.join(', '),
        'Empleados: ' + (marcados('empleados')[0] || SIN_DATO),
        'Empresa: ' + (valor('empresa') || SIN_DATO),
        'Ciudad: ' + (valor('ciudad') || SIN_DATO),
        'Correo: ' + valor('correo')
      ].join('\n');
      var url = WA + encodeURIComponent(texto);
      var w = window.open(url, '_blank');
      if (w) { w.opener = null; listo.hidden = false; } else window.location.href = url;
    };

    // "Siguiente" es el botón de envío: así Enter en un campo también avanza
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      limpia();
      var paso = pasos[actual];
      var f = falta(paso);
      if (f) {
        if (f.grupo) paso.classList.add('is-mal');
        else { f.foco.classList.add('is-mal'); f.foco.setAttribute('aria-invalid', 'true'); }
        avisoForm.textContent = f.texto;
        avisoForm.hidden = false;
        f.foco.focus();
        return;
      }
      if (actual < pasos.length - 1) muestra(actual + 1, 1); else envia();
    });
    atras.addEventListener('click', function () { if (actual > 0) muestra(actual - 1, -1); });
    // «Prefiero no decirlo» borra lo que hubiera en el paso a la vista y sigue al siguiente
    // El botón sale en dos pasos seguidos y en el mismo lugar: un doble clic no debe saltar dos.
    var ultimoOmitir = 0;
    omitir.addEventListener('click', function () {
      var ahora = Date.now();
      if (ahora - ultimoOmitir < 500) return;
      ultimoOmitir = ahora;
      var cual = pasos[actual].getAttribute('data-paso');
      if (cual === 'empleados') {
        Array.prototype.forEach.call(form.querySelectorAll('input[name="empleados"]'), function (c) { c.checked = false; });
      } else if (cual === 'empresa') {
        form.elements.empresa.value = '';
        form.elements.ciudad.value = '';
      }
      if (actual < pasos.length - 1) muestra(actual + 1, 1);
    });
    otro.addEventListener('change', function () {
      cajaOtro.hidden = !otro.checked;
      if (otro.checked) form.elements.otro.focus();
    });
    form.addEventListener('input', limpia);
    form.addEventListener('change', limpia);

    // el navegador puede devolver marcada la casilla «Otro» al recargar o al volver atrás
    var sincroniza = function () { cajaOtro.hidden = !otro.checked; };
    window.addEventListener('pageshow', sincroniza);
    sincroniza();
    muestra(0, 0);
  }

  /* ---------- Enlaces a secciones: la página se desliza ----------
     El menú, el logo y los botones que llevan al formulario deslizan la página en vez de
     saltar, igual que las flechas de los problemas. Sin ese deslizamiento (o con movimiento
     reducido) queda el salto normal. La sección se anota en la dirección y, al llegar, el
     teclado sigue desde ahí, como con un enlace normal. */
  var SECCIONES = ['inicio', 'que-vendemos', 'testimonios', 'problema', 'soluciones', 'preguntas', 'contacto'];
  var irASeccion = function (id) {
    var sec = document.getElementById(id);
    if (!sec || typeof deslizaA !== 'function') return false;
    var altura = function () {
      if (id === 'inicio') return 0;
      var cab = document.querySelector('header');
      var techo = cab ? cab.getBoundingClientRect().bottom : 0;
      // Al formulario se llega con su título arriba, para que el recuadro quede a la vista
      var titulo = id === 'contacto' ? document.getElementById('t-contacto') : null;
      var arriba = titulo ? titulo.getBoundingClientRect().top - 24 : sec.getBoundingClientRect().top;
      var tope = document.documentElement.scrollHeight - window.innerHeight;
      return Math.max(0, Math.min(tope, Math.round(window.pageYOffset + arriba - techo)));
    };
    // La dirección se anota antes de moverse: así «atrás» regresa a donde estaba la página
    if (window.history && history.pushState && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    deslizaA(altura(), function () {
      // si algo cambió de tamaño en el camino, se corrige al llegar
      var fin = altura();
      if (Math.abs(window.pageYOffset - fin) > 2) window.scrollTo(0, fin);
      sec.setAttribute('tabindex', '-1');
      sec.focus({ preventScroll: true });
    });
    return true;
  };
  cada('a[href^="#"]', function (a) {
    var id = a.getAttribute('href').slice(1);
    if (SECCIONES.indexOf(id) < 0) return;
    a.addEventListener('click', function (e) {
      // otro manejador ya lo atendió, o se pidió abrir en otra pestaña
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (irASeccion(id)) e.preventDefault();
    });
  });

  /* ---------- Copiar teléfono y correo ---------- */
  var aviso = document.querySelector('.toast');
  var avisoTimer;
  var avisar = function (texto) {
    if (!aviso) return;
    aviso.textContent = texto;
    aviso.classList.add('is-on');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { aviso.classList.remove('is-on'); }, 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    cada('.copy', function (b) {
      b.hidden = false;
      b.addEventListener('click', function () {
        navigator.clipboard.writeText(b.getAttribute('data-copy')).then(
          function () { avisar(b.getAttribute('data-ok') || 'Copiado'); },
          function () { avisar('No se pudo copiar'); }
        );
      });
    });
  }
})();
