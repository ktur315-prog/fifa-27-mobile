import { useEffect, useRef, useState } from 'react';
import { CLUBS, getClubById } from './game/data/clubs';
import { modelAssetManager } from './game/assets/ModelAssetManager';
import { FootballGameEngine } from './game/engine/FootballGameEngine';
import {
  CareerState,
  CustomAssetStatus,
  FormationName,
  GameMode,
  GameScreen,
  GameSettings,
  MatchHudState,
  StadiumWeather,
  TournamentMatch,
  TournamentState,
  TrainingDrill,
} from './game/types';
import { MainMenu } from './ui/MainMenu';
import {
  CareerView,
  MatchSetupView,
  TeamSelectionView,
  TournamentView,
  TrainingView,
} from './ui/MatchSetupViews';
import { SettingsModal } from './ui/SettingsModal';
import { MatchHud } from './ui/MatchHud';

function createInitialCareer(clubId = CLUBS[0].id): CareerState {
  return {
    clubId,
    matchday: 1,
    trainingBoost: 0,
    standings: CLUBS.map((c) => ({
      clubId: c.id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    })),
  };
}

function createInitialTournament(userClubId = CLUBS[0].id): TournamentState {
  const others = CLUBS.filter((c) => c.id !== userClubId).map((c) => c.id);
  const seeded = [userClubId, ...others];
  const matches: TournamentMatch[] = [
    { id: 'qf1', round: 'QF', homeClubId: seeded[0], awayClubId: seeded[7], homeScore: null, awayScore: null, winnerId: null },
    { id: 'qf2', round: 'QF', homeClubId: seeded[3], awayClubId: seeded[4], homeScore: null, awayScore: null, winnerId: null },
    { id: 'qf3', round: 'QF', homeClubId: seeded[1], awayClubId: seeded[6], homeScore: null, awayScore: null, winnerId: null },
    { id: 'qf4', round: 'QF', homeClubId: seeded[2], awayClubId: seeded[5], homeScore: null, awayScore: null, winnerId: null },
    { id: 'sf1', round: 'SF', homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerId: null },
    { id: 'sf2', round: 'SF', homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerId: null },
    { id: 'fin', round: 'FINAL', homeClubId: null, awayClubId: null, homeScore: null, awayScore: null, winnerId: null },
  ];
  return {
    userClubId,
    currentRound: 'QF',
    matches,
  };
}

const DEFAULT_HUD: MatchHudState = {
  homeScore: 0,
  awayScore: 0,
  matchClockMinutes: 0,
  matchClockSeconds: 0,
  half: 1,
  phase: 'playing',
  bannerText: null,
  bannerSubtext: null,
  controlledPlayerName: 'Player',
  controlledPlayerNumber: 10,
  controlledStamina: 1,
  shotPower: 0,
  homeStats: {
    possessionTime: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tackles: 0,
    fouls: 0,
    corners: 0,
  },
  awayStats: {
    possessionTime: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tackles: 0,
    fouls: 0,
    corners: 0,
  },
  cameraPreset: 'broadcast',
  lastGoalScorer: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FootballGameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('main_menu');
  const [activeMode, setActiveMode] = useState<GameMode>('kickoff');
  const [homeClubId, setHomeClubId] = useState(CLUBS[0].id);
  const [awayClubId, setAwayClubId] = useState(CLUBS[1].id);
  const [homeFormation, setHomeFormation] = useState<FormationName>('4-3-3');
  const [awayFormation, setAwayFormation] = useState<FormationName>('4-2-3-1');
  const [weather, setWeather] = useState<StadiumWeather>('night_floodlights');
  const [isPaused, setIsPaused] = useState(false);

  const [settings, setSettings] = useState<GameSettings>({
    difficulty: 'professional',
    halfLengthSeconds: 120,
    cameraPreset: 'broadcast',
    graphicsQuality: 'auto',
    soundVolume: 0.65,
    muted: false,
    showMobileControls: 'auto',
    squadSize: 11,
  });

  const [assetStatus, setAssetStatus] = useState<CustomAssetStatus>(modelAssetManager.status);
  const [hud, setHud] = useState<MatchHudState>(DEFAULT_HUD);
  const [career, setCareer] = useState<CareerState>(() => createInitialCareer());
  const [tournament, setTournament] = useState<TournamentState>(() => createInitialTournament());
  const [activeTournamentMatchId, setActiveTournamentMatchId] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [loadingText, setLoadingText] = useState('Preparing Stadium & Match Officials...');

  const modeRef = useRef(activeMode);
  const homeIdRef = useRef(homeClubId);
  const awayIdRef = useRef(awayClubId);
  const tourneyMatchIdRef = useRef(activeTournamentMatchId);
  const careerResultRecordedRef = useRef(false);

  modeRef.current = activeMode;
  homeIdRef.current = homeClubId;
  awayIdRef.current = awayClubId;
  tourneyMatchIdRef.current = activeTournamentMatchId;

  useEffect(() => {
    const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(touchCapable);
  }, []);

  useEffect(() => {
    let mounted = true;
    const container = canvasMountRef.current;
    if (!container) return;

    const boot = async () => {
      await modelAssetManager.initFromStorage();
      if (!mounted) return;
      setAssetStatus({ ...modelAssetManager.status });

      const engine = new FootballGameEngine(container, settings);
      engine.onHudUpdate = (nextHud) => {
        if (!mounted) return;
        setHud(nextHud);
      };
      engine.onMatchPhaseEvent = (ev) => {
        if (!mounted) return;
        if (ev === 'pause_pressed') {
          setIsPaused((prev) => {
            const next = !prev;
            engine.setPaused(next);
            return next;
          });
        } else if (ev === 'full_time') {
          if (!careerResultRecordedRef.current) {
            careerResultRecordedRef.current = true;
            // Record final score in Career / Tournament when match ends
            engine.onHudUpdate = (finalHud) => {
              setHud(finalHud);
            };
          }
        }
      };

      engineRef.current = engine;
    };

    boot();

    return () => {
      mounted = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // Mount Three.js engine once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Record Career or Tournament result once hud.phase reaches 'full_time'
  const recordedFullTimeRef = useRef(false);
  useEffect(() => {
    if (hud.phase === 'full_time' && !recordedFullTimeRef.current && screen === 'gameplay') {
      recordedFullTimeRef.current = true;
      if (modeRef.current === 'career') {
        recordCareerResult(homeIdRef.current, awayIdRef.current, hud.homeScore, hud.awayScore);
      } else if (modeRef.current === 'tournament' && tourneyMatchIdRef.current) {
        recordTournamentResult(tourneyMatchIdRef.current, hud.homeScore, hud.awayScore);
      }
    } else if (hud.phase !== 'full_time') {
      recordedFullTimeRef.current = false;
    }
  }, [hud.phase, hud.homeScore, hud.awayScore, screen]);

  const recordCareerResult = (hId: string, aId: string, hScore: number, aScore: number) => {
    setCareer((prev) => {
      const nextStandings = prev.standings.map((s) => ({ ...s }));
      const applyMatch = (idA: string, idB: string, gA: number, gB: number) => {
        const rowA = nextStandings.find((r) => r.clubId === idA);
        const rowB = nextStandings.find((r) => r.clubId === idB);
        if (!rowA || !rowB) return;
        rowA.played += 1;
        rowB.played += 1;
        rowA.gf += gA;
        rowA.ga += gB;
        rowB.gf += gB;
        rowB.ga += gA;
        if (gA > gB) {
          rowA.won += 1;
          rowA.points += 3;
          rowB.lost += 1;
        } else if (gB > gA) {
          rowB.won += 1;
          rowB.points += 3;
          rowA.lost += 1;
        } else {
          rowA.drawn += 1;
          rowB.drawn += 1;
          rowA.points += 1;
          rowB.points += 1;
        }
      };

      applyMatch(hId, aId, hScore, aScore);

      // Simulate remaining clubs for this matchday
      const remaining = CLUBS.filter((c) => c.id !== hId && c.id !== aId);
      for (let i = 0; i + 1 < remaining.length; i += 2) {
        const g1 = Math.floor(Math.random() * 4);
        const g2 = Math.floor(Math.random() * 4);
        applyMatch(remaining[i].id, remaining[i + 1].id, g1, g2);
      }

      return {
        ...prev,
        matchday: prev.matchday + 1,
        standings: nextStandings,
      };
    });
  };

  const recordTournamentResult = (matchId: string, hScore: number, aScore: number) => {
    setTournament((prev) => {
      const matches = prev.matches.map((m) => ({ ...m }));
      const target = matches.find((m) => m.id === matchId);
      if (!target || !target.homeClubId || !target.awayClubId) return prev;

      let finalH = hScore;
      let finalA = aScore;
      // Knockout tiebreaker if level after 90:00
      if (finalH === finalA) {
        if (Math.random() < 0.55) finalH += 1;
        else finalA += 1;
      }

      target.homeScore = finalH;
      target.awayScore = finalA;
      target.winnerId = finalH > finalA ? target.homeClubId : target.awayClubId;

      // Simulate other matches in the same round
      for (const m of matches) {
        if (m.round === target.round && m.id !== target.id && m.winnerId === null && m.homeClubId && m.awayClubId) {
          let s1 = Math.floor(Math.random() * 3) + 1;
          let s2 = Math.floor(Math.random() * 3);
          if (s1 === s2) s1 += 1;
          m.homeScore = s1;
          m.awayScore = s2;
          m.winnerId = s1 > s2 ? m.homeClubId : m.awayClubId;
        }
      }

      // Populate next round bracket
      if (target.round === 'QF') {
        const qf1 = matches.find((m) => m.id === 'qf1')!;
        const qf2 = matches.find((m) => m.id === 'qf2')!;
        const qf3 = matches.find((m) => m.id === 'qf3')!;
        const qf4 = matches.find((m) => m.id === 'qf4')!;
        const sf1 = matches.find((m) => m.id === 'sf1')!;
        const sf2 = matches.find((m) => m.id === 'sf2')!;
        sf1.homeClubId = qf1.winnerId;
        sf1.awayClubId = qf2.winnerId;
        sf2.homeClubId = qf3.winnerId;
        sf2.awayClubId = qf4.winnerId;
      } else if (target.round === 'SF') {
        const sf1 = matches.find((m) => m.id === 'sf1')!;
        const sf2 = matches.find((m) => m.id === 'sf2')!;
        const fin = matches.find((m) => m.id === 'fin')!;
        fin.homeClubId = sf1.winnerId;
        fin.awayClubId = sf2.winnerId;
      }

      const userSurvived = target.winnerId === prev.userClubId;
      let nextRound: TournamentState['currentRound'] = prev.currentRound;
      if (!userSurvived) nextRound = 'ELIMINATED';
      else if (target.round === 'QF') nextRound = 'SF';
      else if (target.round === 'SF') nextRound = 'FINAL';
      else if (target.round === 'FINAL') nextRound = 'CHAMPION';

      return {
        ...prev,
        currentRound: nextRound,
        matches,
      };
    });
  };

  const launchScenario = (
    mode: GameMode,
    hId: string,
    aId: string,
    hForm: FormationName,
    aForm: FormationName,
    drill?: TrainingDrill
  ) => {
    setActiveMode(mode);
    setHomeClubId(hId);
    setAwayClubId(aId);
    setHomeFormation(hForm);
    setAwayFormation(aForm);
    setIsPaused(false);
    setLoadingText(
      mode === 'training'
        ? 'Setting up Training Pitch & Practice Cones...'
        : `Loading ${getClubById(hId).name} vs ${getClubById(aId).name}...`
    );
    setScreen('loading');

    setTimeout(() => {
      engineRef.current?.loadScenario({
        mode: mode === 'training' ? 'training' : 'match',
        homeClubId: hId,
        awayClubId: aId,
        homeFormation: hForm,
        awayFormation: aForm,
        weather,
        trainingDrill: drill,
      });
      setScreen('gameplay');
    }, 550);
  };

  const handleReturnToMenu = () => {
    setIsPaused(false);
    engineRef.current?.setPaused(false);
    engineRef.current?.loadScenario({
      mode: 'showcase',
      homeClubId,
      awayClubId,
      homeFormation,
      awayFormation,
      weather,
    });
    if (activeMode === 'career') setScreen('career');
    else if (activeMode === 'tournament') setScreen('tournament');
    else setScreen('main_menu');
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const showMobile =
    settings.showMobileControls === 'always' ||
    (settings.showMobileControls === 'auto' && isTouchDevice);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090d14]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Main Menu */}
      {screen === 'main_menu' && (
        <MainMenu
          homeClub={getClubById(homeClubId)}
          awayClub={getClubById(awayClubId)}
          homeFormation={homeFormation}
          weather={weather}
          onNavigate={(next) => setScreen(next)}
          onQuickKickOff={() =>
            launchScenario('kickoff', homeClubId, awayClubId, homeFormation, awayFormation)
          }
          onResetSession={() => {
            setCareer(createInitialCareer());
            setTournament(createInitialTournament());
            engineRef.current?.loadScenario({
              mode: 'showcase',
              homeClubId,
              awayClubId,
              homeFormation,
              awayFormation,
              weather,
            });
          }}
        />
      )}

      {/* Match Setup */}
      {screen === 'match_setup' && (
        <MatchSetupView
          homeClubId={homeClubId}
          awayClubId={awayClubId}
          homeFormation={homeFormation}
          awayFormation={awayFormation}
          weather={weather}
          settings={settings}
          onChangeHomeClub={setHomeClubId}
          onChangeAwayClub={setAwayClubId}
          onChangeHomeFormation={setHomeFormation}
          onChangeAwayFormation={setAwayFormation}
          onChangeWeather={setWeather}
          onChangeSquadSize={(sz) => handleUpdateSettings({ ...settings, squadSize: sz })}
          onStartMatch={() =>
            launchScenario('kickoff', homeClubId, awayClubId, homeFormation, awayFormation)
          }
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Team Selection */}
      {screen === 'team_selection' && (
        <TeamSelectionView
          homeClubId={homeClubId}
          awayClubId={awayClubId}
          onSelectHome={(id) => {
            setHomeClubId(id);
            setHomeFormation(getClubById(id).defaultFormation);
          }}
          onSelectAway={(id) => {
            setAwayClubId(id);
            setAwayFormation(getClubById(id).defaultFormation);
          }}
          onProceedToMatchSetup={() => setScreen('match_setup')}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Career Mode */}
      {screen === 'career' && (
        <CareerView
          career={career}
          onChangeClub={(id) => setCareer(createInitialCareer(id))}
          onTrainSquad={() =>
            setCareer((prev) => ({ ...prev, trainingBoost: prev.trainingBoost + 1 }))
          }
          onPlayNextMatch={(oppId) => {
            const hClub = getClubById(career.clubId);
            const aClub = getClubById(oppId);
            launchScenario('career', hClub.id, aClub.id, hClub.defaultFormation, aClub.defaultFormation);
          }}
          onResetCareer={() => setCareer(createInitialCareer(career.clubId))}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Tournament Mode */}
      {screen === 'tournament' && (
        <TournamentView
          tournament={tournament}
          onPlayRound={(oppId, matchId) => {
            setActiveTournamentMatchId(matchId);
            const hClub = getClubById(tournament.userClubId);
            const aClub = getClubById(oppId);
            launchScenario('tournament', hClub.id, aClub.id, hClub.defaultFormation, aClub.defaultFormation);
          }}
          onResetTournament={(clubId) => setTournament(createInitialTournament(clubId))}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Training Drills */}
      {screen === 'training' && (
        <TrainingView
          onStartDrill={(drill) =>
            launchScenario('training', homeClubId, awayClubId, homeFormation, awayFormation, drill)
          }
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Settings & 3D Asset Studio */}
      {screen === 'settings' && (
        <SettingsModal
          settings={settings}
          assetStatus={assetStatus}
          onUpdateSettings={handleUpdateSettings}
          onUpdateAssets={setAssetStatus}
          onReloadShowcase={() =>
            engineRef.current?.loadScenario({
              mode: 'showcase',
              homeClubId,
              awayClubId,
              homeFormation,
              awayFormation,
              weather,
            })
          }
          onBack={() => setScreen('main_menu')}
        />
      )}

      {/* Loading Screen */}
      {screen === 'loading' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-950 p-6 text-center">
          <div className="font-display text-4xl font-extrabold tracking-wide text-white">
            FIFA <span className="text-emerald-400">27</span>
          </div>
          <div className="mt-4 h-1.5 w-64 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-2/3 rounded-full bg-emerald-500 transition-all duration-500" />
          </div>
          <p className="mt-3 text-xs font-medium text-slate-300">{loadingText}</p>
        </div>
      )}

      {/* Live Match / Training HUD */}
      {screen === 'gameplay' && engineRef.current && (
        <MatchHud
          hud={hud}
          homeClub={getClubById(homeClubId)}
          awayClub={getClubById(awayClubId)}
          input={engineRef.current.input}
          showMobileControls={showMobile}
          isTraining={activeMode === 'training'}
          isPaused={isPaused}
          onPauseToggle={() => {
            const next = !isPaused;
            setIsPaused(next);
            engineRef.current?.setPaused(next);
          }}
          onCycleCamera={() => {
            const preset = engineRef.current?.cycleCamera();
            if (preset) setSettings((prev) => ({ ...prev, cameraPreset: preset }));
          }}
          onSkipIntro={() => engineRef.current?.skipIntro()}
          onStartSecondHalf={() => engineRef.current?.startSecondHalf()}
          onRestartMatch={() => {
            setIsPaused(false);
            engineRef.current?.loadScenario({
              mode: activeMode === 'training' ? 'training' : 'match',
              homeClubId,
              awayClubId,
              homeFormation,
              awayFormation,
              weather,
            });
          }}
          onExitToMenu={handleReturnToMenu}
        />
      )}
    </div>
  );
}
