import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Icon from '../components/Icon';
import './AuthPages.css';

export default function CallbackPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { handleCallback } = useAuth();
    const [error, setError] = useState<string | null>(null);
    // Prevent double execution in React StrictMode
    const hasCalledRef = useRef(false);

    useEffect(() => {
        // Guard against double execution
        if (hasCalledRef.current) return;

        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const errorParam = searchParams.get('error');

        if (errorParam) {
            setError('ログインがキャンセルされました');
            return;
        }

        if (code && state) {
            hasCalledRef.current = true;
            handleCallback(code, state)
                .then(() => {
                    navigate('/dashboard', { replace: true });
                })
                .catch(() => {
                    hasCalledRef.current = false; // Allow retry on error
                    setError('認証に失敗しました。もう一度お試しください。');
                });
        } else {
            setError('認証コードが見つかりません');
        }
    }, [searchParams, handleCallback, navigate]);

    return (
        <main className="centered-page">
            <section className="sheet auth-sheet">
                <span className="brand-mark auth-mark">
                    <Icon name="music" size={26} />
                </span>
                <h1>Spotify に接続</h1>
                {error ? (
                    <>
                        <p className="form-error" role="alert">
                            {error}
                        </p>
                        <Link to="/" className="btn btn-secondary">
                            ログインページに戻る
                        </Link>
                    </>
                ) : (
                    <p className="inline-status" role="status">
                        <span className="spinner" aria-hidden="true" />
                        ログイン中…
                    </p>
                )}
            </section>
        </main>
    );
}
