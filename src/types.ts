/** Core domain types for FretNavigator. */

export type DisplayMode = 'notes' | 'intervals';

export type StrokeStyle = 'solid' | 'dashed';

export interface NoteStyle {
  /** Fill color (hex). */
  fill: string;
  /** Outline color (hex). */
  stroke: string;
  strokeStyle: StrokeStyle;
}

/** A physical board position (string + fret). */
export interface FretPosition {
  /** Index into the tuning's `strings` array (0 = lowest string). */
  stringIndex: number;
  /** Fret number (0 = open string). */
  fret: number;
}

/** A manually pinned note at a physical board position. */
export interface SelectedNote extends FretPosition {
  style: NoteStyle;
  /** Second color, if any: the note is drawn split in half (`style` on the left). */
  style2?: NoteStyle;
}

/** A chord in the progression, optionally narrowed to a specific voicing. */
export interface ChordEntry {
  /** Chord id "<root>:<chordTypeId>". */
  id: string;
  /**
   * If set, only these positions are shown for this chord (a chosen voicing).
   * If absent, every position of the chord's notes is shown.
   */
  keep?: FretPosition[];
}

export interface Fretboard {
  /** Discriminant for the heterogeneous `Board.sections` list. */
  kind: 'fretboard';
  id: string;
  label: string;
  /** Tuning id from music-theory TUNINGS. */
  tuningId: string;
  numFrets: number;
  /** Capo fret (0 = no capo). */
  capo: number;
  displayMode: DisplayMode;
  /** Root pitch class for interval mode / chord-independent root, or null. */
  rootNote: number | null;
  /** Key id "<root>:<scaleId>" or null. */
  keyId: string | null;
  /** Ordered chord progression, each shown in its own color. */
  chords: ChordEntry[];
  /** Prefer flat spelling for note names. */
  preferFlats: boolean;
  selectedNotes: SelectedNote[];
}

/** A single strum in a bar. `null` hit = a rest (no strum on that eighth). */
export type StrumHit = 'down' | 'up' | 'bass' | 'mute';

export interface StrumSlot {
  hit: StrumHit | null;
  /** Accent mark (>) above the strum. */
  accent?: boolean;
}

/** One 4/4 bar of eighth notes: exactly 8 slots (1 & 2 & 3 & 4 &). */
export interface StrummingPattern {
  slots: StrumSlot[];
}

/**
 * What to land on in the chord that is coming: a degree of it, its guide tones
 * (3rd and 7th), or the notes the chord before didn't have.
 */
export type TargetId = 'root' | 'third' | 'fifth' | 'seventh' | 'guide' | 'ninth' | 'new';

/**
 * A chord the key doesn't build, e.g. E7 in A minor or Bb in C major. Its root is a
 * distance from the tonic, so it moves with the key like the rest.
 */
export interface OutsideChord {
  /** Semitones above the key's tonic, 0..11. */
  root: number;
  /** Chord type id, one of SHAPED_CHORD_TYPES (those with a fingering to play). */
  type: string;
}

/** One 4/4 bar of the song's progression. */
export interface ProgressionBar {
  /** Degree of the song's key, 1..7. The chord follows from it and the key. */
  degree: number;
  /** Play the degree's seventh chord instead of its triad. */
  seventh?: boolean;
  /** Play this chord instead of the degree's, which the bar goes back to without it. */
  outside?: OutsideChord;
  /** This bar's own target note; absent = the progression's. */
  target?: TargetId;
}

/** The song's chords in playing order, looped as a backing track. */
export interface Progression {
  bars: ProgressionBar[];
  /** The target note of every bar that doesn't have its own. */
  target: TargetId;
  /** Play the eighths long-short, as in blues and jazz, instead of even. */
  swing?: boolean;
  /** Add a drum beat to the backing track. */
  drums?: boolean;
}

/** A muted note in a tab: the string is struck but damped, written "x". */
export const TAB_MUTE = 'x';

/** One tab cell: a fret, a muted note ("x"), or null = string not played. */
export type TabCell = number | typeof TAB_MUTE | null;

/** One time column of a tab: a cell per string. */
export interface TabColumn {
  /** Indexed by stringIndex (0 = lowest string), like SelectedNote. */
  frets: TabCell[];
  /** Draw a barline immediately before this column. */
  bar?: boolean;
  /** Free-text label drawn above this column (chord/note name, e.g. "A#m7"). */
  annotation?: string;
  /**
   * String indices tied to the NEXT column by a slur (hammer-on / pull-off).
   * Which of the two it is follows from the frets, so only the tie is stored.
   */
  slurs?: number[];
  /**
   * String indices that slide into the NEXT column's note ("5/7", "7\5"). Up or
   * down follows from the frets, like a slur; a string never has both.
   */
  slides?: number[];
  /**
   * Palm mute over this column (the whole picking hand, so every string). Runs
   * of neighbouring palm-muted columns are drawn as one "P.M. - - -┘" span;
   * the span itself is not stored.
   */
  palmMute?: boolean;
}

/** A guitar tablature section (a solo written as fret numbers over time). */
export interface TabSection {
  kind: 'tab';
  id: string;
  label: string;
  /** Tuning id from music-theory TUNINGS (determines the number of strings). */
  tuningId: string;
  columns: TabColumn[];
}

/**
 * A hand-drawn fingering (a manual chord box). Same frets/baseFret meaning as
 * the music-theory ChordShape; the barre is not stored — it is inferred when
 * the box is drawn, so it can never disagree with the frets.
 */
export interface CustomFingering {
  /**
   * Fret per string, low → high: null = muted, 0 = open. Absolute frets, inside
   * the four-fret window that starts at baseFret. Always one entry per string.
   */
  frets: (number | null)[];
  /** First fret of the window; 1 = at the nut. */
  baseFret: number;
}

/**
 * One chord in a chords section: which chord, and which fingering of it — or,
 * for a manual box, a fingering drawn by hand.
 *
 * The field on ChordsSection is `boxes`, not `chords`: `migrate` walks every
 * section indiscriminately writing `chords`/`chordId`, and Fretboard.chords is
 * a different thing (ChordEntry[]).
 */
export interface ChordBox {
  /** Chord id "<rootPc>:<typeId>", or '' while the box is empty or manual. */
  id: string;
  /** Chosen position: an index into chordShapes(id). */
  shape?: number;
  /** Set = a manual chord, drawn by hand. Wins over `id`/`shape`. */
  custom?: CustomFingering;
  /** Free-text name of a manual chord, e.g. "Cadd9/G". */
  name?: string;
}

/** A chord grid: the chords of a song, drawn as fingering boxes. */
export interface ChordsSection {
  kind: 'chords';
  id: string;
  label: string;
  boxes: ChordBox[];
}

/** A board holds an ordered, heterogeneous list of these. */
export type Section = Fretboard | TabSection | ChordsSection;

export interface Board {
  id: string;
  name: string;
  description?: string;
  /** Song tempo in beats per minute (optional). */
  bpm?: number;
  /** Song key as "<rootPc>:<scaleId>" (same format as Fretboard.keyId). */
  keyId?: string;
  /** Ordered sections: fretboards and tabs, freely interleaved. */
  sections: Section[];
  /** Optional strumming pattern for the song (shown once at the top of the report). */
  strumming?: StrummingPattern;
  /** Optional chord progression, as degrees of `keyId`. */
  progression?: Progression;
  createdAt: number;
  updatedAt: number;
}

/** The persisted, versioned document shape. */
export interface PersistedState {
  schemaVersion: number;
  boards: Board[];
}

export const SCHEMA_VERSION = 4;
