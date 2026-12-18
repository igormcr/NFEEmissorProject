import { LinearGradient } from 'expo-linear-gradient';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Card } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    setBusy(true);
    try {
      if (isRegistering) await signUp(name, email, password);
      else await signIn(email, password);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(message ?? 'Não foi possível concluir a autenticação.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen contentContainerStyle={styles.screenContent}>
      <Stack.Screen options={{ headerShown: false }} />
      <Card style={styles.card}>
        <LinearGradient
          colors={['#4F46E5', '#7C3AED', '#EC4899']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}>
          <View pointerEvents="none" style={styles.heroCircleLarge} />
          <View pointerEvents="none" style={styles.heroCircleSmall} />
          <View style={styles.heroIconTile}>
            <Text style={styles.heroIcon}>🧾</Text>
          </View>
          <Text style={styles.heroTitle}>NFS-e Emissor</Text>
          <Text style={styles.heroSubtitle}>Emissão fiscal simples, rápida e segura.</Text>
        </LinearGradient>

        <View style={styles.formHeader}>
          <Text style={styles.formTitle}>
            {isRegistering ? 'Crie sua conta' : 'Entre na sua conta'}
          </Text>
          <Text style={styles.formSubtitle}>
            {isRegistering
              ? 'Leva menos de um minuto para começar.'
              : 'Acesse o painel para emitir e consultar notas.'}
          </Text>
        </View>

        <View style={styles.fields}>
          {isRegistering && (
            <TextField
              label="Nome"
              value={name}
              onChangeText={setName}
              placeholder="Seu nome"
              autoCapitalize="words"
            />
          )}
          <TextField
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            placeholder="voce@empresa.com.br"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextField
            label="Senha"
            value={password}
            onChangeText={setPassword}
            placeholder="Mínimo de 8 caracteres"
            secureTextEntry
          />
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        )}

        <AppButton
          label={busy ? 'Aguarde...' : isRegistering ? 'Criar conta' : 'Entrar'}
          onPress={submit}
          loading={busy}
          icon={isRegistering ? '✨' : '→'}
          gradient={['#4F46E5', '#7C3AED', '#EC4899']}
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchText}>
            {isRegistering ? 'Já possui uma conta?' : 'Ainda não tem conta?'}
          </Text>
          <Pressable
            onPress={() => setIsRegistering((current) => !current)}
            accessibilityRole="button">
            <Text style={styles.switchLink}>{isRegistering ? 'Entrar' : 'Criar uma conta'}</Text>
          </Pressable>
        </View>
      </Card>

      <Text style={styles.footer}>🔒 Seus dados são usados apenas para a operação fiscal.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    flexGrow: 1,
    justifyContent: 'center',
    maxWidth: 500,
    paddingTop: 32,
  },
  card: {
    padding: 16,
    gap: 18,
    borderRadius: 28,
  },
  hero: {
    overflow: 'hidden',
    borderRadius: 22,
    padding: 22,
    gap: 8,
    minHeight: 190,
    justifyContent: 'flex-end',
  },
  heroCircleLarge: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroCircleSmall: {
    position: 'absolute',
    bottom: -50,
    left: 40,
    width: 110,
    height: 110,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  heroIconTile: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    marginBottom: 6,
  },
  heroIcon: {
    fontSize: 28,
    lineHeight: 34,
  },
  heroTitle: {
    color: Palette.white,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    lineHeight: 20,
  },
  formHeader: {
    gap: 4,
    paddingHorizontal: 4,
  },
  formTitle: {
    color: Palette.ink,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  formSubtitle: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  fields: {
    gap: 12,
  },
  errorBox: {
    backgroundColor: Palette.dangerSoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#FFD1D1',
  },
  errorText: {
    color: Palette.danger,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  switchText: {
    color: Palette.inkSoft,
    fontSize: 13,
  },
  switchLink: {
    color: Palette.indigo,
    fontSize: 13,
    fontWeight: '800',
  },
  footer: {
    color: Palette.muted,
    fontSize: 12,
    textAlign: 'center',
  },
});
