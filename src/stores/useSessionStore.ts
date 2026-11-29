import { create } from 'zustand';
import type {
  ColorAnalysisResult,
  ConfirmedMapping,
  CvdMode,
  PatternConfig,
  RepairResult,
  SemanticAnalysis,
  SessionData,
  SimulatedMode,
  SourceImage,
  VerificationModeStatus,
  VerificationQuestion,
  VerificationResult,
} from '@/types';

// ─── Async guard types ──────────────────────────────────────────────────────

/**
 * Operasi yang berjalan lintas sesi (tidak per mode).
 */
export type SessionOperation =
  | 'colorAnalysis'
  | 'semanticAnalysis'
  | 'repair'
  | 'verifyPrepare';

/**
 * Operasi evaluate per SimulatedMode.
 * Token-nya independen per mode agar retry satu mode tidak membatalkan mode lain.
 */
export type EvaluateOperation = `verifyEvaluate:${SimulatedMode}`;

export type AsyncOperation = SessionOperation | EvaluateOperation;

export interface OperationGuard {
  operation: AsyncOperation;
  revision: number;
  token: number;
}

export type RevisionGuard = number | OperationGuard;

// ─── Action interface ───────────────────────────────────────────────────────

export interface SessionActions {
  /** Ganti gambar sumber — reset semua turunan. */
  setSourceImage: (sourceImage: SourceImage | null) => void;

  /** Simpan hasil analisis warna; invalidasi seluruh state hilir. */
  setColorAnalysis: (
    colorAnalysis: ColorAnalysisResult | null,
    guard?: RevisionGuard,
  ) => boolean;

  /** Simpan hasil semantic AI; invalidasi mapping, pola, repair, dan verifikasi. */
  setSemanticAnalysis: (
    semanticAnalysis: SemanticAnalysis | null,
    guard?: RevisionGuard,
  ) => boolean;

  /** Konfirmasi mapping — reset pola, repair, pertanyaan, dan semua verification. */
  setConfirmedMapping: (confirmedMapping: ConfirmedMapping | null) => void;

  /** Ubah konfigurasi pola — reset repair dan semua verification; pertanyaan dipertahankan. */
  setPatterns: (patterns: PatternConfig[]) => void;

  /** Simpan hasil repair; invalidasi semua verification. */
  setRepairResult: (
    repairResult: RepairResult | null,
    guard?: RevisionGuard,
  ) => boolean;

  /** Simpan set pertanyaan/kunci yang sudah ditinjau; invalidasi semua verification. */
  setReviewedQuestions: (
    reviewedQuestions: VerificationQuestion[] | null,
    guard?: RevisionGuard,
  ) => boolean;

  /**
   * Perbarui status/hasil/error untuk satu mode evaluate.
   * Mode lain yang sudah sukses tidak disentuh.
   */
  setModeVerificationStatus: (
    mode: SimulatedMode,
    status: VerificationModeStatus,
    guard?: RevisionGuard,
  ) => boolean;

  setModeVerificationResult: (
    mode: SimulatedMode,
    result: VerificationResult,
    guard?: RevisionGuard,
  ) => boolean;

  setModeVerificationError: (
    mode: SimulatedMode,
    error: string,
    guard?: RevisionGuard,
  ) => boolean;

  /** Ubah mode preview — tidak membatalkan mapping, repair, atau verification. */
  setPreviewMode: (previewMode: CvdMode) => void;

  /**
   * Daftarkan dimulainya sebuah operasi async dan kembalikan guard.
   * Untuk evaluate per mode: `beginOperation('verifyEvaluate:deutan')`.
   */
  beginOperation: (operation: AsyncOperation) => OperationGuard;

  /** Periksa apakah guard masih valid (revision dan token belum berubah). */
  isGuardValid: (guard: RevisionGuard) => boolean;

  /** Reset seluruh sesi ke kondisi awal. */
  resetSession: () => void;
}

export type SessionStore = SessionData & SessionActions;

// ─── Initial state ──────────────────────────────────────────────────────────

const INITIAL_SESSION_DATA: SessionData = {
  sourceImage: null,
  colorAnalysis: null,
  semanticAnalysis: null,
  confirmedMapping: null,
  patterns: [],
  repairResult: null,
  reviewedQuestions: null,
  verificationResults: {},
  verificationStatus: {},
  verificationErrors: {},
  previewMode: 'normal',
  revision: 0,
};

const SESSION_OPERATIONS: readonly SessionOperation[] = [
  'colorAnalysis',
  'semanticAnalysis',
  'repair',
  'verifyPrepare',
];

const SIMULATED_MODES: readonly SimulatedMode[] = [
  'protan',
  'deutan',
  'tritan',
  'grayscale',
];

function allEvaluateOperations(): EvaluateOperation[] {
  return SIMULATED_MODES.map((m) => `verifyEvaluate:${m}` as EvaluateOperation);
}

function createTokenMap(): Record<AsyncOperation, number> {
  const map: Partial<Record<AsyncOperation, number>> = {};
  for (const op of SESSION_OPERATIONS) map[op] = 0;
  for (const op of allEvaluateOperations()) map[op] = 0;
  return map as Record<AsyncOperation, number>;
}

/** State verification kosong; digunakan saat invalidasi seluruh verification. */
const EMPTY_VERIFICATION = {
  verificationResults: {},
  verificationStatus: {},
  verificationErrors: {},
} as const;

// ─── Store ──────────────────────────────────────────────────────────────────

/**
 * Store sesi tunggal di memori browser (tanpa persist middleware).
 *
 * Aturan invalidasi (CONTRACTS v1.1 §7):
 * - Ganti gambar     → reset semua turunan, termasuk semua verification.
 * - Ubah warna       → reset semantic, mapping, pola, repair, pertanyaan, semua verification.
 * - Konfirmasi ulang mapping → reset pola, repair, pertanyaan, semua verification.
 * - Ubah pola        → reset repair dan semua verification; pertanyaan dipertahankan.
 * - Ubah pertanyaan  → reset semua verification.
 * - Evaluate satu mode → perbarui hanya status/hasil/error mode tersebut.
 * - Ubah preview     → tidak membatalkan apa pun.
 *
 * Race-condition async dicegah dengan `revision` global (seluruh state hilir) dan
 * token per operasi (latest-request-wins). Evaluate antar-mode independen; token
 * satu mode tidak memengaruhi mode lain.
 */
export const useSessionStore = create<SessionStore>()((set, get) => {
  const operationTokens = createTokenMap();

  const bumpTokens = (operations: readonly AsyncOperation[]): void => {
    for (const op of operations) {
      operationTokens[op] += 1;
    }
  };

  const checkGuard = (guard?: RevisionGuard): boolean => {
    if (guard === undefined) return true;
    const currentRevision = get().revision;
    if (typeof guard === 'number') {
      return guard === currentRevision;
    }
    return (
      guard.revision === currentRevision &&
      guard.token === operationTokens[guard.operation]
    );
  };

  return {
    ...INITIAL_SESSION_DATA,

    // ── Source image ──────────────────────────────────────────────────────

    setSourceImage: (sourceImage) => {
      bumpTokens([...SESSION_OPERATIONS, ...allEvaluateOperations()]);
      set((state) => ({
        ...INITIAL_SESSION_DATA,
        sourceImage,
        revision: state.revision + 1,
      }));
    },

    // ── Color analysis ───────────────────────────────────────────────────

    setColorAnalysis: (colorAnalysis, guard) => {
      if (!checkGuard(guard)) return false;
      bumpTokens([
        'colorAnalysis',
        'semanticAnalysis',
        'repair',
        'verifyPrepare',
        ...allEvaluateOperations(),
      ]);
      set((state) => ({
        colorAnalysis,
        semanticAnalysis: null,
        confirmedMapping: null,
        patterns: [],
        repairResult: null,
        reviewedQuestions: null,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
      return true;
    },

    // ── Semantic analysis ────────────────────────────────────────────────

    setSemanticAnalysis: (semanticAnalysis, guard) => {
      if (!checkGuard(guard)) return false;
      bumpTokens([
        'semanticAnalysis',
        'repair',
        'verifyPrepare',
        ...allEvaluateOperations(),
      ]);
      set((state) => ({
        semanticAnalysis,
        confirmedMapping: null,
        patterns: [],
        repairResult: null,
        reviewedQuestions: null,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
      return true;
    },

    // ── Confirmed mapping ────────────────────────────────────────────────

    setConfirmedMapping: (confirmedMapping) => {
      bumpTokens(['repair', 'verifyPrepare', ...allEvaluateOperations()]);
      set((state) => ({
        confirmedMapping,
        patterns: [],
        repairResult: null,
        reviewedQuestions: null,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
    },

    // ── Patterns ─────────────────────────────────────────────────────────

    setPatterns: (patterns) => {
      // Pertanyaan dipertahankan; hanya repair dan verification yang dihapus.
      bumpTokens(['repair', ...allEvaluateOperations()]);
      set((state) => ({
        patterns: [...patterns],
        repairResult: null,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
    },

    // ── Repair result ─────────────────────────────────────────────────────

    setRepairResult: (repairResult, guard) => {
      if (!checkGuard(guard)) return false;
      bumpTokens(['repair', ...allEvaluateOperations()]);
      set((state) => ({
        repairResult,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
      return true;
    },

    // ── Reviewed questions ────────────────────────────────────────────────

    setReviewedQuestions: (reviewedQuestions, guard) => {
      if (!checkGuard(guard)) return false;
      bumpTokens(['verifyPrepare', ...allEvaluateOperations()]);
      set((state) => ({
        reviewedQuestions: reviewedQuestions ? [...reviewedQuestions] : null,
        ...EMPTY_VERIFICATION,
        revision: state.revision + 1,
      }));
      return true;
    },

    // ── Per-mode verification ─────────────────────────────────────────────

    setModeVerificationStatus: (mode, status, guard) => {
      if (!checkGuard(guard)) return false;
      set((state) => ({
        verificationStatus: { ...state.verificationStatus, [mode]: status },
        revision: state.revision + 1,
      }));
      return true;
    },

    setModeVerificationResult: (mode, result, guard) => {
      if (!checkGuard(guard)) return false;
      const evalOp: EvaluateOperation = `verifyEvaluate:${mode}`;
      bumpTokens([evalOp]);
      set((state) => ({
        verificationResults: { ...state.verificationResults, [mode]: result },
        verificationStatus: { ...state.verificationStatus, [mode]: 'success' as VerificationModeStatus },
        verificationErrors: {
          ...state.verificationErrors,
          [mode]: undefined,
        },
        revision: state.revision + 1,
      }));
      return true;
    },

    setModeVerificationError: (mode, error, guard) => {
      if (!checkGuard(guard)) return false;
      const evalOp: EvaluateOperation = `verifyEvaluate:${mode}`;
      bumpTokens([evalOp]);
      set((state) => ({
        verificationStatus: { ...state.verificationStatus, [mode]: 'error' as VerificationModeStatus },
        verificationErrors: { ...state.verificationErrors, [mode]: error },
        revision: state.revision + 1,
      }));
      return true;
    },

    // ── Preview mode ──────────────────────────────────────────────────────

    setPreviewMode: (previewMode) => {
      set({ previewMode });
    },

    // ── Guard helpers ─────────────────────────────────────────────────────

    beginOperation: (operation) => {
      operationTokens[operation] += 1;
      return {
        operation,
        revision: get().revision,
        token: operationTokens[operation],
      };
    },

    isGuardValid: (guard) => checkGuard(guard),

    // ── Reset ─────────────────────────────────────────────────────────────

    resetSession: () => {
      bumpTokens([...SESSION_OPERATIONS, ...allEvaluateOperations()]);
      set((state) => ({
        ...INITIAL_SESSION_DATA,
        revision: state.revision + 1,
      }));
    },
  };
});
