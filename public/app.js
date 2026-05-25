const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d');

const state = {
  isRunning: false,
  lightIntensity: 50,
  protonGradient: 0,
  membranePotential: 0,
  lumenPH: 7.0,
  stromaPH: 7.5,
  protonConcentration: 0,
  atpSynthaseActivity: 0,
  totalProtonsPumped: 0,
  totalProtonsLeaked: 0,
  kokState: 0,
  cycleCount: 0,
  oxygenProduced: 0,
  electronFlow: 0,
  electronPoolSize: 0,
  plastoquinonePool: 4,
  plastoquinoneReduced: 0,
  score: 0,
  efficiency: 0,
  lastRecordTime: 0,
  photons: [],
  electrons: [],
  oxygenBubbles: [],
  protons: [],
  waterMolecules: [],
  atpParticles: [],
  animationTime: 0,
  transitionProgress: 0,
  isTransitioning: false,
  nextState: 0,
  energyConservation: 0,
  atpProduced: 0
};

const config = {
  psiiX: 450,
  psiiY: 300,
  psiiWidth: 280,
  psiiHeight: 400,
  mnClusterX: 450,
  mnClusterY: 200,
  lumenY: 480,
  stromaY: 120,
  maxProtonGradient: 100,
  protonPumpPerElectron: 1,
  protonPumpPerWater: 4,
  atpSynthaseMaxRate: 0.5,
  passiveLeakRate: 0.02,
  gradientInhibitionThreshold: 60,
  gradientInhibitionMax: 95,
  electronTransferPerPhoton: 0.3,
  pqPoolSize: 4,
  protonsPerATP: 4
};

const kokColors = [
  '#81c784',
  '#aed581',
  '#ffb74d',
  '#ff8a65',
  '#e57373'
];

function init() {
  loadParams();
  setupEventListeners();
  initWaterMolecules();
  updateUI();
  animate();
}

function loadParams() {
  fetch('/api/params')
    .then(res => res.json())
    .then(params => {
      state.lightIntensity = params.lightIntensity || 50;
      document.getElementById('lightSlider').value = state.lightIntensity;
      document.getElementById('lightValue').textContent = state.lightIntensity + '%';
      updateGradientDisplay();
    })
    .catch(() => {});
}

function saveParams() {
  fetch('/api/params', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lightIntensity: state.lightIntensity,
      protonGradient: Math.round(state.protonGradient)
    })
  }).catch(() => {});
}

function saveRecord() {
  if (state.cycleCount === 0) return;
  
  const recordData = {
    cycleCount: state.cycleCount,
    oxygenProduced: state.oxygenProduced,
    score: state.score,
    lightIntensity: state.lightIntensity,
    protonGradient: Math.round(state.protonGradient),
    efficiency: state.efficiency,
    kokState: state.kokState,
    isTransitioning: state.isTransitioning,
    membranePotential: state.membranePotential.toFixed(2),
    lumenPH: state.lumenPH.toFixed(2),
    stromaPH: state.stromaPH.toFixed(2),
    atpProduced: Math.floor(state.atpProduced),
    energyConservation: state.energyConservation.toFixed(2),
    totalProtonsPumped: Math.floor(state.totalProtonsPumped),
    totalProtonsLeaked: Math.floor(state.totalProtonsLeaked),
    electronFlow: state.electronFlow,
    plastoquinoneReduced: state.plastoquinoneReduced.toFixed(2),
    atpSynthaseActivity: state.atpSynthaseActivity.toFixed(3)
  };
  
  if (state.lightIntensity === 0) {
    recordData.darkAdapted = true;
    recordData.darkCycleCount = 0;
    recordData.darkOxygenProduced = 0;
  }
  
  fetch('/api/records', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(recordData)
  }).catch(err => {
    console.warn('Failed to save record:', err.message);
  });
}

function setupEventListeners() {
  document.getElementById('lightSlider').addEventListener('input', (e) => {
    state.lightIntensity = parseInt(e.target.value);
    document.getElementById('lightValue').textContent = state.lightIntensity + '%';
    saveParams();
  });

  document.getElementById('startBtn').addEventListener('click', () => {
    if (!state.isRunning) {
      state.isRunning = true;
      state.lastRecordTime = Date.now();
    }
  });

  document.getElementById('pauseBtn').addEventListener('click', () => {
    state.isRunning = false;
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    resetSimulation();
  });

  document.getElementById('loadRecordsBtn').addEventListener('click', loadRecords);
  document.getElementById('clearRecordsBtn').addEventListener('click', clearRecords);
}

function resetSimulation() {
  state.isRunning = false;
  state.kokState = 0;
  state.cycleCount = 0;
  state.oxygenProduced = 0;
  state.electronFlow = 0;
  state.electronPoolSize = 0;
  state.plastoquinoneReduced = 0;
  state.score = 0;
  state.efficiency = 0;
  state.protonGradient = 0;
  state.membranePotential = 0;
  state.lumenPH = 7.0;
  state.stromaPH = 7.5;
  state.protonConcentration = 0;
  state.atpSynthaseActivity = 0;
  state.totalProtonsPumped = 0;
  state.totalProtonsLeaked = 0;
  state.atpProduced = 0;
  state.energyConservation = 0;
  state.photons = [];
  state.electrons = [];
  state.oxygenBubbles = [];
  state.protons = [];
  state.atpParticles = [];
  state.isTransitioning = false;
  state.transitionProgress = 0;
  initWaterMolecules();
  updateUI();
  updateGradientDisplay();
}

function initWaterMolecules() {
  state.waterMolecules = [];
  for (let i = 0; i < 6; i++) {
    state.waterMolecules.push({
      x: 150 + Math.random() * 100,
      y: config.lumenY - 30 - Math.random() * 40,
      targetX: config.mnClusterX - 80 + Math.random() * 40,
      targetY: config.mnClusterY + 30 + Math.random() * 20,
      active: true,
      progress: 0,
      consumed: false
    });
  }
}

function loadRecords() {
  fetch('/api/records')
    .then(res => res.json())
    .then(response => {
      const records = response.data || response;
      const container = document.getElementById('recordsContainer');
      if (!records || records.length === 0) {
        container.innerHTML = '<p class="no-records">暂无记录</p>';
        return;
      }
      const subscript = ['₀', '₁', '₂', '₃', '₄'];
      const html = records.slice().reverse().map(record => {
        const kokStateLabel = record.kokState !== undefined 
          ? `S${subscript[record.kokState] || '?'}${record.isTransitioning ? '*' : ''}`
          : '-';
        const darkTag = record.darkAdapted ? '<span class="dark-tag">暗</span>' : '';
        return `
        <div class="record-item">
          <div class="record-field">
            <span class="record-field-label">循环</span>
            <span class="record-field-value">${record.cycleCount} ${darkTag}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">O₂产量</span>
            <span class="record-field-value highlight">${record.oxygenProduced}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">锰簇S态</span>
            <span class="record-field-value highlight">${kokStateLabel}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">质子梯度</span>
            <span class="record-field-value">${record.protonGradient}%</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">腔pH</span>
            <span class="record-field-value">${record.lumenPH || '-'}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">ATP</span>
            <span class="record-field-value">${record.atpProduced || 0}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">电子传递</span>
            <span class="record-field-value">${record.electronFlow || '-'}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">质子泵送</span>
            <span class="record-field-value">${record.totalProtonsPumped || '-'}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">得分</span>
            <span class="record-field-value">${record.score}</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">光照</span>
            <span class="record-field-value">${record.lightIntensity}%</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">效率</span>
            <span class="record-field-value highlight">${record.efficiency}%</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">能量守恒</span>
            <span class="record-field-value">${record.energyConservation || '-'}%</span>
          </div>
          <div class="record-field">
            <span class="record-field-label">时间</span>
            <span class="record-field-value">${new Date(record.timestamp).toLocaleTimeString()}</span>
          </div>
        </div>
      `}).join('');
      container.innerHTML = html;
    })
    .catch(() => {
      document.getElementById('recordsContainer').innerHTML = '<p class="no-records">加载失败</p>';
    });
}

function clearRecords() {
  if (confirm('确定要清空所有记录吗？')) {
    fetch('/api/records', { method: 'DELETE' })
      .then(() => {
        document.getElementById('recordsContainer').innerHTML = '<p class="no-records">记录已清空</p>';
      })
      .catch(() => {});
  }
}

function updateGradientDisplay() {
  const gradientSlider = document.getElementById('gradientSlider');
  gradientSlider.disabled = true;
  gradientSlider.value = Math.round(state.protonGradient);
  document.getElementById('gradientValue').textContent = Math.round(state.protonGradient) + '%';
  
  const gradientLabel = document.querySelector('label[for="gradientSlider"] span:first-child');
  if (gradientLabel) {
    gradientLabel.textContent = '质子梯度(动态)';
  }
}

function updateUI() {
  document.getElementById('cycleCount').textContent = state.cycleCount;
  document.getElementById('oxygenCount').textContent = state.oxygenProduced;
  document.getElementById('electronFlow').textContent = state.electronFlow;
  document.getElementById('atpCount').textContent = Math.floor(state.atpProduced);
  document.getElementById('protonsPumped').textContent = Math.floor(state.totalProtonsPumped);
  document.getElementById('score').textContent = state.score;
  document.getElementById('efficiency').textContent = state.efficiency + '%';
  document.getElementById('kokState').textContent = 'S' + ['₀', '₁', '₂', '₃', '₄'][state.kokState];
  
  const mpPercent = Math.min(100, state.membranePotential * 20);
  document.getElementById('membranePotentialBar').style.width = mpPercent + '%';
  document.getElementById('membranePotentialValue').textContent = state.membranePotential.toFixed(2);
  
  const lumenEl = document.getElementById('lumenPH');
  lumenEl.textContent = state.lumenPH.toFixed(2);
  lumenEl.className = 'energy-value ' + (state.lumenPH < 6.5 ? 'acidic' : state.lumenPH > 7.2 ? 'neutral' : 'neutral');
  
  const stromaEl = document.getElementById('stromaPH');
  stromaEl.textContent = state.stromaPH.toFixed(2);
  stromaEl.className = 'energy-value ' + (state.stromaPH > 7.8 ? 'alkaline' : 'neutral');
  
  const atpActivityPercent = Math.min(100, state.atpSynthaseActivity / config.atpSynthaseMaxRate * 100);
  document.getElementById('atpActivityBar').style.width = atpActivityPercent + '%';
  document.getElementById('atpActivityValue').textContent = Math.round(atpActivityPercent) + '%';
  
  document.getElementById('energyConservation').textContent = state.energyConservation.toFixed(1) + '%';
  
  updateGradientDisplay();

  document.querySelectorAll('.kok-state').forEach(el => {
    el.classList.remove('active');
    if (parseInt(el.dataset.state) === state.kokState) {
      el.classList.add('active');
    }
  });
}

function calculateEfficiency() {
  const lightFactor = state.lightIntensity / 100;
  const gradientUtilization = state.protonGradient > 0 
    ? Math.min(1, state.atpSynthaseActivity / config.atpSynthaseMaxRate)
    : 0;
  
  const optimalGradient = 40;
  const gradientScore = Math.max(0, 1 - Math.abs(state.protonGradient - optimalGradient) / optimalGradient);
  
  const electronEfficiency = state.electronFlow > 0 
    ? Math.min(1, state.oxygenProduced * 4 / state.electronFlow)
    : 0;
  
  const energyConservation = state.protonGradient > 0 && state.totalProtonsPumped > 0
    ? (state.atpProduced * config.protonsPerATP / state.totalProtonsPumped * 100)
    : 0;
  state.energyConservation = energyConservation;
  
  const efficiency = Math.round(
    lightFactor * 25 + 
    gradientUtilization * 25 + 
    gradientScore * 20 + 
    electronEfficiency * 15 +
    (energyConservation / 100) * 15
  );
  
  return Math.min(100, Math.max(0, efficiency));
}

function updateProtonDynamics() {
  if (state.plastoquinoneReduced > 0 && state.protonGradient < config.maxProtonGradient) {
    const protonsToPump = Math.min(state.plastoquinoneReduced * config.protonPumpPerElectron, 0.5);
    state.protonConcentration += protonsToPump;
    state.plastoquinoneReduced -= protonsToPump / config.protonPumpPerElectron;
    state.totalProtonsPumped += protonsToPump;
    
    for (let i = 0; i < Math.floor(protonsToPump * 5); i++) {
      if (state.protons.length < 50) {
        state.protons.push({
          x: config.psiiX + (Math.random() - 0.5) * 60,
          y: config.psiiY + 80,
          targetY: config.lumenY - 20,
          speed: 1 + Math.random() * 0.5,
          delay: i * 2
        });
      }
    }
  }

  state.protonGradient = Math.min(100, state.protonConcentration);
  state.membranePotential = state.protonGradient * 0.03;
  
  const deltaPH = (state.protonGradient / 100) * 2.5;
  state.lumenPH = Math.max(5.5, 7.5 - deltaPH);
  state.stromaPH = Math.min(8.0, 7.5 + deltaPH * 0.3);

  if (state.protonGradient > 30) {
    const atpRate = Math.min(
      config.atpSynthaseMaxRate,
      (state.protonGradient - 30) / 70 * config.atpSynthaseMaxRate
    );
    const protonsConsumed = atpRate * 0.1;
    
    if (state.protonConcentration >= protonsConsumed) {
      state.protonConcentration -= protonsConsumed;
      state.totalProtonsLeaked += protonsConsumed;
      state.atpSynthaseActivity = atpRate;
      state.atpProduced += protonsConsumed / config.protonsPerATP;
      
      if (Math.random() < 0.3 && state.atpParticles.length < 10) {
        state.atpParticles.push({
          x: config.psiiX - 120,
          y: config.stromaY + 30,
          life: 60
        });
      }
    }
  } else {
    state.atpSynthaseActivity = 0;
  }

  const passiveLeak = state.protonConcentration * config.passiveLeakRate * 0.01;
  state.protonConcentration -= passiveLeak;
  state.totalProtonsLeaked += passiveLeak;

  state.protonConcentration = Math.max(0, state.protonConcentration);
}

function simulate() {
  if (!state.isRunning) return;

  state.animationTime += 1;

  if (state.lightIntensity === 0) {
    updateProtonDynamics();
    state.efficiency = 0;
    updateUI();
    return;
  }

  if (state.lightIntensity > 0 && Math.random() < state.lightIntensity / 500) {
    emitPhoton();
  }

  updatePhotons();
  updateElectrons();
  updateOxygenBubbles();
  updateProtons();
  updateWaterMolecules();
  updateATPParticles();

  updateProtonDynamics();

  if (state.lightIntensity > 0 && !state.isTransitioning) {
    const lightFactor = state.lightIntensity / 100;
    
    let gradientFactor;
    if (state.protonGradient < config.gradientInhibitionThreshold) {
      gradientFactor = 1.0;
    } else if (state.protonGradient < config.gradientInhibitionMax) {
      gradientFactor = 1.0 - (state.protonGradient - config.gradientInhibitionThreshold) / 
        (config.gradientInhibitionMax - config.gradientInhibitionThreshold) * 0.85;
    } else {
      gradientFactor = 0.1;
    }
    
    const pqFactor = state.plastoquinoneReduced < config.pqPoolSize 
      ? 1 - state.plastoquinoneReduced / config.pqPoolSize * 0.5
      : 0.3;
    
    const transitionChance = lightFactor * gradientFactor * pqFactor;
    if (Math.random() < transitionChance * 0.025) {
      startKokTransition();
    }
  }

  if (state.isTransitioning) {
    const transitionSpeed = state.lightIntensity > 0 ? 0.03 : 0;
    state.transitionProgress += transitionSpeed;
    if (state.transitionProgress >= 1) {
      completeKokTransition();
    }
  }

  state.efficiency = calculateEfficiency();

  if (Date.now() - state.lastRecordTime > 5000 && state.cycleCount > 0) {
    saveRecord();
    state.lastRecordTime = Date.now();
  }

  updateUI();
}

function emitPhoton() {
  state.photons.push({
    x: 100 + Math.random() * 700,
    y: 50,
    targetY: config.psiiY - 150,
    speed: 3 + Math.random() * 2,
    active: true
  });
}

function updatePhotons() {
  state.photons = state.photons.filter(photon => {
    photon.y += photon.speed;
    if (photon.y >= photon.targetY && photon.active) {
      photon.active = false;
      if (!state.isTransitioning && state.lightIntensity > 0) {
        if (Math.random() < config.electronTransferPerPhoton) {
          emitElectron();
        }
      }
      return false;
    }
    return photon.y < 600;
  });
}

function emitElectron() {
  state.electrons.push({
    x: config.mnClusterX,
    y: config.mnClusterY,
    targetX: config.psiiX + 100,
    targetY: config.stromaY + 20,
    progress: 0,
    speed: 0.015,
    delivered: false
  });
  state.electronFlow++;
}

function updateElectrons() {
  state.electrons = state.electrons.filter(e => {
    e.progress += e.speed;
    e.x = config.mnClusterX + (e.targetX - config.mnClusterX) * e.progress;
    e.y = config.mnClusterY + (e.targetY - config.mnClusterY) * e.progress + Math.sin(e.progress * Math.PI * 4) * 15;
    
    if (e.progress >= 0.7 && !e.delivered) {
      e.delivered = true;
      if (state.plastoquinoneReduced < config.pqPoolSize) {
        state.plastoquinoneReduced += 0.25;
        state.electronPoolSize += 0.25;
      }
    }
    
    return e.progress < 1;
  });
}

function updateATPParticles() {
  state.atpParticles = state.atpParticles.filter(p => {
    p.y -= 0.5;
    p.life--;
    return p.life > 0 && p.y > 20;
  });
}

function startKokTransition() {
  state.isTransitioning = true;
  state.transitionProgress = 0;
  state.nextState = (state.kokState + 1) % 5;
}

function completeKokTransition() {
  state.isTransitioning = false;
  state.kokState = state.nextState;
  state.transitionProgress = 0;

  if (state.kokState === 0) {
    state.cycleCount++;
    state.oxygenProduced++;
    releaseOxygen();
    releaseProtons();
    consumeWater();
    
    const cycleScore = Math.round(
      state.efficiency * 10 + 
      (state.protonGradient > 30 && state.protonGradient < 70 ? 50 : 0)
    );
    state.score += cycleScore;
  }
}

function releaseOxygen() {
  for (let i = 0; i < 2; i++) {
    state.oxygenBubbles.push({
      x: config.mnClusterX + (Math.random() - 0.5) * 30,
      y: config.mnClusterY + 20,
      speed: 0.8 + Math.random() * 0.5,
      size: 8 + Math.random() * 6,
      wobble: Math.random() * Math.PI * 2
    });
  }
}

function updateOxygenBubbles() {
  state.oxygenBubbles = state.oxygenBubbles.filter(o => {
    o.y -= o.speed;
    o.wobble += 0.1;
    o.x += Math.sin(o.wobble) * 0.5;
    return o.y > 20;
  });
}

function releaseProtons() {
  state.plastoquinoneReduced = Math.min(config.pqPoolSize, state.plastoquinoneReduced + 1);
}

function updateProtons() {
  state.protons = state.protons.filter(p => {
    if (p.delay > 0) {
      p.delay--;
      return true;
    }
    p.y += p.speed;
    return p.y < p.targetY;
  });
}

function consumeWater() {
  const active = state.waterMolecules.filter(w => w.active && !w.consumed);
  if (active.length >= 2) {
    active[0].consumed = true;
    active[1].consumed = true;
  }
  const remaining = state.waterMolecules.filter(w => !w.consumed);
  while (remaining.length < 6) {
    remaining.push({
      x: 150 + Math.random() * 100,
      y: config.lumenY - 30 - Math.random() * 40,
      targetX: config.mnClusterX - 80 + Math.random() * 40,
      targetY: config.mnClusterY + 30 + Math.random() * 20,
      active: true,
      progress: 0,
      consumed: false
    });
  }
  state.waterMolecules = remaining;
}

function updateWaterMolecules() {
  state.waterMolecules.forEach(w => {
    if (w.consumed) return;
    const dist = Math.hypot(w.targetX - w.x, w.targetY - w.y);
    if (dist > 5) {
      w.x += (w.targetX - w.x) * 0.01;
      w.y += (w.targetY - w.y) * 0.01;
    }
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawMembrane();
  drawATPSynthase();
  drawWaterMolecules();
  drawPSII();
  drawElectronTransportChain();
  drawMnCluster();
  drawPhotons();
  drawElectrons();
  drawProtons();
  drawOxygenBubbles();
  drawATPParticles();
  drawLabels();
  drawEnergyStatus();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#0d1f15');
  gradient.addColorStop(0.3, '#1a3a2a');
  gradient.addColorStop(0.7, '#1a3a2a');
  gradient.addColorStop(1, '#0d1f15');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (state.lightIntensity > 0) {
    ctx.globalAlpha = state.lightIntensity / 300;
    for (let i = 0; i < 8; i++) {
      const x = 100 + i * 100 + Math.sin(state.animationTime * 0.02 + i) * 10;
      const grad = ctx.createLinearGradient(x, 0, x, 200);
      grad.addColorStop(0, 'rgba(255, 235, 59, 0)');
      grad.addColorStop(0.5, 'rgba(255, 235, 59, 0.3)');
      grad.addColorStop(1, 'rgba(255, 235, 59, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 15, 0, 30, 250);
    }
    ctx.globalAlpha = 1;
  }
}

function drawMembrane() {
  ctx.fillStyle = 'rgba(100, 81, 150, 0.6)';
  ctx.fillRect(0, config.stromaY + 50, canvas.width, 8);
  ctx.fillRect(0, config.lumenY - 50, canvas.width, 8);

  for (let i = 0; i < canvas.width; i += 12) {
    ctx.fillStyle = 'rgba(156, 136, 210, 0.4)';
    ctx.fillRect(i, config.stromaY + 52, 6, 4);
    ctx.fillRect(i, config.lumenY - 52, 6, 4);
  }

  ctx.font = '12px Segoe UI';
  ctx.fillStyle = '#a5d6a7';
  ctx.textAlign = 'left';
  ctx.fillText('基质 (Stroma)', 20, config.stromaY + 35);
  ctx.fillText('类囊体腔 (Lumen)', 20, config.lumenY + 35);
}

function drawATPSynthase() {
  const x = config.psiiX - 130;
  const y = config.psiiY;

  ctx.save();
  ctx.shadowColor = 'rgba(255, 193, 7, 0.4)';
  ctx.shadowBlur = 15;

  ctx.fillStyle = 'rgba(255, 152, 0, 0.8)';
  ctx.beginPath();
  ctx.roundRect(x - 25, y - 60, 50, 40, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 193, 7, 0.8)';
  ctx.fillRect(x - 8, y - 20, 16, 60);

  ctx.fillStyle = 'rgba(255, 152, 0, 0.8)';
  ctx.beginPath();
  ctx.arc(x, y + 50, 25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 235, 59, 0.6)';
  const rotation = state.animationTime * 0.02 * (state.atpSynthaseActivity / config.atpSynthaseMaxRate);
  for (let i = 0; i < 6; i++) {
    const angle = rotation + i * Math.PI / 3;
    ctx.beginPath();
    ctx.arc(
      x + Math.cos(angle) * 18,
      y + 50 + Math.sin(angle) * 18,
      5, 0, Math.PI * 2
    );
    ctx.fill();
  }

  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 10px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('ATP合酶', x, y - 70);

  ctx.restore();
}

function drawPSII() {
  const x = config.psiiX - config.psiiWidth / 2;
  const y = config.psiiY - config.psiiHeight / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(129, 199, 132, 0.3)';
  ctx.shadowBlur = 20;

  ctx.fillStyle = 'rgba(46, 125, 50, 0.8)';
  ctx.beginPath();
  ctx.roundRect(x, y + 80, config.psiiWidth, config.psiiHeight - 160, 20);
  ctx.fill();

  ctx.fillStyle = 'rgba(76, 175, 80, 0.6)';
  ctx.beginPath();
  ctx.roundRect(x - 20, y + 60, 40, 80, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + config.psiiWidth - 20, y + 60, 40, 80, 10);
  ctx.fill();

  ctx.fillStyle = 'rgba(200, 230, 201, 0.5)';
  for (let i = 0; i < 6; i++) {
    const px = x + 30 + i * 40;
    ctx.beginPath();
    ctx.ellipse(px, y + 150, 8, 15, Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255, 193, 7, 0.6)';
  ctx.beginPath();
  ctx.arc(config.psiiX - 60, y + 180, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(config.psiiX + 60, y + 180, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(33, 33, 33, 0.7)';
  ctx.fillRect(x + 20, y + config.psiiHeight - 100, config.psiiWidth - 40, 60);

  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 14px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('PS II', config.psiiX, y + 40);

  ctx.restore();
}

function drawElectronTransportChain() {
  const startX = config.mnClusterX;
  const startY = config.mnClusterY;
  const endX = config.psiiX + 100;
  const endY = config.stromaY + 50;

  ctx.save();
  ctx.strokeStyle = 'rgba(66, 165, 245, 0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(
    startX + 50, startY - 20,
    endX - 30, endY + 30,
    endX, endY
  );
  ctx.stroke();
  ctx.setLineDash([]);

  const pqX = (startX + endX) / 2;
  const pqY = (startY + endY) / 2 + 20;
  
  for (let i = 0; i < config.pqPoolSize; i++) {
    const offset = (i - config.pqPoolSize / 2) * 15;
    const isReduced = i < state.plastoquinoneReduced;
    
    ctx.fillStyle = isReduced ? 'rgba(76, 175, 80, 0.8)' : 'rgba(158, 158, 158, 0.5)';
    ctx.beginPath();
    ctx.ellipse(pqX + offset, pqY, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    
    if (isReduced) {
      ctx.shadowColor = 'rgba(76, 175, 80, 0.8)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(pqX + offset, pqY, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  ctx.fillStyle = '#a5d6a7';
  ctx.font = '10px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('PQ库', pqX, pqY - 15);

  ctx.restore();
}

function drawMnCluster() {
  const x = config.mnClusterX;
  const y = config.mnClusterY;
  const currentColor = kokColors[state.kokState];
  const nextColor = kokColors[state.nextState];

  let displayColor = currentColor;
  let scale = 1;

  if (state.isTransitioning) {
    const t = state.transitionProgress;
    displayColor = interpolateColor(currentColor, nextColor, t);
    scale = 1 + Math.sin(t * Math.PI) * 0.2;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.shadowColor = displayColor;
  ctx.shadowBlur = 25;

  const mnPositions = [
    [-15, -10], [5, -12], [15, 8], [-5, 10]
  ];

  mnPositions.forEach((pos, i) => {
    ctx.fillStyle = displayColor;
    ctx.beginPath();
    ctx.arc(pos[0], pos[1], 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Mn', pos[0], pos[1] + 3);
  });

  ctx.fillStyle = '#ef5350';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#66bb6a';
  ctx.font = 'bold 10px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('O', 0, 3);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i < mnPositions.length; i++) {
    for (let j = i + 1; j < mnPositions.length; j++) {
      const dist = Math.hypot(
        mnPositions[i][0] - mnPositions[j][0],
        mnPositions[i][1] - mnPositions[j][1]
      );
      if (dist < 30) {
        ctx.beginPath();
        ctx.moveTo(mnPositions[i][0], mnPositions[i][1]);
        ctx.lineTo(mnPositions[j][0], mnPositions[j][1]);
        ctx.stroke();
      }
    }
  }

  ctx.restore();

  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 12px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('Mn₄CaO₅', x, y + 50);
}

function drawWaterMolecules() {
  state.waterMolecules.forEach(w => {
    if (w.consumed) return;

    ctx.save();
    ctx.translate(w.x, w.y);

    ctx.fillStyle = '#42a5f5';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e3f2fd';
    ctx.beginPath();
    ctx.arc(-6, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(6, -5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

function drawPhotons() {
  state.photons.forEach(p => {
    ctx.save();
    ctx.globalAlpha = 0.8;

    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20);
    grad.addColorStop(0, 'rgba(255, 235, 59, 0.8)');
    grad.addColorStop(0.5, 'rgba(255, 193, 7, 0.4)');
    grad.addColorStop(1, 'rgba(255, 193, 7, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

function drawElectrons() {
  state.electrons.forEach(e => {
    ctx.save();

    const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 15);
    grad.addColorStop(0, 'rgba(66, 165, 245, 1)');
    grad.addColorStop(0.5, 'rgba(66, 165, 245, 0.5)');
    grad.addColorStop(1, 'rgba(66, 165, 245, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2196f3';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'white';
    ctx.font = 'bold 6px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('e⁻', e.x, e.y + 2);

    ctx.restore();
  });
}

function drawProtons() {
  state.protons.forEach(p => {
    if (p.delay > 0) return;

    ctx.save();

    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 12);
    grad.addColorStop(0, 'rgba(244, 67, 54, 0.8)');
    grad.addColorStop(0.5, 'rgba(244, 67, 54, 0.4)');
    grad.addColorStop(1, 'rgba(244, 67, 54, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f44336';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'white';
    ctx.font = 'bold 6px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('H⁺', p.x, p.y + 2);

    ctx.restore();
  });
}

function drawOxygenBubbles() {
  state.oxygenBubbles.forEach(o => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, o.y / 100);

    const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.size);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    grad.addColorStop(0.7, 'rgba(200, 230, 201, 0.6)');
    grad.addColorStop(1, 'rgba(129, 199, 132, 0.3)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(o.x - o.size * 0.3, o.y - o.size * 0.3, o.size * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2e7d32';
    ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('O₂', o.x, o.y + 3);

    ctx.restore();
  });
}

function drawATPParticles() {
  state.atpParticles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 60);
    
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
    grad.addColorStop(0, 'rgba(255, 193, 7, 1)');
    grad.addColorStop(0.5, 'rgba(255, 152, 0, 0.5)');
    grad.addColorStop(1, 'rgba(255, 152, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 7px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('ATP', p.x, p.y + 2);
    
    ctx.restore();
  });
}

function drawLabels() {
  ctx.font = '11px Segoe UI';
  ctx.fillStyle = '#a5d6a7';
  ctx.textAlign = 'center';

  ctx.fillText('2 H₂O', config.mnClusterX - 100, config.mnClusterY + 40);
  ctx.fillText('→', config.mnClusterX - 60, config.mnClusterY + 40);

  ctx.fillText('O₂ ↑', config.mnClusterX + 100, config.mnClusterY - 30);
  ctx.fillText('4 e⁻ →', config.mnClusterX + 80, config.mnClusterY + 10);

  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 12px Segoe UI';
  ctx.fillText('光', config.psiiX, config.stromaY + 20);
}

function drawEnergyStatus() {
  const barX = 750;
  const barY = 150;
  const barWidth = 20;
  const barHeight = 150;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(barX - 5, barY - 5, barWidth + 10, barHeight + 30);

  const gradientHeight = (state.protonGradient / 100) * barHeight;
  const gradient = ctx.createLinearGradient(barX, barY + barHeight, barX, barY);
  gradient.addColorStop(0, 'rgba(76, 175, 80, 0.3)');
  gradient.addColorStop(0.5, 'rgba(255, 193, 7, 0.5)');
  gradient.addColorStop(1, 'rgba(244, 67, 54, 0.7)');
  ctx.fillStyle = gradient;
  ctx.fillRect(barX, barY + barHeight - gradientHeight, barWidth, gradientHeight);

  ctx.strokeStyle = '#a5d6a7';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barWidth, barHeight);

  ctx.fillStyle = '#a5d6a7';
  ctx.font = '11px Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText('ΔpH', barX + barWidth / 2, barY - 10);
  
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(state.lumenPH.toFixed(1), barX - 30, barY + barHeight + 15);
  ctx.fillText(state.stromaPH.toFixed(1), barX + barWidth + 30, barY + 15);
  
  ctx.fillStyle = '#a5d6a7';
  ctx.font = '10px Segoe UI';
  ctx.fillText('腔pH', barX - 30, barY + barHeight + 28);
  ctx.fillText('基质pH', barX + barWidth + 30, barY + barHeight + 28);

  ctx.fillStyle = 'rgba(255, 193, 7, 0.8)';
  ctx.fillRect(barX - 5, barY + barHeight + 45, barWidth + 10, 8);
  ctx.fillStyle = '#ffd54f';
  ctx.font = '10px Segoe UI';
  ctx.fillText('ATP: ' + Math.floor(state.atpProduced), barX + barWidth / 2, barY + barHeight + 70);

  const inhibitionWarning = state.protonGradient > 70;
  if (inhibitionWarning) {
    ctx.fillStyle = 'rgba(244, 67, 54, 0.8)';
    ctx.font = 'bold 11px Segoe UI';
    ctx.fillText('⚠ 产物抑制', barX + barWidth / 2, barY + barHeight + 90);
  }
}

function interpolateColor(color1, color2, t) {
  const r1 = parseInt(color1.slice(1, 3), 16);
  const g1 = parseInt(color1.slice(3, 5), 16);
  const b1 = parseInt(color1.slice(5, 7), 16);
  const r2 = parseInt(color2.slice(1, 3), 16);
  const g2 = parseInt(color2.slice(3, 5), 16);
  const b2 = parseInt(color2.slice(5, 7), 16);

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);

  return `rgb(${r}, ${g}, ${b})`;
}

function animate() {
  simulate();
  draw();
  requestAnimationFrame(animate);
}

window.addEventListener('load', init);
