import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure how notifications are handled when the app is foregrounded
Notifications.setNotificationHandler({
    handleNotification: async (notification) => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export async function registerForPushNotificationsAsync() {
    if (Platform.OS === 'web') return;

    try {
        if (Platform.OS === 'android') {
            try {
                await Notifications.setNotificationChannelAsync('default', {
                    name: 'default',
                    importance: Notifications.AndroidImportance.MAX,
                    vibrationPattern: [0, 250, 250, 250],
                    lightColor: '#FF231F7C',
                });

                await Notifications.setNotificationChannelAsync('alerts', {
                    name: 'Critical Alerts',
                    importance: Notifications.AndroidImportance.HIGH,
                });

                await Notifications.setNotificationChannelAsync('alarm_test', {
                    name: 'Alarm',
                    importance: Notifications.AndroidImportance.MAX,
                    vibrationPattern: [0, 500, 500, 500],
                    lightColor: '#FF231F7C',
                    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
                    bypassDnd: true,
                    sound: 'default', // 'siren.wav' fails in Expo Go natively
                });
            } catch (channelError) {

            }
        }
        if (Device.isDevice) {
            try {
                const { status: existingStatus } = await Notifications.getPermissionsAsync();
                let finalStatus = existingStatus;
                if (existingStatus !== 'granted') {
                    const { status } = await Notifications.requestPermissionsAsync();
                    finalStatus = status;
                }

                if (finalStatus !== 'granted') {

                    return;
                }
            } catch (permError) {

            }
        }
    } catch (error) {

    }
}

export async function sendLocalNotification(title: string, body: string) {
    if (Platform.OS === 'web') return;

    try {
        await Notifications.scheduleNotificationAsync({
            content: {
                title,
                body,
                sound: 'default', // Works in Expo Go, switch to 'siren.wav' for exact testing in APK
            },
            trigger: {
                type: 'timeInterval' as any,
                seconds: 1, // small interval mimics immediate push while securely binding to channel rules
                repeats: false,
                channelId: 'alarm_test',
            },
        });
    } catch (error) {

    }
}
