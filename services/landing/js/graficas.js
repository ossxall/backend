const num = (valor, decimales = 0) =>
  valor.toLocaleString("es-CO", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    useGrouping: "always",
  });

const limitar = (valor, min, max) => Math.min(Math.max(valor, min), max);

// Precio y capital comparten el eje de días, para leerlos en vertical
const IZQ = 46;
const DER = 10;

function ejeDias(ancho, total) {
  const paso = (ancho - IZQ - DER) / total;
  return { paso, x: (i) => IZQ + (i + 0.5) * paso };
}

const escalaY = (min, max, arriba, abajo) => (v) => arriba + ((max - v) * (abajo - arriba)) / (max - min);

const trazo = (valores, x, y) =>
  valores.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");

const lienzo = (ancho, alto, contenido) =>
  `<svg class="block overflow-visible" width="${ancho}" height="${alto}" aria-hidden="true">${contenido}</svg>`;

function rejilla(min, max, salto, ancho, y) {
  let salida = "";
  for (let v = Math.ceil(min / salto) * salto; v <= max; v += salto) {
    salida += `<line class="stroke-white/6" x1="${IZQ}" x2="${ancho - DER}" y1="${y(v)}" y2="${y(v)}"/>
      <text x="${IZQ - 10}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`;
  }
  return salida;
}

const guia = (x, alto) => `<line class="stroke-white/35" x1="${x}" x2="${x}" y1="0" y2="${alto}"/>`;

function dibujarPrecio(el, sim, dias, activo) {
  const ancho = el.clientWidth;
  const alto = el.clientHeight;
  const { paso, x } = ejeDias(ancho, sim.velas.length);
  const min = Math.min(...sim.velas.map((v) => v.l)) - 3;
  const max = Math.max(...sim.velas.map((v) => v.h)) + 3;
  const y = escalaY(min, max, 6, alto - 6);
  const cuerpo = limitar(paso * 0.62, 2.5, 10);

  const operaciones = sim.operaciones.filter((o) => o.entrada < dias);

  const franjas = operaciones
    .map((o) => {
      const fin = Math.min(o.salida ?? dias - 1, dias - 1);
      return `<rect class="fill-white/4"x="${x(o.entrada)}" y="0" width="${x(fin) - x(o.entrada)}" height="${alto}"/>`;
    })
    .join("");

  // Alcista: cuerpo hueco. Bajista: cuerpo relleno.
  const velas = sim.velas
    .slice(0, dias)
    .map((v, i) => {
      const alcista = v.c >= v.o;
      const borde = alcista ? "stroke-sube" : "stroke-baja";
      return `<line class="${borde}" x1="${x(i)}" x2="${x(i)}" y1="${y(v.h)}" y2="${y(v.l)}"/>
        <rect class="${borde} ${alcista ? "fill-superficie" : "fill-baja"}" x="${x(i) - cuerpo / 2}"
          y="${y(Math.max(v.o, v.c))}" width="${cuerpo}" height="${Math.max(1, Math.abs(y(v.o) - y(v.c)))}"/>`;
    })
    .join("");

  const media = (valores, color) =>
    `<path class="fill-none ${color}" stroke-width="1.5" stroke-linejoin="round" d="${trazo(valores.slice(0, dias), x, y)}"/>`;

  const marcas = operaciones
    .map((o) => {
      const compra = `<path class="fill-white stroke-superficie" stroke-width="1.5"
        d="M${x(o.entrada)} ${y(sim.velas[o.entrada].l) + 4}l6 10h-12z"/>`;
      if (o.salida === null || o.salida >= dias) return compra;
      return `${compra}<path class="fill-white stroke-superficie" stroke-width="1.5"
        d="M${x(o.salida)} ${y(sim.velas[o.salida].h) - 4}l-6 -10h12z"/>`;
    })
    .join("");

  el.innerHTML = lienzo(
    ancho,
    alto,
    franjas +
      rejilla(min, max, max - min > 36 ? 10 : 5, ancho, y) +
      velas +
      media(sim.rapida, "stroke-rapida") +
      media(sim.lenta, "stroke-lenta") +
      marcas +
      (activo === null ? "" : guia(x(activo), alto))
  );
}

function dibujarCapital(el, sim, dias, activo) {
  const ancho = el.clientWidth;
  const alto = el.clientHeight;
  const base = alto - 22;
  const { x } = ejeDias(ancho, sim.velas.length);
  const min = Math.floor((Math.min(...sim.capital) - 150) / 500) * 500;
  const max = Math.ceil((Math.max(...sim.capital) + 150) / 500) * 500;
  const y = escalaY(min, max, 6, base);

  const serie = sim.capital.slice(0, dias);
  const linea = trazo(serie, x, y);
  const i = activo ?? serie.length - 1;

  const ejeX = [1, 16, 32, 48, sim.velas.length]
    .map((d) => `<text x="${x(d - 1)}" y="${alto - 4}" text-anchor="${d === sim.velas.length ? "end" : "middle"}">Día ${d}</text>`)
    .join("");

  el.innerHTML = lienzo(
    ancho,
    alto,
    `<defs>
       <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
         <stop offset="0" stop-color="#fff" stop-opacity="0.18"/>
         <stop offset="1" stop-color="#fff" stop-opacity="0"/>
       </linearGradient>
     </defs>
     ${rejilla(min, max, max - min > 2000 ? 1000 : 500, ancho, y)}${ejeX}
     <path fill="url(#area)" d="${linea}L${x(serie.length - 1)} ${base}L${x(0)} ${base}Z"/>
     <path class="fill-none stroke-white" stroke-width="2" stroke-linejoin="round" d="${linea}"/>
     ${activo === null ? "" : guia(x(activo), base)}
     <circle class="fill-white/25" cx="${x(i)}" cy="${y(serie[i])}" r="10"/>
     <circle class="fill-white stroke-superficie" stroke-width="2" cx="${x(i)}" cy="${y(serie[i])}" r="4.5"/>`
  );
}
