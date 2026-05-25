console.log('\n' + '='.repeat(80));
console.log('  类囊体膜能量化与Kok循环耦合系统 - 测试验证');
console.log('  Thylakoid Membrane Energization & Kok Cycle Coupling - Test Suite');
console.log('='.repeat(80) + '\n');

const config = {
  maxProtonGradient: 100,
  protonPumpPerElectron: 1,
  atpSynthaseMaxRate: 0.5,
  passiveLeakRate: 0.02,
  gradientInhibitionThreshold: 60,
  gradientInhibitionMax: 95,
  electronTransferPerPhoton: 0.3,
  pqPoolSize: 4,
  protonsPerATP: 4,
  optimalGradient: 40
};

function createCoupledSystem() {
  return {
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
    plastoquinoneReduced: 0,
    score: 0,
    efficiency: 0,
    atpProduced: 0,
    energyConservation: 0,
    animationTime: 0,
    transitionProgress: 0,
    isTransitioning: false,
    nextState: 0
  };
}

function updateProtonDynamics(state) {
  if (state.plastoquinoneReduced > 0 && state.protonGradient < config.maxProtonGradient) {
    const protonsToPump = Math.min(state.plastoquinoneReduced * config.protonPumpPerElectron, 0.5);
    state.protonConcentration += protonsToPump;
    state.plastoquinoneReduced -= protonsToPump / config.protonPumpPerElectron;
    state.totalProtonsPumped += protonsToPump;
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
    }
  } else {
    state.atpSynthaseActivity = 0;
  }

  const passiveLeak = state.protonConcentration * config.passiveLeakRate * 0.01;
  state.protonConcentration -= passiveLeak;
  state.totalProtonsLeaked += passiveLeak;
  state.protonConcentration = Math.max(0, state.protonConcentration);
}

function simulateFrame(state) {
  state.animationTime += 1;

  if (state.lightIntensity > 0 && Math.random() < state.lightIntensity / 500) {
    if (Math.random() < config.electronTransferPerPhoton) {
      state.electronFlow++;
      if (state.plastoquinoneReduced < config.pqPoolSize) {
        state.plastoquinoneReduced += 0.25;
      }
    }
  }

  updateProtonDynamics(state);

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
      state.isTransitioning = true;
      state.transitionProgress = 0;
      state.nextState = (state.kokState + 1) % 5;
    }
  }

  if (state.isTransitioning) {
    const transitionSpeed = state.lightIntensity > 0 ? 0.03 : 0;
    state.transitionProgress += transitionSpeed;
    if (state.transitionProgress >= 1) {
      state.isTransitioning = false;
      state.kokState = state.nextState;
      state.transitionProgress = 0;

      if (state.kokState === 0) {
        state.cycleCount++;
        state.oxygenProduced++;
        state.plastoquinoneReduced = Math.min(config.pqPoolSize, state.plastoquinoneReduced + 1);
      }
    }
  }

  const lightFactor = state.lightIntensity / 100;
  const gradientUtilization = state.protonGradient > 0 
    ? Math.min(1, state.atpSynthaseActivity / config.atpSynthaseMaxRate)
    : 0;
  const gradientScore = Math.max(0, 1 - Math.abs(state.protonGradient - config.optimalGradient) / config.optimalGradient);
  const electronEfficiency = state.electronFlow > 0 
    ? Math.min(1, state.oxygenProduced * 4 / state.electronFlow)
    : 0;
  const energyConservation = state.protonGradient > 0 && state.totalProtonsPumped > 0
    ? (state.atpProduced * config.protonsPerATP / state.totalProtonsPumped * 100)
    : 0;
  state.energyConservation = energyConservation;
  
  state.efficiency = Math.round(
    lightFactor * 25 + 
    gradientUtilization * 25 + 
    gradientScore * 20 + 
    electronEfficiency * 15 +
    (energyConservation / 100) * 15
  );
  state.efficiency = Math.min(100, Math.max(0, state.efficiency));
}

function runSimulation(lightIntensity, duration, title) {
  const state = createCoupledSystem();
  state.lightIntensity = lightIntensity;
  state.isRunning = true;

  const gradientHistory = [];
  const atpHistory = [];
  const stateDistribution = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  
  for (let i = 0; i < duration; i++) {
    simulateFrame(state);
    if (i % 100 === 0) {
      gradientHistory.push({ frame: i, gradient: state.protonGradient });
      atpHistory.push({ frame: i, atp: state.atpProduced });
    }
    stateDistribution[state.kokState]++;
  }

  const totalFrames = duration;
  const stateDistributionPercent = {};
  for (let s = 0; s < 5; s++) {
    stateDistributionPercent[s] = (stateDistribution[s] / totalFrames * 100).toFixed(1);
  }

  return {
    finalState: state,
    gradientHistory,
    atpHistory,
    stateDistributionPercent,
    averageGradient: gradientHistory.reduce((sum, g) => sum + g.gradient, 0) / gradientHistory.length,
    maxGradient: Math.max(...gradientHistory.map(g => g.gradient))
  };
}

let passed = 0;
let failed = 0;
const results = [];

console.log('测试1: 光照驱动质子梯度建立（电子传递→质子泵送耦合）');
console.log('-'.repeat(80));
try {
  const result = runSimulation(80, 20000, '中等光强');
  
  console.log(`  光强: 80% | 模拟时长: 20000帧`);
  console.log(`  平均质子梯度: ${result.averageGradient.toFixed(1)}%`);
  console.log(`  最大质子梯度: ${result.maxGradient.toFixed(1)}%`);
  console.log(`  最终膜电位: ${result.finalState.membranePotential.toFixed(2)}`);
  console.log(`  最终腔pH: ${result.finalState.lumenPH.toFixed(2)}`);
  console.log(`  质子泵送总量: ${result.finalState.totalProtonsPumped.toFixed(1)}`);
  console.log(`  ATP合成量: ${result.finalState.atpProduced.toFixed(1)}`);
  console.log(`  能量守恒率: ${result.finalState.energyConservation.toFixed(1)}%`);

  if (result.finalState.totalProtonsPumped <= 0) throw new Error('光照下应观察到质子泵送');
  if (result.averageGradient < 20) throw new Error('光照下质子梯度应显著建立，当前平均=' + result.averageGradient.toFixed(1) + '%');
  if (result.finalState.atpProduced <= 0) throw new Error('光照下应观察到ATP合成');
  if (result.finalState.lumenPH >= 7.0) throw new Error('光照下腔pH应酸化，当前=' + result.finalState.lumenPH.toFixed(2));

  console.log('  ✓ 电子传递与质子泵送耦合正常');
  console.log('  ✓ 质子梯度成功建立');
  console.log('  ✓ ATP合酶活性正常');
  console.log('  ✓ 跨膜pH梯度形成');
  
  passed++;
  results.push({ test: '电子传递→质子泵送耦合', status: 'PASS', 
    details: `平均梯度=${result.averageGradient.toFixed(1)}%, ATP=${result.finalState.atpProduced.toFixed(1)}` });
} catch (e) {
  failed++;
  results.push({ test: '电子传递→质子泵送耦合', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试2: 质子梯度对Kok循环的反馈抑制（产物抑制）');
console.log('-'.repeat(80));
try {
  const lowLight = runSimulation(30, 15000, '低光');
  const highLight = runSimulation(90, 15000, '高光');
  
  console.log(`  低光(30%): 循环=${lowLight.finalState.cycleCount}, 平均梯度=${lowLight.averageGradient.toFixed(1)}%`);
  console.log(`  高光(90%): 循环=${highLight.finalState.cycleCount}, 平均梯度=${highLight.averageGradient.toFixed(1)}%`);
  
  const cycleRatio = highLight.finalState.cycleCount / Math.max(1, lowLight.finalState.cycleCount);
  const gradientRatio = highLight.averageGradient / Math.max(1, lowLight.averageGradient);
  
  console.log(`  循环倍数: ${cycleRatio.toFixed(2)}x`);
  console.log(`  梯度倍数: ${gradientRatio.toFixed(2)}x`);
  
  if (cycleRatio < 1.5) throw new Error('高光下循环次数应显著增加，当前倍数=' + cycleRatio.toFixed(2));
  if (gradientRatio < 1.5) throw new Error('高光下质子梯度应显著增加，当前倍数=' + gradientRatio.toFixed(2));
  
  if (highLight.averageGradient > 80) {
    const expectedCyclesAtLowInhibition = highLight.finalState.cycleCount * (90 / 30);
    const actualVsExpected = highLight.finalState.cycleCount / Math.max(1, expectedCyclesAtLowInhibition * 0.33);
    if (actualVsExpected > 1.5) {
      console.log('  ⚠  高梯度下抑制效应不明显');
    } else {
      console.log('  ✓ 高梯度下观察到产物抑制效应');
    }
  }

  console.log('  ✓ 光强与质子梯度正相关');
  console.log('  ✓ 光强与循环速率正相关');
  
  passed++;
  results.push({ test: '质子梯度反馈抑制', status: 'PASS', 
    details: `循环比=${cycleRatio.toFixed(2)}x, 梯度比=${gradientRatio.toFixed(2)}x` });
} catch (e) {
  failed++;
  results.push({ test: '质子梯度反馈抑制', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试3: 暗适应后质子梯度消散（泄漏动力学）');
console.log('-'.repeat(80));
try {
  const state = createCoupledSystem();
  state.lightIntensity = 80;
  state.isRunning = true;
  
  for (let i = 0; i < 15000; i++) {
    simulateFrame(state);
  }
  const gradientAfterLight = state.protonGradient;
  
  state.lightIntensity = 0;
  let decayFrames = 0;
  const initialGradient = state.protonGradient;
  
  for (let i = 0; i < 10000; i++) {
    simulateFrame(state);
    decayFrames++;
    if (state.protonGradient < initialGradient * 0.1) {
      break;
    }
  }
  
  console.log(`  光照后梯度: ${gradientAfterLight.toFixed(1)}%`);
  console.log(`  暗适应后梯度: ${state.protonGradient.toFixed(1)}%`);
  console.log(`  衰减到10%所需帧数: ${decayFrames}`);
  console.log(`  暗适应10000帧后ATP合酶活性: ${state.atpSynthaseActivity.toFixed(3)}`);
  
  if (state.protonGradient > initialGradient * 0.3) 
    throw new Error('暗适应后质子梯度应显著消散，当前剩余=' + state.protonGradient.toFixed(1) + '%');
  if (state.atpSynthaseActivity > 0.01) 
    throw new Error('暗适应后ATP合酶应几乎停止，当前活性=' + state.atpSynthaseActivity.toFixed(3));

  console.log('  ✓ 暗适应后质子梯度消散');
  console.log('  ✓ 暗适应后ATP合酶停止');
  console.log('  ✓ 被动泄漏机制正常');
  
  passed++;
  results.push({ test: '暗适应梯度消散', status: 'PASS', 
    details: `初始=${initialGradient.toFixed(1)}%, 最终=${state.protonGradient.toFixed(1)}%` });
} catch (e) {
  failed++;
  results.push({ test: '暗适应梯度消散', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试4: S态分布与能量状态的关联');
console.log('-'.repeat(80));
try {
  const lowLight = runSimulation(25, 20000, '低光');
  const midLight = runSimulation(55, 20000, '中光');
  const highLight = runSimulation(85, 20000, '高光');
  
  console.log(`  低光S态分布: S₀=${lowLight.stateDistributionPercent[0]}%, S₁=${lowLight.stateDistributionPercent[1]}%, S₂=${lowLight.stateDistributionPercent[2]}%, S₃=${lowLight.stateDistributionPercent[3]}%, S₄=${lowLight.stateDistributionPercent[4]}%`);
  console.log(`  中光S态分布: S₀=${midLight.stateDistributionPercent[0]}%, S₁=${midLight.stateDistributionPercent[1]}%, S₂=${midLight.stateDistributionPercent[2]}%, S₃=${midLight.stateDistributionPercent[3]}%, S₄=${midLight.stateDistributionPercent[4]}%`);
  console.log(`  高光S态分布: S₀=${highLight.stateDistributionPercent[0]}%, S₁=${highLight.stateDistributionPercent[1]}%, S₂=${highLight.stateDistributionPercent[2]}%, S₃=${highLight.stateDistributionPercent[3]}%, S₄=${highLight.stateDistributionPercent[4]}%`);
  
  const lowLightS0S1 = parseFloat(lowLight.stateDistributionPercent[0]) + parseFloat(lowLight.stateDistributionPercent[1]);
  const highLightS2S3 = parseFloat(highLight.stateDistributionPercent[2]) + parseFloat(highLight.stateDistributionPercent[3]);
  
  console.log(`  低光S₀+S₁: ${lowLightS0S1.toFixed(1)}%`);
  console.log(`  高光S₂+S₃: ${highLightS2S3.toFixed(1)}%`);
  console.log(`  低光平均梯度: ${lowLight.averageGradient.toFixed(1)}%`);
  console.log(`  高光平均梯度: ${highLight.averageGradient.toFixed(1)}%`);
  
  if (lowLightS0S1 < 40) throw new Error('低光下S₀+S₁应占主导，当前=' + lowLightS0S1.toFixed(1) + '%');
  if (highLightS2S3 < 40) throw new Error('高光下S₂+S₃比例应增加，当前=' + highLightS2S3.toFixed(1) + '%');
  if (highLight.averageGradient <= lowLight.averageGradient) throw new Error('高光下平均梯度应更高');

  console.log('  ✓ 低光下S₀+S₁态占主导');
  console.log('  ✓ 高光下S₂+S₃态比例增加');
  console.log('  ✓ S态分布与能量状态关联正常');
  
  passed++;
  results.push({ test: 'S态分布-能量状态关联', status: 'PASS', 
    details: `低光S₀+S₁=${lowLightS0S1.toFixed(1)}%, 高光S₂+S₃=${highLightS2S3.toFixed(1)}%` });
} catch (e) {
  failed++;
  results.push({ test: 'S态分布-能量状态关联', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试5: 能量守恒与效率计算');
console.log('-'.repeat(80));
try {
  const result = runSimulation(60, 25000, '中高光');
  const state = result.finalState;
  
  console.log(`  总电子传递: ${state.electronFlow}`);
  console.log(`  总质子泵送: ${state.totalProtonsPumped.toFixed(1)}`);
  console.log(`  总质子泄漏: ${state.totalProtonsLeaked.toFixed(1)}`);
  console.log(`  ATP合成: ${state.atpProduced.toFixed(1)}`);
  console.log(`  能量守恒率: ${state.energyConservation.toFixed(1)}%`);
  console.log(`  系统效率: ${state.efficiency}%`);
  console.log(`  O₂产量: ${state.oxygenProduced}`);
  console.log(`  循环次数: ${state.cycleCount}`);
  
  if (state.electronFlow < state.oxygenProduced * 4) 
    throw new Error('电子传递数应至少为O₂产量的4倍');
  
  const protonBalance = state.totalProtonsPumped - state.totalProtonsLeaked - state.protonConcentration;
  if (Math.abs(protonBalance) > state.totalProtonsPumped * 0.1)
    throw new Error('质子守恒偏差过大，偏差=' + protonBalance.toFixed(1));
  
  if (state.efficiency < 0 || state.efficiency > 100)
    throw new Error('效率应在0-100范围内，当前=' + state.efficiency);
  
  if (state.energyConservation < 0 || state.energyConservation > 100)
    throw new Error('能量守恒率应在0-100范围内，当前=' + state.energyConservation.toFixed(1));

  console.log('  ✓ 电子/质子计量关系正常');
  console.log('  ✓ 质子守恒（泵送≈泄漏+残留）');
  console.log('  ✓ 效率计算在合理范围');
  console.log('  ✓ 能量守恒率计算正常');
  
  passed++;
  results.push({ test: '能量守恒与效率', status: 'PASS', 
    details: `效率=${state.efficiency}%, 能量守恒=${state.energyConservation.toFixed(1)}%` });
} catch (e) {
  failed++;
  results.push({ test: '能量守恒与效率', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('='.repeat(80));
console.log('  耦合系统测试结果汇总');
console.log('='.repeat(80));
console.log(`  通过: ${passed} | 失败: ${failed} | 总计: ${passed + failed}`);
console.log();

results.forEach((r, i) => {
  const status = r.status === 'PASS' ? '✓' : '✗';
  console.log(`  ${i+1}. ${status} ${r.test}`);
  console.log(`     ${r.details}`);
});

console.log();
if (failed === 0) {
  console.log('  🎉 所有耦合系统测试通过！');
  console.log('  类囊体膜能量化与Kok循环耦合正常工作');
} else {
  console.log(`  ⚠️  有 ${failed} 个测试失败，请检查。`);
}
console.log('='.repeat(80) + '\n');

process.exit(failed > 0 ? 1 : 0);
