import React from 'react';
import ReactDOM from 'react-dom/client';
import { TonConnectUIProvider } from '@tonconnect/ui-react';
import { BrowserRouter } from 'react-router-dom';
import App from './App';

// TODO: Replace with your deployed manifest URL
const MANIFEST_URL = 'https://your-app-url.com/tonconnect-manifest.json';

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <TonConnectUIProvider manifestUrl={MANIFEST_URL}>
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </TonConnectUIProvider>
    </React.StrictMode>
);
