import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Icon, { SpotifyIcon } from './Icon';

export function AppToolbar() {
    const { user, logout } = useAuth();

    return (
        <header className="app-toolbar">
            <div className="container toolbar-content">
                <Link to="/dashboard" className="brand">
                    <span className="brand-mark">
                        <Icon name="music" size={17} />
                    </span>
                    ReBlend
                </Link>
                <div className="toolbar-account">
                    <span className="account-name">
                        <Icon name="user" size={16} />
                        <span>{user?.displayName}</span>
                    </span>
                    <button type="button" className="btn btn-secondary" onClick={logout}>
                        ログアウト
                    </button>
                </div>
            </div>
        </header>
    );
}

export function SpotifyConnectionWarning() {
    const { user, login } = useAuth();
    if (user?.tokenStatus !== 'invalid') return null;

    return (
        <div className="connection-warning" role="alert">
            <p>
                <Icon name="alert" />
                Spotifyとの連携が切れています。再ログインしてください
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => void login()}>
                <SpotifyIcon />
                Spotifyで再ログイン
            </button>
        </div>
    );
}

export function DashboardBackLink() {
    return (
        <Link to="/dashboard" className="back-link">
            <Icon name="back" size={16} />
            マイプレイリストに戻る
        </Link>
    );
}
