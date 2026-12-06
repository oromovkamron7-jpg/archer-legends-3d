import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookMarked,
  Check,
  Copy,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { getArmorDef, getArrowDef, getHeroDef, getWeaponDef, getZoneDef } from '../game/catalog';
import type { BattleChronicleNote, HudSnapshot } from '../game/types';
import {
  createGoogleKeepNote,
  deleteGoogleKeepNote,
  deleteLocalChronicle,
  formatKeepErrorMessage,
  googleSignIn,
  initAuth,
  listGoogleKeepNotes,
  loadLocalChronicles,
  logoutGoogle,
  saveLocalChronicle,
} from '../services/googleKeep';
import { GoogleSignInButton } from './GoogleSignInButton';

interface KeepNotesDrawerProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
}

export const KeepNotesDrawer: React.FC<KeepNotesDrawerProps> = ({ open, hud, onClose }) => {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [notes, setNotes] = useState<BattleChronicleNote[]>(() => loadLocalChronicles());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteStrategy, setNoteStrategy] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BattleChronicleNote | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!open) return;
    setNoteTitle(`Archer Legends 3D — Wave ${hud.wave} Chronicle`);
    setStatusMessage(null);
    if (!needsAuth) {
      void refreshNotes();
    } else {
      setNotes(loadLocalChronicles());
    }
  }, [open, hud.wave, needsAuth]);

  const refreshNotes = async () => {
    setLoading(true);
    setErrorMessage(null);
    const localNotes = loadLocalChronicles();
    if (needsAuth) {
      setNotes(localNotes);
      setLoading(false);
      return;
    }
    try {
      const keepNotes = await listGoogleKeepNotes();
      setNotes([...keepNotes, ...localNotes]);
    } catch (err) {
      setErrorMessage(formatKeepErrorMessage(err));
      setNotes(localNotes);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      setStatusMessage('Connected to Google Keep.');
      await refreshNotes();
    } catch (err) {
      setErrorMessage(formatKeepErrorMessage(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutGoogle();
    setUser(null);
    setNeedsAuth(true);
    setNotes(loadLocalChronicles());
    setStatusMessage('Signed out of Google.');
  };

  const buildRunSummaryText = () => {
    const hero = getHeroDef(hud.inventory.loadout.hero);
    const weapon = getWeaponDef(hud.inventory.loadout.weapon);
    const arrow = getArrowDef(hud.inventory.loadout.arrow);
    const armor = getArmorDef(hud.inventory.loadout.armor);
    const zone = getZoneDef(hud.inventory.loadout.zone);
    const lines = [
      `Wave Reached: ${hud.wave} (Best: ${hud.bestWave}) · Zone: ${zone.name}`,
      `Score: ${hud.score.toLocaleString()} (Best: ${hud.bestScore.toLocaleString()})`,
      `Enemies Defeated: ${hud.kills}`,
      `Gold: ${hud.gold}g · Diamonds: ${hud.diamonds} · Castle HP: ${hud.castleHp}/${hud.castleMaxHp}`,
      `Loadout: ${hero.name} | ${weapon.name} | ${arrow.name} | ${armor.name}`,
      `Upgrades: Power Lv ${hud.upgrades.powerLevel} (${hud.arrowDamage} DMG), Multi-Shot ×${hud.arrowCount}, Turrets Lv ${hud.upgrades.turretLevel}`,
    ];
    if (noteStrategy.trim()) {
      lines.push('', `Tactical Note: ${noteStrategy.trim()}`);
    }
    return lines.join('\n');
  };

  const handleSaveBattleNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = noteTitle.trim() || `Archer Legends 3D — Wave ${hud.wave}`;
    const body = buildRunSummaryText();

    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (!needsAuth) {
        const created = await createGoogleKeepNote(title, body);
        setNotes((prev) => [created, ...prev]);
        setStatusMessage('Saved battle chronicle to Google Keep.');
        setNoteStrategy('');
      } else {
        const localNote = saveLocalChronicle(title, body);
        setNotes((prev) => [localNote, ...prev]);
        setStatusMessage('Saved to Local Chronicles. Sign in with Google to sync with Keep.');
        setNoteStrategy('');
      }
    } catch (err) {
      const localNote = saveLocalChronicle(title, body);
      setNotes((prev) => [localNote, ...prev]);
      setErrorMessage(formatKeepErrorMessage(err));
      setNoteStrategy('');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setErrorMessage(null);

    if (target.source === 'keep' && target.keepName) {
      try {
        await deleteGoogleKeepNote(target.keepName);
        setNotes((prev) => prev.filter((n) => n.id !== target.id));
        setStatusMessage('Deleted note from Google Keep.');
      } catch (err) {
        setErrorMessage(formatKeepErrorMessage(err));
      }
    } else {
      deleteLocalChronicle(target.id);
      setNotes((prev) => prev.filter((n) => n.id !== target.id));
      setStatusMessage('Deleted local chronicle note.');
    }
  };

  const handleCopyNote = async (note: BattleChronicleNote) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.body}`);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId((curr) => (curr === note.id ? null : curr)), 1800);
    } catch {
      // clipboard blocked
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 px-3 pb-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[86dvh] flex flex-col rounded-2xl bg-[#0f1623] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookMarked className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">
                Battle Chronicles
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Google Keep & Local Run Log
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Battle Chronicles"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/12 text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Google Account Connection Section */}
          <div className="rounded-xl bg-[#162033] border border-white/10 p-3 space-y-2.5">
            {needsAuth ? (
              <>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Connect Google Keep to archive your wave milestones, upgrade builds, and boss
                  strategies directly in your Google Keep notes.
                </p>
                <GoogleSignInButton
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                />
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {user?.displayName || user?.email || 'Google Account Connected'}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {user?.email || 'Google Keep active'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={refreshNotes}
                    aria-label="Refresh Keep Notes"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-200"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Sign out"
                    className="min-h-[40px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {statusMessage && (
            <div className="rounded-xl bg-emerald-950/80 border border-emerald-500/35 px-3 py-2 text-xs text-emerald-200">
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl bg-amber-950/80 border border-amber-500/35 px-3 py-2 text-xs text-amber-200 leading-relaxed">
              {errorMessage}
            </div>
          )}

          {/* Save Current Run Form */}
          <form onSubmit={handleSaveBattleNote} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="chronicle-title" className="text-xs font-semibold text-slate-200">
                Record Current Run
              </label>
              <span className="text-[11px] font-mono-num text-slate-400">
                Wave {hud.wave} · {hud.score.toLocaleString()} pts
              </span>
            </div>
            <input
              id="chronicle-title"
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title"
              className="w-full rounded-xl bg-[#0b101b] border border-white/15 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <textarea
              rows={2}
              value={noteStrategy}
              onChange={(e) => setNoteStrategy(e.target.value)}
              placeholder="Add strategy note (e.g., Save Freeze Wave for Wave 6 boss)..."
              className="w-full rounded-xl bg-[#0b101b] border border-white/15 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {saving
                  ? 'Saving Note...'
                  : needsAuth
                    ? 'Save Battle Note'
                    : 'Save to Google Keep'}
              </span>
            </button>
          </form>

          {/* Saved Notes List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-slate-200">Saved Chronicles</span>
              <span className="font-mono-num">{notes.length} notes</span>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">Loading notes...</div>
            ) : notes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-6 px-4 text-center text-xs text-slate-400">
                No battle chronicles yet. Save your current wave and upgrade build above.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl bg-[#162033] border border-white/10 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {note.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {note.source === 'keep' ? 'Google Keep' : 'Local Chronicle'} ·{' '}
                          {new Date(note.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyNote(note)}
                          aria-label="Copy note text"
                          title="Copy note"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300"
                        >
                          {copiedId === note.id ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(note)}
                          aria-label="Delete note"
                          title="Delete note"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-rose-500/20 text-rose-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                      {note.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Explicit Destructive Confirmation Modal (Mandatory per Workspace Skill) */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 px-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#131b2b] border border-rose-500/35 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-white">Confirm Delete Note</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-white">"{pendingDelete.title}"</span> from{' '}
              {pendingDelete.source === 'keep' ? 'Google Keep' : 'Local Chronicles'}? This action
              cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Delete Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
