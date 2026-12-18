import { Link, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { Palette, type GradientColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { localCertificates } from '@/lib/certificate-catalog';
import { loadCertificateInfo } from '@/lib/certificate-storage';
import { CertificateInfo } from '@/types/nfe';

type QuickAction = {
  label: string;
  description: string;
  href: '/clientes' | '/emitir' | '/presets' | '/consultar' | '/status' | '/acoes';
  icon: string;
  color: string;
  soft: string;
};

const quickActions: QuickAction[] = [
  {
    label: 'Clientes',
    description: 'Cadastre emitentes e vincule certificados.',
    href: '/clientes',
    icon: '🏢',
    color: Palette.emerald,
    soft: Palette.emeraldSoft,
  },
  {
    label: 'Emitir NFe',
    description: 'Preencha e transmita uma nova nota.',
    href: '/emitir',
    icon: '🧾',
    color: Palette.indigo,
    soft: Palette.indigoSoft,
  },
  {
    label: 'Presets de emissão',
    description: 'Reutilize dados de serviço (NFS-e), tomador e nota.',
    href: '/presets',
    icon: '⚡',
    color: Palette.violet,
    soft: Palette.violetSoft,
  },
  {
    label: 'Consultar NFe',
    description: 'Busque uma nota pela chave de acesso.',
    href: '/consultar',
    icon: '🔍',
    color: Palette.sky,
    soft: Palette.skySoft,
  },
  {
    label: 'Status de processamento',
    description: 'Acompanhe uma operação pelo correlation ID.',
    href: '/status',
    icon: '📡',
    color: Palette.teal,
    soft: Palette.tealSoft,
  },
  {
    label: 'Ações NFe',
    description: 'Cancele, corrija ou inutilize numeração.',
    href: '/acoes',
    icon: '🛠️',
    color: Palette.rose,
    soft: Palette.roseSoft,
  },
];

const homeGradient: GradientColors = ['#4F46E5', '#7C3AED', '#EC4899'];

export default function HomeScreen() {
  const { signOut } = useAuth();
  const [certificates, setCertificates] = useState<CertificateInfo[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      loadCertificateInfo().then((config) => {
        if (active) {
          setCertificates(config);
        }
      });

      return () => {
        active = false;
      };
    }, []),
  );

  const certificateReady = certificates.some((certificate) => certificate.status === 'active');
  const hasConfiguredCertificate = certificates.length > 0;
  const configuredLocalNames = new Set(
    certificates
      .filter((certificate) => certificate.localFileName)
      .map((certificate) => certificate.localFileName),
  );
  const customCertificates = certificates.filter(
    (certificate) =>
      !certificate.localFileName &&
      !localCertificates.some((localCertificate) => localCertificate.name === certificate.subject),
  );

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />

      <PageHero
        eyebrow="Painel fiscal"
        title="NFe Emissor"
        subtitle="Integração com o backend para emissão, consulta e operações fiscais."
        icon="🧾"
        colors={homeGradient}
        right={
          <Pressable
            onPress={signOut}
            accessibilityRole="button"
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
            <Text style={styles.logoutText}>Sair</Text>
          </Pressable>
        }>
        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Certificado</Text>
            <Text style={styles.heroStatValue}>
              {certificateReady ? '✅ Ativo' : '⏳ Pendente'}
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Configurados</Text>
            <Text style={styles.heroStatValue}>
              {certificates.length} {certificates.length === 1 ? 'certificado' : 'certificados'}
            </Text>
          </View>
        </View>
      </PageHero>

      <Card>
        <SectionHeader
          icon="🔐"
          title="Certificado digital"
          subtitle={
            hasConfiguredCertificate
              ? 'Certificados carregados com senha configurada.'
              : 'Nenhum certificado com senha configurada.'
          }
          color={Palette.amber}
          softColor={Palette.amberSoft}
          action={
            <Link href="/certificado" asChild>
              <Pressable style={styles.inlineButton}>
                <Text style={styles.inlineButtonText}>Configurar →</Text>
              </Pressable>
            </Link>
          }
        />

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Status geral</Text>
          <Badge
            label={certificateReady ? 'Ativo' : 'Pendente'}
            tone={certificateReady ? 'success' : 'warning'}
            icon={certificateReady ? '✓' : '⏳'}
          />
        </View>

        <View style={styles.certificateList}>
          {localCertificates.map((certificate) => {
            const configured = configuredLocalNames.has(certificate.name);

            return (
              <View key={certificate.name} style={styles.certificateRow}>
                <View style={styles.certificateIconTile}>
                  <Text style={styles.certificateIcon}>📄</Text>
                </View>
                <View style={styles.certificateInfo}>
                  <Text style={styles.certificateName}>{certificate.name}</Text>
                  <Text style={styles.certificateMeta}>
                    {configured ? 'Pronto para uso' : 'Informe a senha para ativar'}
                  </Text>
                </View>
                <Badge
                  label={configured ? 'Senha configurada' : 'Sem senha'}
                  tone={configured ? 'success' : 'warning'}
                />
              </View>
            );
          })}

          {customCertificates.map((certificate) => (
            <View key={certificate.id} style={styles.certificateRow}>
              <View style={styles.certificateIconTile}>
                <Text style={styles.certificateIcon}>🔐</Text>
              </View>
              <View style={styles.certificateInfo}>
                <Text style={styles.certificateName}>
                  {certificate.subject ?? 'Certificado personalizado'}
                </Text>
                <Text style={styles.certificateMeta}>Pronto para uso</Text>
              </View>
              <Badge label="Senha configurada" tone="success" />
            </View>
          ))}

          {!localCertificates.length && !customCertificates.length && (
            <Text style={styles.emptyText}>
              Nenhum certificado disponível. Abra a configuração para adicionar um.
            </Text>
          )}
        </View>
      </Card>

      <Card>
        <SectionHeader
          icon="⚡"
          title="Ações rápidas"
          subtitle="Principais operações do fluxo da NFe."
          color={Palette.violet}
          softColor={Palette.violetSoft}
        />

        <View style={styles.grid}>
          {quickActions.map((action) => (
            <Link key={action.href} href={action.href} asChild>
              <Pressable
                style={({ pressed }) => [
                  styles.actionCard,
                  { backgroundColor: action.soft, borderColor: `${action.color}26` },
                  pressed && styles.pressed,
                ]}>
                <View style={styles.actionIconTile}>
                  <Text style={styles.actionIcon}>{action.icon}</Text>
                </View>
                <Text style={styles.actionTitle}>{action.label}</Text>
                <Text style={styles.actionDescription}>{action.description}</Text>
                <Text style={[styles.actionArrow, { color: action.color }]}>Acessar →</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  logoutButton: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  logoutText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '800',
  },
  heroStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroStat: {
    flexGrow: 1,
    flexBasis: 130,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.24)',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  heroStatLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroStatValue: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '800',
  },
  inlineButton: {
    backgroundColor: Palette.amberSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inlineButtonText: {
    color: Palette.warning,
    fontSize: 13,
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  statusLabel: {
    color: Palette.inkSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  certificateList: {
    gap: 10,
  },
  certificateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 16,
    padding: 12,
  },
  certificateIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  certificateIcon: {
    fontSize: 18,
    lineHeight: 24,
  },
  certificateInfo: {
    flex: 1,
    minWidth: 150,
    gap: 2,
  },
  certificateName: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  certificateMeta: {
    color: Palette.inkSoft,
    fontSize: 12,
  },
  emptyText: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 19,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flexGrow: 1,
    flexBasis: 210,
    minWidth: 160,
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  actionIconTile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
    marginBottom: 2,
  },
  actionIcon: {
    fontSize: 20,
    lineHeight: 26,
  },
  actionTitle: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  actionDescription: {
    color: Palette.inkSoft,
    fontSize: 12,
    lineHeight: 17,
    flexGrow: 1,
  },
  actionArrow: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
});
