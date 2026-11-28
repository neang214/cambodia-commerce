import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { NotificationItem, SavedLocation, StockAlertItem } from '../types/api';

export interface AvatarRef {
  id: string;
  url: string;
}

export function useSettingsData() {
  const { user, loading, logout, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [avatar, setAvatar] = useState<AvatarRef | null>(null);
  const [profileMsg, setProfileMsg] = useState('');

  const [locLabel, setLocLabel] = useState('');
  const [locError, setLocError] = useState('');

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

  const notifications = useQuery({
    queryKey: ['me', 'notifications'],
    queryFn: () => api<{ data: NotificationItem[]; unreadCount: number }>('/me/notifications', { query: { limit: 20 } }),
    enabled: Boolean(user),
  });

  const saveProfile = useMutation({
    mutationFn: () =>
      api('/me', {
        method: 'PATCH',
        body: {
          displayName: displayName.trim() || undefined,
          avatarMediaId: avatar ? avatar.id : undefined,
        },
      }),
    onSuccess: async () => {
      await refreshUser();
      setAvatar(null);
      setProfileMsg('Profile saved');
      setTimeout(() => setProfileMsg(''), 2500);
    },
  });

  const addLocation = useMutation({
    mutationFn: (coords: { label: string; latitude: number; longitude: number }) =>
      api('/me/locations', { method: 'POST', body: { ...coords, isDefault: true } }),
    onSuccess: () => {
      setLocLabel('');
      setLocError('');
      queryClient.invalidateQueries({ queryKey: ['me', 'locations'] });
    },
    onError: (err) => setLocError(err instanceof ApiError ? err.message : 'Could not save location'),
  });

  const deleteLocation = useMutation({
    mutationFn: (id: string) => api(`/me/locations/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'locations'] }),
  });

  const deleteAlert = useMutation({
    mutationFn: (id: string) => api(`/me/alerts/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'alerts'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api('/me/notifications/read', { method: 'POST', body: {} }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'notifications', 'badge'] });
    },
  });

  const saveCurrentLocation = (e: FormEvent) => {
    e.preventDefault();
    if (!locLabel.trim()) return;
    setLocError('');
    if (!navigator.geolocation) {
      setLocError('GPS is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => addLocation.mutate({ label: locLabel.trim(), latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => setLocError('Location permission denied. Enable location access in your browser and try again.'),
      { timeout: 10_000 },
    );
  };

  return {
    user,
    loading,
    logout,
    displayName,
    setDisplayName,
    avatar,
    setAvatar,
    profileMsg,
    locLabel,
    setLocLabel,
    locError,
    locations,
    alerts,
    notifications,
    saveProfile,
    addLocation,
    deleteLocation,
    deleteAlert,
    markAllRead,
    saveCurrentLocation,
  };
}
