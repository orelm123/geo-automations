import { useEffect, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { getLaunchableApps, LaunchableApp } from '../../modules/device-actions/src';
import { newId } from '../lib/storage';
import { ACTION_ICONS, ACTION_LABELS, Action, ActionType } from '../lib/types';
import { Button, Chip, colors, Field, styles } from './ui';

/** Common apps with their iPhone URL schemes and Android package names. */
const COMMON_APPS: { name: string; url: string; androidPackage: string }[] = [
  { name: 'Spotify', url: 'spotify://', androidPackage: 'com.spotify.music' },
  { name: 'Waze', url: 'waze://', androidPackage: 'com.waze' },
  { name: 'Google Maps', url: 'comgooglemaps://', androidPackage: 'com.google.android.apps.maps' },
  { name: 'YouTube', url: 'youtube://', androidPackage: 'com.google.android.youtube' },
  { name: 'WhatsApp', url: 'whatsapp://', androidPackage: 'com.whatsapp' },
  { name: 'Instagram', url: 'instagram://', androidPackage: 'com.instagram.android' },
  { name: 'Apple Music', url: 'music://', androidPackage: '' },
  { name: 'Shortcuts', url: 'shortcuts://', androidPackage: '' },
];

export function blankAction(type: ActionType): Action {
  const id = newId();
  switch (type) {
    case 'email':
      return { id, type, to: '', subject: 'I {event} {zone}', body: 'Hi! I {event} {zone} at {time}.' };
    case 'sms':
      return { id, type, to: '', body: 'I {event} {zone} at {time}.' };
    case 'whatsapp':
      return { id, type, phone: '', body: 'I {event} {zone} 🙂' };
    case 'reminder':
      return { id, type, text: '' };
    case 'openApp':
      return { id, type, appName: '', url: '', androidPackage: '' };
  }
}

function validate(a: Action): string | null {
  switch (a.type) {
    case 'email':
      return /\S+@\S+\.\S+/.test(a.to) ? null : 'Enter an email address';
    case 'sms':
      return a.to.replace(/[^\d]/g, '').length >= 6 ? null : 'Enter a phone number';
    case 'whatsapp':
      return a.phone.replace(/[^\d]/g, '').length >= 8 ? null : 'Enter the phone number with country code, e.g. +972501234567';
    case 'reminder':
      return a.text.trim() ? null : 'Write what to remind you';
    case 'openApp':
      if (!a.appName.trim()) return 'Choose an app';
      if (Platform.OS === 'android' ? !a.androidPackage && !a.url : !a.url) return 'Choose an app from the list';
      return null;
  }
}

const HOW_IT_RUNS: Record<ActionType, string> = {
  email: 'Sent automatically from your Gmail.',
  sms: Platform.OS === 'android' ? 'Sent automatically.' : 'iPhone: a notification appears, tap it and press Send.',
  whatsapp: 'A notification appears. Tap it, WhatsApp opens with the message ready, press Send.',
  reminder: 'A notification appears automatically.',
  openApp: 'A notification appears. Tap it to open the app.',
};

export function ActionEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Action | null;
  onSave: (a: Action) => void;
  onCancel: () => void;
}) {
  const [action, setAction] = useState<Action | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [apps, setApps] = useState<LaunchableApp[]>([]);
  const [appFilter, setAppFilter] = useState('');

  useEffect(() => {
    setAction(initial);
    setError(null);
  }, [initial]);

  useEffect(() => {
    if (action?.type === 'openApp' && Platform.OS === 'android' && apps.length === 0) {
      getLaunchableApps().then(setApps).catch(() => {});
    }
  }, [action?.type, apps.length]);

  const set = (patch: Partial<Action>) => setAction((a) => (a ? ({ ...a, ...patch } as Action) : a));

  const save = () => {
    if (!action) return;
    const err = validate(action);
    if (err) return setError(err);
    onSave(action);
  };

  return (
    <Modal visible={initial != null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { fontSize: 22, marginBottom: 12 }]}>What should happen?</Text>

        <View style={[styles.wrap, { marginBottom: 12 }]}>
          {(Object.keys(ACTION_LABELS) as ActionType[]).map((t) => (
            <Chip
              key={t}
              label={`${ACTION_ICONS[t]} ${ACTION_LABELS[t]}`}
              selected={action?.type === t}
              onPress={() => action?.type !== t && setAction({ ...blankAction(t), id: action?.id ?? newId() })}
            />
          ))}
        </View>

        {action ? <Text style={[styles.hint, { marginBottom: 12, fontSize: 13 }]}>{HOW_IT_RUNS[action.type]}</Text> : null}

        {action?.type === 'email' && (
          <>
            <Field label="To" value={action.to} onChangeText={(to) => set({ to })} keyboardType="email-address" autoCapitalize="none" placeholder="name@example.com" />
            <Field label="Subject" value={action.subject} onChangeText={(subject) => set({ subject })} />
            <Field label="Message" value={action.body} onChangeText={(body) => set({ body })} multiline />
          </>
        )}
        {action?.type === 'sms' && (
          <>
            <Field label="Phone number" value={action.to} onChangeText={(to) => set({ to })} keyboardType="phone-pad" placeholder="+972501234567" />
            <Field label="Message" value={action.body} onChangeText={(body) => set({ body })} multiline />
          </>
        )}
        {action?.type === 'whatsapp' && (
          <>
            <Field
              label="Phone number (with country code)"
              value={action.phone}
              onChangeText={(phone) => set({ phone })}
              keyboardType="phone-pad"
              placeholder="+972501234567"
            />
            <Field label="Message" value={action.body} onChangeText={(body) => set({ body })} multiline />
          </>
        )}
        {action?.type === 'reminder' && (
          <Field label="Remind me to…" value={action.text} onChangeText={(text) => set({ text })} placeholder="Take the trash out" multiline />
        )}
        {action?.type === 'openApp' && (
          <>
            {action.appName ? <Text style={[styles.title, { marginBottom: 8 }]}>Selected: {action.appName}</Text> : null}
            {Platform.OS === 'android' && apps.length > 0 ? (
              <>
                <Field label="Search your apps" value={appFilter} onChangeText={setAppFilter} placeholder="Spotify" />
                <FlatList
                  scrollEnabled={false}
                  data={apps.filter((a) => a.label.toLowerCase().includes(appFilter.toLowerCase())).slice(0, 40)}
                  keyExtractor={(a) => a.packageName}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => set({ appName: item.label, androidPackage: item.packageName, url: '' })}
                      style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}
                    >
                      <Text style={{ fontSize: 16, color: action.androidPackage === item.packageName ? colors.primary : colors.text }}>{item.label}</Text>
                    </Pressable>
                  )}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>Popular apps</Text>
                <View style={[styles.wrap, { marginBottom: 12 }]}>
                  {COMMON_APPS.filter((a) => (Platform.OS === 'android' ? a.androidPackage : a.url)).map((a) => (
                    <Chip
                      key={a.name}
                      label={a.name}
                      selected={action.appName === a.name}
                      onPress={() => set({ appName: a.name, url: a.url, androidPackage: a.androidPackage })}
                    />
                  ))}
                </View>
                <Field label="Or app name" value={action.appName} onChangeText={(appName) => set({ appName })} />
                <Field
                  label="App link"
                  value={action.url}
                  onChangeText={(url) => set({ url })}
                  autoCapitalize="none"
                  placeholder="spotify://"
                  hint="The app's link, for example spotify:// or a Shortcut: shortcuts://run-shortcut?name=Home"
                />
              </>
            )}
          </>
        )}

        {action && action.type !== 'openApp' && (
          <Text style={[styles.hint, { marginBottom: 16 }]}>You can use {'{zone}'}, {'{time}'}, {'{date}'} and {'{event}'} in the text.</Text>
        )}

        {error ? <Text style={{ color: colors.danger, marginBottom: 12 }}>{error}</Text> : null}
        <View style={{ gap: 8 }}>
          <Button title="Save action" onPress={save} disabled={!action} />
          <Button title="Cancel" variant="ghost" onPress={onCancel} />
        </View>
      </ScrollView>
    </Modal>
  );
}
