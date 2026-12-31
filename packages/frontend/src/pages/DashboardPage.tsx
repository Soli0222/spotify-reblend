import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SpotifyConnectionWarning } from '../components/AppChrome';
import Icon from '../components/Icon';
import { playlistApi, invitationApi, PlaylistListItem, Invitation } from '../services/api';
import './DashboardPage.css';

function collaboratorLabel(playlist: PlaylistListItem) {
    const names =
        playlist.collaboratorNames ?? (playlist.role === 'member' && playlist.ownerName ? [playlist.ownerName] : []);
    if (names.length === 0) return '自分のみ';

    const visibleNames = names.slice(0, 2).join('、');
    return names.length > 2 ? `${visibleNames} ほか${names.length - 2}人` : visibleNames;
}

export default function DashboardPage() {
    const [playlists, setPlaylists] = useState<PlaylistListItem[]>([]);
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [processingInvitation, setProcessingInvitation] = useState<number | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [invitationError, setInvitationError] = useState<string | null>(null);

    useEffect(() => {
        void loadData();
    }, []);

    const loadData = async () => {
        setLoadError(false);
        try {
            const [playlistsRes, invitationsRes] = await Promise.all([playlistApi.list(), invitationApi.list()]);
            setPlaylists(playlistsRes.data);
            setInvitations(invitationsRes.data.filter((i) => i.status === 'pending'));
        } catch (error) {
            console.error('Failed to load data:', error);
            setLoadError(true);
        } finally {
            setIsLoading(false);
        }
    };

    const respondToInvitation = async (invitationId: number, response: 'accept' | 'decline') => {
        setProcessingInvitation(invitationId);
        setInvitationError(null);
        try {
            await invitationApi[response](invitationId);
            setInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));
            if (response === 'accept') await loadData();
        } catch (error) {
            console.error('Failed to respond to invitation:', error);
            setInvitationError(response === 'accept' ? '招待を承諾できませんでした' : '招待を辞退できませんでした');
        } finally {
            setProcessingInvitation(null);
        }
    };

    return (
        <main className="container dashboard-main">
            <header className="library-header">
                <div>
                    <h1>ライブラリ</h1>
                    <p>Spotify の共同プレイリスト</p>
                </div>
                {!isLoading && !loadError && (
                    <Link to="/playlists/new" className="btn btn-primary">
                        <Icon name="plus" size={16} />
                        新規作成
                    </Link>
                )}
            </header>

            {invitations.length > 0 && (
                <section className="dashboard-section" aria-labelledby="invitations-heading">
                    <div className="library-section-heading">
                        <h2 id="invitations-heading">承諾待ちの招待</h2>
                        <span>{invitations.length}件</span>
                    </div>
                    <ul className="sheet invitation-list" role="list">
                        {invitations.map((invitation) => (
                            <li
                                key={invitation.id}
                                className="invitation-row"
                                aria-busy={processingInvitation === invitation.id}
                            >
                                <span className="artwork invitation-artwork">
                                    <Icon name="inbox" />
                                </span>
                                <div className="invitation-info">
                                    <h3>{invitation.playlistName}</h3>
                                    <p>{invitation.inviterName}さんからの招待</p>
                                </div>
                                <div className="invitation-actions">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => void respondToInvitation(invitation.id, 'decline')}
                                        disabled={processingInvitation !== null}
                                    >
                                        辞退
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={() => void respondToInvitation(invitation.id, 'accept')}
                                        disabled={processingInvitation !== null}
                                    >
                                        承諾
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                    {invitationError && (
                        <p className="form-error" role="alert">
                            {invitationError}
                        </p>
                    )}
                </section>
            )}

            <SpotifyConnectionWarning />

            {isLoading ? (
                <p className="inline-status" role="status">
                    <span className="spinner" aria-hidden="true" />
                    読み込み中…
                </p>
            ) : loadError ? (
                <div className="connection-warning" role="alert">
                    <p>ライブラリを読み込めませんでした</p>
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                            setIsLoading(true);
                            void loadData();
                        }}
                    >
                        再読み込み
                    </button>
                </div>
            ) : (
                <section className="dashboard-section" aria-labelledby="playlists-heading">
                    <div className="library-section-heading">
                        <h2 id="playlists-heading">マイプレイリスト</h2>
                        <span>{playlists.length}件</span>
                    </div>
                    {playlists.length === 0 ? (
                        <div className="sheet empty-state">
                            <span className="artwork">
                                <Icon name="playlist" size={24} />
                            </span>
                            <h3>プレイリストがありません</h3>
                            <p>「新規作成」からプレイリストを作り、友達を招待できます。</p>
                        </div>
                    ) : (
                        <div className="sheet library-sheet">
                            <div className="playlist-columns" aria-hidden="true">
                                <span>プレイリスト</span>
                                <span>共同制作者</span>
                                <span>更新</span>
                            </div>
                            <ul className="playlist-list" role="list">
                                {playlists.map((playlist) => (
                                    <li key={playlist.id}>
                                        <Link to={`/playlists/${playlist.id}`} className="playlist-row">
                                            <span className={`artwork playlist-artwork tone-${playlist.id % 4}`}>
                                                <Icon name="playlist" />
                                            </span>
                                            <div className="playlist-text">
                                                <h3>{playlist.name}</h3>
                                                {playlist.description && <p>{playlist.description}</p>}
                                            </div>
                                            <p className="playlist-collaborators">
                                                <span className="sr-only">共同制作者: </span>
                                                {collaboratorLabel(playlist)}
                                            </p>
                                            {playlist.status === 'pending' ? (
                                                <div className="playlist-update playlist-pending">
                                                    <span>準備中</span>
                                                    <span>
                                                        {playlist.role === 'owner'
                                                            ? '詳細で生成する'
                                                            : '作成者の生成待ち'}
                                                    </span>
                                                </div>
                                            ) : (
                                                <p className="playlist-update">
                                                    {playlist.autoUpdateEnabled ? '自動更新' : '手動更新'}
                                                </p>
                                            )}
                                            <span className="playlist-chevron">
                                                <Icon name="next" size={16} />
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}
        </main>
    );
}
