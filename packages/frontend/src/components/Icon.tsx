const paths = {
    music: (
        <>
            <path d="M9 18V5l12-2v13M9 9l12-2" />
            <ellipse cx="6" cy="18" rx="3" ry="2" />
            <ellipse cx="18" cy="16" rx="3" ry="2" />
        </>
    ),
    playlist: (
        <>
            <path d="M3 5h14M3 10h14M3 15h8m6 3V9l5-1" />
            <ellipse cx="14.5" cy="18" rx="2.5" ry="2" />
        </>
    ),
    inbox: (
        <>
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m4 7 8 6 8-6" />
        </>
    ),
    user: (
        <>
            <circle cx="12" cy="8" r="3" />
            <path d="M5 19v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" />
        </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    next: <path d="m9 6 6 6-6 6" />,
    back: <path d="m15 6-6 6 6 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    alert: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v6m0 3h.01" />
        </>
    ),
    external: <path d="M13 5h6v6m0-6-8 8m6 1v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />,
};

export default function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
    return (
        <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {paths[name]}
        </svg>
    );
}

export function SpotifyIcon() {
    return (
        <svg aria-hidden="true" className="spotify-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 14.36c-.18.27-.52.36-.79.18-2.19-1.34-4.94-1.64-8.18-.9-.31.07-.62-.12-.69-.43-.07-.31.12-.62.43-.69 3.54-.81 6.58-.46 9.05 1.05.27.18.36.52.18.79zm1.22-2.71c-.22.34-.68.44-1.02.22-2.5-1.54-6.32-1.98-9.28-1.08-.38.12-.78-.09-.9-.47-.12-.38.09-.78.47-.9 3.38-1.03 7.58-.53 10.51 1.23.34.22.44.68.22 1.02zm.1-2.82c-3-1.78-7.95-1.95-10.82-1.08-.46.14-.95-.12-1.09-.58-.14-.46.12-.95.58-1.09 3.3-1 8.77-.81 12.23 1.24.42.25.56.79.31 1.21-.25.42-.79.56-1.21.31z" />
        </svg>
    );
}
