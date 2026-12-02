'use client';

import { useEffect, useState } from 'react';
import {
  Brain,
  Check,
  Download,
  Layers,
  RotateCcw,
  ScanEye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/ui/visual';
import { LandingSection } from '@/components/LandingSection';
import { GuideSection } from '@/components/GuideSection';
import { StepPeriksa } from '@/components/steps/StepPeriksa';
import { StepPahami } from '@/components/steps/StepPahami';
import { StepPerbaiki } from '@/components/steps/StepPerbaiki';
import { StepUjiHasil } from '@/components/steps/StepUjiHasil';
import { useSessionStore } from '@/stores/useSessionStore';
import { cn } from 'cn';

type ActiveView = 'landing' | 'wizard' | 'guide';
type WizardStep = 'periksa' | 'pahami' | 'perbaiki' | 'uji';

const WIZARD_STEPS: readonly {
  id: WizardStep;
  label: string;
  stepNum: number;
  icon: typeof ScanEye;
}[] = [
  { id: 'periksa', label: 'Pilih Gambar', stepNum: 1, icon: ScanEye },
  { id: 'pahami', label: 'Periksa & Konfirmasi', stepNum: 2, icon: Brain },
  { id: 'perbaiki', label: 'Beri Pola', stepNum: 3, icon: Layers },
  { id: 'uji', label: 'Preview & Download', stepNum: 4, icon: Download },
];

export function WarnaAjarApp() {
  const sourceImage = useSessionStore((s) => s.sourceImage);
  const colorAnalysis = useSessionStore((s) => s.colorAnalysis);
  const confirmedMapping = useSessionStore((s) => s.confirmedMapping);
  const repairResult = useSessionStore((s) => s.repairResult);

  const resetSession = useSessionStore((s) => s.resetSession);

  const [view, setView] = useState<ActiveView>('landing');
  const [step, setStep] = useState<WizardStep>('periksa');
  const [visualGuard, setVisualGuard] = useState({ source: sourceImage, multiple: false });
  const isMultiVisual = visualGuard.source === sourceImage && visualGuard.multiple;
  const setIsMultiVisual = (multiple: boolean) => {
    setVisualGuard({ source: sourceImage, multiple });
    if (multiple) useSessionStore.getState().setConfirmedMapping(null);
  };

  useEffect(() => {
    if (view !== 'wizard') return;
    const frame = requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('main h1');
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const headerHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      window.scrollTo({ top: Math.max(0, window.scrollY + heading.getBoundingClientRect().top - headerHeight - 16), behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [step, view]);

  const canEnterPahami = Boolean(sourceImage && colorAnalysis);
  const canEnterPerbaiki = Boolean(canEnterPahami && confirmedMapping && !isMultiVisual);
  const canEnterUji = Boolean(canEnterPerbaiki && repairResult);

  const isStepEnabled = (id: WizardStep): boolean => {
    if (id === 'periksa') return true;
    if (id === 'pahami') return canEnterPahami;
    if (id === 'perbaiki') return canEnterPerbaiki;
    return canEnterUji;
  };

  const isStepDone = (id: WizardStep): boolean => {
    if (id === 'periksa') return canEnterPahami;
    if (id === 'pahami') return canEnterPerbaiki;
    if (id === 'perbaiki') return canEnterUji;
    return false;
  };

  const handleResetSession = () => {
    resetSession();
    setStep('periksa');
  };

  const navItems: readonly { id: ActiveView; label: string }[] = [
    { id: 'landing', label: 'Beranda' },
    { id: 'wizard', label: 'Workspace' },
    { id: 'guide', label: 'Panduan' },
  ];
  const activeStep = WIZARD_STEPS.find((s) => s.id === step);

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-background text-foreground',
        view === 'landing' && 'lg:h-dvh lg:min-h-0 lg:overflow-hidden',
      )}
    >
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => setView('landing')}
            aria-label="WarnaAjar, ke beranda"
            className="flex items-center gap-2.5 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <LogoMark />
            <span aria-hidden="true" className="text-xl font-extrabold tracking-tight">
              WarnaAjar
            </span>
          </button>

          <nav
            aria-label="Navigasi utama"
            className="flex w-full flex-wrap items-center justify-between gap-1 sm:w-auto sm:justify-end sm:gap-2"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setView(item.id)}
                  className={cn(
                    'group inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    active ? 'text-brand-ink' : 'text-foreground hover:text-brand-ink',
                  )}
                >
                  <span className="relative inline-block transition-transform duration-200 group-hover:scale-110">
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute inset-x-0 -bottom-1.5 h-0.5 origin-center rounded-full bg-primary transition-transform duration-200',
                        active ? 'scale-x-100' : 'scale-x-0',
                      )}
                    />
                  </span>
                </button>
              );
            })}
            {sourceImage && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleResetSession}
                title="Hapus gambar dan semua hasil sesi ini"
                className="sm:ml-1"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Mulai Ulang
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main
        className={cn(
          'mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-10',
          view === 'landing' && 'lg:min-h-0 lg:overflow-y-auto lg:py-5',
        )}
      >
        {view === 'landing' && (
          <LandingSection
            onStartWorkspace={() => {
              setView('wizard');
              setStep('periksa');
            }}
          />
        )}

        {view === 'guide' && <GuideSection />}

        {view === 'wizard' && (
          <div className="space-y-8">
            <nav aria-label="Tahapan WarnaAjar">
              <ol className="flex items-center gap-2 sm:gap-3">
                {WIZARD_STEPS.map((s, idx) => {
                  const active = step === s.id;
                  const enabled = isStepEnabled(s.id);
                  const done = isStepDone(s.id);
                  const Icon = s.icon;
                  return (
                    <li
                      key={s.id}
                      className={cn(
                        'flex items-center gap-2 sm:gap-3',
                        idx < WIZARD_STEPS.length - 1 && 'flex-1',
                      )}
                    >
                      <button
                        type="button"
                        disabled={!enabled}
                        onClick={() => setStep(s.id)}
                        aria-current={active ? 'step' : undefined}
                        aria-label={`Tahap ${s.stepNum}: ${s.label}${done ? ' (selesai)' : ''}`}
                        className={cn(
                          'flex min-w-0 items-center gap-2.5 rounded-2xl p-1.5 text-left transition-all focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed md:pr-4',
                          active && 'bg-card shadow-sm ring-1 ring-border',
                          !active && enabled && 'hover:bg-card/70',
                        )}
                      >
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition-colors',
                            active
                              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30'
                              : done
                                ? 'bg-emerald-600 text-white'
                                : enabled
                                  ? 'bg-secondary text-brand-ink'
                                  : 'bg-muted text-muted-foreground/60',
                          )}
                        >
                          {done && !active ? (
                            <Check className="size-4" aria-hidden="true" />
                          ) : (
                            <Icon className="size-4" aria-hidden="true" />
                          )}
                        </span>
                        <span className="hidden min-w-0 md:block">
                          <span className="block text-xs font-medium text-muted-foreground">
                            Tahap {s.stepNum}
                          </span>
                          <span
                            className={cn(
                              'block truncate text-sm font-semibold',
                              !enabled && 'text-muted-foreground/70',
                            )}
                          >
                            {s.label}
                          </span>
                        </span>
                      </button>
                      {idx < WIZARD_STEPS.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'h-0.5 flex-1 rounded-full',
                            done ? 'bg-emerald-600/60' : 'bg-border',
                          )}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              {activeStep && (
                <p className="mt-3 text-sm font-semibold md:hidden">
                  Tahap {activeStep.stepNum}: {activeStep.label}
                </p>
              )}
            </nav>

            {step === 'periksa' && (
              <StepPeriksa onNext={() => setStep('pahami')} />
            )}
            {step === 'pahami' && (
              <StepPahami isMultiVisual={isMultiVisual} onMultiVisualChange={setIsMultiVisual} onNext={() => setStep('perbaiki')} />
            )}
            {step === 'perbaiki' && (
              <StepPerbaiki onNext={() => setStep('uji')} />
            )}
            {step === 'uji' && <StepUjiHasil onEdit={() => setStep('perbaiki')} onReset={handleResetSession} />}
          </div>
        )}
      </main>
    </div>
  );
}
