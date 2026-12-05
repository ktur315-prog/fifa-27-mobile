import React, { useRef, useState } from 'react';
import { InputManager } from '../game/engine/InputManager';

interface MobileControlsProps {
  input: InputManager;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ input }) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activePointerId, setActivePointerId] = useState<number | null>(null);
  const [sprinting, setSprinting] = useState(false);

  const maxRadius = 46;

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    // Invert Y so dragging up gives positive forward (+1)
    input.setVirtualStick(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    setActivePointerId(null);
    setKnob({ x: 0, y: 0 });
    input.setVirtualStick(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-5 pb-5">
      {/* Left Virtual Joystick */}
      <div
        ref={stickRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setActivePointerId(e.pointerId);
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId === e.pointerId) {
            updateStickFromEvent(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (activePointerId === e.pointerId) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            resetStick();
          }
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative flex h-36 w-36 items-center justify-center rounded-full border-2 border-white/25 bg-slate-950/65 shadow-lg"
      >
        <div className="h-24 w-24 rounded-full border border-white/10" />
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="absolute h-14 w-14 rounded-full border border-emerald-300/60 bg-emerald-500/85 shadow-md"
        />
      </div>

      {/* Right Ergonomic Action Buttons (Separated for Landscape Touch) */}
      <div className="pointer-events-auto flex items-end gap-4">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('switchPlayer')}
            className="flex h-12 w-16 items-center justify-center rounded-xl border border-white/20 bg-slate-900/85 text-xs font-bold tracking-wider text-slate-100 active:scale-95 active:bg-slate-700"
          >
            SWITCH
          </button>
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('skill')}
            className="flex h-12 w-16 items-center justify-center rounded-xl border border-amber-400/35 bg-slate-900/85 text-xs font-bold tracking-wider text-amber-300 active:scale-95 active:bg-amber-900/60"
          >
            SKILL
          </button>
          <button
            type="button"
            onPointerDown={() => {
              setSprinting(true);
              input.setVirtualSprint(true);
            }}
            onPointerUp={() => {
              setSprinting(false);
              input.setVirtualSprint(false);
            }}
            onPointerLeave={() => {
              setSprinting(false);
              input.setVirtualSprint(false);
            }}
            onPointerCancel={() => {
              setSprinting(false);
              input.setVirtualSprint(false);
            }}
            className={`flex h-12 w-16 items-center justify-center rounded-xl border text-xs font-bold tracking-wider transition-transform active:scale-95 ${
              sprinting
                ? 'border-emerald-300 bg-emerald-600 text-white'
                : 'border-white/20 bg-slate-900/85 text-slate-100'
            }`}
          >
            SPRINT
          </button>
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('tackle')}
            className="flex h-12 w-16 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-950/80 text-xs font-bold tracking-wider text-rose-200 active:scale-95 active:bg-rose-700"
          >
            SLIDE
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('lob')}
            className="flex h-14 w-16 items-center justify-center rounded-full border border-sky-400/40 bg-slate-900/85 text-xs font-bold tracking-wider text-sky-300 active:scale-95 active:bg-sky-700"
          >
            LOB
          </button>
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('through')}
            className="flex h-14 w-16 items-center justify-center rounded-full border border-indigo-400/40 bg-slate-900/85 text-xs font-bold tracking-wider text-indigo-200 active:scale-95 active:bg-indigo-700"
          >
            THRU
          </button>
          <button
            type="button"
            onPointerDown={() => input.triggerVirtualAction('pass')}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/70 bg-emerald-700/85 text-xs font-bold tracking-wider text-white active:scale-95 active:bg-emerald-500"
          >
            PASS
          </button>
          <button
            type="button"
            onPointerDown={() => input.setVirtualShoot(true)}
            onPointerUp={() => input.setVirtualShoot(false)}
            onPointerCancel={() => input.setVirtualShoot(false)}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400/80 bg-amber-600/90 text-xs font-bold tracking-wider text-white active:scale-95 active:bg-amber-500"
          >
            SHOOT
          </button>
        </div>
      </div>
    </div>
  );
};
