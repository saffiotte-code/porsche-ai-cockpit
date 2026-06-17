const express = require('express');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const telemetry = {
  timestamp: new Date().toISOString(),
  speed: 0,
  rpm: 700,
  throttle: 0,
  oilTemp: 85,
  battery: 98,
  tirePressure: {
    frontLeft: 34,
    frontRight: 34,
    rearLeft: 33,
    rearRight: 33
  },
  fuel: 92,
  coolant: 85,
  lapTime: 78.4,
  intervalHistory: []
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomDelta(max) {
  return (Math.random() * 2 - 1) * max;
}

function updateTelemetry() {
  telemetry.speed = clamp(telemetry.speed + randomDelta(4), 0, 215);
  telemetry.rpm = clamp(telemetry.rpm + randomDelta(350), 650, 9000);
  telemetry.throttle = clamp(telemetry.throttle + randomDelta(6), 0, 100);
  telemetry.oilTemp = clamp(telemetry.oilTemp + randomDelta(1.8), 70, 130);
  telemetry.battery = clamp(telemetry.battery + randomDelta(0.03), 60, 100);
  telemetry.fuel = clamp(telemetry.fuel - 0.04, 0, 100);
  telemetry.coolant = clamp(telemetry.coolant + randomDelta(0.6), 75, 105);
  telemetry.lapTime = clamp(telemetry.lapTime + randomDelta(0.55), 60, 180);

  Object.keys(telemetry.tirePressure).forEach((key) => {
    telemetry.tirePressure[key] = clamp(telemetry.tirePressure[key] + randomDelta(0.12), 29, 42);
  });

  telemetry.timestamp = new Date().toISOString();
  telemetry.intervalHistory.push({
    timestamp: telemetry.timestamp,
    speed: telemetry.speed,
    rpm: telemetry.rpm,
    oilTemp: telemetry.oilTemp,
    battery: telemetry.battery,
    fuel: telemetry.fuel
  });

  if (telemetry.intervalHistory.length > 40) {
    telemetry.intervalHistory.shift();
  }
}

function getRiskLevel(data) {
  if (data.oilTemp > 110 || data.coolant > 100 || data.tirePressure.frontLeft > 40) {
    return 'high';
  }
  if (data.oilTemp > 100 || data.coolant > 95 || data.battery < 75 || data.fuel < 25) {
    return 'medium';
  }
  return 'low';
}

function formatMetrics(data) {
  return {
    speed: `${data.speed.toFixed(0)} km/h`,
    rpm: `${data.rpm.toFixed(0)} rpm`,
    oilTemp: `${data.oilTemp.toFixed(0)} °C`,
    battery: `${data.battery.toFixed(0)} %`,
    fuel: `${data.fuel.toFixed(0)} %`,
    coolant: `${data.coolant.toFixed(0)} °C`,
    lapTime: `${data.lapTime.toFixed(1)} s`
  };
}

function buildAgentResponse(question, data) {
  const q = question.trim().toLowerCase();
  const risk = getRiskLevel(data);

  if (!q) {
    return { answer: 'Ask me anything about the Porsche telemetry, performance, or safety status.' };
  }

  if (q.includes('status') || q.includes('summary') || q.includes('health')) {
    const metrics = formatMetrics(data);
    return {
      answer: `Current status: ${metrics.speed} / ${metrics.rpm} / oil ${metrics.oilTemp}. Tire pressures are front ${data.tirePressure.frontLeft.toFixed(0)} / ${data.tirePressure.frontRight.toFixed(0)} psi and rear ${data.tirePressure.rearLeft.toFixed(0)} / ${data.tirePressure.rearRight.toFixed(0)} psi. Risk level is ${risk}.`
    };
  }

  if (q.includes('tire') || q.includes('pressure')) {
    const pressures = data.tirePressure;
    return {
      answer: `Tire pressure looks stable. Fronts are ${pressures.frontLeft.toFixed(1)}/${pressures.frontRight.toFixed(1)} psi and rears are ${pressures.rearLeft.toFixed(1)}/${pressures.rearRight.toFixed(1)} psi. Keep an eye on values above 40 psi or below 30 psi.`
    };
  }

  if (q.includes('engine') || q.includes('oil') || q.includes('coolant')) {
    return {
      answer: `Oil temperature is ${data.oilTemp.toFixed(0)}°C and coolant is ${data.coolant.toFixed(0)}°C. This is ${risk === 'high' ? 'a higher-than-normal' : risk === 'medium' ? 'a moderate' : 'a healthy'} thermal profile.`
    };
  }

  if (q.includes('battery') || q.includes('charge')) {
    return {
      answer: `Battery level is at ${data.battery.toFixed(0)}%. For best track readiness, keep it above 80% and monitor any sudden drops.`
    };
  }

  if (q.includes('lap') || q.includes('pace') || q.includes('performance')) {
    const pace = data.lapTime.toFixed(1);
    return {
      answer: `Current lap pace is ${pace}s. If you want a safer setup, moderate throttle and avoid pushing RPM beyond 6500 on the next sector.`
    };
  }

  if (q.includes('recommend') || q.includes('advice') || q.includes('optimi')) {
    return {
      answer: `Telemetry indicates a ${risk} risk level. I recommend checking engine temperature and tire pressure before the next run. Maintain smooth throttle to preserve fuel and battery.`
    };
  }

  return {
    answer: `I can help analyze speed, RPM, oil, battery, tires, fuel, and lap telemetry. Try asking "What is the current status?" or "How should I adjust the setup?"`
  };
}

app.get('/api/telemetry', (req, res) => {
  res.json({
    telemetry,
    risk: getRiskLevel(telemetry)
  });
});

app.post('/api/agent', (req, res) => {
  const question = typeof req.body.question === 'string' ? req.body.question : '';
  const answer = buildAgentResponse(question, telemetry);
  res.json(answer);
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

setInterval(updateTelemetry, 1200);

app.listen(port, () => {
  console.log(`Porsche AI Cockpit running at http://localhost:${port}`);
});
