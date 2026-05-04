declare module '@clerk/expo';
declare module '@react-navigation/drawer';
declare module '@react-navigation/native';
declare module 'expo-camera';
declare module 'react-native-qrcode-svg';
declare module 'expo-font';
declare module 'expo-av' {
    export namespace Audio {
        export type Sound = any;
        export const Sound: any;
        export function setAudioModeAsync(options: any): Promise<void>;
    }
    export const Video: any;
    export const ResizeMode: any;
    export const InterruptionModeAndroid: any;
    export const InterruptionModeIOS: any;
}
