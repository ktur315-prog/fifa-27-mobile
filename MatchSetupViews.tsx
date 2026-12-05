import React from 'react';
import { ArrowLeft, Play, Shield, Trophy, Users, Zap } from 'lucide-react';
import { CLUBS, STADIUM_PRESETS, getClubById } from '../game/data/clubs';
import {
  CareerState,
  Club,
  FormationName,
  GameSettings,
  StadiumWeather,
  TournamentState,
  TrainingDrill,
} from '../game/types';

const FORMATIONS: FormationName[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2'];

interface MatchSetupProps {
  homeClubId: string;
  awayClubId: string;
  homeFormation: FormationName;
  awayFormation: FormationName;
  weather: StadiumWeather;
  settings: GameSettings;
  onChangeHomeClub: (id: string) => void;
  onChangeAwayClub: (id: string) => void;
  onChangeHomeFormation: (f: FormationName) => void;
  onChangeAwayFormation: (f: FormationName) => void;
  onChangeWeather: (w: StadiumWeather) => void;
  onChangeSquadSize: (size: 11 | 7) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

export const MatchSetupView: React.FC<MatchSetupProps> = ({
  homeClubId,
  awayClubId,
  homeFormation,
  awayFormation,
  weather,
  settings,
  onChangeHomeClub,
  onChangeAwayClub,
  onChangeHomeFormation,
  onChangeAwayFormation,
  onChangeWeather,
  onChangeSquadSize,
  onStartMatch,
  onBack,
}) => {
  const home = getClubById(homeClubId);
  const away = getClubById(awayClubId);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white">Kick Off — Match Setup</h2>
          </div>
          <button
            type="button"
            onClick={onStartMatch}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
          >
            <Play className="h-4 w-4" />
            <span>Kick Off Match</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-3">
          {/* Home Club */}
          <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
            <div className="text-xs font-semibold text-emerald-400">Home Team (You)</div>
            <select
              value={homeClubId}
              onChange={(e) => onChangeHomeClub(e.target.value)}
              className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
            >
              {CLUBS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.overall})
                </option>
              ))}
            </select>

            <div className="mt-4 flex items-center gap-3">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 font-display text-xl font-bold"
                style={{ backgroundColor: home.homeKit.primary, color: home.homeKit.secondary }}
              >
                {home.shortName}
              </div>
              <div>
                <div className="text-sm font-bold text-white">{home.name}</div>
                <div className="text-xs text-slate-400">
                  ATT {home.attack} · MID {home.midfield} · DEF {home.defense}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-xs font-medium text-slate-400">Formation</div>
              <div className="grid grid-cols-2 gap-2">
                {FORMATIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onChangeHomeFormation(f)}
                    className={`rounded border px-2 py-1.5 font-mono-num text-xs font-semibold ${
                      homeFormation === f
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Stadium & Rules */}
          <div className="space-y-4 rounded-lg border border-white/10 bg-slate-950 p-4">
            <div className="text-xs font-semibold text-amber-400">Stadium & Match Format</div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">Stadium Atmosphere</div>
              <div className="space-y-2">
                {STADIUM_PRESETS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangeWeather(st.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                      weather === st.id
                        ? 'border-amber-400 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold">{st.name}</div>
                    <div className="text-[11px] text-slate-400">{st.description}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">Squad Size</div>
              <div className="grid grid-cols-2 gap-2">
                {([11, 7] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onChangeSquadSize(sz)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      settings.squadSize === sz
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {sz}v{sz} {sz === 11 ? 'Full Pitch' : 'Fast 7s'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Away Club */}
          <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
            <div className="text-xs font-semibold text-amber-400">Away Team (AI)</div>
            <select
              value={awayClubId}
              onChange={(e) => onChangeAwayClub(e.target.value)}
              className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
            >
              {CLUBS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.overall})
                </option>
              ))}
            </select>

            <div className="mt-4 flex items-center gap-3">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 font-display text-xl font-bold"
                style={{ backgroundColor: away.homeKit.primary, color: away.homeKit.secondary }}
              >
                {away.shortName}
              </div>
              <div>
                <div className="text-sm font-bold text-white">{away.name}</div>
                <div className="text-xs text-slate-400">
                  ATT {away.attack} · MID {away.midfield} · DEF {away.defense}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-xs font-medium text-slate-400">Formation</div>
              <div className="grid grid-cols-2 gap-2">
                {FORMATIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onChangeAwayFormation(f)}
                    className={`rounded border px-2 py-1.5 font-mono-num text-xs font-semibold ${
                      awayFormation === f
                        ? 'border-amber-400 bg-amber-600 text-white'
                        : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface TeamSelectionProps {
  homeClubId: string;
  awayClubId: string;
  onSelectHome: (id: string) => void;
  onSelectAway: (id: string) => void;
  onProceedToMatchSetup: () => void;
  onBack: () => void;
}

export const TeamSelectionView: React.FC<TeamSelectionProps> = ({
  homeClubId,
  awayClubId,
  onSelectHome,
  onSelectAway,
  onProceedToMatchSetup,
  onBack,
}) => {
  const [inspectClub, setInspectClub] = React.useState<Club>(getClubById(homeClubId));

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white">Club & Squad Selection</h2>
          </div>
          <button
            type="button"
            onClick={onProceedToMatchSetup}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Go to Match Setup
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          <div className="space-y-2 md:col-span-5">
            {CLUBS.map((club) => {
              const isHome = club.id === homeClubId;
              const isAway = club.id === awayClubId;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => setInspectClub(club)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                    inspectClub.id === club.id
                      ? 'border-emerald-500 bg-slate-800'
                      : 'border-white/10 bg-slate-950 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 font-display text-base font-bold"
                      style={{ backgroundColor: club.homeKit.primary, color: club.homeKit.secondary }}
                    >
                      {club.shortName}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{club.name}</div>
                      <div className="text-xs text-slate-400">
                        {club.league} · {club.defaultFormation}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num text-sm font-bold text-amber-400">{club.overall}</div>
                    <div className="text-[11px] text-slate-400">
                      {isHome ? 'HOME' : isAway ? 'AWAY' : 'OVR'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col rounded-lg border border-white/10 bg-slate-950 p-5 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="font-display text-3xl font-bold text-white">{inspectClub.name}</h3>
                <div className="text-xs text-slate-400">
                  {inspectClub.city} · Attack {inspectClub.attack} · Midfield {inspectClub.midfield} · Defense {inspectClub.defense}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onSelectHome(inspectClub.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${
                    homeClubId === inspectClub.id
                      ? 'bg-emerald-600 text-white'
                      : 'border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {homeClubId === inspectClub.id ? 'Selected Home' : 'Set as Home'}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAway(inspectClub.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${
                    awayClubId === inspectClub.id
                      ? 'bg-amber-600 text-white'
                      : 'border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {awayClubId === inspectClub.id ? 'Selected Away' : 'Set as Away'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {inspectClub.roster.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded border border-white/5 bg-slate-900/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-emerald-400">{p.number}</span>
                    <span className="font-semibold text-white">{p.name}</span>
                    <span className="text-slate-400">{p.position}</span>
                  </div>
                  <span className="font-mono-num font-bold text-amber-400">{p.rating}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CareerViewProps {
  career: CareerState;
  onChangeClub: (clubId: string) => void;
  onTrainSquad: () => void;
  onPlayNextMatch: (opponentId: string) => void;
  onResetCareer: () => void;
  onBack: () => void;
}

export const CareerView: React.FC<CareerViewProps> = ({
  career,
  onChangeClub,
  onTrainSquad,
  onPlayNextMatch,
  onResetCareer,
  onBack,
}) => {
  const userClub = getClubById(career.clubId);
  const opponents = CLUBS.filter((c) => c.id !== career.clubId);
  const nextOpponent = opponents[(career.matchday - 1) % opponents.length];
  const sorted = [...career.standings].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga));

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white">Career Mode — Season Hub</h2>
          </div>

          <button
            type="button"
            onClick={onResetCareer}
            className="rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
          >
            New Career
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          {/* Club & Next Fixture */}
          <div className="space-y-4 md:col-span-5">
            <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
              <div className="text-xs font-semibold text-emerald-400">Managed Club</div>
              <select
                value={career.clubId}
                onChange={(e) => onChangeClub(e.target.value)}
                className="mt-2 w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
              >
                {CLUBS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
                <span>Matchday {career.matchday}</span>
                <span>Squad Sharpness +{career.trainingBoost}</span>
              </div>

              <button
                type="button"
                onClick={onTrainSquad}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/35 bg-amber-600/20 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-600/35"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Run Tactical Training (+1 Sharpness)</span>
              </button>
            </div>

            <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
              <div className="text-xs font-semibold text-amber-400">Next League Fixture</div>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <div className="font-display text-xl font-bold text-white">{userClub.shortName}</div>
                  <div className="text-xs text-slate-400">{userClub.name}</div>
                </div>
                <span className="text-xs font-bold text-slate-500">VS</span>
                <div className="text-right">
                  <div className="font-display text-xl font-bold text-white">{nextOpponent.shortName}</div>
                  <div className="text-xs text-slate-400">{nextOpponent.name}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPlayNextMatch(nextOpponent.id)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>Play Matchday {career.matchday}</span>
              </button>
            </div>
          </div>

          {/* League Table */}
          <div className="rounded-lg border border-white/10 bg-slate-950 p-4 md:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Premier Champions Table</h3>
              <span className="text-xs text-slate-400">Win 3 pts · Draw 1 pt</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2">Club</th>
                    <th className="py-2 text-right font-mono-num">P</th>
                    <th className="py-2 text-right font-mono-num">W</th>
                    <th className="py-2 text-right font-mono-num">D</th>
                    <th className="py-2 text-right font-mono-num">L</th>
                    <th className="py-2 text-right font-mono-num">GD</th>
                    <th className="py-2 text-right font-mono-num">PTS</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((row, idx) => {
                    const c = getClubById(row.clubId);
                    const isUser = row.clubId === career.clubId;
                    return (
                      <tr
                        key={row.clubId}
                        className={`border-b border-white/5 ${
                          isUser ? 'bg-emerald-950/50 text-emerald-300' : 'text-slate-200'
                        }`}
                      >
                        <td className="py-2 pr-2 font-mono-num">{idx + 1}</td>
                        <td className="py-2 font-semibold">{c.name}</td>
                        <td className="py-2 text-right font-mono-num">{row.played}</td>
                        <td className="py-2 text-right font-mono-num">{row.won}</td>
                        <td className="py-2 text-right font-mono-num">{row.drawn}</td>
                        <td className="py-2 text-right font-mono-num">{row.lost}</td>
                        <td className="py-2 text-right font-mono-num">{row.gf - row.ga}</td>
                        <td className="py-2 text-right font-mono-num font-bold text-amber-400">{row.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface TournamentViewProps {
  tournament: TournamentState;
  onPlayRound: (opponentId: string, matchId: string) => void;
  onResetTournament: (clubId: string) => void;
  onBack: () => void;
}

export const TournamentView: React.FC<TournamentViewProps> = ({
  tournament,
  onPlayRound,
  onResetTournament,
  onBack,
}) => {
  const userNextMatch = tournament.matches.find(
    (m) =>
      m.round === tournament.currentRound &&
      (m.homeClubId === tournament.userClubId || m.awayClubId === tournament.userClubId) &&
      m.winnerId === null
  );

  const nextOpponentId =
    userNextMatch?.homeClubId === tournament.userClubId
      ? userNextMatch.awayClubId
      : userNextMatch?.homeClubId;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white">Champions Knockout Cup</h2>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={tournament.userClubId}
              onChange={(e) => onResetTournament(e.target.value)}
              className="rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
            >
              {CLUBS.map((c) => (
                <option key={c.id} value={c.id}>
                  Enter as {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onResetTournament(tournament.userClubId)}
              className="rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
            >
              Restart Cup
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6">
          {tournament.currentRound === 'CHAMPION' && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-amber-400/40 bg-amber-500/15 px-6 py-4">
              <div className="flex items-center gap-3">
                <Trophy className="h-8 w-8 text-amber-400" />
                <div>
                  <div className="font-display text-2xl font-bold text-amber-300">CHAMPIONS CUP WINNERS!</div>
                  <div className="text-xs text-slate-200">
                    {getClubById(tournament.userClubId).name} lifted the trophy!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetTournament(tournament.userClubId)}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500"
              >
                Defend Title
              </button>
            </div>
          )}

          {tournament.currentRound === 'ELIMINATED' && (
            <div className="mb-6 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/50 px-6 py-4">
              <div>
                <div className="font-display text-2xl font-bold text-rose-300">Eliminated from Tournament</div>
                <div className="text-xs text-slate-300">Reset the knockout bracket to try again.</div>
              </div>
              <button
                type="button"
                onClick={() => onResetTournament(tournament.userClubId)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                New Bracket
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {(['QF', 'SF', 'FINAL'] as const).map((round) => {
              const roundMatches = tournament.matches.filter((m) => m.round === round);
              return (
                <div key={round} className="space-y-3">
                  <div className="text-xs font-semibold text-emerald-400">
                    {round === 'QF' ? 'Quarter-Finals' : round === 'SF' ? 'Semi-Finals' : 'Grand Final'}
                  </div>
                  {roundMatches.map((m) => {
                    const hc = m.homeClubId ? getClubById(m.homeClubId) : null;
                    const ac = m.awayClubId ? getClubById(m.awayClubId) : null;
                    const isUserMatch =
                      m.homeClubId === tournament.userClubId || m.awayClubId === tournament.userClubId;
                    return (
                      <div
                        key={m.id}
                        className={`rounded-lg border p-3 ${
                          isUserMatch ? 'border-emerald-500/50 bg-slate-950' : 'border-white/10 bg-slate-950/70'
                        }`}
                      >
                        <div className="flex items-center justify-between py-1 text-xs">
                          <span className={m.winnerId === m.homeClubId ? 'font-bold text-amber-400' : 'text-slate-200'}>
                            {hc ? hc.name : 'TBD'}
                          </span>
                          <span className="font-mono-num text-slate-300">
                            {m.homeScore !== null ? m.homeScore : '-'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-white/5 py-1 text-xs">
                          <span className={m.winnerId === m.awayClubId ? 'font-bold text-amber-400' : 'text-slate-200'}>
                            {ac ? ac.name : 'TBD'}
                          </span>
                          <span className="font-mono-num text-slate-300">
                            {m.awayScore !== null ? m.awayScore : '-'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {userNextMatch && nextOpponentId && (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => onPlayRound(nextOpponentId, userNextMatch.id)}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>
                  Play {userNextMatch.round} vs {getClubById(nextOpponentId).name}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface TrainingViewProps {
  onStartDrill: (drill: TrainingDrill) => void;
  onBack: () => void;
}

export const TrainingView: React.FC<TrainingViewProps> = ({ onStartDrill, onBack }) => {
  const drills: { id: TrainingDrill; title: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'free_play',
      title: 'Open Pitch Practice',
      desc: 'Free dribble, skill moves (E), passing, and open-goal finishing against the keeper.',
      icon: <Users className="h-5 w-5 text-emerald-400" />,
    },
    {
      id: 'shooting',
      title: 'Finishing & Shooting Drill',
      desc: 'Start at the edge of the 18-yard box and practice power, finesse, and low shots (L).',
      icon: <Zap className="h-5 w-5 text-amber-400" />,
    },
    {
      id: 'passing',
      title: 'Passing & Through-Balls',
      desc: 'Combine short passes (J), killer through-balls (K), and lofted switches (I).',
      icon: <Shield className="h-5 w-5 text-sky-400" />,
    },
    {
      id: 'penalties',
      title: 'Penalty Kick Practice',
      desc: 'Step up to the 12-yard spot and beat the diving goalkeeper.',
      icon: <Trophy className="h-5 w-5 text-rose-400" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="w-full max-w-3xl rounded-xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-white">Training Arena</h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {drills.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onStartDrill(d.id)}
              className="flex flex-col items-start rounded-xl border border-white/10 bg-slate-950 p-5 text-left transition-colors hover:border-emerald-500/60 hover:bg-slate-800/80"
            >
              <div className="mb-3 rounded-lg bg-slate-900 p-2.5">{d.icon}</div>
              <div className="font-display text-xl font-bold text-white">{d.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{d.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
