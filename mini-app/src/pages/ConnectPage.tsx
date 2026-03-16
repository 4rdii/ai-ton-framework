import { TonConnectButton, useTonConnectUI } from '@tonconnect/ui-react';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

/**
 * ConnectPage — wallet connection entry point.
 *
 * TODO:
 * - Show TonConnectButton for wallet connection
 * - Auto-redirect to /task after successful connection
 * - Show app branding / welcome message
 * - Initialize Telegram Web App context
 */

export default function ConnectPage() {
    const navigate = useNavigate();
    const [tonConnectUI] = useTonConnectUI();

    useEffect(() => {
        const unsubscribe = tonConnectUI.onStatusChange((wallet) => {
            if (wallet) {
                navigate('/task');
            }
        });
        return () => unsubscribe();
    }, [tonConnectUI, navigate]);

    return (
        <div>
            <h1>AI-TON Orchestrator</h1>
            <TonConnectButton />
        </div>
    );
}
