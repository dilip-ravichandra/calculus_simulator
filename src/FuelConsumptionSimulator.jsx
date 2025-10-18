import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Zap, Droplet, TrendingUp } from 'lucide-react';

const FuelConsumptionSimulator = () => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  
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
  
  // Three simultaneous simulations at different speeds
  const [speeds] = useState([180, 235, 280]); // slow, optimal, fast
  const [simulations, setSimulations] = useState([
    { speed: 180, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true },
    { speed: 235, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true },
    { speed: 280, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true }
  ]);
  
  const [isRunning, setIsRunning] = useState(false);
  const [particleSystems, setParticleSystems] = useState([[], [], []]);
  
  // Physics calculations
  const calculateCL = (W, V) => {
    return (2.0 * W) / (rho * V * V * S);
  };
  
  const calculateDrag = (W, V) => {
    const cl = calculateCL(W, V);
    const CD = CD0 + k * cl * cl;
    return 0.5 * rho * V * V * S * CD;
  };
  
  const calculateFuelFlow = (W, V) => {
    return TSFC * calculateDrag(W, V);
  };
  
  const calculateFuelPerKm = (W, V) => {
    const fuelFlow = calculateFuelFlow(W, V);
    const fuelPerSecond = fuelFlow;
    const distancePerSecond = V / 1000; // km/s
    return fuelPerSecond / distancePerSecond;
  };
  
  // Simulation update
  useEffect(() => {
    if (isRunning) {
      const dt = 0.1;
      const interval = setInterval(() => {
        setSimulations(prevSims => 
          prevSims.map(sim => {
            if (!sim.active) return sim;
            
            const fuelFlow = calculateFuelFlow(sim.weight, sim.speed);
            const dW = fuelFlow * dt * g;
            const newWeight = sim.weight - dW;
            const newFuelBurned = sim.fuelBurned + fuelFlow * dt;
            
            // Stop if out of fuel
            if (newFuelBurned >= fuel_mass_kg) {
              return { ...sim, active: false };
            }
            
            return {
              ...sim,
              time: sim.time + dt,
              weight: newWeight,
              fuelBurned: newFuelBurned,
              distance: sim.distance + sim.speed * dt
            };
          })
        );
        
        // Update particle systems (fuel consumption visualization)
        setParticleSystems(prev => 
          prev.map((particles, idx) => {
            const sim = simulations[idx];
            const fuelFlow = calculateFuelFlow(sim.weight, sim.speed);
            const intensity = fuelFlow / 0.8; // normalized intensity
            
            // Add new particles
            const newParticles = [];
            if (Math.random() < intensity * 0.5 && sim.active) {
              newParticles.push({
                x: 0,
                y: 0,
                vx: (Math.random() - 0.5) * 2,
                vy: Math.random() * 3 + 2,
                life: 1.0,
                size: Math.random() * 3 + 2
              });
            }
            
            // Update existing particles
            const updated = particles
              .map(p => ({
                ...p,
                x: p.x + p.vx,
                y: p.y + p.vy,
                vy: p.vy + 0.1,
                life: p.life - 0.02
              }))
              .filter(p => p.life > 0);
            
            return [...updated, ...newParticles].slice(-50);
          })
        );
      }, 50);
      
      return () => clearInterval(interval);
    }
  }, [isRunning, simulations]);
  
  // Canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    
    const render = () => {
      // Background
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#0f172a');
      gradient.addColorStop(0.5, '#1e293b');
      gradient.addColorStop(1, '#334155');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      
      // Animated grid background
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.1)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      const offset = (Date.now() * 0.02) % gridSize;
      
      for (let i = 0; i < w; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i + offset, 0);
        ctx.lineTo(i + offset, h);
        ctx.stroke();
      }
      for (let i = 0; i < h; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, i + offset);
        ctx.lineTo(w, i + offset);
        ctx.stroke();
      }
      
      // Draw three aircraft at different positions
      const lanes = [h * 0.25, h * 0.5, h * 0.75];
      const colors = ['#ef4444', '#22c55e', '#f59e0b']; // red, green, orange
      const labels = ['SLOW', 'OPTIMAL', 'FAST'];
      
      simulations.forEach((sim, idx) => {
        const laneY = lanes[idx];
        const progress = (sim.distance * 0.05) % w;
        const planeX = 100 + progress;
        
        ctx.save();
        
        // Lane separator
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(0, laneY - 60);
        ctx.lineTo(w, laneY - 60);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Speed label
        ctx.fillStyle = colors[idx];
        ctx.font = 'bold 20px monospace';
        ctx.fillText(labels[idx], 20, laneY - 70);
        ctx.font = '16px monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillText(`${sim.speed} m/s`, 20, laneY - 45);
        
        // Draw fuel particles
        ctx.translate(planeX - 40, laneY - 10);
        particleSystems[idx].forEach(p => {
          ctx.fillStyle = `rgba(255, ${100 + p.life * 100}, 0, ${p.life * 0.6})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
        
        // Draw aircraft
        ctx.save();
        ctx.translate(planeX, laneY);
        
        // Aircraft body
        ctx.fillStyle = colors[idx];
        ctx.shadowColor = colors[idx];
        ctx.shadowBlur = sim.active ? 20 : 0;
        
        // Fuselage
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Wings
        ctx.fillStyle = colors[idx];
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(-25, -35);
        ctx.lineTo(0, -30);
        ctx.lineTo(15, 0);
        ctx.lineTo(0, 30);
        ctx.lineTo(-25, 35);
        ctx.closePath();
        ctx.fill();
        
        // Cockpit
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(25, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        
        // Engine glow
        if (sim.active && isRunning) {
          const glowIntensity = 0.3 + Math.sin(Date.now() * 0.01) * 0.2;
          ctx.fillStyle = `rgba(255, 150, 0, ${glowIntensity})`;
          ctx.beginPath();
          ctx.arc(-35, 0, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        
        ctx.restore();
        
        // Fuel bar
        const barX = w - 250;
        const barY = laneY - 40;
        const barW = 200;
        const barH = 25;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(barX, barY, barW, barH);
        
        const fuelPercent = Math.max(0, (fuel_mass_kg - sim.fuelBurned) / fuel_mass_kg);
        const fuelBarW = barW * fuelPercent;
        
        const fuelGradient = ctx.createLinearGradient(barX, 0, barX + barW, 0);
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
        ctx.fillRect(barX, barY, fuelBarW, barH);
        
        // Fuel text
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${(fuelPercent * 100).toFixed(1)}%`, barX + barW / 2, barY + 18);
        
        // Stats overlay
        ctx.textAlign = 'left';
        ctx.font = '13px monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        
        const statsX = barX;
        const statsY = laneY + 10;
        
        ctx.fillText(`Distance: ${(sim.distance / 1000).toFixed(1)} km`, statsX, statsY);
        ctx.fillText(`Time: ${(sim.time / 60).toFixed(1)} min`, statsX, statsY + 18);
        ctx.fillText(`Burned: ${sim.fuelBurned.toFixed(0)} kg`, statsX, statsY + 36);
        
        const efficiency = calculateFuelPerKm(sim.weight, sim.speed);
        ctx.fillText(`Eff: ${efficiency.toFixed(3)} kg/km`, statsX, statsY + 54);
        
        if (!sim.active) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
          ctx.font = 'bold 16px monospace';
          ctx.fillText('OUT OF FUEL', statsX, statsY + 75);
        }
      });
      
      animationRef.current = requestAnimationFrame(render);
    };
    
    render();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [simulations, isRunning, particleSystems]);
  
  const reset = () => {
    setIsRunning(false);
    setSimulations([
      { speed: 180, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true },
      { speed: 235, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true },
      { speed: 280, time: 0, fuelBurned: 0, distance: 0, weight: W0, active: true }
    ]);
    setParticleSystems([[], [], []]);
  };
  
  // Calculate comparison metrics
  const getComparison = () => {
    const metrics = simulations.map(sim => ({
      speed: sim.speed,
      fuelBurned: sim.fuelBurned,
      distance: sim.distance / 1000,
      efficiency: calculateFuelPerKm(sim.weight, sim.speed),
      fuelPerHour: calculateFuelFlow(sim.weight, sim.speed) * 3600
    }));
    return metrics;
  };
  
  const comparison = getComparison();
  
  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 text-white p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent">
            Aircraft Fuel Consumption Simulator
          </h1>
          <p className="text-xl text-slate-300">
            Real-time comparison of fuel consumption at different cruise speeds
          </p>
        </div>
        
        {/* Main Canvas */}
        <div className="mb-8 bg-slate-900/50 rounded-2xl p-4 backdrop-blur border border-slate-700 shadow-2xl">
          <canvas 
            ref={canvasRef} 
            width={1200} 
            height={720}
            className="w-full rounded-xl"
          />
        </div>
        
        {/* Controls */}
        <div className="mb-8 bg-slate-900/50 rounded-2xl p-6 backdrop-blur border border-slate-700">
          <div className="flex flex-wrap gap-4 justify-center">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`sim-button ${
                isRunning ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
              } px-8 py-4 rounded-xl font-bold text-lg transition-all transform hover:scale-105 flex items-center gap-3 shadow-lg`}
            >
              {isRunning ? (
                <>
                  <Pause size={24} />
                  PAUSE SIMULATION
                </>
              ) : (
                <>
                  <Play size={24} />
                  START SIMULATION
                </>
              )}
            </button>
            
            <button
              onClick={reset}
              className="sim-button bg-slate-700 hover:bg-slate-600 px-8 py-4 rounded-xl font-bold text-lg transition-all transform hover:scale-105 flex items-center gap-3 shadow-lg"
            >
              <RotateCcw size={24} />
              RESET
            </button>
          </div>
        </div>
        
        {/* Comparison Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {comparison.map((metric, idx) => {
            const colors = ['red', 'green', 'orange'];
            const color = colors[idx];
            const labels = ['SLOW CRUISE', 'OPTIMAL CRUISE', 'FAST CRUISE'];
            const isOptimal = idx === 1;
            
            return (
              <div 
                key={idx}
                className={`bg-gradient-to-br from-slate-900/90 to-slate-800/90 rounded-2xl p-6 backdrop-blur border-2 ${
                  isOptimal ? 'border-green-500 shadow-green-500/50' : 'border-slate-700'
                } shadow-xl relative overflow-hidden`}
              >
                {isOptimal && (
                  <div className="absolute top-4 right-4">
                    <Zap className="text-green-400" size={32} />
                  </div>
                )}
                
                <div className={`text-${color}-400 font-bold text-2xl mb-4 flex items-center gap-2`}>
                  <div className={`w-4 h-4 rounded-full bg-${color}-400 animate-pulse`}></div>
                  {labels[idx]}
                </div>
                
                <div className="space-y-4">
                  <div className="bg-slate-800/50 rounded-lg p-4">
                    <div className="text-slate-400 text-sm mb-1">Speed</div>
                    <div className="text-3xl font-bold">{metric.speed} m/s</div>
                    <div className="text-slate-400 text-sm">{(metric.speed * 1.944).toFixed(0)} knots</div>
                  </div>
                  
                  <div className="bg-slate-800/50 rounded-lg p-4">
                    <div className="text-slate-400 text-sm mb-1 flex items-center gap-2">
                      <Droplet size={16} />
                      Fuel Burned
                    </div>
                    <div className="text-2xl font-bold text-orange-400">
                      {simulations[idx].fuelBurned.toFixed(0)} kg
                    </div>
                  </div>
                  
                  <div className="bg-slate-800/50 rounded-lg p-4">
                    <div className="text-slate-400 text-sm mb-1">Distance</div>
                    <div className="text-2xl font-bold text-cyan-400">
                      {metric.distance.toFixed(1)} km
                    </div>
                  </div>
                  
                  <div className="bg-slate-800/50 rounded-lg p-4">
                    <div className="text-slate-400 text-sm mb-1 flex items-center gap-2">
                      <TrendingUp size={16} />
                      Fuel Efficiency
                    </div>
                    <div className={`text-2xl font-bold ${isOptimal ? 'text-green-400' : 'text-yellow-400'}`}>
                      {metric.efficiency.toFixed(3)} kg/km
                    </div>
                  </div>
                  
                  <div className="bg-slate-800/50 rounded-lg p-4">
                    <div className="text-slate-400 text-sm mb-1">Fuel Flow Rate</div>
                    <div className="text-xl font-bold">
                      {metric.fuelPerHour.toFixed(1)} kg/hr
                    </div>
                  </div>
                </div>
                
                {isOptimal && (
                  <div className="mt-4 bg-green-900/30 border border-green-700 rounded-lg p-3 text-center">
                    <div className="text-green-400 font-bold">✨ MOST EFFICIENT ✨</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        
        {/* Physics Info */}
        <div className="mt-8 bg-slate-900/50 rounded-2xl p-6 backdrop-blur border border-slate-700">
          <h3 className="text-xl font-bold mb-4 text-cyan-400">Aircraft Parameters</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-slate-400">Wing Area</div>
              <div className="font-bold">{S} m²</div>
            </div>
            <div>
              <div className="text-slate-400">Initial Fuel</div>
              <div className="font-bold">{fuel_mass_kg.toLocaleString()} kg</div>
            </div>
            <div>
              <div className="text-slate-400">Cruise Altitude</div>
              <div className="font-bold">35,000 ft</div>
            </div>
            <div>
              <div className="text-slate-400">Air Density</div>
              <div className="font-bold">{rho} kg/m³</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FuelConsumptionSimulator;