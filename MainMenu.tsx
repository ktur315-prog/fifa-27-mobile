import React, { useState } from 'react';
import {
  Briefcase,
  ChevronRight,
  Dumbbell,
  LogOut,
  Play,
  Settings,
  Shield,
  Trophy,
} from 'lucide-react';
import { Club, FormationName, GameScreen, StadiumWeather } from '../game/types';
import { STADIUM_PRESETS } from '../game/data/clubs';
import { audioEngine } from '../game/audio/AudioEngine';

interface MainMenuProps {
  homeClub: Club;
  awayClub: Club;
  homeFormation: FormationName;
  weather: StadiumWeather;
  onNavigate: (screen: GameScreen) => void;
  onQuickKickOff: () => void;
  onResetSession: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  homeClub,
  awayClub,
  homeFormation,
  weather,
  onNavigate,
  onQuickKickOff,
  onResetSession,
}) => {
  const [confirmExit, setConfirmExit] = useState(false);
  const stadiumName = STADIUM_PRESETS.find((s) => s.id === weather)?.name ?? 'Olympic Arena';

  const menuItems: { label: string; sub: string; icon: React.ReactNode; action: () => void }[] = [
    {
      label: 'Kick Off',
      sub: 'Exhibition match & setup',
      icon: <Play className="h-4 w-4 text-emerald-400" />,
      action: () => onNavigate('match_setup'),
    },
    {
      label: 'Career Mode',
      sub: 'League season & club training',
      icon: <Briefcase className="h-4 w-4 text-sky-400" />,
      action: () => onNavigate('career'),
    },
    {
      label: 'Tournament',
      sub: 'Knockout Champions Cup',
      icon: <Trophy className="h-4 w-4 text-amber-400" />,
      action: () => onNavigate('tournament'),
    },
    {
      label: 'Training',
      sub: 'Drills, free kicks & penalties',
      icon: <Dumbbell className="h-4 w-4 text-emerald-300" />,
      action: () => onNavigate('training'),
    },
    {
      label: 'Team Selection',
      sub: 'Browse clubs, kits & rosters',
      icon: <Shield className="h-4 w-4 text-indigo-300" />,
      action: () => onNavigate('team_selection'),
    },
    {
      label: 'Settings',
      sub: 'Controls, audio & 3D GLB models',
      icon: <Settings className="h-4 w-4 text-slate-300" />,
      action: () => onNavigate('settings'),
    },
    {
      label: 'Exit',
      sub: 'Return to title / reset session',
      icon: <LogOut className="h-4 w-4 text-rose-400" />,
      action: () => setConfirmExit(true),
    },
  ];

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between bg-gradient-to-r from-slate-950/92 via-slate-950/55 to-slate-950/20 p-6 md:p-12">
      {/* Top Brand Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-5xl font-extrabold tracking-tight text-white md:text-6xl">
            FIFA <span className="text-emerald-400">27</span>
          </h1>
          <p className="mt-1 text-xs font-medium tracking-wide text-slate-300">
            Football Simulator · {stadiumName}
          </p>
        </div>
      </div>

      {/* Main Content Split: Left Menu Rail + Right Matchday Card */}
      <div className="my-auto flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        {/* Menu Navigation Rail */}
        <nav className="flex w-full max-w-sm flex-col gap-2">
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                audioEngine.playMenuClick();
                item.action();
              }}
              className="group flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/85 px-4 py-3 text-left transition-all hover:translate-x-1 hover:border-emerald-500/60 hover:bg-slate-900"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 group-hover:bg-slate-800">
                  {item.icon}
                </div>
                <div>
                  <div className="font-display text-lg font-bold tracking-wide text-white">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-400">{item.sub}</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-500 transition-colors group-hover:text-emerald-400" />
            </button>
          ))}
        </nav>

        {/* Featured Matchday Quick Launch Card */}
        <div className="hidden max-w-md rounded-xl border border-white/15 bg-slate-950/88 p-6 shadow-2xl lg:block">
          <div className="text-xs font-semibold text-emerald-400">Featured Exhibition Match</div>
          <div className="mt-3 flex items-center justify-between gap-6">
            <div>
              <div
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 font-display text-xl font-bold"
                style={{ backgroundColor: homeClub.homeKit.primary, color: homeClub.homeKit.secondary }}
              >
                {homeClub.shortName}
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white">{homeClub.name}</div>
              <div className="text-xs text-slate-400">
                OVR {homeClub.overall} · {homeFormation}
              </div>
            </div>

            <div className="font-display text-2xl font-bold text-slate-500">VS</div>

            <div className="text-right">
              <div
                className="ml-auto flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 font-display text-xl font-bold"
                style={{ backgroundColor: awayClub.homeKit.primary, color: awayClub.homeKit.secondary }}
              >
                {awayClub.shortName}
              </div>
              <div className="mt-2 font-display text-xl font-bold text-white">{awayClub.name}</div>
              <div className="text-xs text-slate-400">
                OVR {awayClub.overall} · {awayClub.defaultFormation}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playMenuClick();
              onQuickKickOff();
            }}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
          >
            <Play className="h-4 w-4" />
            <span>Play Instant Kick Off</span>
          </button>
        </div>
      </div>

      {/* Footer Note */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>3D Skeletal Physics Engine · 11v11 & 7v7</span>
        <span className="hidden sm:inline">WASD + J/K/I/L/Space · Touch Joystick Ready</span>
      </div>

      {/* Exit Confirmation Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-white">Exit Game Session?</h3>
            <p className="mt-1 text-xs text-slate-400">
              Reset active match setup and reload the title stadium showcase.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="rounded-lg border border-white/15 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExit(false);
                  onResetSession();
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Reset Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
