import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Gauge, AlertTriangle, CheckCircle, Target, Settings, Droplet, Wind, Mountain, Calculator } from 'lucide-react';

const FuelConsumptionSimulator = () => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const audioContextRef = useRef(null);
  const isDraggingRef = useRef(false);
  
  // Base params
  const S = 122.6;
  const CD0 = 0.02;
  const k = 0.045;
  const TSFC = 1.8e-5;
  const g = 9.80665;
  const RHO_SEA_LEVEL = 1.225;
  const SCALE_HEIGHT = 8500;
  
  const W_payload = 20000 * g;
  const W_empty = 100000 * g;
  
  const MIN_SPEED = 150;
  const MAX_SPEED = 300;
  const MIN_ALTITUDE = 1000;
  const MAX_ALTITUDE = 13000;
  
  const [targetDistance, setTargetDistance] = useState(1000);
  const [initialFuel, setInitialFuel] = useState(30000);
  const [speed, setSpeed] = useState(235);
  const [altitude, setAltitude] = useState(10668);
  const [windSpeed, setWindSpeed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [showSettings, setShowSettings] = useState(true);
  const [showCalculator, setShowCalculator] = useState(false);
  
  const [calcDistance, setCalcDistance] = useState(1000);
  const [calcSpeed, setCalcSpeed] = useState(235);
  const [calcAltitude, setCalcAltitude] = useState(10668);
  const [calcWindSpeed, setCalcWindSpeed] = useState(0);
  
  const [time, setTime] = useState(0);
  const [fuelBurned, setFuelBurned] = useState(0);
  const [distance, setDistance] = useState(0);
  const [weight, setWeight] = useState(0);
  const [alerts, setAlerts] = useState([]);
  const [fuelParticles, setFuelParticles] = useState([]);
  const [exhaustParticles, setExhaustParticles] = useState([]);
  const [lastAlertTime, setLastAlertTime] = useState(0);
  
  const [optimalSpeed, setOptimalSpeed] = useState(null);
  const [canReachDestination, setCanReachDestination] = useState(true);
  const [estimatedFuelNeeded, setEstimatedFuelNeeded] = useState(0);
  const [estimatedRange, setEstimatedRange] = useState(0);
  const [calculatedFuel, setCalculatedFuel] = useState(0);
  
  useEffect(() => {
    const W0 = W_empty + W_payload + initialFuel * g;
    setWeight(W0);
  }, [initialFuel]);
  
  const getAirDensity = (alt) => {
    return RHO_SEA_LEVEL * Math.exp(-alt / SCALE_HEIGHT);
  };
  
  const getGroundSpeed = (airSpeed, windSpd) => {
    return airSpeed + windSpd;
  };
  
  const calculateCL = (W, V, alt) => {
    const rho = getAirDensity(alt);
    return (2.0 * W) / (rho * V * V * S);
  };
  
  const calculateDrag = (W, V, alt) => {
    const rho = getAirDensity(alt);
    const cl = calculateCL(W, V, alt);
    const CD = CD0 + k * cl * cl;
    return 0.5 * rho * V * V * S * CD;
  };
  
  const calculateFuelFlow = (W, V, alt) => {
    return TSFC * calculateDrag(W, V, alt);
  };
  
  const simulateCompleteFlight = (V, fuelKg, distKm, alt, windSpd) => {
    const groundSpeed = getGroundSpeed(V, windSpd);
    if (groundSpeed <= 0) return { fuelNeeded: Infinity, canComplete: false, time: 0 };
    
    const simTime = (distKm * 1000) / groundSpeed;
    const dt = 10;
    let W = W_empty + W_payload + fuelKg * g;
    let totalFuel = 0;
    
    for (let t = 0; t < simTime; t += dt) {
      const fuelFlow = calculateFuelFlow(W, V, alt);
      const dW = fuelFlow * dt * g;
      W -= dW;
      totalFuel += fuelFlow * dt;
      
      if (totalFuel >= fuelKg) {
        return { fuelNeeded: totalFuel, canComplete: false, time: t };
      }
    }
    
    return { fuelNeeded: totalFuel, canComplete: true, time: simTime };
  };
  
  const calculateMaxRange = (fuelKg, V, alt, windSpd) => {
    let maxDist = 0;
    const dt = 10;
    let W = W_empty + W_payload + fuelKg * g;
    let totalFuel = 0;
    let time = 0;
    const groundSpeed = getGroundSpeed(V, windSpd);
    
    if (groundSpeed <= 0) return 0;
    
    while (totalFuel < fuelKg && time < 36000) {
      const fuelFlow = calculateFuelFlow(W, V, alt);
      const dW = fuelFlow * dt * g;
      W -= dW;
      totalFuel += fuelFlow * dt;
      maxDist += groundSpeed * dt;
      time += dt;
    }
    
    return maxDist / 1000;
  };
  
  const findOptimalSpeed = () => {
    let minFuelPerKm = Infinity;
    let optSpeed = 235;
    
    for (let v = MIN_SPEED; v <= MAX_SPEED; v += 2) {
      const result = simulateCompleteFlight(v, initialFuel, 100, altitude, windSpeed);
      const fuelPerKm = result.fuelNeeded / 100;
      
      if (fuelPerKm < minFuelPerKm && isFinite(fuelPerKm)) {
        minFuelPerKm = fuelPerKm;
        optSpeed = v;
      }
    }
    
    return optSpeed;
  };
  
  useEffect(() => {
    if (!isRunning) {
      const optimal = findOptimalSpeed();
      setOptimalSpeed(optimal);
      
      const result = simulateCompleteFlight(optimal, initialFuel, targetDistance, altitude, windSpeed);
      setEstimatedFuelNeeded(result.fuelNeeded);
      setCanReachDestination(result.canComplete);
      
      const maxRange = calculateMaxRange(initialFuel, speed, altitude, windSpeed);
      setEstimatedRange(maxRange);
    }
  }, [initialFuel, targetDistance, speed, altitude, windSpeed, isRunning]);
  
  useEffect(() => {
    const result = simulateCompleteFlight(calcSpeed, 100000, calcDistance, calcAltitude, calcWindSpeed);
    setCalculatedFuel(result.fuelNeeded);
  }, [calcDistance, calcSpeed, calcAltitude, calcWindSpeed]);
  
  const playAlertSound = (type) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'critical') {
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
      } else {
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch (e) {}
  };
  
  const addAlert = (type, message) => {
    const newAlert = { id: Date.now(), type, message, time: Date.now() };
    setAlerts(prev => [...prev, newAlert].slice(-5));
    
    if (Date.now() - lastAlertTime > 2000) {
      playAlertSound(type);
      setLastAlertTime(Date.now());
    }
  };
  
  useEffect(() => {
    if (isRunning) {
      const fuelPercent = ((initialFuel - fuelBurned) / initialFuel) * 100;
      
      if (fuelPercent <= 20 && fuelPercent > 0 && Date.now() - lastAlertTime > 5000) {
        addAlert('critical', `CRITICAL: ${fuelPercent.toFixed(0)}% fuel!`);
      } else if (fuelPercent <= 30 && Date.now() - lastAlertTime > 10000) {
        addAlert('warning', `WARNING: ${fuelPercent.toFixed(0)}% fuel`);
      }
      
      if (fuelBurned >= initialFuel) {
        addAlert('critical', '🚨 OUT OF FUEL - CRASH! 🚨');
        setIsRunning(false);
      }
      
      if (distance >= targetDistance * 1000 && fuelBurned < initialFuel) {
        addAlert('success', `✈️ Success! ${(initialFuel - fuelBurned).toFixed(0)} kg left`);
        setIsRunning(false);
      }
    }
  }, [isRunning, fuelBurned, distance, time]);
  
  useEffect(() => {
    if (isRunning && fuelBurned < initialFuel && distance < targetDistance * 1000) {
      const dt = 0.1;
      const interval = setInterval(() => {
        setTime(t => t + dt);
        
        setWeight(w => {
          const fuelFlow = calculateFuelFlow(w, speed, altitude);
          const dW = fuelFlow * dt * g;
          return Math.max(W_empty + W_payload, w - dW);
        });
        
        setFuelBurned(fb => Math.min(initialFuel, fb + calculateFuelFlow(weight, speed, altitude) * dt));
        
        const groundSpeed = getGroundSpeed(speed, windSpeed);
        setDistance(d => d + groundSpeed * dt);
        
        if (Math.random() < 0.3) {
          setFuelParticles(prev => [...prev, {
            y: 0,
            speed: Math.random() * 2 + 1,
            life: 1.0,
            size: Math.random() * 3 + 2
          }].slice(-30));
        }
        
        if (Math.random() < 0.5) {
          setExhaustParticles(prev => [...prev, {
            x: 0,
            y: 0,
            vx: -(Math.random() * 2 + 1.5),
            vy: (Math.random() - 0.5) * 1.5,
            life: 1.0,
            size: Math.random() * 3 + 1.5
          }].slice(-35));
        }
      }, 50);
      
      return () => clearInterval(interval);
    }
  }, [isRunning, speed, weight, fuelBurned, distance, altitude, windSpeed]);
  
  useEffect(() => {
    if (isRunning) {
      const interval = setInterval(() => {
        setFuelParticles(prev => 
          prev.map(p => ({ ...p, y: p.y + p.speed, life: p.life - 0.02 }))
              .filter(p => p.life > 0)
        );
        
        setExhaustParticles(prev =>
          prev.map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vx: p.vx * 0.98,
            vy: p.vy * 0.98,
            life: p.life - 0.03
          })).filter(p => p.life > 0)
        );
      }, 50);
      
      return () => clearInterval(interval);
    }
  }, [isRunning]);
  
  const handleMouseDown = (e) => {
    if (!isRunning) {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const mouseY = e.clientY - rect.top;
      const altPercent = (altitude - MIN_ALTITUDE) / (MAX_ALTITUDE - MIN_ALTITUDE);
      const planeY = canvas.height * (1 - altPercent * 0.6 - 0.2);
      
      if (Math.abs(mouseY - planeY) < 50) {
        isDraggingRef.current = true;
      }
    }
  };
  
  const handleMouseMove = (e) => {
    if (isDraggingRef.current && !isRunning) {
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const mouseY = e.clientY - rect.top;
      const normalizedY = mouseY / canvas.height;
      
      const newAltitude = MIN_ALTITUDE + (1 - normalizedY) * (MAX_ALTITUDE - MIN_ALTITUDE);
      setAltitude(Math.max(MIN_ALTITUDE, Math.min(MAX_ALTITUDE, newAltitude)));
    }
  };
  
  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    
    const render = () => {
      const skyBrightness = Math.min(1, altitude / MAX_ALTITUDE);
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, `rgb(${10 + skyBrightness * 20}, ${15 + skyBrightness * 30}, ${30 + skyBrightness * 50})`);
      gradient.addColorStop(1, `rgb(${42 + skyBrightness * 40}, ${47 + skyBrightness * 50}, ${74 + skyBrightness * 70})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 100; i++) {
        const x = (i * 137.5) % w;
        const y = (i * 217.3) % h;
        ctx.globalAlpha = (1 - skyBrightness * 0.5);
        ctx.fillRect(x, y, 1, 1);
      }
      ctx.globalAlpha = 1;
      
      const altPercent = (altitude - MIN_ALTITUDE) / (MAX_ALTITUDE - MIN_ALTITUDE);
      const planeY = h * (1 - altPercent * 0.6 - 0.2);
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(0, planeY);
      ctx.lineTo(w, planeY);
      ctx.stroke();
      ctx.setLineDash([]);
      
      // FUEL TANK
      const tankX = 60;
      const tankY = h * 0.2;
      const tankW = 100;
      const tankH = 380;
      
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 6;
      ctx.strokeRect(tankX, tankY, tankW, tankH);
      
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(tankX, tankY, tankW, tankH);
      
      const fuelPercent = Math.max(0, (initialFuel - fuelBurned) / initialFuel);
      const fuelHeight = tankH * fuelPercent;
      const fuelY = tankY + (tankH - fuelHeight);
      
      const fuelGradient = ctx.createLinearGradient(tankX, fuelY, tankX, tankY + tankH);
      if (fuelPercent > 0.5) {
        fuelGradient.addColorStop(0, '#22c55e');
        fuelGradient.addColorStop(1, '#16a34a');
      } else if (fuelPercent > 0.2) {
        fuelGradient.addColorStop(0, '#f59e0b');
        fuelGradient.addColorStop(1, '#d97706');
      } else {
        fuelGradient.addColorStop(0, '#ef4444');
        fuelGradient.addColorStop(1, '#dc2626');
      }
      
      ctx.fillStyle = fuelGradient;
      ctx.fillRect(tankX, fuelY, tankW, fuelHeight);
      
      ctx.save();
      ctx.rect(tankX, tankY, tankW, tankH);
      ctx.clip();
      fuelParticles.forEach(p => {
        ctx.fillStyle = `rgba(255, 200, 0, ${p.life * 0.8})`;
        ctx.beginPath();
        ctx.arc(tankX + tankW / 2, fuelY + p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', tankX + tankW / 2, tankY - 35);
      ctx.font = 'bold 28px monospace';
      ctx.fillText(`${(fuelPercent * 100).toFixed(0)}%`, tankX + tankW / 2, tankY - 60);
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${(initialFuel - fuelBurned).toFixed(0)} kg`, tankX + tankW / 2, tankY + tankH + 35);
      
      // AIRCRAFT
      const planeX = w * 0.35;
      
      ctx.save();
      ctx.translate(planeX, planeY);
      
      if (Math.abs(windSpeed) > 5) {
        for (let i = 0; i < 3; i++) {
          const offsetX = -100 - i * 40;
          const arrowY = (i - 1) * 25;
          const windAlpha = 0.6 - i * 0.15;
          
          ctx.strokeStyle = windSpeed > 0 ? `rgba(34, 197, 94, ${windAlpha})` : `rgba(239, 68, 68, ${windAlpha})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          if (windSpeed > 0) {
            ctx.moveTo(offsetX - 20, arrowY);
            ctx.lineTo(offsetX, arrowY);
            ctx.lineTo(offsetX - 8, arrowY - 6);
            ctx.moveTo(offsetX, arrowY);
            ctx.lineTo(offsetX - 8, arrowY + 6);
          } else {
            ctx.moveTo(offsetX, arrowY);
            ctx.lineTo(offsetX - 20, arrowY);
            ctx.lineTo(offsetX - 12, arrowY - 6);
            ctx.moveTo(offsetX - 20, arrowY);
            ctx.lineTo(offsetX - 12, arrowY + 6);
          }
          ctx.stroke();
        }
      }
      
      exhaustParticles.forEach(p => {
        ctx.fillStyle = `rgba(255, ${150 + p.life * 50}, 0, ${p.life * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x - 45, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      });
      
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.ellipse(0, -45, 35, 8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 45, 35, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.ellipse(0, 0, 45, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#bfdbfe';
      ctx.beginPath();
      ctx.arc(35, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(32, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(34, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.moveTo(-40, -5);
      ctx.lineTo(-50, -25);
      ctx.lineTo(-35, -5);
      ctx.closePath();
      ctx.fill();
      
      ctx.beginPath();
      ctx.moveTo(-40, 5);
      ctx.lineTo(-50, 25);
      ctx.lineTo(-35, 5);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = '#1e40af';
      ctx.beginPath();
      ctx.ellipse(-15, -48, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-15, 48, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      
      if (isRunning) {
        const glow = 0.5 + Math.sin(Date.now() * 0.015) * 0.3;
        ctx.fillStyle = `rgba(255, 120, 0, ${glow})`;
        ctx.beginPath();
        ctx.ellipse(-18, -48, 6, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-18, 48, 6, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(20, 5, 8, 0, Math.PI);
      ctx.stroke();
      
      ctx.restore();
      
      if (!isRunning) {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.8)';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('↕ DRAG TO CHANGE ALTITUDE', planeX, planeY - 70);
      }
      
      // ALTITUDE INDICATOR
      const altX = 220;
      const altY = h * 0.3;
      
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(altX, altY, 180, 220);
      ctx.strokeStyle = '#8b5cf6';
      ctx.lineWidth = 4;
      ctx.strokeRect(altX, altY, 180, 220);
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ALTITUDE', altX + 90, altY + 30);
      
      ctx.font = 'bold 32px monospace';
      ctx.fillStyle = '#a78bfa';
      ctx.fillText(`${altitude.toFixed(0)}`, altX + 90, altY + 70);
      ctx.font = 'bold 18px monospace';
      ctx.fillText('meters', altX + 90, altY + 95);
      
      ctx.font = 'bold 24px monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`${(altitude * 3.28084).toFixed(0)}`, altX + 90, altY + 130);
      ctx.font = 'bold 16px monospace';
      ctx.fillText('feet', altX + 90, altY + 150);
      
      const rho = getAirDensity(altitude);
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Density:', altX + 90, altY + 180);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText(`${rho.toFixed(3)} kg/m³`, altX + 90, altY + 205);
      
      // SPEEDOMETER
      const speedoX = w - 170;
      const speedoY = h * 0.28;
      const speedoRadius = 110;
      
      ctx.fillStyle = 'rgba(20, 20, 40, 0.85)';
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, speedoRadius, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = '#8b5cf6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, speedoRadius, 0, Math.PI * 2);
      ctx.stroke();
      
      if (optimalSpeed) {
        const optAngle = ((optimalSpeed - 150) / 150) * Math.PI - Math.PI;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(speedoX, speedoY, speedoRadius - 22, optAngle - 0.05, optAngle + 0.05);
        ctx.stroke();
      }
      
      const speedAngle = ((speed - 150) / 150) * Math.PI - Math.PI;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(speedoX, speedoY);
      ctx.lineTo(
        speedoX + Math.cos(speedAngle) * (speedoRadius - 25),
        speedoY + Math.sin(speedAngle) * (speedoRadius - 25)
      );
      ctx.stroke();
      
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, 8, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${speed}`, speedoX, speedoY + 40);
      ctx.font = 'bold 16px monospace';
      ctx.fillText('m/s', speedoX, speedoY + 60);
      
      // WIND INDICATOR
      const windX = w - 170;
      const windY = h - 200;
      
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(windX - 90, windY, 180, 140);
      ctx.strokeStyle = windSpeed > 0 ? '#22c55e' : windSpeed < 0 ? '#ef4444' : '#64748b';
      ctx.lineWidth = 3;
      ctx.strokeRect(windX - 90, windY, 180, 140);
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WIND', windX, windY + 30);
      
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = windSpeed > 0 ? '#22c55e' : windSpeed < 0 ? '#ef4444' : '#cbd5e1';
      ctx.fillText(`${Math.abs(windSpeed).toFixed(0)}`, windX, windY + 70);
      ctx.font = 'bold 16px monospace';
      ctx.fillText('m/s', windX, windY + 92);
      
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#94a3b8';
      const windText = windSpeed > 0 ? 'TAILWIND' : windSpeed < 0 ? 'HEADWIND' : 'CALM';
      ctx.fillText(windText, windX, windY + 120);
      
      // PROGRESS BAR
      const progressX = 200;
      const progressY = h - 120;
      const progressW = w - 600;
      const progressH = 35;
      
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(progressX, progressY, progressW, progressH);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 3;
      ctx.strokeRect(progressX, progressY, progressW, progressH);
      
      const progress = Math.min(1, distance / (targetDistance * 1000));
      const progressBarW = progressW * progress;
      
      const progressGradient = ctx.createLinearGradient(progressX, 0, progressX + progressW, 0);
      progressGradient.addColorStop(0, '#3b82f6');
      progressGradient.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = progressGradient;
      ctx.fillRect(progressX, progressY, progressBarW, progressH);
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${(distance / 1000).toFixed(1)} / ${targetDistance} km`,
        progressX + progressW / 2,
        progressY + 24
      );
      
      // STATS
      const statsX = w - 380;
      const statsY = h - 320;
      
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(statsX, statsY, 360, 100);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 3;
      ctx.strokeRect(statsX, statsY, 360, 100);
      
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'left';
      
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Time:', statsX + 15, statsY + 35);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${(time / 60).toFixed(1)} min`, statsX + 200, statsY + 35);
      
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Max Range:', statsX + 15, statsY + 70);
      ctx.fillStyle = '#a78bfa';
      ctx.fillText(`${estimatedRange.toFixed(0)} km`, statsX + 200, statsY + 70);
      
      // ALERTS
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      alerts.slice(-3).forEach((alert, idx) => {
        const alertY = 80 + idx * 50;
        const age = (Date.now() - alert.time) / 1000;
        const alpha = Math.max(0, 1 - age / 5);
        
        if (alpha > 0) {
          ctx.save();
          ctx.globalAlpha = alpha;
          
          if (alert.type === 'critical') {
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(w / 2 - 300, alertY - 20, 600, 45);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(alert.message, w / 2, alertY + 10);
          } else if (alert.type === 'warning') {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(w / 2 - 300, alertY - 20, 600, 45);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(alert.message, w / 2, alertY + 10);
          } else if (alert.type === 'success') {
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(w / 2 - 300, alertY - 20, 600, 45);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(alert.message, w / 2, alertY + 10);
          }
          
          ctx.restore();
        }
      });
      
      if (fuelBurned >= initialFuel && distance < targetDistance * 1000) {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.95)';
        ctx.fillRect(w / 2 - 300, h / 2 - 80, 600, 160);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(w / 2 - 300, h / 2 - 80, 600, 160);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚠️ CRASH! ⚠️', w / 2, h / 2 - 20);
        ctx.font = 'bold 32px monospace';
        ctx.fillText('OUT OF FUEL', w / 2, h / 2 + 30);
      }
      
      if (distance >= targetDistance * 1000 && fuelBurned < initialFuel) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.95)';
        ctx.fillRect(w / 2 - 300, h / 2 - 80, 600, 160);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(w / 2 - 300, h / 2 - 80, 600, 160);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('✈️ SUCCESS! ✈️', w / 2, h / 2 - 20);
        ctx.font = 'bold 32px monospace';
        ctx.fillText(`Fuel: ${(initialFuel - fuelBurned).toFixed(0)} kg`, w / 2, h / 2 + 30);
      }
      
      animationRef.current = requestAnimationFrame(render);
    };
    
    render();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [speed, time, fuelBurned, distance, weight, isRunning, fuelParticles, exhaustParticles, alerts, targetDistance, initialFuel, optimalSpeed, altitude, windSpeed, estimatedRange]);
  
  const reset = () => {
    setIsRunning(false);
    setTime(0);
    setFuelBurned(0);
    setDistance(0);
    setWeight(W_empty + W_payload + initialFuel * g);
    setFuelParticles([]);
    setExhaustParticles([]);
    setAlerts([]);
  };
  
  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 text-center">
          <h1 className="title">
            Advanced Fuel Optimizer
          </h1>
          <p className="subtitle">
            With Altitude & Wind Analysis
          </p>
        </div>
        
        <div className="mb-6 flex gap-4 justify-center flex-wrap">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="sim-button sim-button--primary sim-button--small flex items-center gap-2"
          >
            <Settings size={20} />
            {showSettings ? 'Hide' : 'Show'} Settings
          </button>

          <button
            onClick={() => setShowCalculator(!showCalculator)}
            className="sim-button sim-button--primary sim-button--small flex items-center gap-2"
          >
            <Calculator size={20} />
            Fuel Calculator
          </button>
        </div>
        
        {showCalculator && (
          <div className="mb-6 sim-card">
            <div className="flex items-center gap-3 mb-4">
              <Calculator className="text-cyan-400" size={28} />
              <h2 className="card-title">Fuel Calculator</h2>
            </div>

            <div className="sim-grid">
              <div className="space-y-4">
                <div>
                  <label className="block text-md font-bold mb-2">Distance: {calcDistance} km</label>
                  <input type="range" min="100" max="5000" step="50" value={calcDistance} onChange={(e) => setCalcDistance(Number(e.target.value))} className="w-full h-3 bg-slate-700 rounded-lg" />
                </div>

                <div>
                  <label className="block text-md font-bold mb-2">Speed: {calcSpeed} m/s</label>
                  <input type="range" min="150" max="300" value={calcSpeed} onChange={(e) => setCalcSpeed(Number(e.target.value))} className="w-full h-3 bg-slate-700 rounded-lg" />
                </div>

                <div>
                  <label className="block text-md font-bold mb-2">Altitude: {calcAltitude.toFixed(0)} m</label>
                  <input type="range" min="1000" max="13000" step="100" value={calcAltitude} onChange={(e) => setCalcAltitude(Number(e.target.value))} className="w-full h-3 bg-slate-700 rounded-lg" />
                </div>

                <div>
                  <label className="block text-md font-bold mb-2">Wind: {calcWindSpeed} m/s</label>
                  <input type="range" min="-50" max="50" value={calcWindSpeed} onChange={(e) => setCalcWindSpeed(Number(e.target.value))} className="w-full h-3 bg-slate-700 rounded-lg" />
                </div>
              </div>

              <div className="flex items-center justify-center">
                <div className="text-center bg-slate-800/50 rounded-2xl p-6 w-full">
                  <div className="text-4xl mb-2">⛽</div>
                  <div className="text-xl font-bold text-slate-300 mb-2">Fuel Required</div>
                  <div className="text-4xl font-bold text-cyan-400 mb-2">{calculatedFuel.toFixed(0)}</div>
                  <div className="text-md text-slate-400">kg</div>
                  <div className="text-sm text-slate-500 mt-3">
                    Max Range: {calculateMaxRange(calculatedFuel, calcSpeed, calcAltitude, calcWindSpeed).toFixed(0)} km
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {showSettings && (
          <div className="mb-6 sim-card">
            <h2 className="card-title">Flight Configuration</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-md font-bold mb-2">Target: {targetDistance} km</label>
                <input type="range" min="100" max="5000" step="50" value={targetDistance} onChange={(e) => !isRunning && setTargetDistance(Number(e.target.value))} disabled={isRunning} className="w-full h-4 bg-slate-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-md font-bold mb-2">Fuel: {initialFuel.toLocaleString()} kg</label>
                <input type="range" min="5000" max="50000" step="1000" value={initialFuel} onChange={(e) => !isRunning && setInitialFuel(Number(e.target.value))} disabled={isRunning} className="w-full h-4 bg-slate-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-md font-bold mb-2">Wind: {windSpeed} m/s</label>
                <input type="range" min="-50" max="50" value={windSpeed} onChange={(e) => !isRunning && setWindSpeed(Number(e.target.value))} disabled={isRunning} className="w-full h-4 bg-slate-700 rounded-lg" />
                <div className="text-sm text-slate-400 mt-1">
                  {windSpeed > 0 ? 'Tailwind helps' : windSpeed < 0 ? 'Headwind hinders' : 'No wind'}
                </div>
              </div>

              <div>
                <label className="block text-md font-bold mb-2">Altitude: {altitude.toFixed(0)} m ({(altitude * 3.28).toFixed(0)} ft)</label>
                <input type="range" min="1000" max="13000" step="100" value={altitude} onChange={(e) => !isRunning && setAltitude(Number(e.target.value))} disabled={isRunning} className="w-full h-4 bg-slate-700 rounded-lg" />
              </div>
            </div>

            <div className="mt-6 sim-card" style={{background:'linear-gradient(90deg,#052e36,#06324b)', border:'1px solid rgba(16,185,129,0.08)'}}>
              <h3 className="card-title" style={{color:'#86efac'}}>AI Recommendations</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div>
                  <div className="text-sm text-slate-400">Optimal Speed</div>
                  <div className="text-2xl font-bold text-green-400">{optimalSpeed} m/s</div>
                </div>
                <div>
                  <div className="text-sm text-slate-400">Est. Fuel</div>
                  <div className="text-2xl font-bold text-blue-400">{estimatedFuelNeeded.toFixed(0)} kg</div>
                </div>
                <div>
                  <div className="text-sm text-slate-400">Max Range</div>
                  <div className="text-2xl font-bold text-purple-400">{estimatedRange.toFixed(0)} km</div>
                </div>
                <div>
                  <div className="text-sm text-slate-400">Status</div>
                  <div className={`text-2xl font-bold ${canReachDestination ? 'text-green-400' : 'text-red-400'}`}>
                    {canReachDestination ? '✅' : '⚠️'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div className="mb-6 sim-card">
          <div style={{padding:'6px'}}>
            <canvas 
              ref={canvasRef} 
              width={1400} 
              height={800}
              className="w-full rounded-2xl cursor-pointer"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            />
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="sim-card">
            <h2 className="card-title">Speed Control</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-md font-bold mb-2">Cruise Speed: {speed} m/s ({(speed * 1.944).toFixed(0)} kts)</label>
                <input type="range" min={MIN_SPEED} max={MAX_SPEED} value={speed} onChange={(e) => !isRunning && setSpeed(Number(e.target.value))} disabled={isRunning} className="w-full h-4 bg-slate-700 rounded-lg" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button onClick={() => !isRunning && setSpeed(180)} disabled={isRunning} className="sim-button sim-button--slow sim-button--small">
                  Slow<br/>180
                </button>
                <button onClick={() => !isRunning && optimalSpeed && setSpeed(optimalSpeed)} disabled={isRunning || !optimalSpeed} className="sim-button sim-button--optimal sim-button--small">
                  Optimal<br/>{optimalSpeed || '---'}
                </button>
                <button onClick={() => !isRunning && setSpeed(280)} disabled={isRunning} className="sim-button sim-button--fast sim-button--small">
                  Fast<br/>280
                </button>
              </div>
            </div>
          </div>

          <div className="sim-card">
            <h2 className="card-title">Mission Control</h2>

            <div className="space-y-4">
              <button
                onClick={() => setIsRunning(!isRunning)}
                disabled={fuelBurned >= initialFuel || distance >= targetDistance * 1000}
                className={`sim-button sim-button--large w-full ${isRunning ? 'sim-button--pause' : 'sim-button--start'} disabled:sim-button`}
              >
                {isRunning ? <><Pause size={20} /> PAUSE</> : <><Play size={20} /> START FLIGHT</>}
              </button>

              <button
                onClick={reset}
                className="sim-button sim-button--reset sim-button--large w-full flex items-center justify-center gap-3"
              >
                <RotateCcw size={20} />
                RESET
              </button>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="bg-slate-800 rounded-xl p-4 text-center">
                  <div className="text-sm text-slate-400 mb-1">Fuel Flow</div>
                  <div className="text-xl font-bold text-yellow-400">
                    {(calculateFuelFlow(weight, speed, altitude) * 3600).toFixed(1)} kg/h
                  </div>
                </div>
                <div className="bg-slate-800 rounded-xl p-4 text-center">
                  <div className="text-sm text-slate-400 mb-1">Ground Speed</div>
                  <div className="text-xl font-bold text-cyan-400">
                    {getGroundSpeed(speed, windSpeed).toFixed(0)} m/s
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-6 sim-card">
          <h3 className="card-title">Physics Info</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-slate-400">Wing Area</div>
              <div className="font-bold">{S} m²</div>
            </div>
            <div>
              <div className="text-slate-400">Empty Weight</div>
              <div className="font-bold">{(W_empty / g).toFixed(0)} kg</div>
            </div>
            <div>
              <div className="text-slate-400">Payload</div>
              <div className="font-bold">{(W_payload / g).toFixed(0)} kg</div>
            </div>
            <div>
              <div className="text-slate-400">Current Weight</div>
              <div className="font-bold text-purple-400">{(weight / g).toFixed(0)} kg</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FuelConsumptionSimulator;