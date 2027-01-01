import {
  Board,
  ChordBox,
  ChordEntry,
  ChordsSection,
  CustomFingering,
  Fretboard,
  FretPosition,
  Progression,
  ProgressionBar,
  Section,
  StrummingPattern,
  TAB_MUTE,
  TabCell,
  TabColumn,
  TabSection,
} from '../types';
import {
  BARS,
  CHORD_WINDOW,
  DEFAULT_TARGET,
  getTuning,
  isTargetId,
  MAX_BASE_FRET,
  MAX_NOTES,
  parseChordId,
} from '../music-theory';

/** A blank one-bar strumming pattern: 8 rest slots (1 & 2 & 3 & 4 &). */
export function createStrummingPattern(): StrummingPattern {
  return { slots: Array.from({ length: 8 }, () => ({ hit: null })) };
}

function cloneStrumming(p: StrummingPattern | undefined): StrummingPattern | undefined {
  return p ? { slots: p.slots.map((s) => ({ ...s })) } : undefined;
}

/**
 * Coerce a fretboard's persisted/imported progression: every bar there, its notes one
 * per string, known chords and targets. Also deep-copies a clean one. Undefined when
 * there is none.
 */
export function normalizeProgression(raw: unknown): Progression | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const p = raw as { bars?: unknown; target?: unknown; swing?: unknown; drums?: unknown };
  if (!Array.isArray(p.bars)) return undefined;
  const raws = p.bars as unknown[];
  const bars = Array.from({ length: BARS }, (_, i): ProgressionBar => {
    const bar = (raws[i] ?? {}) as { notes?: unknown; chordId?: unknown; target?: unknown };
    return {
      notes: normalizeBarNotes(bar.notes),
      chordId: typeof bar.chordId === 'string' && parseChordId(bar.chordId) ? bar.chordId : undefined,
      target: isTargetId(bar.target) ? bar.target : undefined,
    };
  });
  return {
    bars,
    target: isTargetId(p.target) ? p.target : DEFAULT_TARGET,
    swing: p.swing === true ? true : undefined,
    drums: p.drums === true ? true : undefined,
  };
}

/** Positions on a neck, the first on each string, as many as a bar takes. */
function normalizeBarNotes(raw: unknown): FretPosition[] {
  if (!Array.isArray(raw)) return [];
  const upTo = (value: unknown, max: number): value is number =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
  const perString = new Map<number, FretPosition>();
  for (const n of raw) {
    const { stringIndex, fret } = (n ?? {}) as Partial<Record<keyof FretPosition, unknown>>;
    if (upTo(stringIndex, 5) && upTo(fret, 24) && !perString.has(stringIndex)) {
      perString.set(stringIndex, { stringIndex, fret });
    }
  }
  return [...perString.values()].slice(0, MAX_NOTES).sort((a, b) => a.stringIndex - b.stringIndex);
}

/** Accept legacy string[] or ChordEntry[] and return a clean ChordEntry[]. */
export function normalizeChords(raw: unknown): ChordEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ChordEntry[] = [];
  for (const c of raw) {
    if (typeof c === 'string') {
      out.push({ id: c });
    } else if (c && typeof (c as ChordEntry).id === 'string') {
      const entry = c as ChordEntry;
      out.push({ id: entry.id, keep: entry.keep ? entry.keep.map((p) => ({ ...p })) : undefined });
    }
  }
  return out;
}

/** Small unique id generator (good enough for local, single-user data). */
export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createFretboard(partial: Partial<Fretboard> = {}): Fretboard {
  return {
    kind: 'fretboard',
    id: uid('fb'),
    label: 'New Fretboard',
    tuningId: 'standard',
    numFrets: 15,
    capo: 0,
    displayMode: 'notes',
    rootNote: null,
    keyId: null,
    chords: [],
    preferFlats: false,
    selectedNotes: [],
    ...partial,
  };
}

/** A blank tab section: a handful of empty columns sized to the tuning. */
export function createTabSection(tuningId = 'standard'): TabSection {
  const numStrings = getTuning(tuningId)?.strings.length ?? 6;
  const columns: TabColumn[] = Array.from({ length: 8 }, () => ({ frets: Array(numStrings).fill(null) }));
  return { kind: 'tab', id: uid('tab'), label: 'Solo', tuningId, columns };
}

/** A blank chord grid: five empty boxes, ready to be filled in. */
export function createChordsSection(): ChordsSection {
  return {
    kind: 'chords',
    id: uid('chords'),
    label: 'Chords',
    boxes: Array.from({ length: 5 }, () => ({ id: '' })),
  };
}

/**
 * Coerce a stored hand-drawn fingering: always six strings, a window start in
 * range, and no fretted note outside the window it is drawn in (muted instead).
 */
function normalizeFingering(raw: unknown): CustomFingering | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as { frets?: unknown; baseFret?: unknown };
  if (!Array.isArray(c.frets)) return undefined;
  const raws = c.frets as unknown[];
  const base = c.baseFret as number;
  const baseFret = Number.isInteger(base) && base >= 1 && base <= MAX_BASE_FRET ? base : 1;
  const inWindow = (f: unknown): f is number =>
    Number.isInteger(f) && (f as number) >= baseFret && (f as number) < baseFret + CHORD_WINDOW;
  // Chord boxes are six-string (see ChordDiagram).
  const frets = Array.from({ length: 6 }, (_, si) => {
    const f = raws[si];
    return f === 0 ? 0 : inWindow(f) ? f : null;
  });
  return { frets, baseFret };
}

/** Coerce persisted/imported data into clean chord boxes. */
function normalizeChordBoxes(raw: unknown): ChordBox[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((b) => {
    const box = (b ?? {}) as { id?: unknown; shape?: unknown; custom?: unknown; name?: unknown };
    // merge() runs this on every reload: a field not carried over here is
    // silently erased from saved data, so manual boxes need theirs.
    const custom = normalizeFingering(box.custom);
    return {
      id: typeof box.id === 'string' ? box.id : '',
      shape: Number.isInteger(box.shape) && (box.shape as number) >= 0 ? (box.shape as number) : undefined,
      custom,
      name: custom && typeof box.name === 'string' && box.name ? box.name : undefined,
    };
  });
}

/** String indices (slurs, slides), de-duped and sorted; undefined when there are none. */
function normalizeStringList(raw: unknown, except: number[] = []): number[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const clean = [
    ...new Set(raw.filter((n): n is number => Number.isInteger(n) && n >= 0 && !except.includes(n))),
  ].sort((a, b) => a - b);
  return clean.length ? clean : undefined;
}

/** A fret, a muted note, or nothing — anything else is dropped to an empty cell. */
function normalizeTabCell(raw: unknown): TabCell {
  if (raw === TAB_MUTE) return TAB_MUTE;
  return typeof raw === 'number' ? raw : null;
}

/** Coerce persisted/imported data into clean tab columns. */
function normalizeTabColumns(raw: unknown): TabColumn[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c) => {
    const col = (c ?? {}) as {
      frets?: unknown;
      bar?: unknown;
      annotation?: unknown;
      slurs?: unknown;
      slides?: unknown;
      palmMute?: unknown;
    };
    const slurs = normalizeStringList(col.slurs);
    return {
      frets: Array.isArray(col.frets) ? (col.frets as unknown[]).map(normalizeTabCell) : [],
      bar: col.bar ? true : undefined,
      annotation: typeof col.annotation === 'string' && col.annotation.trim() ? col.annotation : undefined,
      slurs,
      // A string ties to the next note one way only; the slur wins a clash.
      slides: normalizeStringList(col.slides, slurs),
      palmMute: col.palmMute === true ? true : undefined,
    };
  });
}

/** Coerce one persisted/imported section into a clean, kind-tagged Section. */
function normalizeSection(raw: unknown): Section | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (s.kind === 'tab') {
    return {
      kind: 'tab',
      id: typeof s.id === 'string' ? s.id : uid('tab'),
      label: typeof s.label === 'string' ? s.label : 'Solo',
      tuningId: typeof s.tuningId === 'string' ? s.tuningId : 'standard',
      columns: normalizeTabColumns(s.columns),
    };
  }
  if (s.kind === 'chords') {
    return {
      kind: 'chords',
      id: typeof s.id === 'string' ? s.id : uid('chords'),
      label: typeof s.label === 'string' ? s.label : 'Chords',
      boxes: normalizeChordBoxes(s.boxes),
    };
  }
  // Anything else is a fretboard (legacy sections had no `kind`). Every new
  // kind needs its own branch ABOVE this line, or it is silently rewritten as a
  // malformed fretboard on the next load — merge() runs this on every rehydration.
  return {
    ...(raw as Fretboard),
    kind: 'fretboard',
    chords: normalizeChords(s.chords),
    progression: normalizeProgression(s.progression),
  };
}

/** Read a board's sections, accepting the legacy `fretboards` field, cleaned. */
export function normalizeSections(board: { sections?: unknown; fretboards?: unknown }): Section[] {
  const list = Array.isArray(board.sections)
    ? board.sections
    : Array.isArray(board.fretboards)
      ? board.fretboards
      : [];
  return list.map(normalizeSection).filter((s): s is Section => s !== null);
}

export function createBoard(partial: Partial<Board> = {}): Board {
  const now = Date.now();
  return {
    id: uid('board'),
    name: 'Untitled Board',
    description: '',
    sections: [createFretboard({ label: 'Fretboard 1' })],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

/** Deep-clone a fretboard with fresh ids. */
export function cloneFretboard(fb: Fretboard, label?: string): Fretboard {
  return {
    ...fb,
    kind: 'fretboard',
    id: uid('fb'),
    label: label ?? `${fb.label} (copy)`,
    chords: normalizeChords(fb.chords),
    selectedNotes: fb.selectedNotes.map((n) => ({
      ...n,
      style: { ...n.style },
      ...(n.style2 && { style2: { ...n.style2 } }),
    })),
    progression: normalizeProgression(fb.progression),
  };
}

/** Deep-clone a tab section with a fresh id. */
export function cloneTabSection(tab: TabSection, label?: string): TabSection {
  return {
    ...tab,
    id: uid('tab'),
    label: label ?? `${tab.label} (copy)`,
    columns: tab.columns.map((c) => ({
      frets: [...c.frets],
      bar: c.bar,
      annotation: c.annotation,
      slurs: c.slurs ? [...c.slurs] : undefined,
      slides: c.slides ? [...c.slides] : undefined,
      palmMute: c.palmMute,
    })),
  };
}

/** Deep-clone a chords section with a fresh id. */
export function cloneChordsSection(section: ChordsSection, label?: string): ChordsSection {
  return {
    ...section,
    id: uid('chords'),
    label: label ?? `${section.label} (copy)`,
    boxes: section.boxes.map((b) => ({
      ...b,
      custom: b.custom ? { frets: [...b.custom.frets], baseFret: b.custom.baseFret } : undefined,
    })),
  };
}

/** Deep-clone any section, preserving its kind. */
export function cloneSection(section: Section, label?: string): Section {
  switch (section.kind) {
    case 'tab':
      return cloneTabSection(section, label);
    case 'chords':
      return cloneChordsSection(section, label);
    default:
      return cloneFretboard(section, label);
  }
}

/**
 * Drop the progression that boards had when it was the song's (decisions #32). Nothing
 * reads it, and it would travel along in every export.
 */
export function withoutSongProgression<T extends object>(board: T): T {
  const { progression: _, ...rest } = board as T & { progression?: unknown };
  return rest as T;
}

/** Deep-clone a board with fresh ids throughout. */
export function cloneBoard(board: Board, name?: string): Board {
  const now = Date.now();
  return {
    ...withoutSongProgression(board),
    id: uid('board'),
    name: name ?? `${board.name} (copy)`,
    sections: normalizeSections(board).map((s) => cloneSection(s, s.label)),
    strumming: cloneStrumming(board.strumming),
    createdAt: now,
    updatedAt: now,
  };
}
