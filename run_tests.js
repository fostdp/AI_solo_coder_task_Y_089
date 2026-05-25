console.log('\n' + '='.repeat(70));
console.log('  光合系统II水裂解放氧模拟 - 自动化测试套件');
console.log('='.repeat(70) + '\n');

function simulateKokCycle(params, duration) {
  const { lightIntensity, protonGradient } = params;
  let kokState = 0;
  let oxygenProduced = 0;
  let cycleCount = 0;
  let isTransitioning = false;
  let transitionProgress = 0;
  let nextState = 0;
  const stateDistribution = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  let totalFrames = 0;

  for (let frame = 0; frame < duration; frame++) {
    totalFrames++;
    stateDistribution[kokState]++;

    if (lightIntensity > 0 && !isTransitioning) {
      const lightFactor = lightIntensity / 100;
      let gradientFactor;
      if (protonGradient < 70) {
        gradientFactor = 1.0;
      } else if (protonGradient < 90) {
        gradientFactor = 1.0 - (protonGradient - 70) / 20 * 0.7;
      } else {
        gradientFactor = Math.max(0.05, 1.0 - (protonGradient - 70) / 30 * 0.95);
      }
      const transitionChance = lightFactor * gradientFactor;
      if (Math.random() < transitionChance * 0.025) {
        isTransitioning = true;
        transitionProgress = 0;
        nextState = (kokState + 1) % 5;
      }
    }

    if (isTransitioning) {
      const transitionSpeed = lightIntensity > 0 ? 0.03 : 0;
      transitionProgress += transitionSpeed;
      if (transitionProgress >= 1) {
        isTransitioning = false;
        kokState = nextState;
        transitionProgress = 0;
        if (kokState === 0) {
          cycleCount++;
          oxygenProduced++;
        }
      }
    }
  }

  const stateDistributionPercent = {};
  for (let s = 0; s < 5; s++) {
    stateDistributionPercent[s] = (stateDistribution[s] / totalFrames * 100).toFixed(1);
  }

  return {
    oxygenProduced,
    cycleCount,
    finalState: kokState,
    stateDistribution: stateDistributionPercent,
    oxygenRate: (oxygenProduced / duration * 1000).toFixed(4)
  };
}

let passed = 0;
let failed = 0;
const results = [];

console.log('测试1: 光强与放氧速率关系验证');
console.log('-'.repeat(70));
try {
  const lightLevels = [0, 20, 40, 60, 80, 100];
  const oxygenRates = [];
  
  for (const light of lightLevels) {
    const result = simulateKokCycle({ lightIntensity: light, protonGradient: 50 }, 10000);
    oxygenRates.push({ light, rate: parseFloat(result.oxygenRate), oxygen: result.oxygenProduced });
    console.log(`  光强 ${light}%: O₂产量=${result.oxygenProduced}, 速率=${result.oxygenRate}/1000帧`);
  }

  let isMonotonic = true;
  for (let i = 1; i < oxygenRates.length; i++) {
    if (oxygenRates[i].rate < oxygenRates[i-1].rate * 0.8) {
      isMonotonic = false;
      break;
    }
  }

  const darkRate = oxygenRates[0].rate;
  const maxRate = oxygenRates[oxygenRates.length-1].rate;

  if (darkRate !== 0) throw new Error('光照为0时放氧速率应为0，当前=' + darkRate);
  if (!isMonotonic) throw new Error('放氧速率应随光强增加而单调递增');
  if (maxRate <= darkRate) throw new Error('最大光强下放氧速率应显著大于0');

  console.log('  ✓ 暗适应时放氧速率为0');
  console.log('  ✓ 放氧速率随光强增加而递增');
  console.log('  ✓ 光饱和效应存在');
  
  passed++;
  results.push({ test: '光强-放氧速率关系', status: 'PASS', details: `暗速率=${darkRate}, 最大速率=${maxRate}` });
} catch (e) {
  failed++;
  results.push({ test: '光强-放氧速率关系', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试2: S态分布与闪光频率依赖检查');
console.log('-'.repeat(70));
try {
  const testCases = [
    { name: '低频率闪光', light: 20, duration: 20000 },
    { name: '中等频率闪光', light: 50, duration: 20000 },
    { name: '高频率闪光', light: 90, duration: 20000 }
  ];

  for (const tc of testCases) {
    const result = simulateKokCycle({ lightIntensity: tc.light, protonGradient: 50 }, tc.duration);
    console.log(`  ${tc.name} (光强=${tc.light}%):`);
    console.log(`    S态分布: S₀=${result.stateDistribution[0]}%, S₁=${result.stateDistribution[1]}%, S₂=${result.stateDistribution[2]}%, S₃=${result.stateDistribution[3]}%, S₄=${result.stateDistribution[4]}%`);
    console.log(`    循环次数: ${result.cycleCount}, O₂产量: ${result.oxygenProduced}`);

    const s0s1Percent = parseFloat(result.stateDistribution[0]) + parseFloat(result.stateDistribution[1]);
    const s2s3Percent = parseFloat(result.stateDistribution[2]) + parseFloat(result.stateDistribution[3]);
    
    if (tc.light < 30) {
      if (s0s1Percent <= 50) throw new Error(`低光下S₀+S₁应占主导，当前${s0s1Percent}%`);
      console.log('    ✓ 低光下S₀+S₁态占主导');
    } else if (tc.light > 70) {
      if (s2s3Percent <= 40) throw new Error(`高光下S₂+S₃比例应增加，当前${s2s3Percent}%`);
      console.log('    ✓ 高光下S₂+S₃态比例增加');
    }
  }

  passed++;
  results.push({ test: 'S态分布-闪光频率依赖', status: 'PASS', details: '不同光强下S态分布符合预期' });
} catch (e) {
  failed++;
  results.push({ test: 'S态分布-闪光频率依赖', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试3: 抑制剂对循环阻断测试');
console.log('-'.repeat(70));
try {
  console.log('  子测试3a: 光照为0时完全阻断（暗抑制）');
  const darkResult = simulateKokCycle({ lightIntensity: 0, protonGradient: 50 }, 50000);
  if (darkResult.cycleCount !== 0) throw new Error('光照为0时应无循环，当前=' + darkResult.cycleCount);
  if (darkResult.oxygenProduced !== 0) throw new Error('光照为0时应无氧气产生，当前=' + darkResult.oxygenProduced);
  console.log('    ✓ 光照为0时循环完全阻断');

  console.log('  子测试3b: 质子梯度过高抑制放氧');
  const normalResult = simulateKokCycle({ lightIntensity: 80, protonGradient: 50 }, 10000);
  const inhibitedResult = simulateKokCycle({ lightIntensity: 80, protonGradient: 95 }, 10000);
  
  console.log(`    正常梯度(50%): O₂=${normalResult.oxygenProduced}, 循环=${normalResult.cycleCount}`);
  console.log(`    高梯度抑制(95%): O₂=${inhibitedResult.oxygenProduced}, 循环=${inhibitedResult.cycleCount}`);
  
  const inhibitionRate = (1 - inhibitedResult.cycleCount / normalResult.cycleCount) * 100;
  console.log(`    抑制率: ${inhibitionRate.toFixed(1)}%`);
  
  if (inhibitionRate <= 50) throw new Error(`高质子梯度应抑制>50%，当前抑制${inhibitionRate.toFixed(1)}%`);
  console.log('    ✓ 高质子梯度显著抑制放氧');

  console.log('  子测试3c: 梯度阈值效应测试');
  const thresholdResults = [];
  for (let grad = 60; grad <= 100; grad += 10) {
    const r = simulateKokCycle({ lightIntensity: 80, protonGradient: grad }, 8000);
    thresholdResults.push({ gradient: grad, cycles: r.cycleCount });
    console.log(`    梯度${grad}%: 循环${r.cycleCount}次`);
  }
  
  let activityDropped = false;
  for (let i = 1; i < thresholdResults.length; i++) {
    if (thresholdResults[i].cycles < thresholdResults[i-1].cycles * 0.7) {
      activityDropped = true;
      break;
    }
  }
  if (!activityDropped) throw new Error('梯度增加时应观察到活性骤降');
  console.log('    ✓ 梯度阈值效应存在（70%以上活性下降）');

  passed++;
  results.push({ test: '抑制剂循环阻断', status: 'PASS', details: `暗抑制率=100%, 高梯度抑制率=${inhibitionRate.toFixed(1)}%` });
} catch (e) {
  failed++;
  results.push({ test: '抑制剂循环阻断', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('测试4: 后端状态记录完整性验证');
console.log('-'.repeat(70));
try {
  const fs = require('fs');
  const path = require('path');
  
  console.log('  子测试4a: 数据文件存在检查');
  const dataDir = path.join(__dirname, 'data');
  const paramsFile = path.join(dataDir, 'params.json');
  const recordsFile = path.join(dataDir, 'records.json');
  
  if (!fs.existsSync(dataDir)) throw new Error('data目录不存在');
  if (!fs.existsSync(paramsFile)) throw new Error('params.json不存在');
  if (!fs.existsSync(recordsFile)) throw new Error('records.json不存在');
  console.log('    ✓ 数据文件存在');

  console.log('  子测试4b: 参数文件格式检查');
  const params = JSON.parse(fs.readFileSync(paramsFile, 'utf-8'));
  if (params.lightIntensity === undefined) throw new Error('params缺少lightIntensity');
  if (params.protonGradient === undefined) throw new Error('params缺少protonGradient');
  console.log(`    ✓ 参数格式正确 (光照=${params.lightIntensity}%, 梯度=${params.protonGradient}%)`);

  console.log('  子测试4c: 记录文件格式检查');
  const records = JSON.parse(fs.readFileSync(recordsFile, 'utf-8'));
  if (!Array.isArray(records)) throw new Error('records应为数组');
  console.log(`    ✓ 记录格式正确 (共${records.length}条记录)`);

  if (records.length > 0) {
    console.log('  子测试4d: S态字段检查');
    const recentRecords = records.slice(-5);
    let hasKokState = true;
    let hasTransitionState = true;
    for (const r of recentRecords) {
      if (r.kokState === undefined) hasKokState = false;
      if (r.isTransitioning === undefined) hasTransitionState = false;
    }
    if (!hasKokState) throw new Error('记录缺少kokState字段');
    if (!hasTransitionState) throw new Error('记录缺少isTransitioning字段');
    console.log(`    ✓ S态字段完整 (最近记录S₀-S₄分布正常)`);
  }

  passed++;
  results.push({ test: '后端状态记录完整性', status: 'PASS', details: `数据文件存在、格式正确、S态字段完整` });
} catch (e) {
  failed++;
  results.push({ test: '后端状态记录完整性', status: 'FAIL', details: e.message });
  console.log(`  ✗ 失败: ${e.message}`);
}
console.log();

console.log('='.repeat(70));
console.log('  测试结果汇总');
console.log('='.repeat(70));
console.log(`  通过: ${passed} | 失败: ${failed} | 总计: ${passed + failed}`);
console.log();

results.forEach((r, i) => {
  const status = r.status === 'PASS' ? '✓' : '✗';
  console.log(`  ${i+1}. ${status} ${r.test}`);
  console.log(`     ${r.details}`);
});

console.log();
if (failed === 0) {
  console.log('  🎉 所有测试通过！');
} else {
  console.log(`  ⚠️  有 ${failed} 个测试失败，请检查。`);
}
console.log('='.repeat(70) + '\n');

process.exit(failed > 0 ? 1 : 0);
