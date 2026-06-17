const speedValue = document.getElementById('speedValue');
const rpmValue = document.getElementById('rpmValue');
const oilValue = document.getElementById('oilValue');
const batteryValue = document.getElementById('batteryValue');
const fuelValue = document.getElementById('fuelValue');
const lapValue = document.getElementById('lapValue');
const tireFL = document.getElementById('tireFL');
const tireFR = document.getElementById('tireFR');
const tireRL = document.getElementById('tireRL');
const tireRR = document.getElementById('tireRR');
const riskBadge = document.getElementById('riskBadge');
const conversation = document.getElementById('conversation');
const agentForm = document.getElementById('agentForm');
const agentInput = document.getElementById('agentInput');
const chartCanvas = document.getElementById('trendChart');
const chartContext = chartCanvas.getContext('2d');
let chartData = [];

function formatNumber(value, digits = 0) {
  return Number(value).toFixed(digits);
}

function updateRiskBadge(level) {
  riskBadge.textContent = level.toUpperCase() + ' RISK';
  riskBadge.className = `badge ${level}`;
}

function renderChart(data) {
  const width = chartCanvas.width = chartCanvas.clientWidth * window.devicePixelRatio;
  const height = chartCanvas.height = chartCanvas.clientHeight * window.devicePixelRatio;
  chartContext.clearRect(0, 0, width, height);

  if (!data.length) return;

  const padding = 24 * window.devicePixelRatio;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  const max = Math.max(...data.map((item) => item.speed));
  const min = Math.min(...data.map((item) => item.speed));
  const range = Math.max(1, max - min);
  const step = chartWidth / (data.length - 1 || 1);

  chartContext.strokeStyle = '#6e82ff';
  chartContext.lineWidth = 3 * window.devicePixelRatio;
  chartContext.beginPath();

  data.forEach((item, index) => {
    const x = padding + index * step;
    const y = padding + chartHeight - ((item.speed - min) / range) * chartHeight;
    if (index === 0) chartContext.moveTo(x, y);
    else chartContext.lineTo(x, y);
  });

  chartContext.stroke();
  chartContext.fillStyle = 'rgba(111, 130, 255, 0.16)';
  chartContext.lineTo(padding + chartWidth, padding + chartHeight);
  chartContext.lineTo(padding, padding + chartHeight);
  chartContext.closePath();
  chartContext.fill();
}

function appendMessage(role, text) {
  const msg = document.createElement('div');
  msg.className = `message ${role}`;
  msg.innerHTML = `<p>${text}</p>`;
  conversation.appendChild(msg);
  conversation.scrollTop = conversation.scrollHeight;
}

async function fetchTelemetry() {
  try {
    const response = await fetch('/api/telemetry');
    const data = await response.json();
    if (!data || !data.telemetry) return;

    const t = data.telemetry;
    speedValue.textContent = `${formatNumber(t.speed)} km/h`;
    rpmValue.textContent = `${formatNumber(t.rpm)} rpm`;
    oilValue.textContent = `${formatNumber(t.oilTemp)} °C`;
    batteryValue.textContent = `${formatNumber(t.battery)} %`;
    fuelValue.textContent = `${formatNumber(t.fuel)} %`;
    lapValue.textContent = `${formatNumber(t.lapTime, 1)} s`;
    tireFL.textContent = `${formatNumber(t.tirePressure.frontLeft, 1)} psi`;
    tireFR.textContent = `${formatNumber(t.tirePressure.frontRight, 1)} psi`;
    tireRL.textContent = `${formatNumber(t.tirePressure.rearLeft, 1)} psi`;
    tireRR.textContent = `${formatNumber(t.tirePressure.rearRight, 1)} psi`;
    updateRiskBadge(data.risk || 'low');

    chartData = t.intervalHistory.slice(-30);
    renderChart(chartData);
  } catch (error) {
    console.error('Telemetry fetch failed', error);
  }
}

agentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = agentInput.value.trim();
  if (!question) return;
  appendMessage('user', question);
  agentInput.value = '';

  try {
    const response = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const result = await response.json();
    appendMessage('agent', result.answer || 'Sorry, I could not answer that.');
  } catch (error) {
    appendMessage('agent', 'The agent is unavailable right now.');
  }
});

fetchTelemetry();
setInterval(fetchTelemetry, 1300);
appendMessage('agent', 'Hello, I am your Porsche AI copilote. Ask me about telemetry, tire health, lap pace, or performance recommendations.');
