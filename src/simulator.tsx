import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Droplet, Gauge } from 'lucide-react';

type FuelParticle = { y: number; speed: number; life: number; size: number };
type ExhaustParticle = { x: number; y: number; vx: number; vy: number; life: number; size: number };

const FuelConsumptionSimulator: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  
  // Aircraft & atmosphere params (from your code)
  const S = 122.6;
  const CD0 = 0.02;
  const k = 0.045;
  const TSFC = 1.8e-5;
  const rho = 0.364;
  const g = 9.80665;
  
  const W_payload = 20000 * g;
  const W_empty = 100000 * g;
  const fuel_mass_kg = 30000;
  const W0 = W_empty + W_payload + fuel_mass_kg * g;
  
  const [speed, setSpeed] = useState<number>(235);
  const [time, setTime] = useState<number>(0);
  const [fuelBurned, setFuelBurned] = useState<number>(0);
  const [distance, setDistance] = useState<number>(0);
  const [weight, setWeight] = useState<number>(W0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [fuelParticles, setFuelParticles] = useState<FuelParticle[]>([]);
  const [exhaustParticles, setExhaustParticles] = useState<ExhaustParticle[]>([]);
  
  // Physics calculations
  const calculateCL = (W: number, V: number): number => {
    return (2.0 * W) / (rho * V * V * S);
  };
  
  const calculateDrag = (W: number, V: number): number => {
    const cl = calculateCL(W, V);
    const CD = CD0 + k * cl * cl;
    return 0.5 * rho * V * V * S * CD;
  };
  
  const calculateFuelFlow = (W: number, V: number): number => {
    return TSFC * calculateDrag(W, V);
  };
  
  const calculateFuelPerKm = (W: number, V: number): number => {
    const fuelFlow = calculateFuelFlow(W, V);
    const fuelPerSecond = fuelFlow;
    const distancePerSecond = V / 1000;
    return fuelPerSecond / distancePerSecond;
  };
  
  // Simulation update
  useEffect(() => {
    if (isRunning && fuelBurned < fuel_mass_kg) {
      const dt = 0.1;
      const interval = window.setInterval(() => {
        setTime(t => t + dt);
        
        setWeight(w => {
          const fuelFlow = calculateFuelFlow(w, speed);
          const dW = fuelFlow * dt * g;
          return w - dW;
        });
        
        setFuelBurned(fb => {
          const newFuel = fb + calculateFuelFlow(weight, speed) * dt;
          return Math.min(newFuel, fuel_mass_kg);
        });
        
        setDistance(d => d + speed * dt);
        
        // Add fuel consumption particles
        const fuelFlow = calculateFuelFlow(weight, speed);
        const intensity = fuelFlow / 0.8;
        
        if (Math.random() < intensity * 0.3) {
          setFuelParticles(prev => [...prev, {
            y: 0,
            speed: Math.random() * 2 + 1,
            life: 1.0,
            size: Math.random() * 4 + 3
          }].slice(-30));
        }
        
        // Add exhaust particles
        if (Math.random() < 0.4) {
          setExhaustParticles(prev => [...prev, {
            x: 0,
            y: 0,
            vx: -(Math.random() * 3 + 2),
            vy: (Math.random() - 0.5) * 2,
            life: 1.0,
            size: Math.random() * 4 + 2
          }].slice(-40));
        }
      }, 50);
      
      return () => window.clearInterval(interval);
    }
  }, [isRunning, speed, weight, fuelBurned]);
  
  // Update particles
  useEffect(() => {
    if (isRunning) {
      const interval = window.setInterval(() => {
        setFuelParticles(prev => 
          prev.map(p => ({
            ...p,
            y: p.y + p.speed,
            life: p.life - 0.02
          })).filter(p => p.life > 0)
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
      
      return () => window.clearInterval(interval);
    }
  }, [isRunning]);
  
  // Canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const w = canvas.width;
    const h = canvas.height;
    
  const render = () => {
      // Background
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#0a0f1e');
      gradient.addColorStop(0.5, '#1a1f3a');
      gradient.addColorStop(1, '#2a2f4a');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      
      // Animated stars
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 150; i++) {
        const x = (i * 137.5 + Date.now() * 0.01) % w;
        const y = (i * 217.3) % h;
        const size = (i % 3) * 0.5 + 0.5;
        const twinkle = Math.sin(Date.now() * 0.001 + i) * 0.3 + 0.7;
        ctx.globalAlpha = twinkle;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1;
      
      // Grid
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.15)';
      ctx.lineWidth = 1;
      const gridSize = 50;
      const offset = (Date.now() * 0.05) % gridSize;
      
      for (let i = 0; i < w; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i + offset, 0);
        ctx.lineTo(i + offset, h);
        ctx.stroke();
      }
      
      // FUEL TANK - Left side with animated liquid
      const tankX = 80;
      const tankY = h * 0.25;
      const tankW = 120;
      const tankH = 400;
      const tankBorder = 8;
      
      // Tank outer glow
      ctx.shadowColor = '#3b82f6';
      ctx.shadowBlur = 20;
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = tankBorder;
      ctx.strokeRect(tankX - tankBorder/2, tankY - tankBorder/2, tankW + tankBorder, tankH + tankBorder);
      ctx.shadowBlur = 0;
      
      // Tank background
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(tankX, tankY, tankW, tankH);
      
      // Fuel level
      const fuelPercent = Math.max(0, (fuel_mass_kg - fuelBurned) / fuel_mass_kg);
      const fuelHeight = tankH * fuelPercent;
      const fuelY = tankY + (tankH - fuelHeight);
      
      // Fuel color gradient based on level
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
      
      // Animated fuel surface
      ctx.fillStyle = fuelGradient;
      ctx.fillRect(tankX, fuelY, tankW, fuelHeight);
      
      // Fuel wave effect
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= tankW; x += 5) {
        const wave = Math.sin(x * 0.1 + Date.now() * 0.005) * 3;
        if (x === 0) {
          ctx.moveTo(tankX + x, fuelY + wave);
        } else {
          ctx.lineTo(tankX + x, fuelY + wave);
        }
      }
      ctx.stroke();
      
      // Fuel consumption particles inside tank
      ctx.save();
      ctx.rect(tankX, tankY, tankW, tankH);
      ctx.clip();
      
      fuelParticles.forEach(p => {
        ctx.fillStyle = `rgba(255, 200, 0, ${p.life * 0.8})`;
        ctx.beginPath();
        ctx.arc(
          tankX + tankW / 2 + Math.sin(p.y * 0.1) * 20,
          fuelY + p.y,
          p.size * p.life,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });
      ctx.restore();
      
      // Tank labels
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', tankX + tankW / 2, tankY - 30);
      
      ctx.font = 'bold 32px monospace';
      ctx.fillText(`${(fuelPercent * 100).toFixed(0)}%`, tankX + tankW / 2, tankY - 60);
      
      // Fuel amount
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`${(fuel_mass_kg - fuelBurned).toFixed(0)} kg`, tankX + tankW / 2, tankY + tankH + 40);
      
      // Tank markings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.font = '16px monospace';
      ctx.textAlign = 'right';
      for (let i = 0; i <= 10; i++) {
        const markY = tankY + (tankH / 10) * i;
        ctx.beginPath();
        ctx.moveTo(tankX, markY);
        ctx.lineTo(tankX + 15, markY);
        ctx.stroke();
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.fillText(`${100 - i * 10}%`, tankX - 10, markY + 5);
      }
      
      // AIRCRAFT - Center
      const planeX = w * 0.5;
      const planeY = h * 0.5;
      const planeScale = 1.8;
      
      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.scale(planeScale, planeScale);
      
      // Exhaust particles
      exhaustParticles.forEach(p => {
        const alpha = p.life * 0.6;
        ctx.fillStyle = `rgba(255, ${150 + p.life * 50}, 0, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x - 50, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      });
      
      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(-70, 80, 140, 25);
      
      // Wings
      ctx.fillStyle = '#60a5fa';
      ctx.shadowColor = '#3b82f6';
      ctx.shadowBlur = 25;
      ctx.beginPath();
      ctx.moveTo(-50, 0);
      ctx.lineTo(-60, -70);
      ctx.lineTo(0, -65);
      ctx.lineTo(60, -70);
      ctx.lineTo(50, 0);
      ctx.lineTo(60, 70);
      ctx.lineTo(0, 65);
      ctx.lineTo(-60, 70);
      ctx.closePath();
      ctx.fill();
      
      // Fuselage
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.ellipse(0, 0, 60, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Cockpit
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(35, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      
      // Cockpit window
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.beginPath();
      ctx.arc(37, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      
      // Tail
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(-65, -8, 20, 16);
      ctx.fillRect(-70, -40, 12, 80);
      
      // Engines
      ctx.fillStyle = '#1e40af';
      ctx.fillRect(-35, -80, 25, 30);
      ctx.fillRect(-35, 50, 25, 30);
      
      // Engine glow
      if (isRunning) {
        const glowIntensity = 0.6 + Math.sin(Date.now() * 0.015) * 0.3;
        ctx.fillStyle = `rgba(255, 120, 0, ${glowIntensity})`;
        ctx.shadowColor = '#ff6600';
        ctx.shadowBlur = 30;
        ctx.fillRect(-33, -78, 21, 15);
        ctx.fillRect(-33, 52, 21, 15);
      }
      
      ctx.restore();
      
      // SPEEDOMETER - Right side
      const speedoX = w - 180;
      const speedoY = h * 0.35;
      const speedoRadius = 120;
      
      // Speedometer background
      ctx.shadowColor = '#8b5cf6';
      ctx.shadowBlur = 25;
      ctx.fillStyle = 'rgba(20, 20, 40, 0.8)';
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, speedoRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      
      // Speedometer border
      ctx.strokeStyle = '#8b5cf6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, speedoRadius, 0, Math.PI * 2);
      ctx.stroke();
      
      // Speed markings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 3;
      ctx.font = '18px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      for (let i = 150; i <= 300; i += 30) {
        const angle = ((i - 150) / 150) * Math.PI - Math.PI;
        const x1 = speedoX + Math.cos(angle) * (speedoRadius - 20);
        const y1 = speedoY + Math.sin(angle) * (speedoRadius - 20);
        const x2 = speedoX + Math.cos(angle) * (speedoRadius - 35);
        const y2 = speedoY + Math.sin(angle) * (speedoRadius - 35);
        
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        
        const labelX = speedoX + Math.cos(angle) * (speedoRadius - 55);
        const labelY = speedoY + Math.sin(angle) * (speedoRadius - 55);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fillText(i.toString(), labelX, labelY);
      }
      
      // Speed needle
      const speedAngle = ((speed - 150) / 150) * Math.PI - Math.PI;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.moveTo(speedoX, speedoY);
      ctx.lineTo(
        speedoX + Math.cos(speedAngle) * (speedoRadius - 30),
        speedoY + Math.sin(speedAngle) * (speedoRadius - 30)
      );
      ctx.stroke();
      ctx.shadowBlur = 0;
      
      // Center dot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(speedoX, speedoY, 10, 0, Math.PI * 2);
      ctx.fill();
      
      // Speed display
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${speed}`, speedoX, speedoY + 45);
      ctx.font = 'bold 20px monospace';
      ctx.fillText('m/s', speedoX, speedoY + 70);
      
      // Speedometer label
      ctx.font = 'bold 24px monospace';
      ctx.fillText('SPEED', speedoX, speedoY - 50);
      
      // STATS PANEL - Bottom right
      const statsX = w - 380;
      const statsY = h - 280;
      
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(statsX, statsY, 360, 260);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 4;
      ctx.strokeRect(statsX, statsY, 360, 260);
      
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('FLIGHT DATA', statsX + 20, statsY + 35);
      
      ctx.font = 'bold 22px monospace';
      const lineHeight = 38;
      let lineY = statsY + 75;
      
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Time:', statsX + 20, lineY);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${(time / 60).toFixed(1)} min`, statsX + 200, lineY);
      
      lineY += lineHeight;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Distance:', statsX + 20, lineY);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText(`${(distance / 1000).toFixed(1)} km`, statsX + 200, lineY);
      
      lineY += lineHeight;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Burned:', statsX + 20, lineY);
      ctx.fillStyle = '#fb923c';
      ctx.fillText(`${fuelBurned.toFixed(0)} kg`, statsX + 200, lineY);
      
      lineY += lineHeight;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Flow:', statsX + 20, lineY);
      const flowRate = calculateFuelFlow(weight, speed) * 3600;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`${flowRate.toFixed(0)} kg/h`, statsX + 200, lineY);
      
      lineY += lineHeight;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Efficiency:', statsX + 20, lineY);
      const efficiency = calculateFuelPerKm(weight, speed);
      ctx.fillStyle = efficiency < 0.18 ? '#22c55e' : '#f59e0b';
      ctx.fillText(`${efficiency.toFixed(3)} kg/km`, statsX + 200, lineY);
      
      // Out of fuel warning
      if (fuelBurned >= fuel_mass_kg) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.fillRect(w / 2 - 200, h / 2 - 60, 400, 120);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('OUT OF FUEL!', w / 2, h / 2 + 20);
      }
      
      animationRef.current = requestAnimationFrame(render);
    };
    
    render();
    
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [speed, time, fuelBurned, distance, weight, isRunning, fuelParticles, exhaustParticles]);
  
  const reset = () => {
    setIsRunning(false);
    setTime(0);
    setFuelBurned(0);
    setDistance(0);
    setWeight(W0);
    setFuelParticles([]);
    setExhaustParticles([]);
  };
  
  const currentFuelFlow = calculateFuelFlow(weight, speed) * 3600; // kg/hr
  const currentEfficiency = calculateFuelPerKm(weight, speed);
  
  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 text-center">
          <h1 className="text-5xl md:text-7xl font-bold mb-4 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Fuel Consumption Simulator
          </h1>
          <p className="text-2xl text-slate-300">
            Adjust speed and watch real-time fuel consumption
          </p>
        </div>
        
        {/* Main Canvas */}
        <div className="mb-6 bg-slate-900/50 rounded-3xl p-4 backdrop-blur border-2 border-slate-700 shadow-2xl">
          <canvas 
            ref={canvasRef} 
            width={1400} 
            height={800}
            className="w-full rounded-2xl"
          />
        </div>
        
        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Speed Control */}
          <div className="bg-slate-900/50 rounded-2xl p-8 backdrop-blur border-2 border-slate-700">
            <div className="flex items-center gap-3 mb-6">
              <Gauge className="text-purple-400" size={32} />
              <h2 className="text-3xl font-bold">Speed Control</h2>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="block text-2xl font-bold mb-4 text-slate-300">
                  Cruise Speed: {speed} m/s ({(speed * 1.944).toFixed(0)} knots)
                </label>
                <input
                  type="range"
                  min="150"
                  max="300"
                  value={speed}
                  onChange={(e) => !isRunning && setSpeed(Number(e.target.value))}
                  className="w-full h-4 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                  disabled={isRunning}
                />
                <div className="flex justify-between text-lg text-slate-400 mt-2">
                  <span>150 m/s</span>
                  <span>300 m/s</span>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => !isRunning && setSpeed(180)}
                  className="sim-button bg-slate-700 hover:bg-slate-600 px-4 py-3 rounded-xl text-lg font-bold transition"
                  disabled={isRunning}
                >
                  Slow
                </button>
                <button
                  onClick={() => !isRunning && setSpeed(235)}
                  className="sim-button bg-green-700 hover:bg-green-600 px-4 py-3 rounded-xl text-lg font-bold transition"
                  disabled={isRunning}
                >
                  Optimal
                </button>
                <button
                  onClick={() => !isRunning && setSpeed(280)}
                  className="sim-button bg-orange-700 hover:bg-orange-600 px-4 py-3 rounded-xl text-lg font-bold transition"
                  disabled={isRunning}
                >
                  Fast
                </button>
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="bg-slate-900/50 rounded-2xl p-8 backdrop-blur border-2 border-slate-700">
            <div className="flex items-center gap-3 mb-6">
              <Droplet className="text-blue-400" size={32} />
              <h2 className="text-3xl font-bold">Simulation Control</h2>
            </div>
            
            <div className="space-y-4">
              <button
                onClick={() => setIsRunning(!isRunning)}
                disabled={fuelBurned >= fuel_mass_kg}
                className={`sim-button w-full ${
                  isRunning ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                } disabled:bg-slate-600 disabled:cursor-not-allowed px-8 py-6 rounded-2xl font-bold text-2xl transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-xl`}
              >
                {isRunning ? (
                  <>
                    <Pause size={32} />
                    PAUSE FLIGHT
                  </>
                ) : (
                  <>
                    <Play size={32} />
                    START FLIGHT
                  </>
                )}
              </button>
              
              <button
                onClick={reset}
                className="sim-button w-full bg-slate-700 hover:bg-slate-600 px-8 py-6 rounded-2xl font-bold text-2xl transition-all transform hover:scale-105 flex items-center justify-center gap-4 shadow-xl"
              >
                <RotateCcw size={32} />
                RESET
              </button>
              
              <div className="bg-slate-800/50 rounded-xl p-6 space-y-3">
                <div className="flex justify-between items-center text-xl">
                  <span className="text-slate-400">Fuel Flow Rate:</span>
                  <span className="font-bold text-yellow-400">{currentFuelFlow.toFixed(0)} kg/hr</span>
                </div>
                <div className="flex justify-between items-center text-xl">
                  <span className="text-slate-400">Efficiency:</span>
                  <span className={`font-bold ${currentEfficiency < 0.18 ? 'text-green-400' : 'text-orange-400'}`}>
                    {currentEfficiency.toFixed(3)} kg/km
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FuelConsumptionSimulator;
