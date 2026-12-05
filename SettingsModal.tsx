import React, { useState } from 'react';
import { ArrowLeft, Download, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import { CustomAssetStatus, DifficultyLevel, GameSettings, GraphicsQuality } from '../game/types';
import { modelAssetManager } from '../game/assets/ModelAssetManager';
import { audioEngine } from '../game/audio/AudioEngine';

interface SettingsModalProps {
  settings: GameSettings;
  assetStatus: CustomAssetStatus;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateAssets: (status: CustomAssetStatus) => void;
  onReloadShowcase: () => void;
  onBack: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  assetStatus,
  onUpdateSettings,
  onUpdateAssets,
  onReloadShowcase,
  onBack,
}) => {
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePlayerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBusyMsg(`Rigging ${file.name} with 18-bone humanoid skeleton...`);
    try {
      const next = await modelAssetManager.uploadPlayerGlb(file);
      onUpdateAssets(next);
      onReloadShowcase();
      setBusyMsg(`Loaded & rigged ${file.name} (${next.playerVertexCount.toLocaleString()} vertices)`);
    } catch {
      setErrorMsg('Could not parse GLB file. Please select a valid .glb model.');
      setBusyMsg(null);
    }
  };

  const handleStadiumUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBusyMsg(`Importing and aligning ${file.name}...`);
    try {
      const next = await modelAssetManager.uploadStadiumGlb(file);
      onUpdateAssets(next);
      onReloadShowcase();
      setBusyMsg(`Loaded stadium ${file.name} (${next.stadiumMeshCount} meshes, ${next.stadiumMaterialCount} materials)`);
    } catch {
      setErrorMsg('Could not parse stadium GLB file.');
      setBusyMsg(null);
    }
  };

  const handleExportRiggedGlb = async () => {
    setBusyMsg('Exporting rigged & animated GLB...');
    setErrorMsg(null);
    try {
      const blob = await modelAssetManager.exportRiggedPlayerGlb();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'low_poly_soccer_player_rigged.glb';
      a.click();
      URL.revokeObjectURL(url);
      setBusyMsg('Exported low_poly_soccer_player_rigged.glb with 18 bones & 42 animation clips.');
    } catch {
      setErrorMsg('Failed to export rigged GLB.');
      setBusyMsg(null);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-4 md:p-8">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                audioEngine.playMenuClick();
                onBack();
              }}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <h2 className="font-display text-2xl font-bold text-white">Game Settings & 3D Asset Pipeline</h2>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* Gameplay & Display */}
          <div className="space-y-5">
            <h3 className="text-sm font-semibold text-emerald-400">Match & Controls</h3>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">AI Difficulty</label>
              <div className="grid grid-cols-3 gap-2">
                {(['amateur', 'professional', 'world_class'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, difficulty: d })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                      settings.difficulty === d
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {d.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Half Length</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: '2 Min', sec: 120 },
                  { label: '4 Min', sec: 240 },
                  { label: '6 Min', sec: 360 },
                ].map((opt) => (
                  <button
                    key={opt.sec}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, halfLengthSeconds: opt.sec })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      settings.halfLengthSeconds === opt.sec
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Camera Angle</label>
              <div className="grid grid-cols-3 gap-2">
                {(['broadcast', 'dynamic', 'close'] as const).map((cam) => (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, cameraPreset: cam })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${
                      settings.cameraPreset === cam
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cam}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Graphics Quality</label>
              <div className="grid grid-cols-4 gap-2">
                {(['auto', 'high', 'medium', 'low'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize ${
                      settings.graphicsQuality === q
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Mobile Touch Controls</label>
              <div className="grid grid-cols-3 gap-2">
                {(['auto', 'always', 'off'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, showMobileControls: m })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${
                      settings.showMobileControls === m
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">Audio Volume</label>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  {settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
                  <span>{settings.muted ? 'Muted' : `${Math.round(settings.soundVolume * 100)}%`}</span>
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.soundVolume}
                onChange={(e) => onUpdateSettings({ ...settings, soundVolume: Number(e.target.value), muted: false })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          {/* 3D GLB Model Importer, Auto-Rigger & Exporter */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-amber-400">3D Models & Auto-Rigging</h3>
            <p className="text-xs leading-relaxed text-slate-400">
              Load your custom <span className="text-slate-200">low_poly_soccer_player.glb</span> and{' '}
              <span className="text-slate-200">soccer_stadium.glb</span> directly in-browser. Static player meshes are
              automatically weighted and bound to an 18-bone humanoid skeleton with 42 football animations.
            </p>

            {/* Player Model Card */}
            <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Player Character Rig</div>
                  <div className="text-xs text-slate-400">
                    {assetStatus.playerModelName
                      ? `${assetStatus.playerModelName} · ${assetStatus.playerVertexCount.toLocaleString()} verts · ${assetStatus.playerBoneCount} bones`
                      : 'Built-in Low-Poly Rigged Player · 18 bones · 42 clips'}
                  </div>
                </div>
                {assetStatus.playerModelName && (
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await modelAssetManager.clearCustomPlayer();
                      onUpdateAssets(next);
                      onReloadShowcase();
                    }}
                    className="rounded border border-white/15 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Load Player .GLB</span>
                  <input type="file" accept=".glb,.gltf" onChange={handlePlayerUpload} className="hidden" />
                </label>

                <button
                  type="button"
                  onClick={handleExportRiggedGlb}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-600/20 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-600/35"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Rigged .GLB</span>
                </button>
              </div>
            </div>

            {/* Stadium Model Card */}
            <div className="rounded-lg border border-white/10 bg-slate-950 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Stadium Environment</div>
                  <div className="text-xs text-slate-400">
                    {assetStatus.stadiumModelName
                      ? `${assetStatus.stadiumModelName} · ${assetStatus.stadiumMeshCount} meshes · ${assetStatus.stadiumMaterialCount} materials`
                      : 'Built-in Olympic Arena · Multi-tier Stands & Floodlights'}
                  </div>
                </div>
                {assetStatus.stadiumModelName && (
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await modelAssetManager.clearCustomStadium();
                      onUpdateAssets(next);
                      onReloadShowcase();
                    }}
                    className="rounded border border-white/15 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="mt-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Load Stadium .GLB</span>
                  <input type="file" accept=".glb,.gltf" onChange={handleStadiumUpload} className="hidden" />
                </label>
              </div>
            </div>

            {busyMsg && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
                {busyMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            {/* Desktop Controls Reference */}
            <div className="rounded-lg border border-white/10 bg-slate-950 p-4 text-xs text-slate-300">
              <div className="mb-2 font-semibold text-white">Desktop Controls</div>
              <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                <span>W / A / S / D: Move</span>
                <span>Left Shift: Sprint</span>
                <span>J: Short / Long Pass</span>
                <span>K: Through Ball</span>
                <span>I: Lob Pass</span>
                <span>L (Hold): Shoot</span>
                <span>Space: Sliding Tackle</span>
                <span>Q: Switch Player</span>
                <span>E: Skill Move</span>
                <span>C: Camera · Esc: Pause</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
