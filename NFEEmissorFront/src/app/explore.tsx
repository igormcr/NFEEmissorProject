import { Link, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { Palette } from '@/constants/theme';

const guideSteps = [
  {
    step: 1,
    title: 'Cadastre um cliente',
    description: 'Registre a empresa emitente e vincule o certificado digital A1.',
    href: '/clientes',
    icon: '🏢',
    color: Palette.emerald,
    soft: Palette.emeraldSoft,
  },
  {
    step: 2,
    title: 'Configure o certificado',
    description: 'Selecione um certificado, informe a senha e associe-o a um cliente.',
    href: '/certificado',
    icon: '🔐',
    color: Palette.amber,
    soft: Palette.amberSoft,
  },
  {
    step: 3,
    title: 'Crie presets de emissão',
    description: 'Salve dados de serviço (NFS-e), tomadores e notas para reutilizar depois.',
    href: '/presets',
    icon: '⚡',
    color: Palette.violet,
    soft: Palette.violetSoft,
  },
  {
    step: 4,
    title: 'Emita sua NFe',
    description: 'Preencha emitente, destinatário e produtos e transmita a nota.',
    href: '/emitir',
    icon: '🧾',
    color: Palette.indigo,
    soft: Palette.indigoSoft,
  },
  {
    step: 5,
    title: 'Consulte e acompanhe',
    description: 'Busque notas pela chave de acesso ou acompanhe pelo correlation ID.',
    href: '/consultar',
    icon: '🔍',
    color: Palette.sky,
    soft: Palette.skySoft,
  },
  {
    step: 6,
    title: 'Ações fiscais',
    description: 'Cancele, envie carta de correção ou inutilize numeração de notas.',
    href: '/acoes',
    icon: '🛠️',
    color: Palette.rose,
    soft: Palette.roseSoft,
  },
] as const;

export default function ExploreScreen() {
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Guia rápido' }} />

      <PageHero
        eyebrow="Ajuda"
        title="Guia rápido"
        subtitle="Passos essenciais para configurar o ambiente e emitir suas notas fiscais."
        icon="🧭"
        colors={['#0EA5E9', '#06B6D4', '#10B981']}
      />

      <Card>
        <SectionHeader
          icon="🗺️"
          title="Fluxo recomendado"
          subtitle="Toque em uma etapa para abrir a tela correspondente."
          color={Palette.sky}
          softColor={Palette.skySoft}
        />
        <View style={styles.list}>
          {guideSteps.map((item) => (
            <Link key={item.href} href={item.href} asChild>
              <Pressable
                style={({ pressed }) => [
                  styles.stepCard,
                  { backgroundColor: item.soft, borderColor: `${item.color}26` },
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.stepNumber, { backgroundColor: item.color }]}>
                  <Text style={styles.stepNumberText}>{item.step}</Text>
                </View>
                <View style={styles.stepInfo}>
                  <Text style={styles.stepTitle}>
                    {item.icon} {item.title}
                  </Text>
                  <Text style={styles.stepDescription}>{item.description}</Text>
                </View>
                <Text style={[styles.stepArrow, { color: item.color }]}>→</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </Card>

      <Card>
        <SectionHeader
          icon="💡"
          title="Dica"
          subtitle="Mantenha o certificado A1 válido e com a senha salva para evitar falhas na emissão."
          color={Palette.amber}
          softColor={Palette.amberSoft}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  list: {
    gap: 10,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  stepNumber: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '800',
  },
  stepInfo: {
    flex: 1,
    gap: 3,
  },
  stepTitle: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  stepDescription: {
    color: Palette.inkSoft,
    fontSize: 12,
    lineHeight: 17,
  },
  stepArrow: {
    fontSize: 18,
    fontWeight: '800',
  },
});
