import { useLayoutEffect, useRef } from 'react';

export function useModalDialog() {
    const dialog = useRef<HTMLDialogElement>(null);

    useLayoutEffect(() => {
        const element = dialog.current;
        const trigger = document.activeElement;
        element?.showModal();

        return () => {
            element?.close();
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
        };
    }, []);

    return dialog;
}
