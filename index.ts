// Background tasks must be defined at the top level, before the app UI loads,
// so the OS can run them even when the app was closed.
import './src/lib/backgroundTask';
import 'expo-router/entry';
