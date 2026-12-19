import { useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { adminApi } from './adminApi';
import { useRef } from 'react';

/** Throttled signal from visible human interaction; periodic Admin reads never call this. */
export function ActivityObserver() {
    const { isAuthenticated, user } = useAuth();
    const lastSent = useRef(0);
    useEffect(() => {
        lastSent.current = 0;
        if (!isAuthenticated || !user) return;
        let timer: number | undefined;
        let busy = false;
        const controller = new AbortController();
        const send = () => {
            if (document.visibilityState !== 'visible' || busy || Date.now() - lastSent.current < 60_000) return;
            busy = true;
            lastSent.current = Date.now();
            void adminApi.heartbeat(controller.signal).catch(() => undefined).finally(() => { busy = false; });
        };
        const interaction = () => {
            if (document.visibilityState !== 'visible') return;
            window.clearTimeout(timer);
            timer = window.setTimeout(send, 700);
        };
        window.addEventListener('pointerdown', interaction, { passive: true });
        window.addEventListener('keydown', interaction);
        window.addEventListener('touchstart', interaction, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', interaction);
            window.removeEventListener('keydown', interaction);
            window.removeEventListener('touchstart', interaction);
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [isAuthenticated, user?.id]);
    return null;
}
