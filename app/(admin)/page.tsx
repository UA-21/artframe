'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, type Img } from '@/lib/client';

type Tv = {
  id: string;
  name: string;
  token: string;
  playlistId: string | null;
  paused: boolean;
  online: boolean;
  lastSeen: number;
  current: Img | null;
};
type Data = { scheduledOff: boolean; playlists: { id: string; name: string }[]; devices: Tv[] };

export default function Now() {
  const [data, setData] = useState<Data | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [linkFor, setLinkFor] = useState<string | null>(null);

  const load = useCallback(() => api<Data>('/api/devices').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  async function playback(tv: Tv, action: string) {
    await api('/api/playback', { json: { deviceId: tv.id, action } });
    if (action === 'next' || action === 'prev') {
      setNote((n) => ({ ...n, [tv.id]: 'Sent — the TV picks it up within about 10 seconds.' }));
      setTimeout(() => setNote((n) => ({ ...n, [tv.id]: '' })), 6000);
    }
    load();
  }

  const patch = (tv: Tv, json: { name?: string; playlistId?: string | null }) =>
    api(`/api/devices/${tv.id}`, { method: 'PATCH', json }).then(load);

  async function remove(tv: Tv) {
    if (!confirm(`Disconnect "${tv.name}"? The TV will show a new code to connect again.`)) return;
    await api(`/api/devices/${tv.id}`, { method: 'DELETE' });
    load();
  }

  function status(tv: Tv) {
    if (!tv.online) return tv.lastSeen ? 'Not connected (last seen ' + new Date(tv.lastSeen).toLocaleString() + ')' : 'Never connected';
    if (data?.scheduledOff) return 'Connected — screen is off by schedule';
    return tv.paused ? 'Connected — paused' : 'Connected';
  }

  if (!data) return <p className="muted">Loading…</p>;
  return (
    <>
      <h1>Now showing</h1>
      {data.devices.length === 0 && (
        <p className="muted">No TV is connected yet. Open the ArtFrame app or page on a TV, then enter its code under Settings → Connect a TV.</p>
      )}
      {data.devices.map((tv) => (
        <div className="card" key={tv.id} data-testid="frame-card">
          <input
            type="text"
            className="tv-name"
            aria-label="TV name"
            defaultValue={tv.name}
            key={tv.id + tv.name}
            onBlur={(e) => e.target.value.trim() && e.target.value !== tv.name && patch(tv, { name: e.target.value })}
          />
          <p className="muted" data-testid="tv-status">
            <span className={'dot' + (tv.online ? ' on' : '')} />
            {status(tv)}
          </p>
          <div className="preview">
            {tv.current ? (
              <img src={tv.current.thumbUrl} alt={tv.current.title} data-testid="current" data-id={tv.current.id} />
            ) : (
              <span className="muted">Nothing on screen</span>
            )}
          </div>
          {tv.current && (
            <p>
              <em>{tv.current.title || 'Untitled'}</em>
              {tv.current.artist && <span className="muted"> — {tv.current.artist}</span>}
            </p>
          )}
          <div className="controls">
            <button onClick={() => playback(tv, 'prev')}>◀ Previous</button>
            <button className="primary" onClick={() => playback(tv, tv.paused ? 'play' : 'pause')}>
              {tv.paused ? '▶ Play' : '❚❚ Pause'}
            </button>
            <button onClick={() => playback(tv, 'next')}>Next ▶</button>
          </div>
          {note[tv.id] && <p className="muted">{note[tv.id]}</p>}
          <div className="field">
            <label htmlFor={'pl-' + tv.id}>Playing from</label>
            <select id={'pl-' + tv.id} data-testid="playlist" value={tv.playlistId || ''} onChange={(e) => patch(tv, { playlistId: e.target.value || null })}>
              <option value="">All images</option>
              {data.playlists.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="row">
            <button onClick={() => setLinkFor(linkFor === tv.id ? null : tv.id)}>{linkFor === tv.id ? 'Hide link' : 'Show TV link'}</button>
            <button className="danger" onClick={() => remove(tv)}>
              Disconnect
            </button>
          </div>
          {linkFor === tv.id && (
            <>
              <p className="muted">Opening this address on a TV shows this frame without a code. Keep it private: anyone with it can view these images.</p>
              <code className="url">{`${window.location.origin}/frame?device=${tv.token}`}</code>
            </>
          )}
        </div>
      ))}
    </>
  );
}
