import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DashboardBackLink, SpotifyConnectionWarning } from '../components/AppChrome';
import Icon, { SpotifyIcon } from '../components/Icon';
import {
    playlistApi,
    authApi,
    invitationApi,
    PlaylistDetail,
    PlaylistTrack,
    SkippedMember,
    SortMode,
} from '../services/api';
import './PlaylistDetailPage.css';

const sortModes = [
    { value: 'shuffle', label: 'シャッフル', description: 'ランダムに並べる' },
    { value: 'smart', label: 'スマートソート', description: 'テンポやエナジーの変化が自然になるように並べる' },
] as const;

function SortModeControl({
    name,
    label,
    value,
    onChange,
    disabled,
}: {
    name: string;
    label: string;
    value: SortMode;
    onChange: (mode: SortMode) => void;
    disabled?: boolean;
}) {
    return (
        <fieldset className="sort-control" disabled={disabled}>
            <legend>{label}</legend>
            <div className="sort-options">
                {sortModes.map((mode) => (
                    <label key={mode.value} className="sort-option">
                        <input
                            type="radio"
                            name={name}
                            value={mode.value}
                            checked={value === mode.value}
                            onChange={() => onChange(mode.value)}
                        />
                        <span>{mode.label}</span>
                    </label>
                ))}
            </div>
            <p>{sortModes.find((mode) => mode.value === value)?.description}</p>
        </fieldset>
    );
}

interface SearchUser {
    id: number;
    spotifyId: string;
    displayName: string;
    email: string;
}

export default function PlaylistDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Tracks state
    const [tracks, setTracks] = useState<PlaylistTrack[]>([]);
    const [isLoadingTracks, setIsLoadingTracks] = useState(false);

    // Invite state
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [inviteError, setInviteError] = useState<string | null>(null);

    // Generate state
    const [isGenerating, setIsGenerating] = useState(false);
    const [generateResult, setGenerateResult] = useState<{
        spotifyUrl: string;
        trackCount: number;
        skippedMembers: SkippedMember[];
    } | null>(null);
    const [sortMode, setSortMode] = useState<SortMode>('shuffle');

    // Auto update state
    const [isUpdatingAutoUpdate, setIsUpdatingAutoUpdate] = useState(false);
    const [autoUpdateError, setAutoUpdateError] = useState<string | null>(null);

    // Delete state
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    useEffect(() => {
        loadPlaylist();
    }, [id]);

    useEffect(() => {
        if (playlist?.spotifyPlaylistId) {
            loadTracks();
        }
    }, [playlist?.spotifyPlaylistId]);

    const loadPlaylist = async () => {
        if (!id) return;

        try {
            const response = await playlistApi.get(parseInt(id));
            setPlaylist(response.data);
        } catch (err) {
            console.error('Failed to load playlist:', err);
            setError('プレイリストの読み込みに失敗しました');
        } finally {
            setIsLoading(false);
        }
    };

    const loadTracks = async () => {
        if (!id) return;

        setIsLoadingTracks(true);
        try {
            const response = await playlistApi.getTracks(parseInt(id));
            setTracks(response.data.tracks);
        } catch (err) {
            console.error('Failed to load tracks:', err);
        } finally {
            setIsLoadingTracks(false);
        }
    };

    const handleSearch = async (query: string) => {
        setSearchQuery(query);

        if (query.length < 2) {
            setSearchResults([]);
            return;
        }

        setIsSearching(true);
        try {
            const response = await authApi.searchUsers(query);
            // Filter out existing members and pending invitations
            const existingIds = new Set([
                ...playlist!.members.map((m) => m.id),
                ...playlist!.pendingInvitations.map((i) => i.userId),
            ]);
            setSearchResults(response.data.filter((u) => !existingIds.has(u.id)));
        } catch (err) {
            console.error('Search failed:', err);
        } finally {
            setIsSearching(false);
        }
    };

    const handleInvite = async (inviteeId: number) => {
        if (!id) return;

        setInviteError(null);
        try {
            await invitationApi.send(parseInt(id), inviteeId);
            setSearchQuery('');
            setSearchResults([]);
            await loadPlaylist();
        } catch (err) {
            console.error('Failed to invite:', err);
            setInviteError('招待の送信に失敗しました');
        }
    };

    const handleGenerate = async () => {
        if (!id) return;

        setIsGenerating(true);
        setError(null);
        setGenerateResult(null);

        try {
            const response = await playlistApi.generate(parseInt(id), sortMode);
            setGenerateResult({
                spotifyUrl: response.data.spotifyUrl,
                trackCount: response.data.trackCount,
                skippedMembers: response.data.skippedMembers,
            });
            await loadPlaylist();
            await loadTracks();
        } catch (err) {
            console.error('Failed to generate:', err);
            setError('プレイリストの生成に失敗しました');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDelete = async (deleteFromSpotify: boolean) => {
        if (!id) return;

        setIsDeleting(true);
        try {
            await playlistApi.delete(parseInt(id), deleteFromSpotify);
            navigate('/dashboard');
        } catch (err) {
            console.error('Failed to delete:', err);
            setDeleteError('プレイリストの削除に失敗しました');
            setIsDeleting(false);
            setShowDeleteConfirm(false);
        }
    };

    const handleAutoUpdate = async (enabled: boolean, autoUpdateSortMode: SortMode) => {
        if (!id || !playlist || isUpdatingAutoUpdate) return;

        setIsUpdatingAutoUpdate(true);
        setAutoUpdateError(null);

        try {
            const response = await playlistApi.setAutoUpdate(parseInt(id), {
                enabled,
                sortMode: autoUpdateSortMode,
            });
            setPlaylist((currentPlaylist) =>
                currentPlaylist
                    ? {
                          ...currentPlaylist,
                          ...response.data,
                      }
                    : currentPlaylist
            );
        } catch (err) {
            console.error('Failed to update auto update settings:', err);
            setAutoUpdateError('自動更新の設定に失敗しました');
        } finally {
            setIsUpdatingAutoUpdate(false);
        }
    };

    const formatAutoUpdateTime = (value: string) => {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return null;

        const twoDigits = (number: number) => String(number).padStart(2, '0');
        return `${date.getFullYear()}/${twoDigits(date.getMonth() + 1)}/${twoDigits(date.getDate())} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
    };

    if (isLoading) {
        return (
            <main className="centered-page" role="status">
                <span className="spinner" aria-hidden="true" />
                読み込み中…
            </main>
        );
    }

    if (!playlist) {
        return (
            <main className="centered-page">
                <p role="alert">{error ?? 'プレイリストが見つかりませんでした'}</p>
                <Link to="/dashboard" className="btn btn-secondary">
                    マイプレイリストに戻る
                </Link>
            </main>
        );
    }

    const isOwner = playlist.userRole === 'owner';
    const canGenerate = isOwner && playlist.members.length >= 1;
    const isRegenerate = playlist.status === 'generated';
    const generationTitle = isRegenerate ? 'プレイリストを再生成' : 'プレイリストを生成';
    const invalidOtherMembers = playlist.members.filter(
        (member) => member.tokenStatus === 'invalid' && member.id !== user?.id
    );
    const spotifyUrl =
        generateResult?.spotifyUrl ??
        (isRegenerate && playlist.spotifyPlaylistId
            ? `https://open.spotify.com/playlist/${playlist.spotifyPlaylistId}`
            : null);
    const lastAutoUpdateTime = playlist.lastAutoUpdatedAt ? formatAutoUpdateTime(playlist.lastAutoUpdatedAt) : null;

    return (
        <main className="container narrow-page detail-page">
            <DashboardBackLink />
            <header className="detail-header">
                <span className="brand-mark detail-artwork">
                    <Icon name="playlist" size={29} />
                </span>
                <div className="detail-overview">
                    <p className="detail-meta">
                        {playlist.ownerName}さんが作成 <span>・</span> メンバー {playlist.members.length}人
                    </p>
                    <h1>{playlist.name}</h1>
                    {playlist.description && <p className="detail-description">{playlist.description}</p>}
                </div>
                {spotifyUrl && (
                    <a href={spotifyUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                        <SpotifyIcon />
                        Spotifyで開く
                        <Icon name="external" size={14} />
                    </a>
                )}
            </header>

            <div className="detail-sections">
                <SpotifyConnectionWarning />

                {generateResult && (
                    <div className="generate-result" role="status">
                        <Icon name="check" />
                        <div>
                            <p>{generateResult.trackCount}曲がブレンドされました</p>
                            {generateResult.skippedMembers.length > 0 && (
                                <p className="detail-warning">
                                    {generateResult.skippedMembers
                                        .map((member) => member.displayName ?? '不明なメンバー')
                                        .join('、')}
                                    さんの曲は取得できませんでした
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {isRegenerate && (
                    <section className="detail-section" aria-labelledby="tracks-heading">
                        <h2 id="tracks-heading">
                            曲{!isLoadingTracks && <span className="detail-count">{tracks.length}曲</span>}
                        </h2>
                        {isLoadingTracks ? (
                            <p className="sheet inline-status" role="status">
                                <span className="spinner" aria-hidden="true" />
                                曲を読み込み中…
                            </p>
                        ) : tracks.length > 0 ? (
                            <ol className="sheet detail-list track-list" role="list">
                                {tracks.map((track, index) => (
                                    <li key={`${track.id}-${index}`} className="detail-row track-row">
                                        <span className="track-index" aria-hidden="true">
                                            {index + 1}
                                        </span>
                                        {track.albumImage ? (
                                            <img src={track.albumImage} alt="" className="track-image" />
                                        ) : (
                                            <span className="track-image track-placeholder">
                                                <Icon name="music" size={17} />
                                            </span>
                                        )}
                                        <div className="track-info">
                                            <span>{track.name}</span>
                                            <span className="text-secondary">{track.artists}</span>
                                        </div>
                                        <span className="track-album">{track.album}</span>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="sheet sheet-pad text-secondary">曲が見つかりませんでした</p>
                        )}
                    </section>
                )}

                <section className="detail-section" aria-labelledby="members-heading">
                    <h2 id="members-heading">メンバー</h2>
                    <ul className="sheet detail-list" role="list">
                        {playlist.members.map((member) => (
                            <li key={member.id} className="detail-row member-row">
                                <span className="member-avatar" aria-hidden="true">
                                    {member.displayName?.charAt(0).toUpperCase() || '—'}
                                </span>
                                <span>
                                    {member.displayName || '名前未設定'}
                                    {member.id === user?.id && <span className="detail-meta">（あなた）</span>}
                                </span>
                                <span className="member-state">
                                    <span>{member.role === 'owner' ? 'オーナー' : 'メンバー'}</span>
                                    {member.tokenStatus === 'invalid' && (
                                        <span className="detail-warning">連携切れ</span>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {playlist.pendingInvitations.length > 0 && (
                        <>
                            <h3 className="detail-subheading">招待中</h3>
                            <ul className="sheet detail-list" role="list">
                                {playlist.pendingInvitations.map((inv) => (
                                    <li key={inv.id} className="detail-row member-row">
                                        <span className="member-avatar" aria-hidden="true">
                                            <Icon name="inbox" size={17} />
                                        </span>
                                        <span>{inv.displayName || '名前未設定'}</span>
                                        <span className="member-state">承諾待ち</span>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </section>

                {isOwner && (
                    <section className="detail-section" aria-labelledby="invite-heading">
                        <h2 id="invite-heading">メンバーを招待</h2>
                        <div className="sheet sheet-pad invite-form">
                            <label htmlFor="invite-search">ユーザー名またはメールで検索</label>
                            <input
                                type="search"
                                id="invite-search"
                                className="input"
                                placeholder="2文字以上を入力"
                                value={searchQuery}
                                onChange={(e) => void handleSearch(e.target.value)}
                            />
                            {isSearching && (
                                <p className="inline-status" role="status">
                                    <span className="spinner" aria-hidden="true" />
                                    検索中…
                                </p>
                            )}
                            {inviteError && (
                                <p className="form-error" role="alert">
                                    {inviteError}
                                </p>
                            )}
                            {searchResults.length > 0 && (
                                <ul className="detail-list search-results" role="list">
                                    {searchResults.map((result) => (
                                        <li key={result.id} className="detail-row search-result-item">
                                            <div className="track-info">
                                                <span>{result.displayName}</span>
                                                <span className="text-secondary">{result.email}</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-primary"
                                                onClick={() => void handleInvite(result.id)}
                                            >
                                                招待
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {searchQuery.length >= 2 && searchResults.length === 0 && !isSearching && (
                                <p className="detail-meta">ユーザーが見つかりませんでした</p>
                            )}
                        </div>
                    </section>
                )}

                {isOwner && (
                    <section className="detail-section" aria-labelledby="generation-heading">
                        <h2 id="generation-heading">{generationTitle}</h2>
                        <div className="sheet sheet-pad detail-controls">
                            <p className="text-secondary">
                                メンバーの過去1か月のトップ曲から最大100曲を選びます。インストゥルメンタル曲は除外されます。
                            </p>
                            {invalidOtherMembers.length > 0 && (
                                <p className="detail-warning">
                                    {invalidOtherMembers.map((member) => member.displayName).join('、')}
                                    さんのSpotify連携が切れているため、曲は含まれません。本人に再ログインを依頼してください。
                                </p>
                            )}
                            <SortModeControl
                                name="sortMode"
                                label="曲の並び順"
                                value={sortMode}
                                onChange={setSortMode}
                            />
                            {error && (
                                <p className="form-error" role="alert">
                                    {error}
                                </p>
                            )}
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => void handleGenerate()}
                                disabled={!canGenerate || isGenerating}
                            >
                                {isGenerating ? (isRegenerate ? '再生成中…' : '生成中…') : generationTitle}
                            </button>
                        </div>
                    </section>
                )}

                <section className="detail-section" aria-labelledby="auto-update-heading">
                    <h2 id="auto-update-heading">自動更新</h2>
                    <div className="sheet sheet-pad detail-controls">
                        {isOwner ? (
                            <>
                                <label className="auto-update-toggle">
                                    <span>毎日自動で再生成する</span>
                                    <input
                                        type="checkbox"
                                        role="switch"
                                        checked={playlist.autoUpdateEnabled}
                                        disabled={!isRegenerate || isUpdatingAutoUpdate}
                                        onChange={(event) =>
                                            void handleAutoUpdate(event.target.checked, playlist.autoUpdateSortMode)
                                        }
                                    />
                                </label>
                                {!isRegenerate && <p className="detail-meta">まず一度生成してください</p>}
                                <SortModeControl
                                    name="autoUpdateSortMode"
                                    label="自動更新時の曲の並び順"
                                    value={playlist.autoUpdateSortMode}
                                    disabled={!isRegenerate || isUpdatingAutoUpdate}
                                    onChange={(mode) => void handleAutoUpdate(playlist.autoUpdateEnabled, mode)}
                                />
                                {autoUpdateError && (
                                    <p className="form-error" role="alert">
                                        {autoUpdateError}
                                    </p>
                                )}
                            </>
                        ) : (
                            <p className="text-secondary">
                                自動更新は{playlist.autoUpdateEnabled ? '有効' : '無効'}です（並び順：
                                {sortModes.find((mode) => mode.value === playlist.autoUpdateSortMode)?.label}）
                            </p>
                        )}
                        {lastAutoUpdateTime && <p className="detail-meta">最終自動更新：{lastAutoUpdateTime}</p>}
                        {playlist.lastAutoUpdateStatus === 'failed' && (
                            <p className="detail-warning">直近の自動更新に失敗しました</p>
                        )}
                        {playlist.lastAutoUpdateStatus === 'partial' && (
                            <p className="detail-warning">一部メンバーの曲を取得できませんでした</p>
                        )}
                    </div>
                </section>

                {isOwner && (
                    <section className="detail-section" aria-labelledby="delete-heading">
                        <h2 id="delete-heading">削除</h2>
                        <div className="sheet sheet-pad detail-controls">
                            {!showDeleteConfirm ? (
                                <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={() => {
                                        setDeleteError(null);
                                        setShowDeleteConfirm(true);
                                    }}
                                >
                                    プレイリストを削除
                                </button>
                            ) : (
                                <>
                                    <p className="text-secondary">本当に削除しますか？この操作は取り消せません。</p>
                                    <div className="delete-actions">
                                        <button
                                            type="button"
                                            className="btn btn-secondary"
                                            onClick={() => setShowDeleteConfirm(false)}
                                            disabled={isDeleting}
                                        >
                                            キャンセル
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-danger"
                                            onClick={() => void handleDelete(false)}
                                            disabled={isDeleting}
                                        >
                                            {isDeleting ? '削除中…' : 'アプリから削除'}
                                        </button>
                                        {playlist.spotifyPlaylistId && (
                                            <button
                                                type="button"
                                                className="btn btn-danger"
                                                onClick={() => void handleDelete(true)}
                                                disabled={isDeleting}
                                            >
                                                {isDeleting ? '削除中…' : 'Spotifyからも削除'}
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                            {deleteError && (
                                <p className="form-error" role="alert">
                                    {deleteError}
                                </p>
                            )}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
