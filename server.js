const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3003;
const NODE_ENV = process.env.NODE_ENV || 'development';
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';

const DATA_DIR = path.join(__dirname, 'data');
const PARAMS_FILE = path.join(DATA_DIR, 'params.json');
const RECORDS_FILE = path.join(DATA_DIR, 'records.json');
const LOG_DIR = path.join(__dirname, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'server.log');

const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
  if (!fs.existsSync(PARAMS_FILE)) {
    fs.writeFileSync(PARAMS_FILE, JSON.stringify({
      lightIntensity: 50,
      protonGradient: 0,
      updatedAt: new Date().toISOString()
    }, null, 2));
  }
  if (!fs.existsSync(RECORDS_FILE)) {
    fs.writeFileSync(RECORDS_FILE, JSON.stringify([], null, 2));
  }
}

function log(level, message, data = null) {
  if (LOG_LEVELS[level] < LOG_LEVELS[LOG_LEVEL]) return;
  
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    data,
    pid: process.pid
  };
  
  const consoleMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  if (level === 'error') {
    console.error(consoleMessage, data || '');
  } else if (level === 'warn') {
    console.warn(consoleMessage, data || '');
  } else {
    console.log(consoleMessage, data || '');
  }
  
  try {
    fs.appendFileSync(LOG_FILE, JSON.stringify(logEntry) + '\n');
  } catch (err) {
    console.error('Failed to write log:', err.message);
  }
}

function validateNumber(value, min, max, defaultValue) {
  const num = parseFloat(value);
  if (isNaN(num)) return defaultValue;
  return Math.max(min, Math.min(max, num));
}

function validateRecordInput(body) {
  const required = ['cycleCount', 'oxygenProduced', 'score', 'lightIntensity', 'protonGradient', 'efficiency'];
  const missing = required.filter(field => body[field] === undefined);
  if (missing.length > 0) {
    return { valid: false, error: `Missing required fields: ${missing.join(', ')}` };
  }
  
  return {
    valid: true,
    data: {
      cycleCount: validateNumber(body.cycleCount, 0, 999999, 0),
      oxygenProduced: validateNumber(body.oxygenProduced, 0, 999999, 0),
      score: validateNumber(body.score, 0, 999999, 0),
      lightIntensity: validateNumber(body.lightIntensity, 0, 100, 0),
      protonGradient: validateNumber(body.protonGradient, 0, 100, 0),
      efficiency: validateNumber(body.efficiency, 0, 100, 0),
      kokState: validateNumber(body.kokState, 0, 4, 0),
      isTransitioning: body.isTransitioning === true,
      membranePotential: body.membranePotential !== undefined ? String(body.membranePotential) : null,
      lumenPH: body.lumenPH !== undefined ? String(body.lumenPH) : null,
      atpProduced: body.atpProduced !== undefined ? validateNumber(body.atpProduced, 0, 999999, 0) : null,
      energyConservation: body.energyConservation !== undefined ? String(body.energyConservation) : null,
      totalProtonsPumped: body.totalProtonsPumped !== undefined ? validateNumber(body.totalProtonsPumped, 0, 999999, 0) : null,
      totalProtonsLeaked: body.totalProtonsLeaked !== undefined ? validateNumber(body.totalProtonsLeaked, 0, 999999, 0) : null,
      electronFlow: body.electronFlow !== undefined ? validateNumber(body.electronFlow, 0, 999999, 0) : null,
      plastoquinoneReduced: body.plastoquinoneReduced !== undefined ? validateNumber(body.plastoquinoneReduced, 0, 4, 0) : null,
      atpSynthaseActivity: body.atpSynthaseActivity !== undefined ? String(body.atpSynthaseActivity) : null,
      stromaPH: body.stromaPH !== undefined ? String(body.stromaPH) : null
    }
  };
}

ensureDirectories();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
  log('info', `${req.method} ${req.path}`, { ip: req.ip });
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: NODE_ENV,
    version: '1.1.0'
  });
});

app.get('/api/params', (req, res) => {
  try {
    const params = JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf-8'));
    log('debug', 'Parameters loaded', params);
    res.json(params);
  } catch (err) {
    log('error', 'Failed to read parameters', err.message);
    res.status(500).json({ error: 'Failed to read parameters', code: 'PARAM_READ_ERROR' });
  }
});

app.post('/api/params', (req, res) => {
  try {
    const { lightIntensity, protonGradient } = req.body;
    const params = {
      lightIntensity: validateNumber(lightIntensity, 0, 100, 50),
      protonGradient: validateNumber(protonGradient, 0, 100, 0),
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(PARAMS_FILE, JSON.stringify(params, null, 2));
    log('info', 'Parameters saved', params);
    res.json(params);
  } catch (err) {
    log('error', 'Failed to save parameters', err.message);
    res.status(500).json({ error: 'Failed to save parameters', code: 'PARAM_SAVE_ERROR' });
  }
});

app.get('/api/records', (req, res) => {
  try {
    const { limit = 100, offset = 0 } = req.query;
    const records = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf-8'));
    
    const limitNum = validateNumber(limit, 1, 500, 100);
    const offsetNum = validateNumber(offset, 0, records.length, 0);
    
    const paginatedRecords = records.slice(-limitNum - offsetNum, -offsetNum || undefined);
    
    log('debug', 'Records loaded', { count: paginatedRecords.length, total: records.length });
    res.json({
      data: paginatedRecords,
      meta: {
        total: records.length,
        returned: paginatedRecords.length,
        limit: limitNum,
        offset: offsetNum
      }
    });
  } catch (err) {
    log('error', 'Failed to read records', err.message);
    res.status(500).json({ error: 'Failed to read records', code: 'RECORDS_READ_ERROR' });
  }
});

app.post('/api/records', (req, res) => {
  try {
    const validation = validateRecordInput(req.body);
    if (!validation.valid) {
      log('warn', 'Invalid record input', validation.error);
      return res.status(400).json({ error: validation.error, code: 'INVALID_INPUT' });
    }
    
    const records = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf-8'));
    const newRecord = {
      id: Date.now(),
      ...validation.data,
      timestamp: new Date().toISOString()
    };
    
    records.push(newRecord);
    
    const MAX_RECORDS = 200;
    if (records.length > MAX_RECORDS) {
      const removed = records.splice(0, records.length - MAX_RECORDS);
      log('info', `Pruned ${removed.length} old records`, { maxRecords: MAX_RECORDS });
    }
    
    fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2));
    log('info', 'Record saved', { id: newRecord.id, kokState: newRecord.kokState, cycleCount: newRecord.cycleCount });
    res.status(201).json(newRecord);
  } catch (err) {
    log('error', 'Failed to save record', err.message);
    res.status(500).json({ error: 'Failed to save record', code: 'RECORD_SAVE_ERROR' });
  }
});

app.get('/api/records/stats', (req, res) => {
  try {
    const records = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf-8'));
    
    if (records.length === 0) {
      return res.json({
        totalRecords: 0,
        stats: null
      });
    }
    
    const stateDistribution = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
    let totalCycles = 0;
    let totalOxygen = 0;
    let totalATP = 0;
    let avgEfficiency = 0;
    let avgLight = 0;
    let avgGradient = 0;
    let transitioningCount = 0;
    
    records.forEach(r => {
      stateDistribution[r.kokState || 0]++;
      totalCycles += r.cycleCount || 0;
      totalOxygen += r.oxygenProduced || 0;
      totalATP += r.atpProduced || 0;
      avgEfficiency += r.efficiency || 0;
      avgLight += r.lightIntensity || 0;
      avgGradient += r.protonGradient || 0;
      if (r.isTransitioning) transitioningCount++;
    });
    
    const count = records.length;
    avgEfficiency /= count;
    avgLight /= count;
    avgGradient /= count;
    
    const stateDistributionPercent = {};
    for (let s = 0; s < 5; s++) {
      stateDistributionPercent[s] = (stateDistribution[s] / count * 100).toFixed(1);
    }
    
    const stats = {
      totalRecords: count,
      totalCycles,
      totalOxygen,
      totalATP,
      avgEfficiency: avgEfficiency.toFixed(1),
      avgLight: avgLight.toFixed(1),
      avgGradient: avgGradient.toFixed(1),
      stateDistribution: stateDistributionPercent,
      transitioningCount,
      transitioningPercent: (transitioningCount / count * 100).toFixed(1),
      firstRecord: records[0].timestamp,
      lastRecord: records[records.length - 1].timestamp
    };
    
    log('debug', 'Records stats generated', { totalRecords: count });
    res.json(stats);
  } catch (err) {
    log('error', 'Failed to generate stats', err.message);
    res.status(500).json({ error: 'Failed to generate statistics', code: 'STATS_ERROR' });
  }
});

app.delete('/api/records', (req, res) => {
  try {
    const beforeCount = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf-8')).length;
    fs.writeFileSync(RECORDS_FILE, JSON.stringify([], null, 2));
    log('info', 'All records cleared', { beforeCount });
    res.json({ message: 'All records cleared', deletedCount: beforeCount });
  } catch (err) {
    log('error', 'Failed to clear records', err.message);
    res.status(500).json({ error: 'Failed to clear records', code: 'RECORDS_CLEAR_ERROR' });
  }
});

app.get('/api/logs', (req, res) => {
  if (NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Logs not available in production', code: 'FORBIDDEN' });
  }
  
  try {
    const { limit = 50 } = req.query;
    const limitNum = validateNumber(limit, 1, 500, 50);
    
    if (!fs.existsSync(LOG_FILE)) {
      return res.json({ logs: [], count: 0 });
    }
    
    const logContent = fs.readFileSync(LOG_FILE, 'utf-8');
    const logLines = logContent.trim().split('\n').filter(Boolean);
    const recentLogs = logLines.slice(-limitNum).map(line => {
      try { return JSON.parse(line); } 
      catch { return { raw: line }; }
    });
    
    res.json({
      logs: recentLogs,
      count: recentLogs.length
    });
  } catch (err) {
    log('error', 'Failed to read logs', err.message);
    res.status(500).json({ error: 'Failed to read logs', code: 'LOGS_READ_ERROR' });
  }
});

app.use((err, req, res, next) => {
  log('error', 'Unhandled error', { message: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
});

const server = app.listen(PORT, () => {
  log('info', `光合系统II模拟服务器启动`, {
    port: PORT,
    environment: NODE_ENV,
    dataDir: DATA_DIR,
    logDir: LOG_DIR
  });
  console.log('\n' + '='.repeat(60));
  console.log('  🌿 光合系统II水裂解放氧模拟 - 后端服务');
  console.log('  服务地址: http://localhost:' + PORT);
  console.log('  环境: ' + NODE_ENV);
  console.log('  日志级别: ' + LOG_LEVEL);
  console.log('  API文档:');
  console.log('    GET  /api/health      - 健康检查');
  console.log('    GET  /api/params      - 获取参数');
  console.log('    POST /api/params      - 保存参数');
  console.log('    GET  /api/records     - 获取记录');
  console.log('    POST /api/records     - 保存记录');
  console.log('    GET  /api/records/stats - 获取统计');
  console.log('    DELETE /api/records   - 清空记录');
  console.log('='.repeat(60) + '\n');
});

process.on('SIGTERM', () => {
  log('info', 'SIGTERM received, shutting down gracefully');
  server.close(() => {
    log('info', 'Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  log('info', 'SIGINT received, shutting down gracefully');
  server.close(() => {
    log('info', 'Server closed');
    process.exit(0);
  });
});

process.on('uncaughtException', (err) => {
  log('error', 'Uncaught exception', { message: err.message, stack: err.stack });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  log('error', 'Unhandled rejection', { reason: reason?.message, promise });
});
