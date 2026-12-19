import { useEffect, useState } from 'react';
import { adminError } from './adminApi';

export function useAdminResource<T>(load: (signal: AbortSignal) => Promise<T>) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<{
        load: typeof load; attempt: number; data?: T; error?: string;
    }>();
    useEffect(() => {
        const controller = new AbortController();
        void load(controller.signal).then(data => {
            if (!controller.signal.aborted) setResult({ load, attempt, data });
        }).catch(error => {
            if (!controller.signal.aborted) setResult({ load, attempt, error: adminError(error) });
        });
        return () => controller.abort();
    }, [load, attempt]);
    const current = result?.load === load && result.attempt === attempt ? result : undefined;
    return { data: current?.data, error: current?.error, loading: !current, retry: () => setAttempt(n => n + 1) };
}
