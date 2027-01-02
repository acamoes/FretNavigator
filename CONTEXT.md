# FretNavigator

A guitarist's study and songbook tool: fretboards, tabs and chord boxes that
show where notes and chords live on the neck of a six-string guitar.

## Language

### Tunings

**Tuning**:
The pitch of each open string, lowest string first.
_Avoid_: preset, string set

**Tuning family**:
The group a tuning belongs to — Standard, Drop, Open or Other — named for how
it relates to E Standard.

**Standard tuning**:
E A D G B E, or that same set of intervals moved down so every string drops by
the same amount; named by its lowest string ("Eb Standard", "C# Standard").
_Avoid_: half-step down, down-tuned, "1.5 steps down"

**Drop tuning**:
A standard tuning with only the lowest string lowered a further whole step;
named by that string's new note ("Drop D" is E Standard dropped, "Drop C#" is
Eb Standard dropped).

**Open tuning**:
A tuning whose open strings, strummed together, sound a major chord; named by
that chord ("Open G").

**Sounding pitch**:
The note actually heard at a string and fret in the current tuning, with the
capo on: an open string sounds at the capo. Fretboards always show sounding pitches, never the note the same shape would give in E
Standard.
_Avoid_: shape name, written pitch

### Keys

**Quality**:
What kind of triad a degree of the key carries: major, minor, diminished or
augmented. It is the triad's; the seventh chord on the same degree may differ.
_Avoid_: type (that is any chord's full kind, sevenths included), mode

**Dominant 7th**:
A major chord with a minor 7th (G7), on whatever degree of the key it falls.
_Avoid_: dominant alone (that is the 5th degree's function, whatever its chord)

**Numeral**:
The degree of the key a chord stands on, in roman numerals: capitals for a major
chord, small letters for a minor one (V, ii, vii°). Counted in the key's own scale, so
G is VII in A minor; a root outside it is a lowered or raised degree (bVII).
_Avoid_: degree alone (a note of a chord has one too, counted from the chord's root)

### Progressions

**Progression**:
A fretboard's four bars, in the order they play. Each fretboard has its own; its
chords are the notes chosen, so they stay the same when the key changes.
_Avoid_: sequence, order, chords (those shown on a fretboard are its chords)

**Bar**:
One 4/4 bar of a progression: up to four notes chosen on the fretboard, and the
chord they make. An empty bar is skipped.
_Avoid_: box (that is a chord box), slot, step

**Backing track**:
A fretboard's progression played on a loop, for playing over. Only one fretboard
plays at a time.
_Avoid_: playback, accompaniment

**Loop**:
The bars of the progression that repeat: all of them, or a stretch chosen to
practise. Once through it is a round.
_Avoid_: section (that is a fretboard, tab or chord grid of the board), selection

**Practice speed**:
How fast the backing track plays, as a share of the song's tempo, which it never
changes. Speeding up raises it as the loop goes round.
_Avoid_: tempo, BPM (those are the song's)

**Target note**:
The note to land on when the chord changes, named by its degree in the chord that
is coming (F's 5th, on the way from C to F), not in the key or the chord still
sounding.
_Avoid_: goal note, "the 5th" without saying whose

**Following the chord**:
Showing on the fretboard that is playing every note of the chord sounding, paler
than the target notes.
_Avoid_: fretboard chords (those are chosen by hand and don't play)

**Highlighting the notes**:
Ringing every note of the chord sounding, on the fretboard that is playing, without
covering what the note already shows.
_Avoid_: following the chord (that colors them in and names their degrees)

### Chord boxes

**Position**:
One catalog fingering of a chord; a chord box cycles through them.
_Avoid_: voicing (that is a fretboard chord's chosen notes), inversion

**Manual chord**:
A chord box whose fingering is drawn by hand instead of picked from the
catalog, with a free-text name.
_Avoid_: custom chord

**Start fret**:
The first fret of a chord box's four-fret window; 1 is at the nut, anything
higher is labelled "Nfr" beside the grid.
_Avoid_: base fret (code only), capo

### Tabs

**Muted note**:
A string struck while damped, so it gives a percussive hit with no pitch;
written `x` in a tab cell in place of a fret.
_Avoid_: dead note, ghost note, palm mute

**Palm mute**:
Picking with the side of the picking hand resting on the strings by the bridge,
so the notes keep their pitch but sound short and muffled; marked "P.M." over
the stretch of tab it covers.
_Avoid_: muted note, x, chug

**Slide**:
Moving the fretting finger along the string from one note to the next without
picking again; written `5/7` going up the neck, `7\5` going down.
_Avoid_: glissando, slur (that is the hammer-on / pull-off arc)

### Fretboards

**Fretboard chords**:
The chords shown together on one fretboard, each in its own light color: the earthy ones
belong to the degrees. They don't play and are independent of its progression.
_Avoid_: progression

**Pinned note**:
A note marked by hand on a fretboard, painted in one or two colors, each with its
own fill and outline.
_Avoid_: selected note (code only), dot

**Root**:
The note a fretboard's intervals are measured from: the one chosen for it, or
else its first pinned note.
_Avoid_: tonic (that belongs to a key)

**Interval brush**:
Painting pinned notes by their interval from the root, one color per degree
(root red, 2nd brown, 3rd green, 4th teal, 5th blue, 6th orange, 7th purple); an
altered note takes its degree's color. The tritone counts as a flat 5th unless the
key makes it a sharp 4th. A note keeps the color it was painted with when the root
later changes.
_Avoid_: intervals mode (that is the live labelling of every note), degree colors

**Interval peek**:
Holding a note down to see the key's notes as degrees from it across the
fretboard, in the interval brush's colors and in place of all other color, until it
is released. The key is the fretboard's or else the song's; without either, the
degrees are the major scale's.
_Avoid_: preview, intervals mode (that one stays on)

**Eraser**:
Unpinning a note in one go, whatever its colors. It only touches pinned notes:
color that comes from a chord or a key stays.
_Avoid_: clear (that is every pinned note on the fretboard at once)

**Audio mode**:
Clicking a fretboard's notes to hear them on a recorded guitar, changing nothing
on the fretboard. A string rings until it fades or is plucked again.
_Avoid_: playback (nothing plays by itself), sound mode

**Strum**:
Dragging across the strings in audio mode, sounding each note passed over.
_Avoid_: strumming pattern (that is the song's written rhythm)
