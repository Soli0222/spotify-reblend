import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from './DashboardPage';

const apiMocks = vi.hoisted(() => ({
    list: vi.fn(),
    invitations: vi.fn(),
    accept: vi.fn(),
    decline: vi.fn(),
    login: vi.fn(),
    user: {
        id: 1,
        spotifyId: 'owner',
        displayName: 'オーナー',
        email: 'owner@example.com',
        tokenStatus: 'invalid' as const,
    },
}));

vi.mock('../contexts/AuthContext', () => ({
    useAuth: () => ({ user: apiMocks.user, login: apiMocks.login, logout: vi.fn() }),
}));

vi.mock('../services/api', async () => {
    const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
    return {
        ...actual,
        playlistApi: { ...actual.playlistApi, list: apiMocks.list },
        invitationApi: {
            ...actual.invitationApi,
            list: apiMocks.invitations,
            accept: apiMocks.accept,
            decline: apiMocks.decline,
        },
    };
});

describe('DashboardPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        apiMocks.list.mockResolvedValue({ data: [] });
        apiMocks.invitations.mockResolvedValue({ data: [] });
    });

    it('shows a re-login warning when the current user has an invalid Spotify connection', async () => {
        render(
            <MemoryRouter>
                <DashboardPage />
            </MemoryRouter>
        );

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Spotifyとの連携が切れています。再ログインしてください'
        );
        fireEvent.click(screen.getByRole('button', { name: 'Spotifyで再ログイン' }));
        expect(apiMocks.login).toHaveBeenCalledOnce();
    });

    it('prioritizes pending invitations and describes collaborators and the next action by row', async () => {
        apiMocks.list.mockResolvedValue({
            data: [
                {
                    id: 1,
                    name: '週末のドライブ',
                    role: 'owner',
                    status: 'pending',
                    collaboratorNames: ['林', '佐藤', '鈴木'],
                },
                { id: 2, name: '静かな朝', role: 'member', status: 'pending', ownerName: '高橋' },
                {
                    id: 3,
                    name: '帰り道',
                    role: 'owner',
                    status: 'generated',
                    autoUpdateEnabled: true,
                    collaboratorNames: [],
                },
            ],
        });
        apiMocks.invitations.mockResolvedValue({
            data: [
                { id: 1, playlistName: '放課後', inviterName: '吉田', status: 'pending' },
                { id: 2, playlistName: '以前の招待', inviterName: '山田', status: 'declined' },
            ],
        });

        render(
            <MemoryRouter>
                <DashboardPage />
            </MemoryRouter>
        );

        const sections = await screen.findAllByRole('region');
        expect(sections).toEqual([
            screen.getByRole('region', { name: '承諾待ちの招待' }),
            screen.getByRole('region', { name: 'マイプレイリスト' }),
        ]);
        expect(within(sections[0]).getAllByRole('listitem')).toHaveLength(1);
        expect(screen.getByRole('link', { name: /週末のドライブ/ })).toHaveTextContent('林、佐藤 ほか1人');
        expect(screen.getByRole('link', { name: /週末のドライブ/ })).toHaveTextContent('詳細で生成する');
        expect(screen.getByRole('link', { name: /静かな朝/ })).toHaveTextContent('高橋');
        expect(screen.getByRole('link', { name: /静かな朝/ })).toHaveTextContent('作成者の生成待ち');
        expect(screen.getByRole('link', { name: /帰り道/ })).toHaveTextContent('自分のみ');
        expect(screen.getByRole('link', { name: /帰り道/ })).toHaveTextContent('自動更新');
        expect(screen.queryByText('生成済み')).not.toBeInTheDocument();
    });

    it('refreshes the library after acceptance and removes a declined invitation', async () => {
        const invite = { id: 1, playlistName: '放課後', inviterName: '吉田', status: 'pending' };
        const otherInvite = { ...invite, id: 2, playlistName: '別のプレイリスト' };
        apiMocks.invitations
            .mockResolvedValueOnce({ data: [invite, otherInvite] })
            .mockResolvedValueOnce({ data: [otherInvite] });
        apiMocks.list.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({
            data: [{ id: 1, name: '放課後', role: 'member', status: 'generated', collaboratorNames: ['吉田'] }],
        });
        apiMocks.accept.mockResolvedValue({});
        apiMocks.decline.mockResolvedValue({});

        render(
            <MemoryRouter>
                <DashboardPage />
            </MemoryRouter>
        );

        const [first, second] = within(await screen.findByRole('region', { name: '承諾待ちの招待' })).getAllByRole(
            'listitem'
        );
        fireEvent.click(within(first).getByRole('button', { name: '承諾' }));
        expect(await screen.findByRole('link', { name: /放課後/ })).toHaveAttribute('href', '/playlists/1');
        expect(apiMocks.accept).toHaveBeenCalledWith(1);
        fireEvent.click(within(second).getByRole('button', { name: '辞退' }));
        await waitFor(() => expect(screen.queryByRole('region', { name: '承諾待ちの招待' })).not.toBeInTheDocument());
        expect(apiMocks.decline).toHaveBeenCalledWith(2);
    });
});
