import { useEffect, useState } from 'react';
import { AccessibilityInfo, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { getLaunchableApps, LaunchableApp } from '../../modules/device-actions/src';
import { newId } from '../lib/storage';
import { looksLikeEmail, looksLikePhone } from '../lib/phone';
import { actionTypeName, recipientLabel } from '../lib/actions';
import { ACTION_ICONS, ACTION_TYPES, Action, ActionType, Recipient } from '../lib/types';
import { colors, radius, type } from '../theme';
import { t, TranslationKey } from '../i18n';
import { ContactPicker } from './ContactPicker';
import { Button, Chip, Field, Icon, IconButton, s } from './ui';

/** Common apps with their iPhone links and Android package names. */
const COMMON_APPS: { name: string; url: string; androidPackage: string }[] = [
  { name: 'Spotify', url: 'spotify://', androidPackage: 'com.spotify.music' },
  { name: 'Waze', url: 'waze://', androidPackage: 'com.waze' },
  { name: 'Google Maps', url: 'comgooglemaps://', androidPackage: 'com.google.android.apps.maps' },
  { name: 'YouTube', url: 'youtube://', androidPackage: 'com.google.android.youtube' },
  { name: 'YouTube Music', url: 'youtubemusic://', androidPackage: 'com.google.android.apps.youtube.music' },
  { name: 'WhatsApp', url: 'whatsapp://', androidPackage: 'com.whatsapp' },
  { name: 'Instagram', url: 'instagram://', androidPackage: 'com.instagram.android' },
  { name: 'Apple Music', url: 'music://', androidPackage: '' },
  { name: 'Shortcuts', url: 'shortcuts://', androidPackage: '' },
];

const TOKENS: { token: string; key: TranslationKey }[] = [
  { token: '{name}', key: 'token_name' },
  { token: '{zone}', key: 'token_zone' },
  { token: '{event}', key: 'token_event' },
  { token: '{time}', key: 'token_time' },
  { token: '{date}', key: 'token_date' },
];

export function blankAction(kind: ActionType): Action {
  const id = newId();
  switch (kind) {
    case 'email':
      return { id, type: kind, to: [], subject: t('actionDefaultSubject'), body: t('actionDefaultBody') };
    case 'sms':
      return { id, type: kind, to: [], body: t('actionDefaultBody') };
    case 'whatsapp':
      return { id, type: kind, to: [], body: t('actionDefaultBody') };
    case 'reminder':
      return { id, type: kind, text: '' };
    case 'openApp':
      return { id, type: kind, appName: '', url: '', androidPackage: '' };
  }
}

export function validateAction(a: Action): string | null {
  switch (a.type) {
    case 'email': {
      if (a.to.length === 0) return t('actionErrRecipients');
      const bad = a.to.find((r) => !looksLikeEmail(r.value));
      if (bad) return t('actionErrEmail', { value: bad.value });
      return a.body.trim() ? null : t('actionErrMessage');
    }
    case 'sms':
    case 'whatsapp':
      if (a.to.length === 0) return t('actionErrRecipients');
      return a.body.trim() ? null : t('actionErrMessage');
    case 'reminder':
      return a.text.trim() ? null : t('actionErrReminder');
    case 'openApp':
      if (!a.appName.trim()) return t('actionErrApp');
      if (Platform.OS === 'android' ? !a.androidPackage && !a.url : !a.url) return t('actionErrApp');
      return null;
  }
}

function howItRuns(kind: ActionType): string {
  if (kind === 'sms') return Platform.OS === 'android' ? t('actionHow_sms_android') : t('actionHow_sms_ios');
  return t(`actionHow_${kind}` as TranslationKey);
}

/** People list with "choose from contacts" and "add manually". */
function RecipientsEditor({ value, onChange, mode }: { value: Recipient[]; onChange: (r: Recipient[]) => void; mode: 'phone' | 'email' }) {
  const [picker, setPicker] = useState(false);
  const [manual, setManual] = useState('');
  const [manualOpen, setManualOpen] = useState(false);

  const addManual = () => {
    const v = manual.trim();
    if (!v) return;
    if (mode === 'phone' ? !looksLikePhone(v) : !looksLikeEmail(v)) return;
    if (!value.some((r) => r.value === v)) onChange([...value, { name: '', value: v }]);
    setManual('');
    setManualOpen(false);
  };

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 }} accessibilityRole="header">{t('actionRecipients')}</Text>
      <View style={s.wrap}>
        {value.map((r) => (
          <View key={r.value} style={[s.row, { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingVertical: 6, paddingStart: 12, paddingEnd: 6, marginEnd: 8, marginBottom: 8 }]}>
            <Text style={{ color: colors.primary, fontWeight: '600', maxWidth: 200 }} numberOfLines={1}>{recipientLabel(r)}</Text>
            <Pressable
              onPress={() => onChange(value.filter((x) => x.value !== r.value))}
              hitSlop={12}
              style={{ marginStart: 6 }}
              accessibilityRole="button"
              accessibilityLabel={t('a11yRemovePerson', { name: recipientLabel(r) })}
            >
              <Icon name="close-circle" size={18} color={colors.primary} />
            </Pressable>
          </View>
        ))}
      </View>
      <View style={[s.row, { gap: 8, marginTop: 4 }]}>
        <Button small variant="soft" icon="people" title={t('actionAddFromContacts')} onPress={() => setPicker(true)} style={{ flex: 1 }} />
        <Button small variant="ghost" icon="add" title={mode === 'phone' ? t('actionAddManually') : t('actionAddEmailManually')} onPress={() => setManualOpen((o) => !o)} />
      </View>
      {manualOpen ? (
        <View style={[s.row, { gap: 8, marginTop: 10 }]}>
          <TextInput
            value={manual}
            onChangeText={setManual}
            placeholder={mode === 'phone' ? t('actionManualPhonePlaceholder') : t('actionManualEmailPlaceholder')}
            placeholderTextColor={colors.muted}
            keyboardType={mode === 'phone' ? 'phone-pad' : 'email-address'}
            autoCapitalize="none"
            autoFocus
            accessibilityLabel={mode === 'phone' ? t('actionManualPhonePlaceholder') : t('actionManualEmailPlaceholder')}
            onSubmitEditing={addManual}
            style={[s.input, { flex: 1 }]}
          />
          <Button small title={t('actionAdd')} onPress={addManual} />
        </View>
      ) : null}
      <ContactPicker
        visible={picker}
        mode={mode}
        already={value}
        onClose={() => setPicker(false)}
        onDone={(picked) => {
          onChange([...value, ...picked.filter((p) => !value.some((v) => v.value === p.value))]);
          setPicker(false);
        }}
      />
    </View>
  );
}

/** Text box with quick-insert chips for {name}, {zone}, etc. */
function MessageField({ label, value, onChange, withName }: { label: string; value: string; onChange: (v: string) => void; withName: boolean }) {
  const [sel, setSel] = useState<{ start: number; end: number } | null>(null);
  const insert = (token: string) => {
    const at = sel ? sel.start : value.length;
    const end = sel ? sel.end : value.length;
    const before = value.slice(0, at);
    const spacer = before && !/\s$/.test(before) ? ' ' : '';
    onChange(before + spacer + token + value.slice(end));
  };
  return (
    <View style={{ marginBottom: 6 }}>
      <Field label={label} value={value} onChangeText={onChange} multiline onSelectionChange={(e) => setSel(e.nativeEvent.selection)} />
      <View style={[s.row, { marginTop: -6, marginBottom: 8, flexWrap: 'wrap' }]}>
        <Text style={[type.small, { marginEnd: 8, marginBottom: 8 }]}>{t('actionInsert')}:</Text>
        {TOKENS.filter((tk) => withName || tk.token !== '{name}').map((tk) => (
          <Pressable key={tk.token} onPress={() => insert(tk.token)} accessibilityRole="button" accessibilityLabel={`${t('actionInsert')}: ${t(tk.key)}`} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, marginEnd: 6, marginBottom: 8 }}>
            <Text style={{ fontSize: 13, color: colors.inkSoft, fontWeight: '600' }}>{t(tk.key)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function ActionEditor({ initial, onSave, onCancel }: { initial: Action | null; onSave: (a: Action) => void; onCancel: () => void }) {
  const [action, setAction] = useState<Action | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [apps, setApps] = useState<LaunchableApp[]>([]);
  const [appFilter, setAppFilter] = useState('');

  // Reset the form when a different action is opened (React's "adjust state on prop change" pattern).
  const [shownFor, setShownFor] = useState<Action | null>(initial);
  if (shownFor !== initial) {
    setShownFor(initial);
    setAction(initial);
    setError(null);
    setAppFilter('');
  }

  useEffect(() => {
    if (action?.type === 'openApp' && Platform.OS === 'android' && apps.length === 0) {
      getLaunchableApps().then(setApps).catch(() => {});
    }
  }, [action?.type, apps.length]);

  const set = (patch: Partial<Action>) => {
    setError(null);
    setAction((a) => (a ? ({ ...a, ...patch } as Action) : a));
  };

  const switchType = (kind: ActionType) => {
    if (!action || action.type === kind) return;
    const next = { ...blankAction(kind), id: action.id } as Action;
    // Keep the people and the message when switching between SMS / WhatsApp / email.
    if ('to' in action && 'to' in next) {
      const keepPeople = (action.type === 'email') === (kind === 'email');
      if (keepPeople) (next as { to: Recipient[] }).to = action.to;
      if ('body' in action && 'body' in next) (next as { body: string }).body = action.body;
    }
    setError(null);
    setAction(next);
  };

  const save = () => {
    if (!action) return;
    const err = validateAction(action);
    if (err) {
      // Screen readers announce the problem (Android also reads the live region).
      AccessibilityInfo.announceForAccessibility(err);
      return setError(err);
    }
    onSave(action);
  };

  const filteredApps = apps.filter((a) => a.label.toLowerCase().includes(appFilter.trim().toLowerCase())).slice(0, 60);

  return (
    <Modal visible={initial != null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: 22 }]} keyboardShouldPersistTaps="handled">
          <View style={[s.row, { marginBottom: 16 }]}>
            <Text style={[type.display, { fontSize: 24, flex: 1 }]} accessibilityRole="header">{t('actionEditorTitle')}</Text>
            <IconButton icon="close" onPress={onCancel} bg={colors.surfaceAlt} label={t('cancel')} />
          </View>

          <View style={[s.wrap, { marginBottom: 6 }]}>
            {ACTION_TYPES.map((k) => (
              <Chip key={k} icon={ACTION_ICONS[k]} label={actionTypeName(k)} selected={action?.type === k} onPress={() => switchType(k)} />
            ))}
          </View>

          {action ? (
            <View style={[s.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 12, marginBottom: 18, gap: 10 }]}>
              <Icon name="information-circle" size={18} color={colors.inkSoft} />
              <Text style={[type.small, { flex: 1, color: colors.inkSoft }]}>{howItRuns(action.type)}</Text>
            </View>
          ) : null}

          {action?.type === 'email' && (
            <>
              <RecipientsEditor mode="email" value={action.to} onChange={(to) => set({ to })} />
              <Field label={t('actionSubject')} value={action.subject} onChangeText={(subject) => set({ subject })} />
              <MessageField label={t('actionMessage')} value={action.body} onChange={(body) => set({ body })} withName />
            </>
          )}
          {(action?.type === 'sms' || action?.type === 'whatsapp') && (
            <>
              <RecipientsEditor mode="phone" value={action.to} onChange={(to) => set({ to })} />
              <MessageField label={t('actionMessage')} value={action.body} onChange={(body) => set({ body })} withName />
            </>
          )}
          {action?.type === 'reminder' && (
            <MessageField label={t('actionReminderText')} value={action.text} onChange={(text) => set({ text })} withName={false} />
          )}
          {action?.type === 'openApp' && (
            <>
              {action.appName ? (
                <View style={[s.row, { marginBottom: 14, gap: 8 }]}>
                  <Icon name="checkmark-circle" size={20} color={colors.arrive} />
                  <Text style={[type.title, { fontSize: 16 }]}>{t('actionSelectedApp', { name: action.appName })}</Text>
                </View>
              ) : null}
              {Platform.OS === 'android' && apps.length > 0 ? (
                <>
                  <Field placeholder={t('actionSearchApps')} value={appFilter} onChangeText={setAppFilter} />
                  <FlatList
                    scrollEnabled={false}
                    data={filteredApps}
                    keyExtractor={(a) => a.packageName}
                    renderItem={({ item }) => {
                      const on = action.androidPackage === item.packageName;
                      return (
                        <Pressable
                          onPress={() => set({ appName: item.label, androidPackage: item.packageName, url: '' })}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                          style={[s.row, { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line }]}
                        >
                          <Text style={[type.body, { flex: 1, color: on ? colors.primary : colors.ink, fontWeight: on ? '700' : '400' }]}>{item.label}</Text>
                          {on ? <Icon name="checkmark" size={18} color={colors.primary} /> : null}
                        </Pressable>
                      );
                    }}
                  />
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 }}>{t('actionPopularApps')}</Text>
                  <View style={[s.wrap, { marginBottom: 12 }]}>
                    {COMMON_APPS.filter((a) => (Platform.OS === 'android' ? a.androidPackage : a.url)).map((a) => (
                      <Chip key={a.name} label={a.name} selected={action.appName === a.name} onPress={() => set({ appName: a.name, url: a.url, androidPackage: a.androidPackage })} />
                    ))}
                  </View>
                  <Field
                    label={t('actionAppLink')}
                    value={action.url}
                    onChangeText={(url) => set({ url, appName: action.appName || url.replace(/:\/\/.*$/, '') })}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="spotify://"
                    hint={t('actionAppLinkHint')}
                  />
                </>
              )}
            </>
          )}

          {error ? (
            <View
              style={[s.row, { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: 12, marginBottom: 12, gap: 8 }]}
              accessible
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
            >
              <Icon name="alert-circle" size={18} color={colors.danger} />
              <Text style={{ color: colors.danger, flex: 1 }}>{error}</Text>
            </View>
          ) : null}
          <View style={{ gap: 10, marginTop: 6 }}>
            <Button title={t('actionSaveAction')} icon="checkmark" onPress={save} disabled={!action} />
            <Button title={t('cancel')} variant="ghost" onPress={onCancel} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
