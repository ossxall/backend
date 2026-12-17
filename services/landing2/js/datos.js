// Datos simulados y lógica de la estrategia. Sustituir por resultados reales.
const CAPITAL_INICIAL = 10000;
const DIAS = 64;
const CALENTAMIENTO = 12; // días previos para que las medias existan desde el día 1
const SEMILLA = 61318;

// La misma semilla produce siempre las mismas velas
function generarVelas(total, semilla) {
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  let cierre = 100;

  return Array.from({ length: total }, (_, t) => {
    const o = cierre;
    const c = (cierre = o + 0.1 + 0.9 * Math.sin(t / 5) + (azar() - 0.5) * 3.6);
    return { o, c, h: Math.max(o, c) + azar() * 1.6, l: Math.min(o, c) - azar() * 1.6 };
  });
}

const mediaMovil = (velas, n) =>
  velas.map((_, i) => (i < n - 1 ? null : velas.slice(i - n + 1, i + 1).reduce((s, v) => s + v.c, 0) / n));

// Compra cuando la media rápida cruza sobre la lenta y vende cuando cruza hacia abajo
function simular(todas, n1 = 4, n2 = 12) {
  const velas = todas.slice(CALENTAMIENTO);
  const rapida = mediaMovil(todas, n1).slice(CALENTAMIENTO);
  const lenta = mediaMovil(todas, n2).slice(CALENTAMIENTO);
  const operaciones = [];
  const capital = [CAPITAL_INICIAL];
  let abierta = null;

  for (let i = 1; i < velas.length; i++) {
    capital.push(capital[i - 1] * (abierta ? velas[i].c / velas[i - 1].c : 1));

    if (!abierta && rapida[i - 1] <= lenta[i - 1] && rapida[i] > lenta[i]) {
      abierta = { entrada: i, compra: velas[i].c, salida: null, venta: null };
      operaciones.push(abierta);
    } else if (abierta && rapida[i - 1] >= lenta[i - 1] && rapida[i] < lenta[i]) {
      abierta.salida = i;
      abierta.venta = velas[i].c;
      abierta = null;
    }
  }

  return { velas, rapida, lenta, operaciones, capital };
}

// Métricas con la información disponible hasta un día concreto
function calcularMetricas({ capital, operaciones }, dias) {
  const serie = capital.slice(0, dias);
  const rend = serie.slice(1).map((v, i) => v / serie[i] - 1);
  const media = rend.reduce((a, b) => a + b, 0) / (rend.length || 1);
  const desv = Math.sqrt(rend.reduce((a, r) => a + (r - media) ** 2, 0) / Math.max(rend.length - 1, 1));

  let pico = serie[0];
  let caida = 0;
  for (const v of serie) {
    pico = Math.max(pico, v);
    caida = Math.min(caida, v / pico - 1);
  }

  const iniciadas = operaciones.filter((o) => o.entrada < dias);
  const cerradas = iniciadas.filter((o) => o.salida !== null && o.salida < dias);

  return {
    retorno: serie.at(-1) / CAPITAL_INICIAL - 1,
    caida,
    sharpe: rend.length >= 20 && desv > 0 ? (media / desv) * Math.sqrt(252) : null,
    total: iniciadas.length,
    cerradas: cerradas.length,
    ganadoras: cerradas.filter((o) => o.venta > o.compra).length,
  };
}
