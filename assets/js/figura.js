/* Compusystem · Figura de puntos del inicio
   Es la figura que antes venía dentro del video (logo -> mapa de México -> servidor ->
   gráfica), ahora dibujada en vivo para que responda a quien la mira:
   - los puntos se apartan del cursor o del dedo y la figura se inclina hacia él;
   - se gira arrastrando (o deslizando en el teléfono) y con los cuatro pasos del rótulo;
   - en el mapa, cada ciudad dice su nombre al pasar o al tocar, y la figura señala sola
     cuatro de las grandes para que se note que se pueden tocar;
   - el servidor y la computadora dicen qué son, también solos y al tocarlos;
   - cuando la gráfica termina de subir, un cartel sobre la flecha dice qué representa.
   Las formas vienen de formas.js, que genera video-hero/herramientas/formas.py.
   Con movimiento reducido queda quieta en el mapa. Sin JavaScript no aparece. */
(function () {
  'use strict';

  var F = window.__formas;
  var caja = document.querySelector('[data-figura]');
  var lienzo = caja && caja.querySelector('canvas');
  var ctx = lienzo && lienzo.getContext ? lienzo.getContext('2d') : null;
  if (!F || !ctx) return;

  var hero = caja.parentNode;
  var titulo = hero.querySelector('.hero__title');
  var rot = caja.querySelector('.fig-rot');
  var elGrupo = caja.querySelector('[data-fig-grupo]');
  var elLinea = caja.querySelector('[data-fig-linea]');
  var pasos = Array.prototype.slice.call(caja.querySelectorAll('.fig-paso'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var PI = Math.PI;
  var VUELTA = PI * 2;
  var c01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var suave = function (v) { var p = c01(v); return p * p * (3 - 2 * p); };
  var sale = function (p) { var q = 1 - p; return 1 - q * q * q; };
  var entraSale = function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };

  /* ---------- Formas y tiempos (30 unidades = 1 segundo, como en el video) ---------- */
  var N = F.n;
  var ORDEN = ['logo', 'mapa', 'equi', 'graf'];
  var DUR = { logo: 90, mapa: 188, equi: 180, graf: 196 };
  var QUIETA = { logo: 88, mapa: 170, equi: 170, graf: 140 }; // instante que se ve sin animación
  var GIRO = 60;   // lo que tarda la media vuelta cuando gira sola
  var FOCO = 1500; // distancia de la cámara
  var L = F.logo, M = F.mapa, E = F.equi, G = F.graf;
  var CIU = F.ciudades;

  // Rótulo de cada forma: [desde qué instante, texto]
  var ROTULO = {
    logo: { grupo: 'Soluciones tecnológicas', lineas: [[0, '+8 años de experiencia']], fija: 0 },
    mapa: { grupo: 'Cobertura nacional', lineas: [[0, 'Salimos de Mexicali'], [86, 'Llegamos a todo el país']], fija: 1 },
    equi: { grupo: 'Equipamiento', lineas: [[0, 'Servidores para tu empresa'], [82, 'Cómputo y redes'], [146, 'Cámaras e impresión']], fija: 0 },
    graf: { grupo: 'Resultados', lineas: [[0, 'Equipos al día'], [40, 'Operación más estable'], [110, 'Capacidad para crecer']], fija: 2 }
  };

  // Partes del equipo que dicen su nombre (su caja se mide más abajo, en los puntos)
  var PARTE = [{ n: 'Servidores' }, { n: 'Equipos de cómputo' }];
  var CARTEL_GRAF = 'Tu operación con equipo al día';
  var T_CARTEL = 118; // la flecha de la gráfica ya está trazada
  // Lo que la figura señala sola: [desde, hasta, cuál]. En el mapa, cuatro ciudades grandes,
  // cada una cuando la onda ya la encendió; después el mapa da paso al equipo.
  var PASEO = { mapa: [], equi: [[36, 78, 0], [94, 136, 1]] };
  ['Tijuana', 'Hermosillo', 'Guadalajara', 'Monterrey'].forEach(function (nombre, j) {
    for (var k = 1; k < CIU.length; k++) if (CIU[k].n === nombre) PASEO.mapa.push([34 + 37 * j, 66 + 37 * j, k]);
  });

  // Azar con semilla: cada visita ve la misma figura
  var semilla = 20261210;
  var azar = function () {
    semilla = (semilla + 0x6D2B79F5) | 0;
    var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  var FASE = new Float32Array(N), FONDO = new Float32Array(N);
  var ox = new Float32Array(N), oy = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  var i;
  for (i = 0; i < N; i++) { FASE[i] = azar(); FONDO[i] = azar() * 2 - 1; }

  // 24 tonos entre el azul del logo y el blanco
  var TONO = [];
  for (i = 0; i < 24; i++) {
    var w0 = i / 23;
    TONO.push('rgb(' + Math.round(110 + 145 * w0) + ',' + Math.round(172 + 83 * w0) + ',' + Math.round(224 + 31 * w0) + ')');
  }

  /* ---------- Aspecto de cada punto: deja en S la opacidad, el radio y la blancura ---------- */
  var S = [0, 0, 0];
  var pon = function (a, r, w) { S[0] = a; S[1] = r; S[2] = w; };
  var viva = { k: -1, a: 0 };  // ciudad señalada y cuánto se ve su nombre
  var vivaP = { k: -1, a: 0 }; // lo mismo para la parte del equipo

  var INICIO = [0.2, 0.3, 0.15, 0.35, 0.25, 0.3];
  var INICIO_MON = [0.25, 0.3, 0.2];
  var medidor = function (nivel, u, fuerza) {
    var lleno = c01((nivel - u) * 30 + 0.5);
    var punta = lleno * c01(1 - (nivel - u) * 9);
    pon(0.28 + 0.7 * lleno * fuerza, 2.8 + (0.6 * lleno + 0.6 * punta) * fuerza, 0.1 + (0.55 * lleno + 0.35 * punta) * fuerza);
  };

  var ASPECTO = {
    // Logo: letras claras, franjas tenues y un brillo que lo cruza una vez
    logo: function (i, t) {
      if (!L.v[i]) return pon(0, 2.6, 0);
      var letra = L.k[i] > 0; // 1 letra, 2 el punto de la S (un solo punto, más grande)
      var a = letra ? 0.96 : 0.5, r = L.k[i] === 2 ? 5.6 : letra ? 2.9 : 2.8, w = letra ? 0.94 : 0.12;
      var u = -0.45 + 1.9 * c01((t - 8) / 72);
      var q = (L.x[i] / 1000 + 0.5 - 0.28 * (L.y[i] / 465) - u) / 0.085;
      var brillo = Math.exp(-q * q) * (letra ? 1 : 0.45);
      pon(a + (1 - a) * brillo, r + 0.75 * brillo, w + (1 - w) * brillo);
    },
    // Mapa: una onda sale de Mexicali y va encendiendo las ciudades; el campo queda tenue
    mapa: function (i, t) {
      if (!M.v[i]) return pon(0, 2.6, 0);
      var luz = 0, c = M.c[i];
      if (c >= 0) {
        luz = M.g[i] * suave((t - (10 + 80 * CIU[c].d)) / 16) * (0.86 + 0.14 * Math.sin(VUELTA * (t / 48 + FASE[i])));
        if (c === viva.k) luz += (1 - luz) * 0.7 * viva.a * M.g[i];
      }
      var q = (M.d[i] - ((t - 10) / 80) * F.dmax) / 55;
      var onda = Math.exp(-q * q) * c01(1 - (t - 92) / 24) * c01(t / 10);
      var b = Math.max(luz, onda * 0.55);
      pon(0.4 + 0.6 * b, 2.6 + 2 * b, 0.08 + 0.92 * b);
    },
    // Equipo: en el servidor los testigos se encienden de arriba abajo y sube el medidor de
    // cada unidad; el monitor, más tenue, llena sus líneas después
    equi: function (i, t) {
      if (!E.v[i]) return pon(0, 2.6, 0);
      var tipo = E.t[i], b = E.b[i];
      if (tipo === 0) pon(0.9, 3.3, 0.26);
      else if (tipo === 1) medidor(INICIO[b] + (F.metas[b] - INICIO[b]) * entraSale(c01((t - 22 - 12 * b) / 60)), E.u[i], 1);
      else if (tipo === 2) pon(0.5, 2.6, 0.12);
      else if (tipo === 3) {
        var prende = suave((t - 14 - 12 * b) / 10);
        var late = 0.85 + 0.15 * Math.sin(VUELTA * (t / 40 + b / 6));
        pon(0.4 + 0.6 * prende * late, 3.1 + 0.9 * prende, prende);
      }
      else if (tipo === 4) pon(0.6, 2.7, 0.14);
      else medidor(INICIO_MON[b] + (F.metasMon[b] - INICIO_MON[b]) * entraSale(c01((t - 70 - 12 * b) / 60)), E.u[i], 0.7);
      // la parte señalada (servidor o computadora) se aclara
      if (vivaP.a > 0 && (tipo < 4 ? 0 : 1) === vivaP.k) {
        S[0] += (1 - S[0]) * 0.5 * vivaP.a;
        S[2] += (1 - S[2]) * 0.38 * vivaP.a;
      }
    },
    // Gráfica: crecen las barras, luego se traza la línea de tendencia y su flecha
    graf: function (i, t) {
      if (!G.v[i]) return pon(0, 2.6, 0);
      var tipo = G.t[i];
      if (tipo === 1) return pon(0.5, 2.4, 0.1);
      if (tipo === 0) {
        var alto = (0.3 + 0.7 * sale(c01((t - 8 - 6 * G.b[i]) / 50))) * G.h[i];
        var borde = c01(alto - G.r[i]);
        var punta = c01(1 - (alto - 1 - G.r[i]) / 3) * borde;
        return pon(0.82 * borde, 2.9 + 0.9 * punta, 0.18 + 0.82 * punta);
      }
      if (tipo === 2) return pon(c01((entraSale(c01((t - 60) / 50)) * 1.04 - G.u[i]) * 16), 3.0, 1);
      pon(suave((t - 106) / 12), 3.2, 1);
    }
  };

  /* ---------- Estado ---------- */
  var estatico = reduce.matches;
  var idx = estatico ? 1 : 0; // forma en reposo
  var tau = estatico ? QUIETA.mapa : 0; // tiempo que lleva esa forma
  var giro = null;     // media vuelta en curso
  var pendiente = -1;  // paso pedido mientras giraba
  var C0 = new Float32Array(N * 3), C1 = new Float32Array(N * 3); // aspectos congelados durante el giro

  var congela = function (forma, t, destino) {
    var fn = ASPECTO[forma];
    for (var k = 0; k < N; k++) { fn(k, t); destino[k * 3] = S[0]; destino[k * 3 + 1] = S[1]; destino[k * 3 + 2] = S[2]; }
  };
  // En reposo la forma se mece apenas
  var mece = function () { return estatico ? 0 : 0.075 * Math.sin(VUELTA * tau / DUR[ORDEN[idx]]); };
  var vecina = function (dir) { return (idx + dir + 4) % 4; };

  var empieza = function (a, dir, modo) {
    giro = { a: a, dir: dir, modo: modo, av: 0, t: 0, vel: 0, meta: 1, mece0: mece() };
    congela(ORDEN[idx], tau, C0);
    congela(ORDEN[a], 0, C1);
  };
  var apunta = function (a, dir) { giro.a = a; giro.dir = dir; congela(ORDEN[a], 0, C1); };
  var termina = function (llega) {
    if (llega) { idx = giro.a; tau = 0; viva.k = vivaP.k = tocada = tocadaP = -1; viva.a = vivaP.a = 0; }
    giro = null;
    if (pendiente >= 0) { var p = pendiente; pendiente = -1; irA(p); }
  };
  var irA = function (k) {
    if (estatico) { idx = k; tau = QUIETA[ORDEN[k]]; viva.k = vivaP.k = -1; viva.a = vivaP.a = 0; pedir(); return; }
    if (giro) { pendiente = giro.a === k ? -1 : k; return; }
    if (k === idx) return;
    empieza(k, (k - idx + 4) % 4 <= 2 ? 1 : -1, 'auto');
  };

  /* ---------- Medidas: el CSS dice dónde va la figura dentro del lienzo ---------- */
  var W = 0, H = 0, dpr = 1, U = 0.5, cx = 0, cy = 0, grosor = 1, anchoGiro = 300;
  var radio = 80, empuje = 3000, golpe = 4000;
  var medir = function () {
    var cs = getComputedStyle(caja);
    var izq = cs.getPropertyValue('--fig-x').trim() === 'izq'; // teléfono: alineada con el título
    // En teléfono la figura toma todo el espacio que queda arriba del título
    var libre = izq && titulo ? Math.max(120, titulo.offsetTop) + 'px' : '';
    if (caja.style.height !== libre) caja.style.height = libre;
    var r = lienzo.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    W = r.width; H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    var num = function (nombre, defecto) { var v = parseFloat(cs.getPropertyValue(nombre)); return isNaN(v) ? defecto : v; };
    var margen = izq && titulo ? Math.max(0, titulo.getBoundingClientRect().left - r.left) : 0;
    U = Math.min((W - 2 * margen) * num('--fig-w', 0.667) / 1000, H * num('--fig-h', 0.6) / 600);
    cy = H * num('--fig-y', 0.42);
    // Con rótulo debajo, la figura se encoge lo necesario para que quepan los dos con aire
    var conRotulo = rot && getComputedStyle(rot).display !== 'none';
    if (conRotulo) U = Math.min(U, (H - cy - 36) / 590);
    cx = izq ? margen + 500 * U : W * num('--fig-x', 0.5);
    grosor = num('--fig-grosor', 1);
    anchoGiro = Math.max(200, 700 * U);
    radio = Math.max(54, 160 * U);
    empuje = 140 * Math.max(12, 40 * U); // entero, aparta ~23 px el punto más cercano (12 en teléfono); se usa la parte SUAVE
    golpe = 9000 * U;
    if (conRotulo) {
      rot.style.transform = 'translate(' + Math.round(cx - 500 * U) + 'px,' + Math.round(cy + 405 * U) + 'px)';
      rot.style.fontSize = Math.max(20, Math.min(36, 57.9 * U)).toFixed(1) + 'px';
    }
    return true;
  };

  /* ---------- Puntero ---------- */
  var mx = 0, my = 0;      // posición dentro del lienzo
  var fuerza = 0, fuerzaMeta = 0; // cuánto aparta los puntos
  var SUAVE = 0.15; // parte del empuje que se usa: 1 aparta ~23 px el punto más cercano; así, ~3
  var apuntando = false;   // hay cursor sobre el inicio
  var sobre = false;       // el cursor está sobre la figura
  var ultimoMov = -1e9;
  var incY = 0, incX = 0;  // inclinación hacia el cursor
  var agarre = null;
  var ondas = [];
  var tocada = -1, tocadaP = -1, tocadaHasta = 0;
  var conFoco = false;
  var ahora = 0;
  var ciuX = new Float32Array(CIU.length), ciuY = new Float32Array(CIU.length), ciuLuz = new Float32Array(CIU.length);
  // Cada ciudad es uno de los puntos del mapa. Su halo, su nombre y la marca de la sede se
  // dibujan sobre ese punto y se mueven con él cuando el cursor o un toque lo apartan.
  var ciuP = new Int16Array(CIU.length);
  (function () {
    for (var k = 0; k < CIU.length; k++) {
      var mejor = 0, dMejor = Infinity;
      for (var i = 0; i < N; i++) {
        if (!M.v[i]) continue;
        var dx = M.x[i] - CIU[k].x, dy = M.y[i] - CIU[k].y, d = dx * dx + dy * dy;
        if (d < dMejor) { dMejor = d; mejor = i; }
      }
      ciuP[k] = mejor;
    }
  })();

  // Caja del servidor y de la computadora, y punta de la flecha de la gráfica
  var PUNTA = [0, 0];
  (function () {
    var k, i, p;
    for (k = 0; k < PARTE.length; k++) { p = PARTE[k]; p.x0 = p.y0 = Infinity; p.x1 = p.y1 = -Infinity; p.sx0 = p.sy0 = p.sx1 = p.sy1 = p.ax = p.ay = 0; }
    var uMax = -1, n = 0;
    for (i = 0; i < N; i++) {
      if (E.v[i]) {
        p = PARTE[E.t[i] < 4 ? 0 : 1];
        if (E.x[i] < p.x0) p.x0 = E.x[i];
        if (E.x[i] > p.x1) p.x1 = E.x[i];
        if (E.y[i] < p.y0) p.y0 = E.y[i];
        if (E.y[i] > p.y1) p.y1 = E.y[i];
      }
      if (G.v[i] && G.t[i] === 2 && G.u[i] > uMax) uMax = G.u[i];
    }
    for (i = 0; i < N; i++) if (G.v[i] && G.t[i] === 2 && G.u[i] === uMax) { PUNTA[0] += G.x[i]; PUNTA[1] += G.y[i]; n++; }
    if (n) { PUNTA[0] /= n; PUNTA[1] /= n; }
  })();

  var lugar = function (e) { var r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  var enFigura = function (x, y) { return Math.abs(x - cx) < 520 * U + 24 && Math.abs(y - cy) < 320 * U + 24; };
  var ciudadCerca = function (x, y, alcance) {
    if (giro || ORDEN[idx] !== 'mapa') return -1;
    var mejor = -1, dMejor = alcance * alcance;
    for (var k = 0; k < CIU.length; k++) {
      if (ciuLuz[k] < 0.5) continue;
      var dx = ciuX[k] - x, dy = ciuY[k] - y, d = dx * dx + dy * dy;
      if (d < dMejor) { dMejor = d; mejor = k; }
    }
    return mejor > 0 ? mejor : -1; // Mexicali (0) ya lleva su propio rótulo
  };
  var parteCerca = function (x, y, margen) {
    if (giro || ORDEN[idx] !== 'equi') return -1;
    for (var k = 0; k < PARTE.length; k++) {
      var p = PARTE[k];
      if (x > Math.min(p.sx0, p.sx1) - margen && x < Math.max(p.sx0, p.sx1) + margen && y > p.sy0 - margen && y < p.sy1 + margen) return k;
    }
    return -1;
  };
  // Lo que toca señalar solo en este instante de la forma
  var paseo = function (lista) {
    for (var j = 0; j < lista.length; j++) if (tau >= lista[j][0] && tau < lista[j][1]) return lista[j][2];
    return -1;
  };
  var marcaSobre = function (v) {
    if (v === sobre) return;
    sobre = v;
    lienzo.classList.toggle('is-sobre', v && !estatico);
  };

  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var p = lugar(e);
    mx = p[0]; my = p[1];
    apuntando = true;
    fuerzaMeta = estatico ? 0 : 1;
    marcaSobre(enFigura(mx, my));
    if (sobre) ultimoMov = e.timeStamp;
    if (estatico) pedir();
  });
  hero.addEventListener('pointerleave', function (e) {
    if (e.pointerType !== 'mouse') return;
    apuntando = false; fuerzaMeta = 0; marcaSobre(false);
    if (estatico) pedir();
  });

  lienzo.addEventListener('pointerdown', function (e) {
    if (agarre || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var p = lugar(e);
    if (!enFigura(p[0], p[1])) return;
    agarre = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, activo: false, base: 0, ux: e.clientX, ut: e.timeStamp, v: 0, tactil: e.pointerType !== 'mouse' };
    pendiente = -1;
    if (agarre.tactil) { mx = p[0]; my = p[1]; fuerzaMeta = estatico ? 0 : 1; }
    else e.preventDefault(); // que no seleccione texto ni arrastre una imagen fantasma
  });
  lienzo.addEventListener('pointermove', function (e) {
    if (!agarre || e.pointerId !== agarre.id || agarre.hecho) return;
    var dx = e.clientX - agarre.x0, dy = e.clientY - agarre.y0;
    if (agarre.tactil) { var p = lugar(e); mx = p[0]; my = p[1]; }
    if (!agarre.activo) {
      // Solo se toma el gesto si va de lado: hacia arriba o abajo la página se desliza normal
      if (estatico || Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      agarre.activo = true;
      try { lienzo.setPointerCapture(e.pointerId); } catch (err) {}
      lienzo.classList.add('is-agarrada');
      agarre.x0 = e.clientX; dx = 0;
      agarre.base = giro ? giro.dir * giro.av : 0;
      if (giro) giro.modo = 'mano';
    }
    var dtm = e.timeStamp - agarre.ut;
    if (dtm > 0) { agarre.v = 0.7 * ((e.clientX - agarre.ux) / dtm) + 0.3 * agarre.v; agarre.ux = e.clientX; agarre.ut = e.timeStamp; }
    // Avance con signo: hacia la izquierda pasa a la forma siguiente, hacia la derecha a la anterior
    var sp = agarre.base - dx / anchoGiro;
    var dir = sp >= 0 ? 1 : -1, av = Math.abs(sp);
    if (!giro) { if (av < 0.002) return; empieza(vecina(dir), dir, 'mano'); }
    else if (giro.dir !== dir) apunta(vecina(dir), dir);
    // Un gesto cambia una sola figura: al completar la vuelta, lo que siga del arrastre no cuenta
    if (av >= 1) { giro.av = 1; termina(true); agarre.hecho = true; return; }
    giro.av = av; giro.vel = 0;
  });
  var suelta = function (e) {
    if (!agarre || e.pointerId !== agarre.id) return;
    var g = agarre;
    agarre = null;
    lienzo.classList.remove('is-agarrada');
    if (g.tactil) fuerzaMeta = 0;
    if (!g.activo) {
      // Toque sin arrastre: una onda y el nombre de lo que se tocó (ciudad, servidor o computadora)
      if (e.type === 'pointerup' && e.timeStamp - g.t0 < 500) {
        var p = lugar(e);
        if (!estatico) { ondas.push({ x: p[0], y: p[1], t: 0 }); if (ondas.length > 3) ondas.shift(); }
        tocada = ciudadCerca(p[0], p[1], Math.max(26, 44 * U));
        tocadaP = parteCerca(p[0], p[1], 10);
        tocadaHasta = e.timeStamp + 2600;
        ultimoMov = e.timeStamp;
        pedir();
      }
      return;
    }
    if (!giro) return;
    // Un gesto rápido basta para completar la vuelta; si no, decide la mitad
    var rapidez = e.timeStamp - g.ut < 90 ? g.v : 0; // px por ms, + hacia la derecha
    var hacia = -rapidez * giro.dir;
    giro.modo = 'suelto';
    giro.meta = Math.abs(rapidez) > 0.25 ? (hacia > 0 ? 1 : 0) : (giro.av > 0.5 ? 1 : 0);
    giro.vel = Math.max(-4, Math.min(4, hacia * 1000 / anchoGiro));
  };
  lienzo.addEventListener('pointerup', suelta);
  lienzo.addEventListener('pointercancel', suelta);

  pasos.forEach(function (b, k) {
    b.addEventListener('click', function () { irA(k); });
    b.addEventListener('focus', function () {
      try { conFoco = b.matches(':focus-visible'); } catch (err) { conFoco = true; }
    });
    b.addEventListener('blur', function () { conFoco = false; });
  });

  /* ---------- Avance ---------- */
  // La forma no cambia sola mientras alguien la está usando
  var sostenida = function () {
    return !!agarre || conFoco || (sobre && ahora - ultimoMov < 2500) || ahora < tocadaHasta;
  };
  var avanza = function (dt) {
    if (!giro) {
      tau += dt * 30;
      if (tau >= DUR[ORDEN[idx]] && !sostenida()) empieza(vecina(1), 1, 'auto');
      return;
    }
    if (giro.modo === 'auto') {
      giro.t += dt * 30;
      giro.av = entraSale(c01(giro.t / GIRO));
      if (giro.t >= GIRO) termina(true);
    } else if (giro.modo === 'suelto') {
      // Resorte sin rebote: conserva el impulso con el que se soltó
      giro.vel += (70 * (giro.meta - giro.av) - 16.7 * giro.vel) * dt;
      giro.av += giro.vel * dt;
      var falta = giro.meta - giro.av;
      if (giro.av >= 1 || giro.av <= 0 || (Math.abs(falta) < 0.002 && Math.abs(giro.vel) < 0.05)) {
        giro.av = giro.meta;
        termina(giro.meta === 1);
      }
    }
  };

  /* ---------- Rótulo ---------- */
  var clave = '';
  var cambia = function (el, texto, sube) {
    if (!el || el.textContent === texto) return;
    clearTimeout(el.__t);
    if (estatico || !clave) { el.textContent = texto; return; }
    el.classList.add('is-fuera');
    el.__t = setTimeout(function () {
      el.textContent = texto;
      if (sube) { el.classList.add('is-abajo'); void el.offsetWidth; }
      el.classList.remove('is-fuera', 'is-abajo');
    }, 150);
  };
  var rotulo = function () {
    // A media vuelta el rótulo ya habla de la forma que llega
    var k = giro && giro.av >= 0.5 ? giro.a : idx;
    var dato = ROTULO[ORDEN[k]];
    var n = 0;
    if (estatico) n = dato.fija;
    else if (k === idx) { for (var j = 0; j < dato.lineas.length; j++) if (tau >= dato.lineas[j][0]) n = j; }
    var nueva = k + ':' + n;
    if (nueva === clave) return;
    cambia(elGrupo, dato.grupo, false);
    cambia(elLinea, dato.lineas[n][1], true);
    pasos.forEach(function (b, j) { b.setAttribute('aria-pressed', j === k ? 'true' : 'false'); });
    clave = nueva;
  };

  /* ---------- Dibujo ---------- */
  var PX = 0, PY = 0, PS = 1, PZ = 0;
  var cosY = 1, sinY = 0, cosX = 1, sinX = 0;
  var proyecta = function (x, y, z) {
    var X = x * cosY + z * sinY, Z = -x * sinY + z * cosY;
    var Y = y * cosX - Z * sinX;
    PZ = y * sinX + Z * cosX;
    PS = FOCO / (FOCO + PZ);
    PX = cx + X * PS * U; PY = cy + Y * PS * U;
  };

  // Cartel sobre un punto de la figura: sube un poco al aparecer y baja un palito hasta el punto.
  // "aLaIzquierda" lo recarga hacia ese lado (la flecha queda en la orilla derecha).
  var cartel = function (texto, px, py, a, vis, aLaIzquierda) {
    var tam = Math.max(12.5, Math.min(17, 29 * U));
    ctx.font = '600 ' + tam.toFixed(1) + 'px Poppins, system-ui, sans-serif';
    var an = ctx.measureText(texto).width + 20, al = tam + 14;
    var palo = Math.max(7, 16 * U);
    var sube = (1 - a) * 9;
    var bx = Math.max(4, Math.min(W - an - 4, aLaIzquierda ? px - an + 18 : px - an / 2));
    var by = Math.max(4, py - palo - al) + sube;
    var lx = Math.max(bx + 8, Math.min(bx + an - 8, px));
    ctx.globalAlpha = a * vis;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(lx, py + sube); ctx.lineTo(lx, by + al); ctx.stroke();
    ctx.fillStyle = 'rgba(7,11,18,0.9)';
    ctx.fillRect(Math.round(bx), Math.round(by), Math.round(an), Math.round(al));
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(texto, Math.round(bx) + 10, Math.round(by) + al / 2 + 1);
  };

  var dibuja = function (dt) {
    var forma = ORDEN[idx];
    var av = giro ? giro.av : 0;
    var ang = (giro ? giro.mece0 * (1 - av) + giro.dir * av * PI : mece()) + incY;
    cosY = Math.cos(ang); sinY = Math.sin(ang); cosX = Math.cos(incX); sinX = Math.sin(incX);
    var A = F[forma], B = giro ? F[ORDEN[giro.a]] : null;
    // A media vuelta la nube toma cuerpo: un óvalo de puntos del alto de las dos formas
    var volumen = giro ? Math.sin(PI * av) * 185 : 0;
    var alto = giro ? (F.alto[forma] + (F.alto[ORDEN[giro.a]] - F.alto[forma]) * av) * 1.04 : 1;
    var fn = ASPECTO[forma];
    var k, o, j;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Equipo: dónde quedan en pantalla el servidor y la computadora
    if (forma === 'equi') {
      for (k = 0; k < PARTE.length; k++) {
        var pt = PARTE[k];
        proyecta(pt.x0, pt.y0, 0); pt.sx0 = PX; pt.sy0 = PY;
        proyecta(pt.x1, pt.y1, 0); pt.sx1 = PX; pt.sy1 = PY;
        proyecta((pt.x0 + pt.x1) / 2, pt.y0, 0); pt.ax = PX; pt.ay = PY;
      }
    }

    // Mapa: halo de cada ciudad encendida (se apagan al empezar a girar)
    var enMapa = forma === 'mapa';
    var visMapa = enMapa ? (giro ? 1 - c01(av * 5) : 1) : 0;
    if (enMapa) {
      for (k = 0; k < CIU.length; k++) {
        var c = CIU[k];
        var activa = suave((tau - (10 + 80 * c.d)) / 16);
        proyecta(c.x, c.y, 0);
        ciuX[k] = PX; ciuY[k] = PY; ciuLuz[k] = activa;
        if (activa <= 0 || visMapa <= 0) continue;
        var titila = 0.8 + 0.2 * Math.sin(VUELTA * (tau / 48 + FASE[k]));
        var realce = k === viva.k ? viva.a : 0;
        ctx.globalAlpha = (0.15 + 0.09 * realce) * activa * titila * visMapa;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(PX + ox[ciuP[k]], PY + oy[ciuP[k]], (9 + 8 * c.s) * grosor * U * (1 + 0.2 * realce), 0, VUELTA);
        ctx.fill();
      }
    }

    // Ondas de los toques
    for (o = ondas.length - 1; o >= 0; o--) {
      ondas[o].t += dt;
      if (ondas[o].t > 1.1) ondas.splice(o, 1);
    }
    var nOndas = ondas.length;
    var ancho = Math.max(22, 60 * U), r2 = radio * radio;
    var fisica = dt > 0;
    // El cursor aparta poco (SUAVE): con el empuje entero abre un hueco oscuro en la figura.
    // Con una ciudad señalada los puntos vuelven del todo a su sitio, bajo su aro.
    var aparta = fuerza * SUAVE * (viva.k > 0 ? 1 - viva.a : 1);

    for (i = 0; i < N; i++) {
      var x, y, z = 0, a, r, w;
      if (giro) {
        x = A.x[i] + (-B.x[i] - A.x[i]) * av; // por detrás ya es la forma siguiente, en espejo
        y = A.y[i] + (B.y[i] - A.y[i]) * av;
        j = i * 3;
        a = C0[j] + (C1[j] - C0[j]) * av;
        r = C0[j + 1] + (C1[j + 1] - C0[j + 1]) * av;
        w = C0[j + 2] + (C1[j + 2] - C0[j + 2]) * av;
        var q = y / alto;
        z = FONDO[i] * volumen * Math.sqrt(q * q < 1 ? 1 - q * q : 0);
      } else {
        x = A.x[i]; y = A.y[i];
        fn(i, tau);
        a = S[0]; r = S[1]; w = S[2];
      }
      proyecta(x, y, z);

      // Cada punto cuelga de un resorte: el puntero y las ondas lo apartan y vuelve solo
      var cerca = 0;
      if (fisica) {
        var ax = -140 * ox[i] - 17 * vx[i], ay = -140 * oy[i] - 17 * vy[i];
        var dx, dy, d2, d;
        if (aparta > 0.01) {
          dx = PX - mx; dy = PY - my; d2 = dx * dx + dy * dy;
          if (d2 < r2 && d2 > 0.01) {
            d = Math.sqrt(d2);
            cerca = (1 - d / radio) * (1 - d / radio) * aparta;
            ax += dx / d * cerca * empuje; ay += dy / d * cerca * empuje;
          }
        }
        for (o = 0; o < nOndas; o++) {
          var on = ondas[o];
          dx = PX - on.x; dy = PY - on.y; d = Math.sqrt(dx * dx + dy * dy);
          var paso = (d - 900 * U * on.t) / ancho;
          if (d > 0.5 && paso > -2.5 && paso < 2.5) {
            var vida = 1 - on.t / 1.1;
            var g = Math.exp(-paso * paso) * vida * vida * golpe;
            ax += dx / d * g; ay += dy / d * g;
          }
        }
        vx[i] += ax * dt; vy[i] += ay * dt;
        ox[i] += vx[i] * dt; oy[i] += vy[i] * dt;
      }

      if (a < 0.012) continue;
      if (cerca > 0) { a += (1 - a) * 0.45 * cerca; w += (1 - w) * 0.7 * cerca; r *= 1 + 0.3 * cerca; }
      a *= 1 - 0.4 * c01(PZ / 450); // lo que queda al fondo se atenúa
      ctx.globalAlpha = a > 1 ? 1 : a;
      ctx.fillStyle = TONO[w <= 0 ? 0 : w >= 1 ? 23 : (w * 23 + 0.5) | 0];
      ctx.beginPath();
      ctx.arc(PX + ox[i], PY + oy[i], r * grosor * PS * U, 0, VUELTA);
      ctx.fill();
    }

    // Carteles del equipo y de la gráfica (se apagan al empezar a girar)
    var vis = giro ? 1 - c01(av * 5) : 1;
    if (vis > 0 && forma === 'equi' && vivaP.k >= 0 && vivaP.a > 0.01) {
      var pv = PARTE[vivaP.k];
      cartel(pv.n, pv.ax, pv.ay - Math.max(4, 9 * U), vivaP.a, vis, false);
    } else if (vis > 0 && forma === 'graf' && tau > T_CARTEL) {
      proyecta(PUNTA[0], PUNTA[1], 0);
      cartel(CARTEL_GRAF, PX, PY - Math.max(5, 12 * U), suave((tau - T_CARTEL) / 14), vis, true);
    }

    if (!enMapa || visMapa <= 0) { ctx.globalAlpha = 1; return; }

    // La sede
    var letra = Math.max(12, 25 * U);
    var sede = suave(tau / 14) * visMapa;
    var sx0 = 0, sy0 = 0, sx1 = 0, sy1 = 0; // lo que ocupa el rótulo de la sede
    if (sede > 0) {
      // La sede es el punto de Mexicali pintado de naranja: va en la rejilla y con su resorte
      var ps = ciuP[0];
      proyecta(M.x[ps], M.y[ps], 0);
      PX += ox[ps]; PY += oy[ps];
      var rs = Math.max(3.2, 8 * U) * PS;
      if (!estatico) {
        var lat = (tau % 60) / 60;
        ctx.globalAlpha = 0.75 * (1 - lat) * sede;
        ctx.strokeStyle = '#f68b36';
        ctx.lineWidth = Math.max(1.5, 2.5 * U);
        ctx.beginPath(); ctx.arc(PX, PY, rs * (1 + 3.75 * lat), 0, VUELTA); ctx.stroke();
      }
      ctx.globalAlpha = sede;
      ctx.fillStyle = '#f68b36';
      ctx.beginPath(); ctx.arc(PX, PY, rs, 0, VUELTA); ctx.fill();
      ctx.font = '600 ' + letra.toFixed(1) + 'px Poppins, system-ui, sans-serif';
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(6,10,18,0.9)'; ctx.shadowBlur = 8;
      ctx.fillStyle = '#fff';
      ctx.fillText('Sede · Mexicali', PX + rs + letra * 0.7, PY + letra * 0.06);
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      sx0 = PX - rs - 4; sy0 = PY - letra; sy1 = PY + letra;
      sx1 = PX + rs + letra * 0.7 + ctx.measureText('Sede · Mexicali').width + 4;
    }

    // Nombre de la ciudad señalada
    if (viva.k > 0 && viva.a > 0.01) {
      var cv = CIU[viva.k];
      var px = ciuX[viva.k] + ox[ciuP[viva.k]], py = ciuY[viva.k] + oy[ciuP[viva.k]];
      var tam = Math.max(12, Math.min(16, 27 * U));
      ctx.font = '600 ' + tam.toFixed(1) + 'px Poppins, system-ui, sans-serif';
      var an = ctx.measureText(cv.n).width + 20, al = tam + 14;
      var halo = (9 + 8 * cv.s) * grosor * U * 1.2;
      var bx = Math.max(4, Math.min(W - an - 4, px - an / 2));
      var by = py - halo - al - 7;
      // va abajo si arriba se sale o tapa el rótulo de la sede
      if (by < 4 || (bx < sx1 && bx + an > sx0 && by < sy1 && by + al > sy0)) by = py + halo + 7;
      ctx.globalAlpha = viva.a * visMapa;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.arc(px, py, halo, 0, VUELTA); ctx.stroke();
      ctx.fillStyle = 'rgba(7,11,18,0.9)';
      ctx.fillRect(Math.round(bx), Math.round(by), Math.round(an), Math.round(al));
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillText(cv.n, Math.round(bx) + 10, Math.round(by) + al / 2 + 1);
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- Ciclo ---------- */
  var cuadroPendiente = 0, ultimo = 0, enVista = true, lista = false;

  var cuadro = function (t) {
    cuadroPendiente = 0;
    if (!W && !medir()) return;
    var dt = ultimo ? Math.min(0.05, Math.max(0, (t - ultimo) / 1000)) : 0.016;
    ultimo = t; ahora = t;

    // Ciudad señalada: recién tocada, con el cursor encima o, si nadie la toca, la del paseo
    var forma = ORDEN[idx];
    var sola = !estatico && !giro && !agarre;
    var quiere = ahora < tocadaHasta && tocada > 0 ? tocada : (apuntando && !agarre ? ciudadCerca(mx, my, Math.max(16, 30 * U)) : -1);
    if (quiere < 0 && sola && forma === 'mapa') quiere = paseo(PASEO.mapa);
    if (estatico) { viva.k = quiere; viva.a = quiere > 0 ? 1 : 0; }
    else if (quiere === viva.k) viva.a = Math.min(1, viva.a + dt * 7);
    else { viva.a -= dt * 9; if (viva.a <= 0) { viva.a = 0; viva.k = quiere; } }
    // Parte del equipo señalada, igual
    var quiereP = ahora < tocadaHasta && tocadaP >= 0 ? tocadaP : (apuntando && !agarre ? parteCerca(mx, my, 0) : -1);
    if (quiereP < 0 && sola && forma === 'equi') quiereP = paseo(PASEO.equi);
    if (estatico) { vivaP.k = quiereP; vivaP.a = quiereP >= 0 ? 1 : 0; }
    else if (quiereP === vivaP.k) vivaP.a = Math.min(1, vivaP.a + dt * 7);
    else { vivaP.a -= dt * 9; if (vivaP.a <= 0) { vivaP.a = 0; vivaP.k = quiereP; } }

    if (!estatico) {
      avanza(dt);
      var k = 1 - Math.exp(-dt * 6);
      fuerza += (fuerzaMeta - fuerza) * k;
      // La figura se inclina un poco hacia el cursor
      var haciaY = apuntando ? Math.max(-1, Math.min(1, (mx - cx) / (W * 0.5))) * 0.16 : 0;
      var haciaX = apuntando ? Math.max(-1, Math.min(1, (my - cy) / (H * 0.5))) * -0.09 : 0;
      incY += (haciaY - incY) * (1 - Math.exp(-dt * 4));
      incX += (haciaX - incX) * (1 - Math.exp(-dt * 4));
    }
    dibuja(estatico ? 0 : dt);
    rotulo();
    if (!lista) { lista = true; caja.classList.add('is-viva'); }
    if (!estatico && enVista && !document.hidden) pedir();
  };
  var pedir = function () { if (!cuadroPendiente) cuadroPendiente = requestAnimationFrame(cuadro); };
  var reanuda = function () { ultimo = 0; pedir(); };

  // Los puntos llegan desde un poco afuera de su sitio
  if (!estatico) for (i = 0; i < N; i++) { ox[i] = (azar() - 0.5) * 44; oy[i] = (azar() - 0.5) * 44; }

  var remide = function () { if (medir()) pedir(); };
  if ('ResizeObserver' in window) new ResizeObserver(remide).observe(caja);
  window.addEventListener('resize', remide);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entradas) {
      enVista = entradas[entradas.length - 1].isIntersecting;
      if (enVista) reanuda();
    }, { threshold: 0.02 }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) reanuda(); });

  var alCambiarMovimiento = function () {
    estatico = reduce.matches;
    giro = null; pendiente = -1; agarre = null; ondas.length = 0;
    fuerza = fuerzaMeta = 0; incX = incY = 0;
    lienzo.classList.remove('is-sobre', 'is-agarrada'); sobre = false;
    for (var k = 0; k < N; k++) { ox[k] = oy[k] = vx[k] = vy[k] = 0; }
    if (estatico) { idx = 1; tau = QUIETA.mapa; }
    clave = '';
    reanuda();
  };
  if (reduce.addEventListener) reduce.addEventListener('change', alCambiarMovimiento);

  // Para revisar su estado desde la consola
  window.__figura = {
    estado: function () {
      return { forma: ORDEN[idx], tau: Math.round(tau), giro: giro ? { a: ORDEN[giro.a], av: +giro.av.toFixed(3), modo: giro.modo } : null, U: +U.toFixed(3), cx: Math.round(cx), cy: Math.round(cy), W: Math.round(W), H: Math.round(H), estatico: estatico, ciudad: viva.k > 0 ? CIU[viva.k].n : null, parte: vivaP.k >= 0 && vivaP.a > 0.5 ? PARTE[vivaP.k].n : null, cartel: ORDEN[idx] === 'graf' && !giro && tau > T_CARTEL + 14 ? CARTEL_GRAF : null, sede: [+ox[ciuP[0]].toFixed(1), +oy[ciuP[0]].toFixed(1)] };
    },
    ir: irA
  };

  medir();
  pedir();
})();
