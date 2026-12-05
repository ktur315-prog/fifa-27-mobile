import React from 'react';
import { Camera, Pause, Play, RotateCcw, SkipForward, Trophy } from 'lucide-react';
import { Club, MatchHudState, TeamMatchStats } from '../game/types';
import { InputManager } from '../game/engine/InputManager';
import { MobileControls } from './MobileControls';

interface MatchHudProps {
  hud: MatchHudState;
  homeClub: Club;
  awayClub: Club;
  input: InputManager;
  showMobileControls: boolean;
  isTraining: boolean;
  isPaused: boolean;
  onPauseToggle: () => void;
  onCycleCamera: () => void;
  onSkipIntro: () => void;
  onStartSecondHalf: () => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
}

function formatClock(m: number, s: number): string {
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function calcPossession(home: TeamMatchStats, away: TeamMatchStats): [number, number] {
  const total = home.possessionTime + away.possessionTime;
  if (total < 0.1) return [50, 50];
  const h = Math.round((home.possessionTime / total) * 100);
  return [h, 100 - h];
}

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  homeClub,
  awayClub,
  input,
  showMobileControls,
  isTraining,
  isPaused,
  onPauseToggle,
  onCycleCamera,
  onSkipIntro,
  onStartSecondHalf,
  onRestartMatch,
  onExitToMenu,
}) => {
  const [homePoss, awayPoss] = calcPossession(hud.homeStats, hud.awayStats);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Broadcast Bar */}
      <div className="flex items-start justify-between p-4">
        {/* Scoreboard Bug */}
        <div className="pointer-events-auto flex items-center overflow-hidden rounded-lg border border-white/15 bg-slate-950/90 shadow-lg">
          <div className="flex items-center gap-2 px-3 py-1.5">
            <span
              className="h-3.5 w-1.5 rounded-sm"
              style={{ backgroundColor: homeClub.homeKit.primary }}
            />
            <span className="font-display text-lg font-bold tracking-wide text-white">
              {homeClub.shortName}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 font-mono-num text-lg font-bold text-white">
            <span>{isTraining ? 'TRN' : hud.homeScore}</span>
            <span className="text-slate-500">-</span>
            <span>{isTraining ? 'SIM' : hud.awayScore}</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5">
            <span className="font-display text-lg font-bold tracking-wide text-white">
              {awayClub.shortName}
            </span>
            <span
              className="h-3.5 w-1.5 rounded-sm"
              style={{ backgroundColor: awayClub.homeKit.primary }}
            />
          </div>

          {!isTraining && (
            <div className="border-l border-white/10 bg-emerald-600 px-3 py-1.5 font-mono-num text-sm font-bold text-white">
              {formatClock(hud.matchClockMinutes, hud.matchClockSeconds)} · {hud.half === 1 ? '1ST' : '2ND'}
            </div>
          )}
        </div>

        {/* Top Right Quick Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span className="capitalize">{hud.cameraPreset}</span>
          </button>

          {hud.phase === 'walkout' && (
            <button
              type="button"
              onClick={onSkipIntro}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-500"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Skip Intro</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPauseToggle}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {/* Broadcast Match Event Banner (Goal / Throw-in / Corner / Foul / Intro) */}
      {hud.bannerText && hud.phase !== 'half_time' && hud.phase !== 'full_time' && (
        <div className="mx-auto mt-2 flex flex-col items-center rounded-xl border border-white/15 bg-slate-950/90 px-8 py-3 text-center shadow-2xl">
          <div className="font-display text-3xl font-extrabold tracking-wider text-amber-400">
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="mt-0.5 text-sm font-medium text-slate-200">{hud.bannerSubtext}</div>
          )}
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom Controlled Player Bar & Controls Legend */}
      <div className="flex flex-col items-center gap-2 pb-4">
        <div className="flex items-center gap-4 rounded-lg border border-white/15 bg-slate-950/90 px-4 py-2 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-emerald-600 font-mono-num text-xs font-bold text-white">
              {hud.controlledPlayerNumber}
            </span>
            <span className="text-sm font-semibold text-white">{hud.controlledPlayerName}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">Stamina</span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-500 transition-all duration-100"
                style={{ width: `${Math.round(hud.controlledStamina * 100)}%` }}
              />
            </div>
          </div>

          {hud.shotPower > 0.05 && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-amber-400">Power</span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-500"
                  style={{ width: `${Math.round(hud.shotPower * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {!showMobileControls && (
          <div className="hidden md:flex items-center gap-3 rounded-lg border border-white/10 bg-slate-950/80 px-4 py-1.5 text-[11px] text-slate-300">
            <span>WASD Move</span>
            <span className="text-slate-600">·</span>
            <span>Shift Sprint</span>
            <span className="text-slate-600">·</span>
            <span>J Pass</span>
            <span className="text-slate-600">·</span>
            <span>K Through</span>
            <span className="text-slate-600">·</span>
            <span>I Lob</span>
            <span className="text-slate-600">·</span>
            <span>L Shoot</span>
            <span className="text-slate-600">·</span>
            <span>Space Slide</span>
            <span className="text-slate-600">·</span>
            <span>Q Switch</span>
            <span className="text-slate-600">·</span>
            <span>E Skill</span>
          </div>
        )}
      </div>

      {/* Responsive Mobile Controls */}
      {showMobileControls && !isPaused && hud.phase === 'playing' && (
        <MobileControls input={input} />
      )}

      {/* Pause Overlay */}
      {isPaused && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">Match Paused</h2>
            <p className="mt-1 text-sm text-slate-400">
              {homeClub.name} vs {awayClub.name}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>Resume Match</span>
              </button>
              <button
                type="button"
                onClick={onRestartMatch}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart Match</span>
              </button>
              <button
                type="button"
                onClick={onCycleCamera}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-100 hover:bg-slate-700"
              >
                <Camera className="h-4 w-4" />
                <span>Camera View: {hud.cameraPreset}</span>
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="rounded-lg border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-sm font-semibold text-rose-200 hover:bg-rose-900/60"
              >
                Quit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Half-Time & Full-Time Match Summary Modal */}
      {(hud.phase === 'half_time' || hud.phase === 'full_time') && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/90 p-4">
          <div className="w-full max-w-xl rounded-xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="text-xs font-semibold text-emerald-400">
                  {hud.phase === 'half_time' ? '45:00 · Interval' : '90:00 · Final Whistle'}
                </div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {hud.phase === 'half_time' ? 'Half-Time Summary' : 'Full-Time Result'}
                </h2>
              </div>
              {hud.phase === 'full_time' && <Trophy className="h-8 w-8 text-amber-400" />}
            </div>

            {/* Score Banner */}
            <div className="my-5 flex items-center justify-between rounded-lg bg-slate-950 px-6 py-4">
              <div className="text-left">
                <div className="font-display text-2xl font-bold text-white">{homeClub.name}</div>
                <div className="text-xs text-slate-400">Home</div>
              </div>
              <div className="font-mono-num text-4xl font-bold text-amber-400">
                {hud.homeScore} - {hud.awayScore}
              </div>
              <div className="text-right">
                <div className="font-display text-2xl font-bold text-white">{awayClub.name}</div>
                <div className="text-xs text-slate-400">Away</div>
              </div>
            </div>

            {/* Match Statistics Table */}
            <div className="space-y-2.5 text-sm">
              {[
                ['Possession', `${homePoss}%`, `${awayPoss}%`],
                ['Shots', String(hud.homeStats.shots), String(hud.awayStats.shots)],
                ['Shots on Target', String(hud.homeStats.shotsOnTarget), String(hud.awayStats.shotsOnTarget)],
                [
                  'Passes Completed',
                  `${hud.homeStats.passesCompleted}/${hud.homeStats.passesAttempted}`,
                  `${hud.awayStats.passesCompleted}/${hud.awayStats.passesAttempted}`,
                ],
                ['Tackles Won', String(hud.homeStats.tackles), String(hud.awayStats.tackles)],
                ['Corners', String(hud.homeStats.corners), String(hud.awayStats.corners)],
                ['Fouls', String(hud.homeStats.fouls), String(hud.awayStats.fouls)],
              ].map(([label, hVal, aVal]) => (
                <div
                  key={label}
                  className="grid grid-cols-3 items-center border-b border-white/5 pb-1.5 text-slate-200"
                >
                  <span className="font-mono-num font-semibold text-emerald-400">{hVal}</span>
                  <span className="text-center text-xs text-slate-400">{label}</span>
                  <span className="text-right font-mono-num font-semibold text-amber-400">{aVal}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              {hud.phase === 'half_time' ? (
                <button
                  type="button"
                  onClick={onStartSecondHalf}
                  className="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
                >
                  <Play className="h-4 w-4" />
                  <span>Start Second Half</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRestartMatch}
                    className="rounded-lg border border-white/15 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700"
                  >
                    Rematch
                  </button>
                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
                  >
                    Continue
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
