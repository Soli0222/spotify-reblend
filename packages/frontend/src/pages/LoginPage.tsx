import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Icon, { SpotifyIcon } from '../components/Icon';
import './AuthPages.css';

export default function LoginPage() {
    const { login } = useAuth();
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState(false);

    const handleLogin = async () => {
        setIsConnecting(true);
        setError(false);
        try {
            await login();
        } catch (error) {
            console.error('Login failed:', error);
            setError(true);
            setIsConnecting(false);
        }
    };

    return (
        <main className="centered-page">
            <section className="sheet auth-sheet">
                <span className="brand-mark auth-mark">
                    <Icon name="music" size={26} />
                </span>
                <h1>ReBlend</h1>
                <p>友達のお気に入りと自分のよく聴く曲を混ぜて、Spotify の共同プレイリストを作れます。</p>
                <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void handleLogin()}
                    disabled={isConnecting}
                >
                    <SpotifyIcon />
                    {isConnecting ? 'Spotify に接続中…' : 'Spotifyでログイン'}
                </button>
                {error && (
                    <p className="form-error" role="alert">
                        Spotify に接続できませんでした。もう一度お試しください。
                    </p>
                )}
            </section>
        </main>
    );
}
