import { beforeEach, describe, expect, it } from 'vitest';
import type {
  ColorAnalysisResult,
  ConfirmedMapping,
  PatternConfig,
  RepairResult,
  SemanticAnalysis,
  SimulatedMode,
  SourceImage,
  VerificationQuestion,
  VerificationResult,
} from '@/types';
import type { EvaluateOperation } from '../useSessionStore';
import { useSessionStore } from '../useSessionStore';

// Fixture sintetis untuk test, bukan data produksi.
function makeImageData(width = 4, height = 4): ImageData {
  return {
    data: new Uint8ClampedArray(width * height * 4),
    width,
    height,
    colorSpace: 'srgb',
  } satisfies ImageData;
}

function makeSource(name = 'peta.png'): SourceImage {
  return {
    file: new Blob(['png'], { type: 'image/png' }),
    name,
    image: makeImageData(),
  };
}

const colorAnalysisFixture: ColorAnalysisResult = {
  colors: [
    { id: 'c1', hex: '#45934F' },
    { id: 'c2', hex: '#CD4949' },
    { id: 'c3', hex: '#E4C34D' },
  ],
  conflicts: [
    { colorAId: 'c1', colorBId: 'c2', mode: 'deutan', deltaE: 4.2 },
  ],
  threshold: 10,
};

const semanticAnalysisFixture: SemanticAnalysis = {
  visualType: 'map',
  dataType: 'categorical',
  categories: [
    { colorId: 'c1', label: 'Hutan', included: true, order: null, suggestedPattern: 'diagonal' },
    { colorId: 'c2', label: 'Permukiman', included: true, order: null, suggestedPattern: 'dots' },
    { colorId: 'c3', label: 'Latar', included: false, order: null },
  ],
  explanation: 'Hutan dan permukiman berpotensi sulit dibedakan.',
  warnings: [],
};

const confirmedMappingFixture: ConfirmedMapping = {
  dataType: 'categorical',
  categories: [
    { colorId: 'c1', label: 'Hutan', included: true, order: null },
    { colorId: 'c2', label: 'Permukiman', included: true, order: null },
    { colorId: 'c3', label: 'Latar', included: false, order: null },
  ],
};

const patternsFixture: PatternConfig[] = [
  { colorId: 'c1', kind: 'diagonal', spacingPx: 10 },
  { colorId: 'c2', kind: 'dots', spacingPx: 12 },
];

function makeRepairFixture(): RepairResult {
  return {
    image: makeImageData(),
    appliedColorIds: ['c1', 'c2'],
    warnings: [],
  };
}

const questionsFixture: VerificationQuestion[] = [
  { id: 'q1', question: 'Wilayah manakah yang merupakan hutan?', expectedAnswer: 'A' },
  { id: 'q2', question: 'Wilayah manakah yang merupakan permukiman?', expectedAnswer: 'B' },
];

function makeVerificationResult(mode: SimulatedMode): VerificationResult {
  return {
    mode,
    items: [
      {
        question: questionsFixture[0],
        before: { answer: 'B', status: 'incorrect' },
        after: { answer: 'A', status: 'correct' },
      },
    ],
    warnings: [],
  };
}

function populateFullSession(): void {
  const store = useSessionStore.getState();
  store.setSourceImage(makeSource());
  store.setColorAnalysis(colorAnalysisFixture);
  store.setSemanticAnalysis(semanticAnalysisFixture);
  store.setConfirmedMapping(confirmedMappingFixture);
  store.setPatterns(patternsFixture);
  store.setRepairResult(makeRepairFixture());
  store.setReviewedQuestions(questionsFixture);
  // Simulasikan keempat mode selesai evaluate.
  const modes: SimulatedMode[] = ['protan', 'deutan', 'tritan', 'grayscale'];
  for (const mode of modes) {
    const guard = store.beginOperation(`verifyEvaluate:${mode}` as EvaluateOperation);
    store.setModeVerificationResult(mode, makeVerificationResult(mode), guard);
  }
  store.setPreviewMode('deutan');
}

describe('useSessionStore — state awal', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('memulai dengan state awal yang bersih dan previewMode normal', () => {
    const state = useSessionStore.getState();
    expect(state.sourceImage).toBeNull();
    expect(state.colorAnalysis).toBeNull();
    expect(state.semanticAnalysis).toBeNull();
    expect(state.confirmedMapping).toBeNull();
    expect(state.patterns).toEqual([]);
    expect(state.repairResult).toBeNull();
    expect(state.reviewedQuestions).toBeNull();
    expect(state.verificationResults).toEqual({});
    expect(state.verificationStatus).toEqual({});
    expect(state.verificationErrors).toEqual({});
    expect(state.previewMode).toBe('normal');
  });
});

describe('useSessionStore — invalidasi penuh saat ganti sumber', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('mereset semua turunan dan previewMode ke normal', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;

    useSessionStore.getState().setSourceImage(makeSource('grafik.png'));

    const state = useSessionStore.getState();
    expect(state.sourceImage?.name).toBe('grafik.png');
    expect(state.colorAnalysis).toBeNull();
    expect(state.semanticAnalysis).toBeNull();
    expect(state.confirmedMapping).toBeNull();
    expect(state.patterns).toEqual([]);
    expect(state.repairResult).toBeNull();
    expect(state.reviewedQuestions).toBeNull();
    expect(state.verificationResults).toEqual({});
    expect(state.verificationStatus).toEqual({});
    expect(state.verificationErrors).toEqual({});
    expect(state.previewMode).toBe('normal');
    expect(state.revision).toBe(prevRevision + 1);
  });
});

describe('useSessionStore — invalidasi setColorAnalysis', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('menghapus semantic, mapping, pola, repair, pertanyaan, dan semua verification', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;

    const committed = useSessionStore.getState().setColorAnalysis({
      ...colorAnalysisFixture,
      threshold: 12,
    });

    expect(committed).toBe(true);
    const state = useSessionStore.getState();
    expect(state.sourceImage).not.toBeNull();
    expect(state.colorAnalysis?.threshold).toBe(12);
    expect(state.semanticAnalysis).toBeNull();
    expect(state.confirmedMapping).toBeNull();
    expect(state.patterns).toEqual([]);
    expect(state.repairResult).toBeNull();
    expect(state.reviewedQuestions).toBeNull();
    expect(state.verificationResults).toEqual({});
    expect(state.verificationStatus).toEqual({});
    expect(state.revision).toBe(prevRevision + 1);
    // previewMode dipertahankan saat colorAnalysis berubah
    expect(state.previewMode).toBe('deutan');
  });
});

describe('useSessionStore — invalidasi setConfirmedMapping', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('menghapus pola, repair, pertanyaan, dan semua verification; analisis warna dipertahankan', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;
    const updatedMapping: ConfirmedMapping = {
      dataType: 'categorical',
      categories: [
        { colorId: 'c1', label: 'Hutan Primer', included: true, order: null },
        { colorId: 'c2', label: 'Latar', included: false, order: null },
      ],
    };

    useSessionStore.getState().setConfirmedMapping(updatedMapping);

    const state = useSessionStore.getState();
    expect(state.colorAnalysis).toEqual(colorAnalysisFixture);
    expect(state.semanticAnalysis).toEqual(semanticAnalysisFixture);
    expect(state.confirmedMapping).toEqual(updatedMapping);
    expect(state.patterns).toEqual([]);
    expect(state.repairResult).toBeNull();
    expect(state.reviewedQuestions).toBeNull();
    expect(state.verificationResults).toEqual({});
    expect(state.revision).toBe(prevRevision + 1);
  });
});

describe('useSessionStore — invalidasi setPatterns', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('menghapus repair dan semua verification; pertanyaan dipertahankan', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;
    const updatedPatterns: PatternConfig[] = [
      { colorId: 'c1', kind: 'crosshatch', spacingPx: 8 },
      { colorId: 'c2', kind: 'horizontal', spacingPx: 12 },
    ];

    useSessionStore.getState().setPatterns(updatedPatterns);

    const state = useSessionStore.getState();
    expect(state.confirmedMapping).toEqual(confirmedMappingFixture);
    expect(state.patterns).toEqual(updatedPatterns);
    expect(state.repairResult).toBeNull();
    expect(state.reviewedQuestions).toEqual(questionsFixture);
    expect(state.verificationResults).toEqual({});
    expect(state.verificationStatus).toEqual({});
    expect(state.revision).toBe(prevRevision + 1);
  });
});

describe('useSessionStore — invalidasi setReviewedQuestions', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('menghapus semua verification; repair dipertahankan', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;
    const updatedQ: VerificationQuestion[] = [
      { id: 'q1', question: 'Mana wilayah permukiman?', expectedAnswer: 'B' },
    ];

    const committed = useSessionStore.getState().setReviewedQuestions(updatedQ);

    expect(committed).toBe(true);
    const state = useSessionStore.getState();
    expect(state.repairResult).not.toBeNull();
    expect(state.reviewedQuestions).toEqual(updatedQ);
    expect(state.verificationResults).toEqual({});
    expect(state.revision).toBe(prevRevision + 1);
  });
});

describe('useSessionStore — per-mode verification', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('status running dan hasil mode lain tidak membatalkan request evaluasi aktif', () => {
    populateFullSession();
    const store = useSessionStore.getState();
    const protan = store.beginOperation('verifyEvaluate:protan');
    const deutan = store.beginOperation('verifyEvaluate:deutan');
    expect(store.setModeVerificationStatus('protan', 'running', protan)).toBe(true);
    expect(store.isGuardValid(protan)).toBe(true);
    expect(store.setModeVerificationResult('deutan', makeVerificationResult('deutan'), deutan)).toBe(true);
    expect(store.setModeVerificationResult('protan', makeVerificationResult('protan'), protan)).toBe(true);
  });

  it('menyimpan hasil satu mode tanpa menghapus mode lain', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);
    store.setSemanticAnalysis(semanticAnalysisFixture);
    store.setConfirmedMapping(confirmedMappingFixture);
    store.setPatterns(patternsFixture);
    store.setRepairResult(makeRepairFixture());
    store.setReviewedQuestions(questionsFixture);

    // Deutan sukses dulu.
    const deutanGuard = store.beginOperation('verifyEvaluate:deutan');
    store.setModeVerificationResult('deutan', makeVerificationResult('deutan'), deutanGuard);

    // Protan baru dimulai.
    const protanGuard = store.beginOperation('verifyEvaluate:protan');
    store.setModeVerificationStatus('protan', 'running', protanGuard);

    const state = useSessionStore.getState();
    expect(state.verificationResults['deutan']).toBeDefined();
    expect(state.verificationStatus['deutan']).toBe('success');
    expect(state.verificationStatus['protan']).toBe('running');
    expect(state.verificationResults['protan']).toBeUndefined();
    // tritan dan grayscale belum disentuh.
    expect(state.verificationStatus['tritan']).toBeUndefined();
    expect(state.verificationStatus['grayscale']).toBeUndefined();
  });

  it('retry satu mode gagal tidak menghapus mode lain yang sudah sukses', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);
    store.setSemanticAnalysis(semanticAnalysisFixture);
    store.setConfirmedMapping(confirmedMappingFixture);
    store.setPatterns(patternsFixture);
    store.setRepairResult(makeRepairFixture());
    store.setReviewedQuestions(questionsFixture);

    // Semua mode sukses kecuali tritan.
    for (const mode of ['protan', 'deutan', 'grayscale'] as SimulatedMode[]) {
      const guard = store.beginOperation(`verifyEvaluate:${mode}` as EvaluateOperation);
      store.setModeVerificationResult(mode, makeVerificationResult(mode), guard);
    }
    const tritanGuard = store.beginOperation('verifyEvaluate:tritan');
    store.setModeVerificationError('tritan', 'AI_TIMEOUT', tritanGuard);

    // Retry tritan.
    const retryGuard = store.beginOperation('verifyEvaluate:tritan');
    store.setModeVerificationResult('tritan', makeVerificationResult('tritan'), retryGuard);

    const state = useSessionStore.getState();
    expect(state.verificationStatus['protan']).toBe('success');
    expect(state.verificationStatus['deutan']).toBe('success');
    expect(state.verificationStatus['grayscale']).toBe('success');
    expect(state.verificationStatus['tritan']).toBe('success');
    expect(state.verificationErrors['tritan']).toBeUndefined();
  });

  it('token lama evaluate diabaikan (latest-request-wins per mode)', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);
    store.setSemanticAnalysis(semanticAnalysisFixture);
    store.setConfirmedMapping(confirmedMappingFixture);
    store.setPatterns(patternsFixture);
    store.setRepairResult(makeRepairFixture());
    store.setReviewedQuestions(questionsFixture);

    const firstGuard = store.beginOperation('verifyEvaluate:deutan');
    const secondGuard = store.beginOperation('verifyEvaluate:deutan');

    // Guard pertama sudah basi.
    expect(store.isGuardValid(firstGuard)).toBe(false);
    expect(store.isGuardValid(secondGuard)).toBe(true);

    const staleResult = makeVerificationResult('deutan');
    expect(store.setModeVerificationResult('deutan', staleResult, firstGuard)).toBe(false);
    expect(useSessionStore.getState().verificationResults['deutan']).toBeUndefined();

    const latestResult = { ...makeVerificationResult('deutan'), warnings: ['latest'] };
    expect(store.setModeVerificationResult('deutan', latestResult, secondGuard)).toBe(true);
    expect(useSessionStore.getState().verificationResults['deutan']?.warnings).toEqual(['latest']);
  });

  it('evaluate di mode berbeda tidak saling membatalkan', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);
    store.setSemanticAnalysis(semanticAnalysisFixture);
    store.setConfirmedMapping(confirmedMappingFixture);
    store.setPatterns(patternsFixture);
    store.setRepairResult(makeRepairFixture());
    store.setReviewedQuestions(questionsFixture);

    const deutanGuard = store.beginOperation('verifyEvaluate:deutan');
    const protanGuard = store.beginOperation('verifyEvaluate:protan');

    // Keduanya masih valid meski diambil berurutan.
    expect(store.isGuardValid(deutanGuard)).toBe(true);
    expect(store.isGuardValid(protanGuard)).toBe(true);
  });
});

describe('useSessionStore — previewMode', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('tidak menaikkan revision atau mengubah state lain', () => {
    populateFullSession();
    const prevRevision = useSessionStore.getState().revision;

    useSessionStore.getState().setPreviewMode('protan');

    const state = useSessionStore.getState();
    expect(state.previewMode).toBe('protan');
    expect(state.revision).toBe(prevRevision);
    expect(Object.keys(state.verificationResults).length).toBeGreaterThan(0);
  });
});

describe('useSessionStore — race condition guard', () => {
  beforeEach(() => {
    useSessionStore.getState().resetSession();
  });

  it('menolak setSemanticAnalysis dari revision lama (ganti sumber sebelum AI selesai)', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource('awal.png'));
    store.setColorAnalysis(colorAnalysisFixture);
    const staleRevision = useSessionStore.getState().revision;

    store.setSourceImage(makeSource('baru.png'));
    const committed = store.setSemanticAnalysis(semanticAnalysisFixture, staleRevision);

    expect(committed).toBe(false);
    expect(useSessionStore.getState().semanticAnalysis).toBeNull();
  });

  it('latest-request-wins pada semanticAnalysis', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);

    const firstGuard = store.beginOperation('semanticAnalysis');
    const secondGuard = store.beginOperation('semanticAnalysis');

    expect(store.isGuardValid(firstGuard)).toBe(false);
    expect(store.isGuardValid(secondGuard)).toBe(true);

    const stale: SemanticAnalysis = { ...semanticAnalysisFixture, explanation: 'basi' };
    const latest: SemanticAnalysis = { ...semanticAnalysisFixture, explanation: 'terbaru' };

    expect(store.setSemanticAnalysis(stale, firstGuard)).toBe(false);
    expect(store.setSemanticAnalysis(latest, secondGuard)).toBe(true);
    expect(useSessionStore.getState().semanticAnalysis?.explanation).toBe('terbaru');
  });

  it('resetSession membuat seluruh guard lama tidak valid', () => {
    const store = useSessionStore.getState();
    store.setSourceImage(makeSource());
    store.setColorAnalysis(colorAnalysisFixture);
    const guard = store.beginOperation('semanticAnalysis');

    store.resetSession();

    expect(store.isGuardValid(guard)).toBe(false);
    expect(store.setSemanticAnalysis(semanticAnalysisFixture, guard)).toBe(false);
    expect(useSessionStore.getState().sourceImage).toBeNull();
  });
});
