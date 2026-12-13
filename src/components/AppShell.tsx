import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  Heart,
  HeartHandshake,
  LayoutGrid,
  Menu,
  RefreshCw,
  Timer,
  WifiOff,
} from 'lucide-react';
import type {
  AmbientSoundId,
  AppTab,
  ClockStyle,
  CoupleSpace,
  LocalProfile,
  RingtoneSetting,
  ThemeId,
  WallpaperSetting,
} from '../types/study';
import { DrawerMenu } from './DrawerMenu';
import { ProfileModal } from './ProfileModal';
import { OfflineIndicator } from './PWAInstallButton';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCalendarModal: () => void;
  onOpenNotificationsModal: () => void;
  unreadNotificationsCount: number;
  profile: LocalProfile;
  onSaveProfile: (next: LocalProfile) => Promise<void> | void;
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  clockStyle: ClockStyle;
  onChangeClockStyle: (style: ClockStyle) => void;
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
  currentStreak: number;
  couple: CoupleSpace | null;
  isGoogleSignedIn: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  syncingNow: boolean;
  onSyncNow: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  authError: string;
  children: React.ReactNode;
}

const BOTTOM_NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'board', label: 'Board', icon: LayoutGrid },
  { id: 'focus', label: 'Timer & Stopwatch', icon: Timer },
  { id: 'analytics', label: 'Stats', icon: BarChart3 },
  { id: 'partners', label: 'Partners', icon: HeartHandshake },
];

function getWallpaperBackdropStyle(wallpaper: WallpaperSetting): React.CSSProperties | null {
  if (wallpaper.preset === 'none') return null;
  if (wallpaper.preset === 'custom' && wallpaper.customImageDataUrl) {
    return {
      backgroundImage: `url(${wallpaper.customImageDataUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  if (wallpaper.preset === 'starlight') {
    return {
      backgroundImage:
        'radial-gradient(circle at 18% 20%, rgba(56, 189, 248, 0.32), transparent 45%), radial-gradient(circle at 82% 78%, rgba(139, 92, 246, 0.34), transparent 50%), linear-gradient(135deg, #090d18 0%, #171c36 100%)',
    };
  }
  if (wallpaper.preset === 'sunset-glow') {
    return {
      backgroundImage:
        'radial-gradient(circle at 22% 18%, rgba(251, 146, 60, 0.36), transparent 48%), radial-gradient(circle at 82% 84%, rgba(236, 72, 153, 0.35), transparent 52%), linear-gradient(135deg, #270e28 0%, #4a153b 50%, #1c1026 100%)',
    };
  }
  if (wallpaper.preset === 'botanical') {
    return {
      backgroundImage:
        'radial-gradient(circle at 15% 80%, rgba(16, 185, 129, 0.28), transparent 46%), radial-gradient(circle at 85% 20%, rgba(20, 184, 166, 0.26), transparent 48%), linear-gradient(135deg, #051c16 0%, #0b2e26 100%)',
    };
  }
  if (wallpaper.preset === 'grid') {
    return {
      backgroundImage:
        'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
      backgroundSize: '32px 32px',
    };
  }
  return null;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenCalendarModal,
  onOpenNotificationsModal,
  unreadNotificationsCount,
  profile,
  onSaveProfile,
  theme,
  onSelectTheme,
  clockStyle,
  onChangeClockStyle,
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
  currentStreak,
  couple,
  isGoogleSignedIn,
  isOnline,
  pendingSyncCount,
  syncingNow,
  onSyncNow,
  onSignInGoogle,
  onSignOut,
  authError,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const clockLabel = nowClock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const wallpaperStyle = getWallpaperBackdropStyle(wallpaper);

  return (
    <div
      data-wallpaper={wallpaper.preset}
      className="ds-app-shell w-full overflow-hidden flex flex-col ds-canvas relative"
    >
      {/* Optional Custom Background Wallpaper + Readability Scrim */}
      {wallpaperStyle && (
        <>
          <div
            aria-hidden="true"
            data-testid="custom-wallpaper-layer"
            className="pointer-events-none absolute inset-0 z-0"
            style={wallpaperStyle}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              opacity: wallpaper.dimOpacity / 100,
            }}
          />
        </>
      )}

      {/* Top Bar: Left (3-line Theme/Clock Menu + Brand) | Right (Notification, Calendar, Profile & Settings) */}
      <header className="no-print min-h-[48px] sm:min-h-[52px] ds-safe-top shrink-0 border-b ds-border ds-surface px-3 sm:px-5 flex items-center justify-between gap-2 relative z-20">
        {/* Top-Left: Hamburger Menu (Themes & Analog/Digital only) + Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open theme and clock menu"
            data-testid="menu-drawer-btn"
            className="w-9 h-9 rounded-full ds-text-secondary hover:ds-text hover:ds-elevated inline-flex items-center justify-center transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {theme === 'romantic' && (
              <Heart className="w-3.5 h-3.5 ds-accent-text fill-current" />
            )}
            <span className="text-[15px] font-bold font-display ds-text tracking-tight">
              DuoStudy
            </span>
          </div>
        </div>

        {/* Top-Right: Notifications, Calendar, Profile & Settings */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {!isOnline && (
            <span
              title="Offline mode active"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] ds-accent-text"
            >
              <WifiOff className="w-3 h-3" />
              Offline
            </span>
          )}

          {isGoogleSignedIn && isOnline && (pendingSyncCount > 0 || syncingNow) && (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncingNow}
              data-testid="topbar-sync-now-btn"
              title="Push pending local changes & pull partner updates"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border ds-border ds-elevated text-[11px] font-semibold ds-accent-text hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncingNow ? 'animate-spin' : ''}`} />
              <span>{syncingNow ? 'Syncing' : `Sync Now (${pendingSyncCount})`}</span>
            </button>
          )}

          <span className="hidden md:inline-flex items-center gap-1.5 px-2 text-xs font-mono tabular-nums ds-text-muted whitespace-nowrap">
            <span>{clockLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="ds-accent-text font-semibold">{currentStreak}d</span>
          </span>

          {/* Notification Option */}
          <button
            type="button"
            onClick={onOpenNotificationsModal}
            aria-label="Open notifications"
            data-testid="topbar-notifications-btn"
            title="Notifications & Activity"
            className="relative w-9 h-9 rounded-full ds-text-secondary hover:ds-text hover:ds-elevated inline-flex items-center justify-center transition-colors shrink-0"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full ds-accent-bg text-[9px] font-mono font-bold flex items-center justify-center">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          {/* Calendar Option */}
          <button
            type="button"
            onClick={onOpenCalendarModal}
            aria-label="Open calendar"
            data-testid="topbar-calendar-btn"
            title="Study Calendar & Exam Dates"
            className="w-9 h-9 rounded-full ds-text-secondary hover:ds-text hover:ds-elevated inline-flex items-center justify-center transition-colors shrink-0"
          >
            <CalendarDays className="w-[18px] h-[18px]" />
          </button>

          {/* Profile & Settings Icon (ONLY place for Profile & Settings Customization) */}
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            aria-label="Open profile and settings"
            data-testid="topbar-profile-btn"
            className="w-9 h-9 rounded-full border ds-border ds-elevated overflow-hidden flex items-center justify-center shrink-0 ml-0.5"
            title={`${profile.displayName} · Profile & Settings`}
          >
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[11px] font-bold ds-accent-text">
                {profile.displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Adaptive Main Viewport Canvas (Shrinks/expands dynamically between header and bottom nav) */}
      <main className="flex-1 min-h-0 overflow-hidden p-2 sm:p-3.5 lg:px-6 lg:py-4 relative z-10">
        <div className="max-w-[1440px] h-full min-h-0 mx-auto overflow-hidden">
          {children}
        </div>
      </main>

      {/* Bottom Navigation Bar: Always pinned inside 100dvh + safe-area inset so tabs never clip */}
      <nav
        aria-label="Bottom navigation"
        data-testid="bottom-nav"
        className="no-print shrink-0 border-t ds-border ds-surface px-1.5 sm:px-4 pt-1.5 ds-safe-bottom relative z-20"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`nav-${item.id}`}
                className={`min-h-[42px] sm:min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 py-1 px-1 sm:px-2 rounded-xl text-[10px] sm:text-xs font-semibold transition-colors min-w-0 ${
                  isActive
                    ? 'ds-accent-soft ds-accent-text'
                    : 'ds-text-muted hover:ds-text hover:ds-elevated'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-center leading-[1.1] max-w-full sm:whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Left Slide-Over Drawer: ONLY Themes + Analog/Digital Clock */}
      <DrawerMenu
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        theme={theme}
        onSelectTheme={onSelectTheme}
        clockStyle={clockStyle}
        onChangeClockStyle={onChangeClockStyle}
      />

      {/* Profile & Settings Modal (ONLY triggered from Top-Right Profile Icon) */}
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={profile}
        onSaveProfile={onSaveProfile}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        ambientSound={ambientSound}
        onChangeAmbientSound={onChangeAmbientSound}
        alarmRingtone={alarmRingtone}
        onChangeAlarmRingtone={onChangeAlarmRingtone}
        timerRingtone={timerRingtone}
        onChangeTimerRingtone={onChangeTimerRingtone}
        wallpaper={wallpaper}
        onChangeWallpaper={onChangeWallpaper}
        dataSaver={dataSaver}
        onToggleDataSaver={onToggleDataSaver}
        isGoogleSignedIn={isGoogleSignedIn}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        syncingNow={syncingNow}
        onSyncNow={onSyncNow}
        coupleCode={couple?.code}
        onSignInGoogle={onSignInGoogle}
        onSignOut={onSignOut}
        authError={authError}
      />

      <OfflineIndicator isOnline={isOnline} />
    </div>
  );
};
