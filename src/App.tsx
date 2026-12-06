import React, { useEffect, useState } from 'react';
import { Activity, BookOpen, RefreshCw, Settings, WifiOff } from 'lucide-react';
import { useAppStore } from './store/useAppStore';
import { applyPwaUpdate } from './lib/pwaUpdate';
import { BiometricHeader } from './components/BiometricHeader';
import { EmergencyOverlay } from './components/EmergencyOverlay';
import { Navigation } from './components/Navigation';
import { SettingsSheet } from './components/SettingsSheet';
import { CicoPanel } from './components/emergency/CicoPanel';
import { SegmentedControl } from './components/ui/SegmentedControl';
import { listsFor, needsBiometrics, viewsFor, type IntraopView } from './lib/phases';
import type { AnesthesiaType, TechniqueId } from './data/techniques/types';
import { TechniqueView } from './components/technique/TechniqueView';
import { AirwayView } from './views/AirwayView';
import { PreopView } from './views/PreopView';
import { PlansView } from './views/PlansView';
import { PostopView } from './views/PostopView';
import { ChecklistsView } from './views/ChecklistsView';
import { RecordPanel } from './components/record/RecordPanel';
import { ConditionsView } from './views/ConditionsView';
import { DosingView } from './views/DosingView';
import { ReferencesView } from './views/ReferencesView';
import { VentilationView } from './views/VentilationView';
import { TECHNIQUES } from './data/techniques';
import { Timer } from './components/ui/Timer';

const VIEW_LABEL: Record<IntraopView, string> = {
  dosing: 'Dosing', airway: 'Airway', vent: 'Vent', neuraxial: 'Neuraxial', block: 'Block', sedation: 'Sedation', tiva: 'TIVA', lists: 'Lists',
};
const TYPE_CHIPS: { type: AnesthesiaType; label: string }[] = [
  { type: 'ga', label: 'GA' },
  { type: 'neuraxial', label: 'Neuraxial' },
  { type: 'block', label: 'Nerve block' },
  { type: 'sedation', label: 'Sedation/MAC' },
  { type: 'tiva', label: 'TIVA' },
];

export const App: React.FC = () => {
  const activeTab = useAppStore((s) => s.activeTab);
  const intraopView = useAppStore((s) => s.intraopView);
  const setIntraopView = useAppStore((s) => s.setIntraopView);
  const anesthesiaTypes = useAppStore((s) => s.anesthesiaTypes);
  const toggleAnesthesiaType = useAppStore((s) => s.toggleAnesthesiaType);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const setReferencesOpen = useAppStore((s) => s.setReferencesOpen);
  const emergencyOpen = useAppStore((s) => s.emergencyOpen);
  const updateAvailable = useAppStore((s) => s.updateAvailable);
  const cicoRunning = useAppStore((s) => s.timers.cico?.running ?? false);
  const timers = useAppStore((s) => s.timers);
  const timerAlertEvery = useAppStore((s) => s.timerAlertEvery);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const iconBtn =
    'flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-clinical-border bg-clinical-card text-slate-300 touch-manipulation';

  // A running technique timer must keep alerting while another view is open, but must never be mounted twice:
  // the displayed view renders its own Timers, so only the other techniques' running timers are mirrored here.
  const displayedTechnique = activeTab === 'intraop' ? (intraopView as TechniqueId) : null;
  const hiddenTechniqueTimers = Object.values(TECHNIQUES).flatMap((t) =>
    t.id === displayedTechnique ? [] : t.timers.filter((x) => timers[x.id]?.running),
  );

  return (
    <div className="flex min-h-screen min-h-[100dvh] w-full max-w-full flex-col overflow-x-hidden bg-clinical-bg font-sans text-slate-100 selection:bg-cyan-500 selection:text-black">
      <div className="border-b border-clinical-border/80 px-3 pb-1.5 pt-[max(0.375rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500 text-black">
              <Activity className="h-4 w-4 stroke-[2.8]" />
            </div>
            <div>
              <h1 className="text-sm font-bold uppercase leading-none tracking-wider">AnesthAssist</h1>
              <p className="text-xs leading-tight text-slate-400">OR cognitive aid · works offline</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!online && (
              <span className="flex items-center gap-1 rounded-full border border-amber-800 bg-amber-950/60 px-2 py-0.5 font-mono text-xs text-amber-300">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
            <button type="button" className={iconBtn} aria-label="References" onClick={() => setReferencesOpen(true)}>
              <BookOpen className="h-5 w-5" />
            </button>
            <button type="button" className={iconBtn} aria-label="Settings" onClick={() => setSettingsOpen(true)}>
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {updateAvailable && (
        <div className="border-b border-cyan-800/60 bg-cyan-950/60 px-3 py-2">
          <button
            type="button"
            disabled={emergencyOpen || cicoRunning}
            onClick={() => void applyPwaUpdate()}
            className="mx-auto flex min-h-[48px] w-full max-w-4xl items-center justify-center gap-2 rounded-xl border border-cyan-500/60 bg-cyan-900 px-3 text-sm font-bold text-cyan-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            {emergencyOpen || cicoRunning ? 'Finish the emergency before updating' : 'Update ready: tap to reload'}
          </button>
        </div>
      )}

      {needsBiometrics(activeTab, intraopView) && <BiometricHeader />}

      <main className="mx-auto w-full max-w-4xl flex-1 p-3 sm:p-4">
        {activeTab === 'intraop' && (
          <div className="mb-4">
            <p className="mb-1 text-xs font-normal text-slate-400">Anesthesia type</p>
            <div role="group" aria-label="Anesthesia type" className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {TYPE_CHIPS.map(({ type, label }) => {
                const on = anesthesiaTypes.includes(type);
                return (
                  <button key={type} type="button" aria-pressed={on} onClick={() => toggleAnesthesiaType(type)}
                    className={`min-h-[48px] shrink-0 rounded-xl border px-3 text-sm font-bold touch-manipulation ${on ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200' : 'border-clinical-border bg-clinical-card text-slate-400'}`}>
                    {on && <span aria-hidden="true">✓ </span>}{label}
                  </button>
                );
              })}
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-max">
                <SegmentedControl<IntraopView> ariaLabel="Intra-op tools" variant="tabs" value={intraopView} options={viewsFor(anesthesiaTypes).map((v) => ({ value: v, label: VIEW_LABEL[v] }))} onChange={setIntraopView} />
              </div>
            </div>
          </div>
        )}
        {activeTab === 'intraop' && intraopView === 'dosing' && <DosingView />}
        {activeTab === 'intraop' && intraopView === 'airway' && <AirwayView />}
        {activeTab === 'intraop' && intraopView === 'vent' && <VentilationView />}
        {activeTab === 'intraop' && (['neuraxial', 'block', 'sedation', 'tiva'] as const).includes(intraopView as TechniqueId) && <TechniqueView key={intraopView} id={intraopView as TechniqueId} />}
        {activeTab === 'plans' && <PlansView />}
        {activeTab === 'conditions' && <ConditionsView />}
        {/* Checklist views stay mounted and are only hidden, so the handoff form keeps what was typed. */}
        <div className={activeTab === 'preop' ? '' : 'hidden'} aria-hidden={activeTab !== 'preop'}>
          <PreopView />
        </div>
        <div className={activeTab === 'intraop' && intraopView === 'lists' ? '' : 'hidden'} aria-hidden={!(activeTab === 'intraop' && intraopView === 'lists')}>
          <ChecklistsView phaseLists={listsFor('intraop')} extras={['overview']} />
          <RecordPanel sections={['induction', 'maintenance', 'events', 'emergence']} />
        </div>
        <div className={activeTab === 'postop' ? '' : 'hidden'} aria-hidden={activeTab !== 'postop'}>
          <PostopView />
          <ChecklistsView phaseLists={listsFor('postop')} extras={['handoff']} />
          <RecordPanel sections={['postop']} />
        </div>
      </main>

      {/* Spacer so content clears the fixed disclaimer + navigation strip. */}
      <div className="h-[var(--bottom-bar-h,190px)]" aria-hidden="true" />

      <Navigation />
      <EmergencyOverlay />
      {!emergencyOpen && cicoRunning && (
        <div className="hidden" aria-hidden="true">
          <CicoPanel />
        </div>
      )}
      {hiddenTechniqueTimers.map((t) => (
        <div key={t.id} className="hidden" aria-hidden="true">
          <Timer id={t.id} label={t.label} alertEverySeconds={timerAlertEvery[t.id] ?? 0} />
        </div>
      ))}
      <SettingsSheet />
      <ReferencesView />
    </div>
  );
};

export default App;
