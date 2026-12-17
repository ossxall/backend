const INITIAL_CAPITAL = 10_000
const TRADING_DAYS = 64
const WARMUP_DAYS = 12
const RANDOM_SEED = 61_318
const REPLAY_DURATION = 3_600
const LEFT_PADDING = 46
const RIGHT_PADDING = 10

const byId = (id) => document.getElementById(id)
const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
const formatNumber = (value, decimals = 0) =>
  value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: true,
  })

function generateCandles(total, seed) {
  const random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
  let close = 100

  return Array.from({ length: total }, (_, day) => {
    const open = close
    close = open + 0.1 + 0.9 * Math.sin(day / 5) + (random() - 0.5) * 3.6
    return {
      open,
      close,
      high: Math.max(open, close) + random() * 1.6,
      low: Math.min(open, close) - random() * 1.6,
    }
  })
}

const movingAverage = (candles, period) =>
  candles.map((_, index) =>
    index < period - 1
      ? null
      : candles.slice(index - period + 1, index + 1).reduce((sum, candle) => sum + candle.close, 0) / period,
  )

function simulateStrategy(allCandles, fastPeriod = 4, slowPeriod = 12) {
  const candles = allCandles.slice(WARMUP_DAYS)
  const fastAverage = movingAverage(allCandles, fastPeriod).slice(WARMUP_DAYS)
  const slowAverage = movingAverage(allCandles, slowPeriod).slice(WARMUP_DAYS)
  const trades = []
  const equity = [INITIAL_CAPITAL]
  let openTrade = null

  for (let day = 1; day < candles.length; day += 1) {
    equity.push(equity[day - 1] * (openTrade ? candles[day].close / candles[day - 1].close : 1))

    if (!openTrade && fastAverage[day - 1] <= slowAverage[day - 1] && fastAverage[day] > slowAverage[day]) {
      openTrade = { entry: day, buy: candles[day].close, exit: null, sell: null }
      trades.push(openTrade)
    } else if (openTrade && fastAverage[day - 1] >= slowAverage[day - 1] && fastAverage[day] < slowAverage[day]) {
      openTrade.exit = day
      openTrade.sell = candles[day].close
      openTrade = null
    }
  }

  return { candles, fastAverage, slowAverage, trades, equity }
}

function calculateMetrics({ equity, trades }, visibleDays) {
  const series = equity.slice(0, visibleDays)
  const returns = series.slice(1).map((value, index) => value / series[index] - 1)
  const average = returns.reduce((sum, value) => sum + value, 0) / (returns.length || 1)
  const deviation = Math.sqrt(
    returns.reduce((sum, value) => sum + (value - average) ** 2, 0) / Math.max(returns.length - 1, 1),
  )

  let peak = series[0]
  let drawdown = 0
  for (const value of series) {
    peak = Math.max(peak, value)
    drawdown = Math.min(drawdown, value / peak - 1)
  }

  const startedTrades = trades.filter((trade) => trade.entry < visibleDays)
  const closedTrades = startedTrades.filter((trade) => trade.exit !== null && trade.exit < visibleDays)

  return {
    return: series.at(-1) / INITIAL_CAPITAL - 1,
    drawdown,
    sharpe: returns.length >= 20 && deviation > 0 ? (average / deviation) * Math.sqrt(252) : null,
    totalTrades: startedTrades.length,
    closedTrades: closedTrades.length,
    winningTrades: closedTrades.filter((trade) => trade.sell > trade.buy).length,
  }
}

function dayAxis(width, totalDays) {
  const step = (width - LEFT_PADDING - RIGHT_PADDING) / totalDays
  return { step, x: (index) => LEFT_PADDING + (index + 0.5) * step }
}

const yScale = (min, max, top, bottom) => (value) => top + ((max - value) * (bottom - top)) / (max - min)

const linePath = (values, x, y) =>
  values.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join('')

const svgCanvas = (width, height, contents) =>
  `<svg class="block overflow-visible" width="${width}" height="${height}" aria-hidden="true">${contents}</svg>`

function drawGrid(min, max, interval, width, y) {
  let markup = ''
  for (let value = Math.ceil(min / interval) * interval; value <= max; value += interval) {
    markup += `<line class="stroke-white/6" x1="${LEFT_PADDING}" x2="${width - RIGHT_PADDING}" y1="${y(value)}" y2="${y(value)}"/>
      <text x="${LEFT_PADDING - 10}" y="${y(value) + 4}" text-anchor="end">${formatNumber(value)}</text>`
  }
  return markup
}

const cursorGuide = (x, height) =>
  `<line class="stroke-white/35" x1="${x}" x2="${x}" y1="0" y2="${height}"/>`

function drawPriceChart(element, simulation, visibleDays, activeDay) {
  const width = element.clientWidth
  const height = element.clientHeight
  const { step, x } = dayAxis(width, simulation.candles.length)
  const min = Math.min(...simulation.candles.map((candle) => candle.low)) - 3
  const max = Math.max(...simulation.candles.map((candle) => candle.high)) + 3
  const y = yScale(min, max, 6, height - 6)
  const bodyWidth = clamp(step * 0.62, 2.5, 10)
  const trades = simulation.trades.filter((trade) => trade.entry < visibleDays)

  const positionBands = trades
    .map((trade) => {
      const end = Math.min(trade.exit ?? visibleDays - 1, visibleDays - 1)
      return `<rect class="fill-white/4" x="${x(trade.entry)}" y="0" width="${x(end) - x(trade.entry)}" height="${height}"/>`
    })
    .join('')

  const candles = simulation.candles
    .slice(0, visibleDays)
    .map((candle, index) => {
      const isUp = candle.close >= candle.open
      const stroke = isUp ? 'stroke-up' : 'stroke-down'
      return `<line class="${stroke}" x1="${x(index)}" x2="${x(index)}" y1="${y(candle.high)}" y2="${y(candle.low)}"/>
        <rect class="${stroke} ${isUp ? 'fill-surface' : 'fill-down'}" x="${x(index) - bodyWidth / 2}"
          y="${y(Math.max(candle.open, candle.close))}" width="${bodyWidth}" height="${Math.max(1, Math.abs(y(candle.open) - y(candle.close)))}"/>`
    })
    .join('')

  const movingAverageLine = (values, color) =>
    `<path class="fill-none ${color}" stroke-width="1.5" stroke-linejoin="round" d="${linePath(values.slice(0, visibleDays), x, y)}"/>`

  const tradeMarkers = trades
    .map((trade) => {
      const buyMarker = `<path class="fill-white stroke-surface" stroke-width="1.5"
        d="M${x(trade.entry)} ${y(simulation.candles[trade.entry].low) + 4}l6 10h-12z"/>`
      if (trade.exit === null || trade.exit >= visibleDays) return buyMarker
      return `${buyMarker}<path class="fill-white stroke-surface" stroke-width="1.5"
        d="M${x(trade.exit)} ${y(simulation.candles[trade.exit].high) - 4}l-6 -10h12z"/>`
    })
    .join('')

  element.innerHTML = svgCanvas(
    width,
    height,
    positionBands +
      drawGrid(min, max, max - min > 36 ? 10 : 5, width, y) +
      candles +
      movingAverageLine(simulation.fastAverage, 'stroke-fast') +
      movingAverageLine(simulation.slowAverage, 'stroke-slow') +
      tradeMarkers +
      (activeDay === null ? '' : cursorGuide(x(activeDay), height)),
  )
}

function drawEquityChart(element, simulation, visibleDays, activeDay) {
  const width = element.clientWidth
  const height = element.clientHeight
  const baseline = height - 22
  const { x } = dayAxis(width, simulation.candles.length)
  const min = Math.floor((Math.min(...simulation.equity) - 150) / 500) * 500
  const max = Math.ceil((Math.max(...simulation.equity) + 150) / 500) * 500
  const y = yScale(min, max, 6, baseline)
  const series = simulation.equity.slice(0, visibleDays)
  const path = linePath(series, x, y)
  const selectedDay = activeDay ?? series.length - 1

  const dayLabels = [1, 16, 32, 48, simulation.candles.length]
    .map((day) => `<text x="${x(day - 1)}" y="${height - 4}" text-anchor="${day === simulation.candles.length ? 'end' : 'middle'}">Day ${day}</text>`)
    .join('')

  element.innerHTML = svgCanvas(
    width,
    height,
    `<defs>
       <linearGradient id="equity-area" x1="0" y1="0" x2="0" y2="1">
         <stop offset="0" stop-color="#fff" stop-opacity="0.18"/>
         <stop offset="1" stop-color="#fff" stop-opacity="0"/>
       </linearGradient>
     </defs>
     ${drawGrid(min, max, max - min > 2000 ? 1000 : 500, width, y)}${dayLabels}
     <path fill="url(#equity-area)" d="${path}L${x(series.length - 1)} ${baseline}L${x(0)} ${baseline}Z"/>
     <path class="fill-none stroke-white" stroke-width="2" stroke-linejoin="round" d="${path}"/>
     ${activeDay === null ? '' : cursorGuide(x(activeDay), baseline)}
     <circle class="fill-white/25" cx="${x(selectedDay)}" cy="${y(series[selectedDay])}" r="10"/>
     <circle class="fill-white stroke-surface" stroke-width="2" cx="${x(selectedDay)}" cy="${y(series[selectedDay])}" r="4.5"/>`,
  )
}

function renderTables(simulation) {
  const makeTable = (headers, rows) =>
    `<thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead>
     <tbody>${rows
       .map(([first, ...rest]) => `<tr><th>${first}</th>${rest.map((cell) => `<td>${cell}</td>`).join('')}</tr>`)
       .join('')}</tbody>`

  const formatSignedPercent = (value) => `${value > 0 ? '+' : ''}${formatNumber(value * 100, 1)}%`

  byId('trades-table').innerHTML = makeTable(
    ['Entry', 'Buy', 'Exit', 'Sell', 'Return'],
    simulation.trades.map((trade) => [
      `Day ${trade.entry + 1}`,
      formatNumber(trade.buy, 2),
      trade.exit === null ? 'Open' : `Day ${trade.exit + 1}`,
      trade.sell === null ? '—' : formatNumber(trade.sell, 2),
      formatSignedPercent((trade.sell ?? simulation.candles.at(-1).close) / trade.buy - 1),
    ]),
  )

  byId('daily-table').innerHTML = makeTable(
    ['Day', 'Open', 'High', 'Low', 'Close', 'Equity'],
    simulation.candles.map((candle, index) => [
      index + 1,
      formatNumber(candle.open, 2),
      formatNumber(candle.high, 2),
      formatNumber(candle.low, 2),
      formatNumber(candle.close, 2),
      formatNumber(simulation.equity[index]),
    ]),
  )
}

export function initializeBacktest() {
  const simulation = simulateStrategy(generateCandles(WARMUP_DAYS + TRADING_DAYS, RANDOM_SEED))
  const chartArea = byId('chart-replay')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let visibleDays = simulation.candles.length
  let activeDay = null
  let animationFrame = 0

  const formatSignedPercent = (value) => `${value > 0 ? '+' : ''}${formatNumber(value * 100, 1)}%`

  function renderMetrics() {
    const metrics = calculateMetrics(simulation, visibleDays)
    byId('return').textContent = formatSignedPercent(metrics.return)
    byId('drawdown').textContent = `${formatNumber(metrics.drawdown * 100, 1)}%`
    byId('sharpe').textContent =
      metrics.sharpe === null || visibleDays < simulation.candles.length ? '—' : formatNumber(metrics.sharpe, 2)
    byId('trades').textContent = metrics.totalTrades
    byId('win-rate').textContent = metrics.closedTrades
      ? `${metrics.winningTrades} of ${metrics.closedTrades} closed trades profitable`
      : 'No closed trades yet'
    byId('progress').textContent = `Day ${visibleDays} of ${simulation.candles.length}`
  }

  function renderTooltip() {
    const tooltip = byId('chart-tooltip')
    tooltip.hidden = activeDay === null
    if (activeDay === null) return

    const candle = simulation.candles[activeDay]
    const tradeLabel = simulation.trades.some((trade) => trade.entry === activeDay)
      ? ', buy'
      : simulation.trades.some((trade) => trade.exit === activeDay)
        ? ', sell'
        : ''
    const rows = [
      ['Open', formatNumber(candle.open, 2)],
      ['High', formatNumber(candle.high, 2)],
      ['Low', formatNumber(candle.low, 2)],
      ['Close', formatNumber(candle.close, 2)],
      ['Equity', `$${formatNumber(simulation.equity[activeDay])}`],
    ]

    tooltip.innerHTML = `<strong>Day ${activeDay + 1}${tradeLabel}</strong>
      <dl>${rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl>`

    const width = chartArea.clientWidth
    const x = dayAxis(width, simulation.candles.length).x(activeDay)
    tooltip.style.left = `${clamp(x + (x < width / 2 ? 100 : -100), 84, width - 84)}px`
  }

  function renderCharts() {
    drawPriceChart(byId('price-chart'), simulation, visibleDays, activeDay)
    drawEquityChart(byId('equity-chart'), simulation, visibleDays, activeDay)
    renderTooltip()
  }

  function render() {
    renderMetrics()
    renderCharts()
  }

  function replay() {
    cancelAnimationFrame(animationFrame)
    activeDay = null

    if (reducedMotion.matches) {
      visibleDays = simulation.candles.length
      render()
      return
    }

    let startTime
    const advance = (time) => {
      startTime ??= time
      const progress = Math.min((time - startTime) / REPLAY_DURATION, 1)
      visibleDays = Math.max(1, Math.round(progress * simulation.candles.length))
      render()
      if (progress < 1) animationFrame = requestAnimationFrame(advance)
    }
    animationFrame = requestAnimationFrame(advance)
  }

  function markDay(day) {
    activeDay = day === null ? null : clamp(day, 0, visibleDays - 1)
    renderCharts()
  }

  function pointToDay(event) {
    const pointerX = event.clientX - chartArea.getBoundingClientRect().left
    markDay(Math.floor((pointerX - LEFT_PADDING) / dayAxis(chartArea.clientWidth, simulation.candles.length).step))
  }

  const handlePointerMove = (event) => pointToDay(event)
  const handlePointerDown = (event) => pointToDay(event)
  const handlePointerLeave = () => markDay(null)
  const handleBlur = () => markDay(null)
  const handleKeyDown = (event) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!direction) return
    event.preventDefault()
    markDay(activeDay === null ? 0 : activeDay + direction)
  }
  const handleReplay = () => replay()
  const handleStart = () => {
    replay()
    byId('results').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' })
  }

  chartArea.addEventListener('pointermove', handlePointerMove)
  chartArea.addEventListener('pointerdown', handlePointerDown)
  chartArea.addEventListener('pointerleave', handlePointerLeave)
  chartArea.addEventListener('blur', handleBlur)
  chartArea.addEventListener('keydown', handleKeyDown)
  byId('replay').addEventListener('click', handleReplay)
  byId('view-example').addEventListener('click', handleReplay)
  byId('start-backtest').addEventListener('click', handleStart)

  renderTables(simulation)
  render()

  const resizeObserver = new ResizeObserver(renderCharts)
  resizeObserver.observe(chartArea)

  const intersectionObserver = new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      replay()
    },
    { threshold: 0.15 },
  )
  intersectionObserver.observe(chartArea)

  return () => {
    cancelAnimationFrame(animationFrame)
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    chartArea.removeEventListener('pointermove', handlePointerMove)
    chartArea.removeEventListener('pointerdown', handlePointerDown)
    chartArea.removeEventListener('pointerleave', handlePointerLeave)
    chartArea.removeEventListener('blur', handleBlur)
    chartArea.removeEventListener('keydown', handleKeyDown)
    byId('replay')?.removeEventListener('click', handleReplay)
    byId('view-example')?.removeEventListener('click', handleReplay)
    byId('start-backtest')?.removeEventListener('click', handleStart)
  }
}
