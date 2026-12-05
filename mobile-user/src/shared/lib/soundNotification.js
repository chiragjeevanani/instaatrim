// Native port of web shared/lib/soundNotification.js + shared/lib/firebase.js.
//   HTML Audio            → expo-audio (bundled ringtone.mp3 / alert.mp3)
//   browser Notification  → expo-notifications local notification
//   Firebase web token    → native FCM device token (expo-notifications)
// Same dedup rule (15 s per booking+type) and the same titles/bodies as the web.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const SOURCES = {
  ringtone: require('../../../assets/sounds/ringtone.mp3'),
  alert: require('../../../assets/sounds/alert.mp3')
};

const players = {};
const getPlayer = (type) => {
  if (!players[type]) players[type] = createAudioPlayer(SOURCES[type]);
  return players[type];
};

let audioModeSet = false;
export const playNotificationSound = async (type = 'ringtone') => {
  try {
    if (!audioModeSet) {
      audioModeSet = true;
      await setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    }
    const player = getPlayer(type === 'alert' ? 'alert' : 'ringtone');
    player.volume = 1.0;
    await player.seekTo(0);
    player.play();
  } catch (err) {
    // sound is best-effort, never break the caller
  }
};

// Foreground notifications are shown as banners (the web showed browser notifications).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

let channelReady = null;
const ensureChannel = () => {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelReady) {
    channelReady = Notifications.setNotificationChannelAsync('default', {
      name: 'Booking updates',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#881337'
    }).catch(() => null);
  }
  return channelReady;
};

// Ask for notification permission (Android 13+ shows a prompt). Returns 'granted' | 'denied'.
export const requestNotificationPermission = async () => {
  await ensureChannel();
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') return 'granted';
    if (current.canAskAgain === false) return 'denied';
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
};

// Native FCM registration token (what the backend's firebase-admin sends to).
// Replaces the web requestFirebaseToken(). Returns null when unavailable.
export const requestPushToken = async () => {
  if (!Device.isDevice) return null;
  const perm = await requestNotificationPermission();
  if (perm !== 'granted') return null;
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    return typeof data === 'string' ? data : null;
  } catch {
    return null;
  }
};

const recentAlerts = new Map();

export const handleRealtimeBookingAlert = ({ type, booking, role = 'customer' }) => {
  if (!booking) return;
  const bookingId = String(booking._id || booking.id || 'unknown');
  const alertKey = `alert_${type}_${bookingId}`;
  const now = Date.now();
  if (recentAlerts.has(alertKey) && now - recentAlerts.get(alertKey) < 15000) return;
  recentAlerts.set(alertKey, now);

  const isCreated = type === 'BOOKING_CREATED';
  const isConfirmed = type === 'BOOKING_CONFIRMED';
  const isRescheduled = type === 'BOOKING_RESCHEDULED';
  playNotificationSound(isCreated || isConfirmed || isRescheduled ? 'ringtone' : 'alert');

  let title = '';
  let body = '';
  if (type === 'SYSTEM_BROADCAST') {
    title = booking.customerName || 'DrimStyle Announcement 📢';
    body = booking.salonName || 'You have a new update from DrimStyle.';
  } else if (isRescheduled) {
    title = 'Booking Rescheduled 🔁';
    body = `${booking.customerName || 'Customer'} moved #${bookingId} to ${booking.time || ''} on ${booking.dateKey || ''}. Please confirm the new time.`;
  } else if (isConfirmed) {
    title = 'Booking Confirmed ✅';
    body = `${booking.salonName || 'The salon'} confirmed your booking for ${booking.time || ''} (#${bookingId})`;
  } else if (isCreated) {
    title = role === 'admin' ? `New Booking: ${booking.salonName || 'Partner Salon'} 🎉` : 'New Booking Received! 🎉';
    body = `${booking.customerName || 'Customer'} booked for ${booking.time || ''} on ${booking.dateKey || ''} (#${bookingId})`;
  } else {
    title = 'Booking Cancelled ⚠️';
    body = `Booking #${bookingId} for ${booking.customerName || 'Customer'} has been cancelled.`;
  }

  // Only shown if the user granted permission (like the web's Notification.permission check)
  Notifications.getPermissionsAsync()
    .then((p) => {
      if (p.status !== 'granted') return null;
      return ensureChannel().then(() =>
        Notifications.scheduleNotificationAsync({ content: { title, body, sound: false }, trigger: null })
      );
    })
    .catch(() => {});
};
