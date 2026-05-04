import React, { createContext, useContext, useRef, useState } from 'react';
import { Animated } from 'react-native';

interface LoadingContextType {
    startLoading: () => void;
    stopLoading: () => void;
}

const LoadingContext = createContext<LoadingContextType | undefined>(undefined);

export const LoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [visible, setVisible] = useState(false);
    const progress = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;

    const startLoading = () => {
        setVisible(true);
        progress.stopAnimation();
        fadeAnim.stopAnimation();
        progress.setValue(0);

        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 200,
                useNativeDriver: false,
            }),
            Animated.timing(progress, {
                toValue: 0.7,
                duration: 1500,
                useNativeDriver: false,
            }),
        ]).start();
    };

    const stopLoading = () => {
        progress.stopAnimation();
        fadeAnim.stopAnimation();

        Animated.parallel([
            Animated.timing(progress, {
                toValue: 1,
                duration: 300,
                useNativeDriver: false,
            }),
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 300,
                delay: 200,
                useNativeDriver: false,
            }),
        ]).start(() => {
            setVisible(false);
            progress.setValue(0);
        });
    };

    return (
        <LoadingContext.Provider value={{ startLoading, stopLoading }}>
            {children}
            {visible && (
                <Animated.View
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 3,
                        backgroundColor: '#fab71b',
                        opacity: fadeAnim,
                        zIndex: 9999,
                        width: progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%'],
                        }),
                    }}
                />
            )}
        </LoadingContext.Provider>
    );
};

export const useLoading = () => {
    const context = useContext(LoadingContext);
    if (!context) {
        throw new Error('useLoading must be used within a LoadingProvider');
    }
    return context;
};
