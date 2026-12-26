/** Sets of gate checks a studio can add to a cue's or song's stage and then reword. `songs: false`: about the picture, so songs aren't asked. */
export const READY_CHECKS: { name: string; items: { label: string; songs?: boolean; verify?: boolean; kind?: "check" | "document" | "approval" | "rights" | "stems" | "built" | "sketched" }[] }[] = [
  { name: "Is it all there?", items: [
    { label: "The sketch works on its own, before any instruments are added", kind: "approval" },
    { label: "Built from start to end, with no gaps", kind: "built" },
    { label: "Every instrument unmuted and in its stem", kind: "stems" },
  ] },
  { name: "Timecode, sync and tempo", items: [
    { label: "Session frame rate matches the locked picture", songs: false },
    { label: "First frame of action and 2-pop aligned", songs: false },
    { label: "Tempos and tempo ramps match the spotting notes" },
    { label: "Markers show scene IN and OUT, dialogue and hard cuts", songs: false },
  ] },
  { name: "MIDI clean-up", items: [
    { label: "Duplicate and overlapping notes removed" },
    { label: "Modulation and expression set at the first bar of every part" },
    { label: "Articulation key-switches placed just before the notes" },
    { label: "Long notes have moving dynamics, not a flat line" },
  ] },
  { name: "Routing and headroom", items: [
    { label: "Reference and sketch tracks muted" },
    { label: "Every section's main return is unmuted, with nothing routed twice" },
    { label: "Only approved plugins in the session" },
    { label: "No limiter on the master; stems peak at -6 dBFS or lower" },
    { label: "Reverb cut at every hard cut to silence", songs: false },
  ] },
  { name: "Reference bounce and files", items: [
    { label: "Full stereo reference bounce exported", kind: "document", verify: true },
    { label: "Session saved as a folder, with the agreed name" },
    { label: "Older versions moved to the archive" },
    { label: "Everything synced to the vault, no local copies left" },
  ] },
  { name: "Rights", items: [
    { label: "Writers, publishers and shares filled in", kind: "rights" },
    { label: "ISRC assigned" },
    { label: "Split sheet signed by every writer", kind: "document" },
  ] },
  { name: "Handoff to the mix", items: [
    { label: "Dialogue-protection plugin on the music bus, set and checked against dialogue", songs: false },
    { label: "Plugin name, version and settings written in the handoff note" },
    { label: "Stems grouped and named as agreed" },
    { label: "Stems checked against the reference bounce" },
  ] },
];
