import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon, CloudRain, Zap, Shield, Trophy, Users, Eye, Sparkles } from 'lucide-react';

type PitchSize = '5v5' | '7v7';
type Condition = 'dry' | 'dewy' | 'rainy';
type TimeOfDay = 'day' | 'night';

export default function PitchSimulator() {
  const [pitchSize, setPitchSize] = useState<PitchSize>('5v5');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [condition, setCondition] = useState<Condition>('dry');

  // Interactive player coordinates for 5v5 vs 7v7
  // Coordinates are percentages: [x, y] of the pitch layout
  const players5v5 = {
    teamA: [
      { id: 'a1', role: 'GK', x: 8, y: 50 },
      { id: 'a2', role: 'DEF', x: 28, y: 50 },
      { id: 'a3', role: 'MID', x: 42, y: 25 },
      { id: 'a4', role: 'MID', x: 42, y: 75 },
      { id: 'a5', role: 'FWD', x: 48, y: 50 },
    ],
    teamB: [
      { id: 'b1', role: 'GK', x: 92, y: 50 },
      { id: 'b2', role: 'DEF', x: 72, y: 50 },
      { id: 'b3', role: 'MID', x: 58, y: 25 },
      { id: 'b4', role: 'MID', x: 58, y: 75 },
      { id: 'b5', role: 'FWD', x: 52, y: 50 },
    ]
  };

  const players7v7 = {
    teamA: [
      { id: 'a1', role: 'GK', x: 8, y: 50 },
      { id: 'a2', role: 'DEF', x: 25, y: 25 },
      { id: 'a3', role: 'DEF', x: 25, y: 75 },
      { id: 'a4', role: 'MID', x: 38, y: 50 },
      { id: 'a5', role: 'MID', x: 45, y: 20 },
      { id: 'a6', role: 'MID', x: 45, y: 80 },
      { id: 'a7', role: 'FWD', x: 48, y: 50 },
    ],
    teamB: [
      { id: 'b1', role: 'GK', x: 92, y: 50 },
      { id: 'b2', role: 'DEF', x: 75, y: 25 },
      { id: 'b3', role: 'DEF', x: 75, y: 75 },
      { id: 'b4', role: 'MID', x: 62, y: 50 },
      { id: 'b5', role: 'MID', x: 55, y: 20 },
      { id: 'b6', role: 'MID', x: 55, y: 80 },
      { id: 'b7', role: 'FWD', x: 52, y: 50 },
    ]
  };

  const activePlayers = pitchSize === '5v5' ? players5v5 : players7v7;

  // Analysis parameters based on selected options
  const getPitchAnalysis = () => {
    switch (condition) {
      case 'dewy':
        return {
          ballSpeed: 'Fast & Slick',
          ballSpeedColor: 'text-amber-600 bg-amber-50 border-amber-100',
          grip: 'Moderate',
          gripPercent: 75,
          footwear: 'AG (Artificial Grass) / TF (Turf) studs',
          proTip: 'Perfect morning/late-evening atmosphere for low-driven shots. Ball skids quickly over the grass surface.'
        };
      case 'rainy':
        return {
          ballSpeed: 'Ultra Fast',
          ballSpeedColor: 'text-blue-600 bg-blue-50 border-blue-100',
          grip: 'Low Slippery',
          gripPercent: 45,
          footwear: 'AG studs with firm rubber pattern',
          proTip: 'Slick grass means long distance shooting is highly effective. Keep passes firm and grounded.'
        };
      case 'dry':
      default:
        return {
          ballSpeed: 'Balanced & True',
          ballSpeedColor: 'text-emerald-600 bg-emerald-50 border-emerald-100',
          grip: 'Maximum Traction',
          gripPercent: 98,
          footwear: 'TF (Turf) / Flat Indoor Shoes',
          proTip: 'Optimal grip and predictability. Great for agile wingers and precise short tiki-taka passing.'
        };
    }
  };

  const analysis = getPitchAnalysis();

  return (
    <section className="py-24 bg-white border-t border-zinc-100">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="px-3 py-1 text-xs font-semibold tracking-wider text-emerald-600 uppercase bg-emerald-50 rounded-full">
            Atmosphere Experience
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">
            Interactive Pitch Simulator
          </h2>
          <p className="mt-4 text-lg text-zinc-600">
            Tune the pitch setup, toggle sizes, light conditions, and ground wetness to preview your optimal game environment.
          </p>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Controls Column */}
          <div className="lg:col-span-4 flex flex-col justify-between space-y-6 text-left">
            
            {/* Control Panel Card */}
            <div className="bg-zinc-50 p-6 rounded-2xl border border-zinc-200/60 shadow-sm space-y-6">
              <h3 className="text-lg font-bold text-zinc-900 flex items-center gap-2 border-b border-zinc-200/60 pb-3">
                <Sparkles className="h-5 w-5 text-emerald-600" />
                Pitch Configurator
              </h3>

              {/* Pitch Size Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Pitch Format</label>
                <div className="grid grid-cols-2 gap-2 bg-zinc-200/50 p-1 rounded-xl border border-zinc-200/80">
                  <button
                    onClick={() => setPitchSize('5v5')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                      pitchSize === '5v5'
                        ? 'bg-white text-emerald-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    5v5 Mini Turf
                  </button>
                  <button
                    onClick={() => setPitchSize('7v7')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                      pitchSize === '7v7'
                        ? 'bg-white text-emerald-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    7v7 Full Field
                  </button>
                </div>
              </div>

              {/* Time of Day Slider */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Time & Lighting</label>
                <div className="grid grid-cols-2 gap-2 bg-zinc-200/50 p-1 rounded-xl border border-zinc-200/80">
                  <button
                    onClick={() => setTimeOfDay('day')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
                      timeOfDay === 'day'
                        ? 'bg-white text-emerald-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <Sun className="h-4 w-4 shrink-0" />
                    Daylight
                  </button>
                  <button
                    onClick={() => setTimeOfDay('night')}
                    className={`py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
                      timeOfDay === 'night'
                        ? 'bg-white text-emerald-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <Moon className="h-4 w-4 shrink-0" />
                    Floodlit Night
                  </button>
                </div>
              </div>

              {/* Ground Condition Toggle */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider block">Grass Surface Moisture</label>
                <div className="grid grid-cols-3 gap-1 bg-zinc-200/50 p-1 rounded-xl border border-zinc-200/80">
                  {[
                    { id: 'dry', label: 'Dry', icon: Sun },
                    { id: 'dewy', label: 'Dewy', icon: Sparkles },
                    { id: 'rainy', label: 'Rainy', icon: CloudRain }
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setCondition(item.id as Condition)}
                      className={`py-2 px-1 text-[11px] font-bold rounded-lg flex flex-col items-center gap-1 transition-all ${
                        condition === item.id
                          ? 'bg-white text-emerald-600 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      <item.icon className="h-3.5 w-3.5 shrink-0" />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Analysis Card */}
            <div className="bg-emerald-950 text-white p-6 rounded-2xl shadow-lg border border-emerald-900 flex-1 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3">Live Turf Match Report</h4>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm border-b border-emerald-900/60 pb-2">
                    <span className="text-emerald-300">Ball Speed Index:</span>
                    <span className={`px-2 py-0.5 text-xs font-bold rounded-md ${analysis.ballSpeedColor}`}>
                      {analysis.ballSpeed}
                    </span>
                  </div>
                  
                  <div className="space-y-1.5 border-b border-emerald-900/60 pb-2">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-emerald-300">Traction Grip Level:</span>
                      <span className="font-bold text-white text-xs">{analysis.gripPercent}%</span>
                    </div>
                    <div className="w-full bg-emerald-900/50 rounded-full h-1.5 overflow-hidden">
                      <motion.div
                        className="bg-emerald-400 h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${analysis.gripPercent}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    </div>
                  </div>

                  <div className="text-sm">
                    <span className="text-emerald-300 block mb-1">Recommended Footwear:</span>
                    <span className="font-semibold text-white bg-emerald-900/40 border border-emerald-800/40 px-2.5 py-1 rounded-lg block text-xs">
                      {analysis.footwear}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-emerald-900/40 text-xs text-emerald-200 leading-relaxed italic">
                <span className="font-bold text-white block not-italic mb-1">Coaches Corner Pro-Tip:</span>
                "{analysis.proTip}"
              </div>
            </div>

          </div>

          {/* Interactive Pitch Column */}
          <div className="lg:col-span-8 flex flex-col bg-zinc-950 p-6 rounded-3xl border border-zinc-800 shadow-2xl relative overflow-hidden">
            
            {/* Ambient Floodlight Beams Layer (Night Mode) */}
            <AnimatePresence>
              {timeOfDay === 'night' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.15 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1 }}
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `
                      radial-gradient(circle at 5% 5%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
                      radial-gradient(circle at 95% 5%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
                      radial-gradient(circle at 5% 95%, rgba(253, 224, 71, 0.4) 0%, transparent 60%),
                      radial-gradient(circle at 95% 95%, rgba(253, 224, 71, 0.4) 0%, transparent 60%)
                    `
                  }}
                />
              )}
            </AnimatePresence>

            {/* Glowing Floodlights Corner Indicators (Night Mode) */}
            <div className="absolute top-4 left-4 z-10 flex gap-1 items-center bg-zinc-900/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-zinc-800 text-[11px] text-zinc-400">
              <span className={`w-2 h-2 rounded-full ${timeOfDay === 'night' ? 'bg-yellow-400 animate-pulse' : 'bg-zinc-600'}`} />
              <span>Floodlights: {timeOfDay === 'night' ? 'HIGH-INTENSITY BEAMS ACTIVE' : 'STANDBY'}</span>
            </div>

            <div className="absolute top-4 right-4 z-10 flex gap-2">
              <span className="bg-emerald-900/80 backdrop-blur-md px-2.5 py-1 rounded-full border border-emerald-800 text-[10px] font-bold text-emerald-400 uppercase">
                {pitchSize} Pitch
              </span>
            </div>

            {/* Simulated Pitch Field */}
            <div className="flex-1 flex items-center justify-center py-6">
              <div className="relative w-full max-w-[650px] aspect-[16/10] bg-emerald-800 rounded-2xl border-4 border-emerald-100/10 shadow-inner overflow-hidden transition-all duration-700"
                style={{
                  backgroundImage: condition === 'rainy' 
                    ? 'radial-gradient(ellipse at center, rgba(16,185,129,0.95) 0%, rgba(4,120,87,0.98) 100%)' 
                    : condition === 'dewy'
                      ? 'linear-gradient(135deg, rgba(16,185,129,0.9) 0%, rgba(5,150,105,0.95) 100%)'
                      : 'linear-gradient(to right, #047857 0%, #065f46 100%)'
                }}
              >
                {/* Grass texture pattern */}
                <div className="absolute inset-0 opacity-10 pointer-events-none"
                  style={{
                    backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.15) 40px, rgba(0,0,0,0.15) 80px)`
                  }}
                />

                {/* Outer Field Lines (White Paint Overlay) */}
                <div className="absolute inset-4 border border-white/20 rounded-xl pointer-events-none">
                  {/* Center line */}
                  <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-white/20" />
                  
                  {/* Center circle */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 border border-white/20 rounded-full" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/30 rounded-full" />

                  {/* Left Penalty Box */}
                  <div className="absolute top-1/4 bottom-1/4 left-0 w-16 border-r border-t border-b border-white/20" />
                  <div className="absolute top-[42%] bottom-[42%] left-0 w-6 border-r border-t border-b border-white/20" />
                  <div className="absolute top-1/2 left-12 -translate-y-1/2 w-1 h-1 bg-white/30 rounded-full" />

                  {/* Right Penalty Box */}
                  <div className="absolute top-1/4 bottom-1/4 right-0 w-16 border-l border-t border-b border-white/20" />
                  <div className="absolute top-[42%] bottom-[42%] right-0 w-6 border-l border-t border-b border-white/20" />
                  <div className="absolute top-1/2 right-12 -translate-y-1/2 w-1 h-1 bg-white/30 rounded-full" />
                </div>

                {/* Animated Rain Particles (if Rainy) */}
                <AnimatePresence>
                  {condition === 'rainy' && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.25 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundImage: `url('https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?q=80&w=400&auto=format&fit=crop')`,
                        backgroundSize: 'cover',
                        mixBlendMode: 'screen'
                      }}
                    />
                  )}
                </AnimatePresence>

                {/* Team A Players (Blue Gems) */}
                {activePlayers.teamA.map((p) => (
                  <motion.div
                    key={p.id}
                    layoutId={p.id}
                    className="absolute w-6 h-6 sm:w-8 sm:h-8 bg-blue-600 rounded-full border-2 border-white text-[9px] sm:text-xs font-bold text-white flex items-center justify-center shadow-md cursor-help select-none z-10 hover:scale-110 active:scale-95 transition-all"
                    style={{
                      left: `${p.x}%`,
                      top: `${p.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    title={`${p.role} Position`}
                    whileHover={{ scale: 1.15 }}
                    transition={{ type: 'spring', stiffness: 100, damping: 15 }}
                  >
                    {p.role}
                  </motion.div>
                ))}

                {/* Team B Players (Red/Yellow Gems) */}
                {activePlayers.teamB.map((p) => (
                  <motion.div
                    key={p.id}
                    layoutId={p.id}
                    className="absolute w-6 h-6 sm:w-8 sm:h-8 bg-amber-500 rounded-full border-2 border-white text-[9px] sm:text-xs font-bold text-zinc-900 flex items-center justify-center shadow-md cursor-help select-none z-10 hover:scale-110 active:scale-95 transition-all"
                    style={{
                      left: `${p.x}%`,
                      top: `${p.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    title={`${p.role} Position`}
                    whileHover={{ scale: 1.15 }}
                    transition={{ type: 'spring', stiffness: 100, damping: 15 }}
                  >
                    {p.role}
                  </motion.div>
                ))}

                {/* Simulated Football Ball! */}
                <motion.div
                  className="absolute w-4 h-4 bg-white rounded-full border border-zinc-950 flex items-center justify-center shadow-lg z-20"
                  animate={{
                    left: ['50%', '35%', '65%', '50%'],
                    top: ['50%', '30%', '70%', '50%'],
                  }}
                  transition={{
                    duration: condition === 'rainy' ? 6 : condition === 'dewy' ? 8 : 12,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  style={{
                    transform: 'translate(-50%, -50%)',
                  }}
                >
                  <div className="w-2.5 h-2.5 bg-zinc-900 rounded-full opacity-10" />
                </motion.div>

              </div>
            </div>

            {/* Bottom guide info */}
            <div className="flex flex-wrap justify-between items-center text-xs text-zinc-400 border-t border-zinc-800/80 pt-4 gap-2 text-left">
              <div className="flex gap-4">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-600 block" /> Team Blue (Defending)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500 block" /> Team Gold (Attacking)</span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Drag or hover players to explore positions. Motion path simulated at 60 FPS.
              </p>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
