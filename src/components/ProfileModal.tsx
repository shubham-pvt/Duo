import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Camera,
  Check,
  ImagePlus,
  LogIn,
  LogOut,
  Music,
  Play,
  RefreshCw,
  Sliders,
  Timer,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wallpaper,
  Wifi,
  X,
} from 'lucide-react';
import type {
  AmbientSoundId,
  LocalProfile,
  RingtonePresetId,
  RingtoneSetting,
  WallpaperPresetId,
  WallpaperSetting,
} from '../types/study';
import { compressImageToDataUrl } from '../utils/imageUtils';
import { RINGTONE_PRESETS, playTone, stopCustomRingtonePreview } from '../utils/sound';
import { PROFILE_BANNER_PRESETS } from '../utils/studyLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: LocalProfile;
  onSaveProfile: (next: LocalProfile) => Promise<void> | void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  ambientSound: AmbientSoundId;
  onChangeAmbientSound: (sound: AmbientSoundId) => void;
  alarmRingtone: RingtoneSetting;
  onChangeAlarmRingtone: (next: RingtoneSetting) => void;
  timerRingtone: RingtoneSetting;
  onChangeTimerRingtone: (next: RingtoneSetting) => void;
  wallpaper: WallpaperSetting;
  onChangeWallpaper: (next: WallpaperSetting) => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
  isGoogleSignedIn: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  syncingNow: boolean;
  onSyncNow: () => void;
  coupleCode?: string;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  authError: string;
}

const WALLPAPER_PRESETS: { id: WallpaperPresetId; label: string; swatch: string }[] = [
  { id: 'none', label: 'Theme Default', swatch: 'linear-gradient(135deg, var(--bg-canvas), var(--bg-surface))' },
  { id: 'starlight', label: 'Starlight Mesh', swatch: 'radial-gradient(circle at 20% 20%, #38bdf8 0%, #1e1b4b 55%, #090d16 100%)' },
  { id: 'sunset-glow', label: 'Warm Sunset', swatch: 'linear-gradient(135deg, #4c1d95 0%, #db2777 50%, #f59e0b 100%)' },
  { id: 'botanical', label: 'Botanical Mist', swatch: 'linear-gradient(135deg, #064e3b 0%, #0f766e 55%, #111827 100%)' },
  { id: 'grid', label: 'Focus Grid', swatch: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #020617 100%)' },
];

const MAX_CUSTOM_AUDIO_BYTES = 420 * 1024;

function readAudioFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('audio/')) {
      reject(new Error('Please choose an MP3, WAV, OGG, or M4A audio file.'));
      return;
    }
    if (file.size > MAX_CUSTOM_AUDIO_BYTES) {
      reject(new Error('Audio clip must be under 400 KB for offline storage.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:audio/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read audio file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read audio file.'));
    reader.readAsDataURL(file);
  });
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  profile,
  onSaveProfile,
  soundEnabled,
  onToggleSound,
  ambientSound,
  onChangeAmbientSound,
  alarmRingtone,
  onChangeAlarmRingtone,
  timerRingtone,
  onChangeTimerRingtone,
  wallpaper,
  onChangeWallpaper,
  dataSaver,
  onToggleDataSaver,
  isGoogleSignedIn,
  isOnline,
  pendingSyncCount,
  syncingNow,
  onSyncNow,
  coupleCode,
  onSignInGoogle,
  onSignOut,
  authError,
}) => {
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatarDataUrl);
  const [draftBanner, setDraftBanner] = useState(profile.bannerDataUrl);
  const [draftBannerPreset, setDraftBannerPreset] = useState(profile.bannerPreset || 'nebula');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [uploadError, setUploadError] = useState('');

  const wasOpenRef = useRef(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const alarmAudioInputRef = useRef<HTMLInputElement | null>(null);
  const timerAudioInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraftName(profile.displayName);
      setDraftBio(profile.bio);
      setDraftAvatar(profile.avatarDataUrl);
      setDraftBanner(profile.bannerDataUrl);
      setDraftBannerPreset(profile.bannerPreset || 'nebula');
      setSaveMessage('');
      setUploadError('');
    }
    if (!open && wasOpenRef.current) {
      stopCustomRingtonePreview();
    }
    wasOpenRef.current = open;
  }, [open, profile]);

  if (!open) return null;

  const handleAvatarUpload = async (file: File) => {
    setUploadError('');
    try {
      const compressed = await compressImageToDataUrl(file, 256, 55000);
      setDraftAvatar(compressed);
      await onSaveProfile({
        displayName: draftName.trim() || profile.displayName || 'Student',
        bio: draftBio.trim(),
        avatarDataUrl: compressed,
        bannerDataUrl: draftBanner,
        bannerPreset: draftBannerPreset,
      });
      setSaveMessage('Profile picture updated');
      window.setTimeout(() => setSaveMessage(''), 2200);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load profile picture.');
    }
  };

  const handleClearAvatar = async () => {
    setDraftAvatar('');
    await onSaveProfile({
      displayName: draftName.trim() || profile.displayName || 'Student',
      bio: draftBio.trim(),
      avatarDataUrl: '',
      bannerDataUrl: draftBanner,
      bannerPreset: draftBannerPreset,
    });
  };

  const handleBannerUpload = async (file: File) => {
    setUploadError('');
    try {
      const compressed = await compressImageToDataUrl(file, 720, 120000);
      setDraftBanner(compressed);
      await onSaveProfile({
        displayName: draftName.trim() || profile.displayName || 'Student',
        bio: draftBio.trim(),
        avatarDataUrl: draftAvatar,
        bannerDataUrl: compressed,
        bannerPreset: draftBannerPreset,
      });
      setSaveMessage('Banner updated');
      window.setTimeout(() => setSaveMessage(''), 2200);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load banner image.');
    }
  };

  const handleSelectBannerPreset = async (presetId: string) => {
    setDraftBanner('');
    setDraftBannerPreset(presetId);
    await onSaveProfile({
      displayName: draftName.trim() || profile.displayName || 'Student',
      bio: draftBio.trim(),
      avatarDataUrl: draftAvatar,
      bannerDataUrl: '',
      bannerPreset: presetId,
    });
    setSaveMessage('Banner updated');
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const handleWallpaperUpload = async (file: File) => {
    setUploadError('');
    try {
      const compressed = await compressImageToDataUrl(file, 1280, 320000);
      onChangeWallpaper({
        ...wallpaper,
        preset: 'custom',
        customImageDataUrl: compressed,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load background wallpaper.');
    }
  };

  const handleRingtoneAudioUpload = async (
    target: 'alarm' | 'timer',
    file: File
  ) => {
    setUploadError('');
    try {
      const dataUrl = await readAudioFileAsDataUrl(file);
      const nextSetting: RingtoneSetting = {
        preset: 'custom',
        customAudioDataUrl: dataUrl,
        customFileName: file.name.slice(0, 80),
      };
      if (target === 'alarm') {
        onChangeAlarmRingtone(nextSetting);
        playTone('alarm', true, false, nextSetting);
      } else {
        onChangeTimerRingtone(nextSetting);
        playTone('pomodoro', true, false, nextSetting);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load custom ringtone.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim() || 'Student';
    setSaving(true);
    setSaveMessage('');
    try {
      await onSaveProfile({
        displayName: cleanName.slice(0, 80),
        bio: draftBio.trim().slice(0, 240),
        avatarDataUrl: draftAvatar,
        bannerDataUrl: draftBanner,
        bannerPreset: draftBannerPreset,
      });
      setSaveMessage('Profile saved');
      window.setTimeout(() => setSaveMessage(''), 2200);
    } finally {
      setSaving(false);
    }
  };

  const activeBannerPresetObj =
    PROFILE_BANNER_PRESETS.find((p) => p.id === draftBannerPreset) ?? PROFILE_BANNER_PRESETS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profile and settings"
      data-testid="profile-settings-modal"
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] border ds-border ds-surface rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="px-4 py-3.5 border-b ds-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 ds-accent-text" />
            <h2 className="text-sm font-bold ds-text">Profile &amp; Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile and settings"
            className="p-1.5 rounded-lg ds-elevated ds-text-muted hover:ds-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          {/* Profile Identity Section */}
          <form onSubmit={handleSave} className="space-y-3.5">
            {/* Banner + Avatar Live Preview (Explicit z-index & overflow-visible overlap so avatar is 100% visible in front of banner) */}
            <div className="rounded-xl border ds-border ds-elevated">
              <div
                data-testid="profile-banner-preview"
                className="relative z-0 h-28 sm:h-32 w-full rounded-t-xl ds-subtle overflow-hidden"
              >
                {draftBanner ? (
                  <img
                    src={draftBanner}
                    alt="Profile banner"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full"
                    style={{ background: activeBannerPresetObj.gradient }}
                  />
                )}
                <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
                  {draftBanner && (
                    <button
                      type="button"
                      onClick={() => handleSelectBannerPreset(draftBannerPreset)}
                      data-testid="reset-profile-banner-btn"
                      className="px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-medium hover:bg-black/80"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    data-testid="change-profile-banner-btn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/65 text-white text-[11px] font-medium hover:bg-black/80"
                  >
                    <ImagePlus className="w-3 h-3" />
                    Change Banner
                  </button>
                </div>
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload custom profile banner"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBannerUpload(f);
                    e.target.value = '';
                  }}
                />
              </div>

              <div
                data-testid="profile-avatar-overlap-row"
                className="relative z-20 px-4 -mt-9 sm:-mt-10 pb-2 flex items-end justify-between gap-3"
              >
                <div
                  data-testid="profile-avatar-frame"
                  className="relative z-20 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-4 border-[var(--bg-surface)] ds-surface overflow-hidden flex items-center justify-center shadow-xl shrink-0"
                >
                  {draftAvatar ? (
                    <img
                      src={draftAvatar}
                      alt={draftName || 'Profile avatar'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg sm:text-xl font-bold ds-accent-text">
                      {(draftName || 'S').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pb-1">
                  {PROFILE_BANNER_PRESETS.map((bp) => {
                    const selected = !draftBanner && draftBannerPreset === bp.id;
                    return (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => handleSelectBannerPreset(bp.id)}
                        aria-label={`Use ${bp.label} profile banner`}
                        aria-pressed={selected}
                        data-testid={`banner-preset-${bp.id}`}
                        title={bp.label}
                        className={`w-5 h-5 rounded-full border-2 transition-transform ${
                          selected ? 'border-white scale-110' : 'border-white/30 hover:scale-105'
                        }`}
                        style={{ background: bp.gradient }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="px-4 pb-3.5 rounded-b-xl space-y-0.5">
                <p className="text-sm font-bold ds-text truncate">
                  {draftName.trim() || 'Student'}
                </p>
                <p className="text-xs ds-text-muted line-clamp-2">
                  {draftBio.trim() || 'Add your study goal or bio...'}
                </p>
              </div>
            </div>

            {uploadError && (
              <p role="alert" className="text-xs text-rose-400">
                {uploadError}
              </p>
            )}

            <div>
              <label htmlFor="profile-modal-name" className="block text-xs font-medium ds-text-secondary mb-1">
                Display Name
              </label>
              <input
                id="profile-modal-name"
                type="text"
                maxLength={80}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-3 py-2 text-xs rounded-lg border ds-input"
              />
            </div>

            <div>
              <label htmlFor="profile-modal-bio" className="block text-xs font-medium ds-text-secondary mb-1">
                Bio / Study Status ({draftBio.length}/240)
              </label>
              <textarea
                id="profile-modal-bio"
                rows={2}
                maxLength={240}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder="Preparing for finals · Daily 4h deep work..."
                className="w-full px-3 py-2 text-xs rounded-lg border ds-input resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-lg ds-accent-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
              {saveMessage && (
                <span className="text-xs text-emerald-400 font-medium">{saveMessage}</span>
              )}
            </div>
          </form>

          {/* Dedicated Settings & Customization Section */}
          <section
            aria-label="Settings Customization"
            data-testid="settings-customization-section"
            className="pt-4 border-t ds-border space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider ds-accent-text">
                Customization
              </h3>
              <span className="text-[11px] ds-text-muted">Saved automatically</span>
            </div>

            {/* 1. Custom Profile Picture Upload (ONLY place in the app) */}
            <div className="p-3 rounded-xl border ds-border ds-elevated space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Camera className="w-3.5 h-3.5 ds-accent-text shrink-0" />
                  <span className="text-xs font-semibold ds-text">Custom Profile Picture</span>
                </div>
                {draftAvatar && (
                  <button
                    type="button"
                    onClick={handleClearAvatar}
                    className="inline-flex items-center gap-1 text-[11px] ds-text-muted hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl border ds-border ds-surface overflow-hidden flex items-center justify-center shrink-0">
                  {draftAvatar ? (
                    <img
                      src={draftAvatar}
                      alt="Current profile avatar"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold ds-accent-text">
                      {(draftName || 'S').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  data-testid="custom-avatar-upload-btn"
                  className="flex-1 py-2 px-3 rounded-lg border ds-border ds-surface text-xs font-semibold ds-text hover:opacity-90 inline-flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 ds-accent-text" />
                  {draftAvatar ? 'Change Profile Picture' : 'Upload Profile Picture'}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload custom profile picture"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* 2. Custom Alarm & Timer Ringtone Selection */}
            <div className="p-3 rounded-xl border ds-border ds-elevated space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold ds-text flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 ds-accent-text" />
                  Alarm &amp; Timer Ringtones
                </span>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 ${
                    soundEnabled ? 'ds-accent-soft ds-accent-text' : 'ds-surface ds-border ds-text-muted'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  {soundEnabled ? 'Sound On' : 'Muted'}
                </button>
              </div>

              {/* Alarm Ringtone */}
              <div className="space-y-1.5">
                <label htmlFor="alarm-ringtone-select" className="flex items-center gap-1.5 text-[11px] font-medium ds-text-secondary">
                  <BellRing className="w-3 h-3 ds-accent-text" />
                  Alarm Ringtone
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    id="alarm-ringtone-select"
                    data-testid="alarm-ringtone-select"
                    value={alarmRingtone.preset}
                    onChange={(e) => {
                      const nextPreset = e.target.value as RingtonePresetId;
                      if (nextPreset === 'custom' && !alarmRingtone.customAudioDataUrl) {
                        alarmAudioInputRef.current?.click();
                        return;
                      }
                      const next = { ...alarmRingtone, preset: nextPreset };
                      onChangeAlarmRingtone(next);
                      playTone('alarm', soundEnabled, false, next);
                    }}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border ds-input"
                  >
                    {RINGTONE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">
                      {alarmRingtone.customFileName
                        ? `Custom: ${alarmRingtone.customFileName}`
                        : 'Custom Audio File...'}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() => alarmAudioInputRef.current?.click()}
                    aria-label="Upload custom alarm ringtone"
                    title="Upload custom alarm audio"
                    data-testid="upload-alarm-ringtone-btn"
                    className="px-2.5 py-1.5 rounded-lg border ds-border ds-surface text-xs ds-text-secondary hover:ds-text inline-flex items-center gap-1 shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => playTone('alarm', true, false, alarmRingtone)}
                    aria-label="Preview alarm ringtone"
                    title="Test alarm ringtone"
                    className="px-2.5 py-1.5 rounded-lg border ds-border ds-surface text-xs ds-accent-text hover:opacity-90 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={alarmAudioInputRef}
                    type="file"
                    accept="audio/*"
                    aria-label="Select custom alarm ringtone audio"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleRingtoneAudioUpload('alarm', f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>

              {/* Timer Ringtone */}
              <div className="space-y-1.5">
                <label htmlFor="timer-ringtone-select" className="flex items-center gap-1.5 text-[11px] font-medium ds-text-secondary">
                  <Timer className="w-3 h-3 ds-accent-text" />
                  Timer Finish Ringtone
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    id="timer-ringtone-select"
                    data-testid="timer-ringtone-select"
                    value={timerRingtone.preset}
                    onChange={(e) => {
                      const nextPreset = e.target.value as RingtonePresetId;
                      if (nextPreset === 'custom' && !timerRingtone.customAudioDataUrl) {
                        timerAudioInputRef.current?.click();
                        return;
                      }
                      const next = { ...timerRingtone, preset: nextPreset };
                      onChangeTimerRingtone(next);
                      playTone('pomodoro', soundEnabled, false, next);
                    }}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border ds-input"
                  >
                    {RINGTONE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">
                      {timerRingtone.customFileName
                        ? `Custom: ${timerRingtone.customFileName}`
                        : 'Custom Audio File...'}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() => timerAudioInputRef.current?.click()}
                    aria-label="Upload custom timer ringtone"
                    title="Upload custom timer audio"
                    data-testid="upload-timer-ringtone-btn"
                    className="px-2.5 py-1.5 rounded-lg border ds-border ds-surface text-xs ds-text-secondary hover:ds-text inline-flex items-center gap-1 shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => playTone('pomodoro', true, false, timerRingtone)}
                    aria-label="Preview timer ringtone"
                    title="Test timer ringtone"
                    className="px-2.5 py-1.5 rounded-lg border ds-border ds-surface text-xs ds-accent-text hover:opacity-90 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={timerAudioInputRef}
                    type="file"
                    accept="audio/*"
                    aria-label="Select custom timer ringtone audio"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleRingtoneAudioUpload('timer', f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 3. Custom Background Appearance / Wallpaper */}
            <div className="p-3 rounded-xl border ds-border ds-elevated space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold ds-text flex items-center gap-1.5">
                  <Wallpaper className="w-3.5 h-3.5 ds-accent-text" />
                  Background Appearance / Wallpaper
                </span>
                {wallpaper.preset !== 'none' && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeWallpaper({
                        ...wallpaper,
                        preset: 'none',
                      })
                    }
                    className="text-[11px] ds-text-muted hover:text-rose-400"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {WALLPAPER_PRESETS.map((wp) => {
                  const active = wallpaper.preset === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() =>
                        onChangeWallpaper({
                          ...wallpaper,
                          preset: wp.id,
                        })
                      }
                      aria-pressed={active}
                      data-testid={`wallpaper-preset-${wp.id}`}
                      className={`p-1.5 rounded-lg border text-left transition-all ${
                        active
                          ? 'ds-accent-soft ds-accent-text'
                          : 'ds-surface ds-border ds-text-secondary hover:ds-text'
                      }`}
                    >
                      <div
                        className="h-6 w-full rounded border border-white/10 mb-1"
                        style={{ background: wp.swatch }}
                      />
                      <span className="block text-[10px] font-medium truncate">{wp.label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => wallpaperInputRef.current?.click()}
                  aria-pressed={wallpaper.preset === 'custom'}
                  data-testid="wallpaper-upload-btn"
                  className={`p-1.5 rounded-lg border text-left transition-all ${
                    wallpaper.preset === 'custom'
                      ? 'ds-accent-soft ds-accent-text'
                      : 'ds-surface ds-border ds-text-secondary hover:ds-text'
                  }`}
                >
                  <div className="h-6 w-full rounded border border-dashed ds-border flex items-center justify-center mb-1 overflow-hidden">
                    {wallpaper.customImageDataUrl ? (
                      <img
                        src={wallpaper.customImageDataUrl}
                        alt="Custom wallpaper preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 ds-accent-text" />
                    )}
                  </div>
                  <span className="block text-[10px] font-medium truncate">Custom Image</span>
                </button>
                <input
                  ref={wallpaperInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload custom background wallpaper"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleWallpaperUpload(f);
                    e.target.value = '';
                  }}
                />
              </div>

              {wallpaper.preset !== 'none' && (
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] ds-text-muted">
                    <span>Backdrop Tint / Contrast</span>
                    <span className="font-mono tabular-nums">{wallpaper.dimOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={85}
                    step={5}
                    aria-label="Background wallpaper contrast tint"
                    value={wallpaper.dimOpacity}
                    onChange={(e) =>
                      onChangeWallpaper({
                        ...wallpaper,
                        dimOpacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              )}
            </div>

            {/* Focus Soundscape + Data Saver + Install & Cloud Sync */}
            <div className="p-3 rounded-xl border ds-border ds-elevated space-y-2">
              <label htmlFor="profile-ambient" className="block text-[11px] font-medium ds-text-secondary">
                Offline Focus Soundscape
              </label>
              <select
                id="profile-ambient"
                value={ambientSound}
                onChange={(e) => onChangeAmbientSound(e.target.value as AmbientSoundId)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border ds-input"
              >
                <option value="off">Quiet (Off)</option>
                <option value="rain">Soft Study Rain</option>
                <option value="brown">Deep Brown Noise</option>
                <option value="drone">Warm Alpha Drone</option>
              </select>
            </div>

            <div className="p-3 rounded-xl border ds-border ds-elevated flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold ds-text flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  Ultra-Low Data Mode
                </p>
                <p className="text-[11px] ds-text-muted mt-0.5">
                  Caps live queries &amp; prioritizes offline cache
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleDataSaver}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border shrink-0 ${
                  dataSaver ? 'ds-accent-soft ds-accent-text' : 'ds-surface ds-border ds-text-muted'
                }`}
              >
                {dataSaver ? 'Active' : 'Standard'}
              </button>
            </div>

            <div className="p-3 rounded-xl border ds-border ds-elevated space-y-2.5">
              <PWAInstallButton bondCode={coupleCode} />
              {isGoogleSignedIn ? (
                <>
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={!isOnline || syncingNow}
                    data-testid="manual-sync-now-btn"
                    className="w-full py-2 rounded-lg ds-accent-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
                    {!isOnline
                      ? `Offline (${pendingSyncCount} change${pendingSyncCount === 1 ? '' : 's'} queued)`
                      : syncingNow
                      ? 'Syncing Cloud & Partner...'
                      : pendingSyncCount > 0
                      ? `Sync Now (${pendingSyncCount} pending)`
                      : 'Sync Now'}
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full py-2 rounded-lg border ds-border ds-surface text-xs font-semibold ds-text inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out of Google Sync
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="w-full py-2 rounded-lg ds-accent-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google for Live Partner Sync
                </button>
              )}
              {authError && (
                <p role="alert" className="text-[11px] text-rose-400 leading-relaxed">
                  {authError}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

