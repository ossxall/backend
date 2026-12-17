const $ = (id) => document.getElementById(id);

const sim = simular(generarVelas(CALENTAMIENTO + DIAS, SEMILLA));
const zona = $("replay");
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");
const DURACION = 3600;

let dias = sim.velas.length; // días visibles
let activo = null; // día señalado con el puntero o el teclado
let animacion = 0;

const conSigno = (v) => `${v > 0 ? "+" : ""}${num(v * 100, 1)}%`;

function pintarMetricas() {
  const m = calcularMetricas(sim, dias);
  $("retorno").textContent = conSigno(m.retorno);
  $("caida").textContent = `${num(m.caida * 100, 1)}%`;
  // Con pocos días el Sharpe no dice nada: se muestra al terminar el recorrido
  $("sharpe").textContent = m.sharpe === null || dias < sim.velas.length ? "—" : num(m.sharpe, 2);
  $("operaciones").textContent = m.total;
  $("aciertos").textContent = m.cerradas ? `${m.ganadoras} de ${m.cerradas} cerradas con ganancia` : "Sin cierres todavía";
  $("progreso").textContent = `Día ${dias} de ${sim.velas.length}`;
}

function pintarDetalle() {
  const detalle = $("detalle");
  detalle.hidden = activo === null;
  if (activo === null) return;

  const v = sim.velas[activo];
  const senal = sim.operaciones.some((o) => o.entrada === activo)
    ? ", compra"
    : sim.operaciones.some((o) => o.salida === activo)
      ? ", venta"
      : "";
  const filas = [
    ["Apertura", num(v.o, 2)],
    ["Máximo", num(v.h, 2)],
    ["Mínimo", num(v.l, 2)],
    ["Cierre", num(v.c, 2)],
    ["Capital", `$${num(sim.capital[activo])}`],
  ];

  detalle.innerHTML = `<strong>Día ${activo + 1}${senal}</strong>
    <dl>${filas.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>`;

  // A un lado de la línea guía, para no tapar la vela señalada
  const ancho = zona.clientWidth;
  const x = ejeDias(ancho, sim.velas.length).x(activo);
  detalle.style.left = `${limitar(x + (x < ancho / 2 ? 100 : -100), 84, ancho - 84)}px`;
}

function pintarGraficas() {
  dibujarPrecio($("precio"), sim, dias, activo);
  dibujarCapital($("capital"), sim, dias, activo);
  pintarDetalle();
}

function pintar() {
  pintarMetricas();
  pintarGraficas();
}

// Recorre el historial día a día
function reproducir() {
  cancelAnimationFrame(animacion);
  activo = null;

  if (sinMovimiento.matches) {
    dias = sim.velas.length;
    pintar();
    return;
  }

  let inicio;
  const avanzar = (t) => {
    inicio ??= t;
    const avance = Math.min((t - inicio) / DURACION, 1);
    dias = Math.max(1, Math.round(avance * sim.velas.length));
    pintar();
    if (avance < 1) animacion = requestAnimationFrame(avanzar);
  };
  animacion = requestAnimationFrame(avanzar);
}

function pintarTablas() {
  const tabla = (cabeceras, filas) =>
    `<thead><tr>${cabeceras.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
     <tbody>${filas.map(([primera, ...resto]) => `<tr><th>${primera}</th>${resto.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>`;

  $("tabla-operaciones").innerHTML = tabla(
    ["Entrada", "Compra", "Salida", "Venta", "Resultado"],
    sim.operaciones.map((o) => [
      `Día ${o.entrada + 1}`,
      num(o.compra, 2),
      o.salida === null ? "Abierta" : `Día ${o.salida + 1}`,
      o.venta === null ? "—" : num(o.venta, 2),
      conSigno((o.venta ?? sim.velas.at(-1).c) / o.compra - 1),
    ])
  );

  $("tabla-diaria").innerHTML = tabla(
    ["Día", "Apertura", "Máximo", "Mínimo", "Cierre", "Capital"],
    sim.velas.map((v, i) => [i + 1, num(v.o, 2), num(v.h, 2), num(v.l, 2), num(v.c, 2), num(sim.capital[i])])
  );
}

// Puntero y teclado
function marcar(i) {
  activo = i === null ? null : limitar(i, 0, dias - 1);
  pintarGraficas();
}

function apuntar(e) {
  const px = e.clientX - zona.getBoundingClientRect().left;
  marcar(Math.floor((px - IZQ) / ejeDias(zona.clientWidth, sim.velas.length).paso));
}

zona.addEventListener("pointermove", apuntar);
zona.addEventListener("pointerdown", apuntar);
zona.addEventListener("pointerleave", () => marcar(null));
zona.addEventListener("blur", () => marcar(null));
zona.addEventListener("keydown", (e) => {
  const salto = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!salto) return;
  e.preventDefault();
  marcar(activo === null ? 0 : activo + salto);
});

$("repetir").addEventListener("click", reproducir);
$("ver-ejemplo").addEventListener("click", reproducir);

pintarTablas();
pintar();
new ResizeObserver(pintarGraficas).observe(zona);

// El ejemplo se reproduce una vez, cuando la gráfica entra en pantalla
new IntersectionObserver(
  ([entrada], observador) => {
    if (!entrada.isIntersecting) return;
    observador.disconnect();
    reproducir();
  },
  { threshold: 0.15 }
).observe(zona);
