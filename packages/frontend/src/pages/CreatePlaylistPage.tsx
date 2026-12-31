import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { DashboardBackLink } from '../components/AppChrome';
import Icon from '../components/Icon';
import { playlistApi } from '../services/api';
import './CreatePlaylistPage.css';

export default function CreatePlaylistPage() {
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!name.trim()) {
            setError('プレイリスト名を入力してください');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await playlistApi.create(name.trim(), description.trim());
            navigate(`/playlists/${response.data.id}`);
        } catch (err) {
            console.error('Failed to create playlist:', err);
            setError('プレイリストの作成に失敗しました');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="container narrow-page create-page">
            <DashboardBackLink />
            <header className="create-header">
                <span className="brand-mark">
                    <Icon name="playlist" />
                </span>
                <div>
                    <h1>プレイリストを作成</h1>
                    <p>作成したプレイリストから友達を招待できます。</p>
                </div>
            </header>
            <form onSubmit={handleSubmit} className="sheet sheet-pad create-form">
                <div className="form-group">
                    <label htmlFor="name">プレイリスト名</label>
                    <input
                        type="text"
                        id="name"
                        className="input"
                        placeholder="例：週末のドライブ"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={100}
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="description">
                        説明 <span>任意</span>
                    </label>
                    <textarea
                        id="description"
                        className="input"
                        placeholder="どんなプレイリストか、ひとことで"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={300}
                        rows={4}
                    />
                </div>
                {error && (
                    <p className="form-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="form-actions">
                    <Link to="/dashboard" className="btn btn-secondary">
                        キャンセル
                    </Link>
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting || !name.trim()}>
                        {isSubmitting ? '作成中…' : '作成する'}
                    </button>
                </div>
            </form>
        </main>
    );
}
