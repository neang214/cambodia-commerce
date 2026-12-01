import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, clearAuthTokens } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../lib/i18n';
import type { SavedLocation, SessionItem, StockAlertItem } from '../types/api';

export interface AvatarRef {
  id: string;
  url: string;
}

export function useAccountData() {
  const { user, loading, logout, refreshUser, locale } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [draftName, setDraftName] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<AvatarRef | null>(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [locLabel, setLocLabel] = useState('');
  const [locError, setLocError] = useState('');

  const displayName = draftName ?? user?.displayName ?? '';
  const setDisplayName = (value: string) => setDraftName(value);

  const locations = useQuery({
    queryKey: ['me', 'locations'],
    queryFn: () => api<{ data: SavedLocation[] }>('/me/locations'),
    enabled: Boolean(user),
  });

  const alerts = useQuery({
    queryKey: ['me', 'alerts'],
    queryFn: () => api<{ data: StockAlertItem[] }>('/me/alerts', { query: { limit: 50 } }),
    enabled: Boolean(user),
  });

  const sessions = useQuery({
    queryKey: ['me', 'sessions'],
    queryFn: () => api<{ data: SessionItem[] }>('/me/sessions'),
    enabled: Boolean(user),
  });

  const saveProfile = useMutation({
    mutationFn: (opts?: { removeAvatar?: boolean }) =>
      api('/me', {
        method: 'PATCH',
        body: {
          displayName: displayName.trim() || undefined,
          avatarMediaId: opts?.removeAvatar ? null : avatar ? avatar.id : undefined,
        },
      }),
    onSuccess: async () => {
      await refreshUser();
      setDraftName(null);
      setAvatar(null);
      setProfileErr('');
      setProfileMsg(t(locale, 'acct_profileUpdated'));
      setTimeout(() => setProfileMsg(''), 2500);
    },
    onError: (err) => setProfileErr(err instanceof ApiError ? err.message : t(locale, 'acct_profileSaveFail')),
  });

  const addLocation = useMutation({
    mutationFn: (coords: { label: string; latitude: number; longitude: number }) =>
      api('/me/locations', { method: 'POST', body: { ...coords, isDefault: true } }),
    onSuccess: () => {
      setLocLabel('');
      setLocError('');
      queryClient.invalidateQueries({ queryKey: ['me', 'locations'] });
    },
    onError: (err) => setLocError(err instanceof ApiError ? err.message : t(locale, 'acct_locSaveFail')),
  });

  const setDefaultLocation = useMutation({
    mutationFn: (id: string) => api(`/me/locations/${id}`, { method: 'PATCH', body: { isDefault: true } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'locations'] }),
  });

  const deleteLocation = useMutation({
    mutationFn: (id: string) => api(`/me/locations/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'locations'] }),
  });

  const toggleAlert = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'PAUSED' }) =>
      api(`/me/alerts/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] }),
  });

  const deleteAlert = useMutation({
    mutationFn: (id: string) => api(`/me/alerts/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] }),
  });

  const revokeSession = useMutation({
    mutationFn: (id: string) => api(`/me/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] }),
  });

  const revokeOtherSessions = useMutation({
    mutationFn: () => api('/me/sessions/revoke-others', { method: 'POST', body: {} }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] }),
  });

  const deleteAccount = useMutation({
    mutationFn: () => api('/me', { method: 'DELETE' }),
    onSuccess: () => {
      clearAuthTokens();
      navigate('/');
    },
  });

  const saveCurrentLocation = (e: FormEvent) => {
    e.preventDefault();
    if (!locLabel.trim()) return;
    setLocError('');
    if (!navigator.geolocation) {
      setLocError(t(locale, 'acct_gpsUnsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => addLocation.mutate({ label: locLabel.trim(), latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => setLocError(t(locale, 'acct_locDenied')),
      { timeout: 10_000 },
    );
  };

  return {
    user,
    loading,
    logout,
    refreshUser,
    displayName,
    setDisplayName,
    avatar,
    setAvatar,
    profileMsg,
    profileErr,
    locLabel,
    setLocLabel,
    locError,
    locations,
    alerts,
    sessions,
    saveProfile,
    addLocation,
    setDefaultLocation,
    deleteLocation,
    toggleAlert,
    deleteAlert,
    revokeSession,
    revokeOtherSessions,
    deleteAccount,
    saveCurrentLocation,
  };
}
