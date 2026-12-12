
"use client";

import { createContext, useState, useContext, useEffect, useCallback, type ReactNode } from 'react';

interface HelpOverlayContextType {
    isHelpModeActive: boolean;
    activateHelp: () => void;
    deactivateHelp: () => void;
}

const HelpOverlayContext = createContext<HelpOverlayContextType | undefined>(undefined);

export const useHelpOverlay = () => {
    const context = useContext(HelpOverlayContext);
    if (!context) {
        throw new Error('useHelpOverlay must be used within a HelpOverlayProvider');
    }
    return context;
};

interface HelpOverlayProviderProps {
    children: ReactNode;
}

export const HelpOverlayProvider = ({ children }: HelpOverlayProviderProps) => {
    const [isHelpModeActive, setIsHelpModeActive] = useState(false);

    const activateHelp = useCallback(() => setIsHelpModeActive(true), []);
    const deactivateHelp = useCallback(() => setIsHelpModeActive(false), []);
    
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === '?') {
                setIsHelpModeActive(true);
            }
        };

        const handleKeyUp = (event: KeyboardEvent) => {
            if (event.key === '?') {
                setIsHelpModeActive(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []);

    const value = { isHelpModeActive, activateHelp, deactivateHelp };

    return (
        <HelpOverlayContext.Provider value={value}>
            {children}
        </HelpOverlayContext.Provider>
    );
};
